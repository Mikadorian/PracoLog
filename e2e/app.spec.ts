import { test, expect, type Page, type Download } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import JSZip from 'jszip'

const OUT = 'e2e-out/' + (process.env.PW_PROJECT ?? 'local')
mkdirSync(OUT + '/shots', { recursive: true })
mkdirSync(OUT + '/files', { recursive: true })
const NB = '\u00A0'
const zl = (s: string) => s.replace(/ /g, NB) + NB + 'zł'

async function shot(page: Page, name: string) {
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${OUT}/shots/${test.info().project.name}-${name}.png` })
}
async function saveDownload(d: Download) {
  const p = `${OUT}/files/${test.info().project.name}-${d.suggestedFilename()}`
  await d.saveAs(p)
  return p
}
async function addWork(page: Page, wp: string, hours: string, rate: string, saturday = false) {
  await page.getByTestId('add-day').click()
  await expect(page.getByTestId('screen-entry')).toBeVisible()
  if (saturday) await page.getByTestId('daytype-SATURDAY').click()
  await page.getByTestId('field-workplace').fill(wp)
  await page.getByTestId('field-hours').fill(hours)
  await page.getByTestId('field-rate').fill(rate)
}

test('PracoLog on iPhone – full flow', async ({ page, context }) => {
  page.on('console', (m) => { if (m.type() === 'error') console.log('[browser error]', m.text()) })
  page.on('pageerror', (e) => console.log('[page error]', e.message))
  await page.goto('./')
  // iPhone install hint (shown once in Safari)
  const install = page.getByTestId('install-close')
  if (await install.isVisible().catch(() => false)) { await shot(page, '00-install-hint'); await install.click() }
  await expect(page.getByTestId('screen-home')).toBeVisible()
  await expect(page.getByText('+ Dodaj dzień pracy')).toBeVisible()
  await shot(page, '01-home-empty')

  // 1) weekday 8 h × 46 zł
  await addWork(page, 'Orlen Port', '8', '46')
  await expect(page.getByTestId('amount-value')).toHaveText(zl('368,00'))
  await shot(page, '02-entry')
  await page.getByTestId('entry-save').click()
  // 2) Saturday 11 h × 46
  await addWork(page, 'PUM Szczecin', '11', '46', true)
  await expect(page.getByTestId('amount-value')).toHaveText(zl('506,00'))
  await page.getByTestId('entry-save').click()
  // 3) L4
  await page.getByTestId('add-day').click()
  await page.getByTestId('seg-ABSENCE').click()
  await page.getByTestId('absence-SICK_LEAVE').click()
  await expect(page.getByTestId('amount-value')).toHaveText(zl('140,25'))
  await shot(page, '03-absence')
  await page.getByTestId('entry-save').click()
  await expect(page.getByTestId('home-total')).toHaveText(zl('1 014,25'))
  await expect(page.getByTestId('home-hours')).toHaveText('19 godz.')
  await shot(page, '04-home')

  // 4) bonus
  await page.getByTestId('tab-salary').click()
  await page.getByTestId('extra-add').click()
  await page.getByTestId('extra-name').fill('Premia')
  await page.getByTestId('extra-amount').fill('500')
  await shot(page, '05-extra')
  await page.getByTestId('extra-save').click()
  await expect(page.getByTestId('salary-total')).toHaveText(zl('1 514,25'))
  await shot(page, '06-salary')

  // 5) hours + calendar + holidays
  await page.getByTestId('tab-hours').click()
  await expect(page.getByTestId('calendar')).toBeVisible()
  await shot(page, '07-hours')
  const holidayRow = page.locator('[data-testid^="holiday-"]').first()
  if (await holidayRow.count()) {
    await holidayRow.click()
    await expect(page.getByTestId('holiday-banner')).toBeVisible()
    await expect(page.getByTestId('daytype-OTHER')).toHaveAttribute('aria-pressed', 'true')
    await shot(page, '08-holiday-entry')
    await page.getByTestId('back').click()
  }

  // 6) profile + signature
  await page.getByTestId('tab-profile').click()
  await page.getByTestId('profile-first').fill('Jan')
  await page.getByTestId('profile-last').fill('Kowalski')
  await page.getByTestId('profile-position').fill('Elektryk')
  await page.getByTestId('profile-city').fill('Szczecin')
  await page.getByTestId('profile-save').click()
  await expect(page.getByTestId('profile-name')).toHaveText('Jan Kowalski')
  // signature from a photo (paper, shadow, table edge)
  await page.getByTestId('signature-file').setInputFiles('e2e/signature_photo.jpg')
  await expect(page.getByTestId('screen-sig-edit')).toBeVisible()
  await expect(page.getByTestId('signature-image')).toBeVisible({ timeout: 20000 })
  await shot(page, '09-signature-photo')
  const sigBox = await page.getByTestId('signature-image').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])
  expect(sigBox[0]).toBeGreaterThan(sigBox[1] * 2) // cropped, wide signature
  expect(sigBox[0]).toBeLessThan(800)
  await page.getByTestId('signature-save').click()
  await expect(page.getByTestId('signature-card').getByTestId('signature-image')).toBeVisible()
  // signature drawn with a finger
  await page.getByTestId('signature-draw').click()
  const pad = page.getByTestId('signature-pad')
  const b = (await pad.boundingBox())!
  await page.mouse.move(b.x + 30, b.y + 150); await page.mouse.down()
  for (let i = 0; i <= 20; i++) await page.mouse.move(b.x + 30 + i * 12, b.y + 150 - Math.sin(i / 2) * 50)
  await page.mouse.up()
  await shot(page, '10-signature-draw')
  await page.getByTestId('back').click()
  await shot(page, '11-profile')

  // 7) monthly report: DOCX + PDF
  await page.getByTestId('tab-documents').click()
  await page.getByTestId('generate-report').click()
  await expect(page.getByTestId('doc-preview')).toContainText('Pracownik: Jan Kowalski')
  await expect(page.getByTestId('preview-signature')).toBeVisible()
  await shot(page, '12-report-preview')
  await page.getByTestId('gen-docx').click()
  await expect(page.getByTestId('doc-sheet')).toBeVisible({ timeout: 20000 })
  await expect(page.getByTestId('doc-filename')).toContainText('Raport_godzin_i_wynagrodzenia_Jan_Kowalski_')
  await shot(page, '13-report-ready')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('doc-download').click()])
  const docxPath = await saveDownload(dl)
  const zip = await JSZip.loadAsync(readFileSync(docxPath))
  const xml = await zip.file('word/document.xml')!.async('string')
  expect(xml).toContain('Pracownik: Jan Kowalski')
  expect(xml).toContain('ŁĄCZNE WYNAGRODZENIE: 1' + NB + '514,25 PLN')
  expect(zip.file('word/media/signature.png')).not.toBeNull()
  await page.mouse.click(10, 10) // close sheet
  await page.getByTestId('gen-pdf').click()
  await expect(page.getByTestId('doc-sheet')).toBeVisible({ timeout: 30000 })
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByTestId('doc-download').click()])
  const pdfPath = await saveDownload(dl2)
  expect(readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF')
  await page.mouse.click(10, 10)
  await page.getByTestId('back').click()

  // 8) leave request with signature
  await page.getByTestId('open-absence').click()
  await page.getByTestId('notice-PAID').click()
  await expect(page.getByTestId('doc-preview')).toContainText('WNIOSEK O URLOP')
  await expect(page.getByTestId('preview-signature')).toBeVisible()
  await shot(page, '14-absence')
  await page.getByTestId('gen-docx').click()
  await expect(page.getByTestId('doc-sheet')).toBeVisible({ timeout: 20000 })
  const [dl3] = await Promise.all([page.waitForEvent('download'), page.getByTestId('doc-download').click()])
  const leave = await JSZip.loadAsync(readFileSync(await saveDownload(dl3)))
  expect(await leave.file('word/document.xml')!.async('string')).toContain('Urlop wypoczynkowy')
  expect(leave.file('word/media/signature.png')).not.toBeNull()
  await page.mouse.click(10, 10)
  await page.getByTestId('back').click()

  // 9) notice + archive
  await page.getByTestId('open-notice').click()
  await expect(page.getByTestId('doc-preview')).toContainText('KOMUNIKAT DLA WSZYSTKICH PRACOWNIKÓW GPT-ELEKTRO')
  await shot(page, '15-notice')
  await page.getByTestId('back').click()
  await expect(page.getByTestId('archive')).toContainText('RAPORT GODZIN I WYNAGRODZENIA')
  await shot(page, '16-archive')

  // 10) data survives a reload (IndexedDB)
  await page.waitForTimeout(500)
  await page.reload()
  const install2 = page.getByTestId('install-close')
  if (await install2.isVisible().catch(() => false)) await install2.click()
  await expect(page.getByTestId('home-total')).toHaveText(zl('1 514,25'))

  // 11) works offline (service worker). Playwright's WebKit build has no service workers
  //     (real Safari on iPhone does), so this step runs in the Chromium project.
  if (!test.info().project.name.includes('webkit')) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.waitForTimeout(1500)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByTestId('home-total')).toHaveText(zl('1 514,25'))
  await page.getByTestId('tab-documents').click()
  await page.getByTestId('generate-report').click()
  await page.getByTestId('gen-pdf').click()
  await expect(page.getByTestId('doc-sheet')).toBeVisible({ timeout: 30000 })
  await shot(page, '17-offline-pdf')
  await page.mouse.click(10, 10)
  await page.getByTestId('back').click()
  await context.setOffline(false)
  }

  // 12) language
  await page.getByTestId('tab-profile').click()
  await page.getByTestId('lang-uk').click()
  await expect(page.getByTestId('tab-home')).toContainText('Головна')
  await page.getByTestId('tab-home').click()
  await shot(page, '18-home-uk')
  await page.getByTestId('tab-profile').click()
  await page.getByTestId('lang-pl').click()
  await expect(page.getByTestId('tab-home')).toContainText('Główna')
})
