import { describe, expect, it } from 'vitest'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import JSZip from 'jszip'
import { calculate } from './calc'
import { Money, Rates } from './money'
import { epochDay } from './dates'
import { easter, holidaysOfYear, holidayOf } from './holidays'
import { AbsenceBuilder, ReportBuilder, noticeDoc } from './builders'
import { writeDocx } from './docx'
import { writePdf } from './pdf'
import { cleanSignature } from './signature'
import { fromBackupJson, toBackupJson } from './backup'
import { DEFAULT_EMPLOYER, DEFAULT_RATES, type WorkEntry, type ExtraItem } from './model'

let id = 1
const work = (y: number, m: number, d: number, place: string, dayType: WorkEntry['dayType'], hours: number, rate: number): WorkEntry => ({
  id: id++, epochDay: epochDay(y, m, d), kind: 'WORK', workplace: place, dayType, absenceType: null, hours, rate,
  amountCents: Money.workCents(hours, rate), note: '', createdAt: 0,
})
const absence = (y: number, m: number, d: number, t: WorkEntry['absenceType']): WorkEntry => ({
  id: id++, epochDay: epochDay(y, m, d), kind: 'ABSENCE', workplace: '', dayType: 'WEEKDAY', absenceType: t, hours: 0, rate: 0,
  amountCents: Rates.absenceCents(DEFAULT_RATES, t!), note: '', createdAt: 0,
})
const nov = { year: 2026, month: 11 }

function specEntries(): WorkEntry[] {
  const l: WorkEntry[] = []
  for (let i = 0; i < 11; i++) l.push(work(2026, 11, 2 + i, 'PUM Szczecin', 'WEEKDAY', 8, 41))
  l.push(work(2026, 11, 16, 'PUM Szczecin', 'WEEKDAY', 4, 41))
  l.push(work(2026, 11, 17, 'LemonTree', 'WEEKDAY', 11, 41))
  for (let i = 0; i < 9; i++) l.push(work(2026, 11, 18 + i, 'Orlen Port', 'WEEKDAY', 8, 46))
  l.push(work(2026, 11, 28, 'PUM Szczecin', 'SATURDAY', 11, 46))
  return l
}

describe('calculations', () => {
  it('specification example: 186 h, 8041 zł', () => {
    const s = calculate(nov, specEntries(), [])
    expect(s.totalHours).toBe(186)
    expect(s.totalCents).toBe(804100)
    expect(s.saturdayCents).toBe(50600)
    const w41 = s.byDayType.find((l) => l.dayType === 'WEEKDAY' && l.rate === 41)!
    expect(w41.hours).toBe(103); expect(w41.amountCents).toBe(422300)
    expect(s.workplaces.find((w) => w.workplace === 'LemonTree')!.amountCents).toBe(45100)
    expect(s.workplaces.find((w) => w.workplace === 'PUM Szczecin')!.lines.length).toBe(2)
  })
  it('different rates at one workplace are not merged', () => {
    const s = calculate(nov, [work(2026, 11, 3, 'O', 'WEEKDAY', 8, 41), work(2026, 11, 4, 'O', 'WEEKDAY', 8, 46)], [])
    expect(s.workplaces[0].lines.map((l) => l.amountCents)).toEqual([32800, 36800])
  })
  it('absences, sick leave 140,25, extras', () => {
    const extras: ExtraItem[] = [
      { id: 90, epochDay: epochDay(2026, 11, 10), name: 'Premia', amountCents: 50000, description: '', category: 'BONUS', isDeduction: false },
      { id: 91, epochDay: epochDay(2026, 11, 12), name: 'Zaliczka', amountCents: 20000, description: '', category: 'OTHER', isDeduction: true },
    ]
    const s = calculate(nov, [work(2026, 11, 2, 'L', 'WEEKDAY', 8, 41), absence(2026, 11, 3, 'PAID_LEAVE'), absence(2026, 11, 4, 'SICK_LEAVE'), absence(2026, 11, 5, 'UNPAID_LEAVE')], extras)
    expect(Rates.sickPerDayCents(DEFAULT_RATES)).toBe(14025)
    expect(s.totalHours).toBe(8)
    expect(s.totalCents).toBe(32800 + 16500 + 14025 + 30000)
    expect(s.unpaidDays).toBe(1)
  })
  it('money formatting and parsing', () => {
    expect(Money.format(422300)).toBe('4\u00A0223,00\u00A0zł')
    expect(Money.formatHours(7.5)).toBe('7,5')
    expect(Money.formatHours(11)).toBe('11')
    expect(Money.formatHours(100)).toBe('100')
    expect(Money.parse('7,5')).toBe(7.5)
    expect(Money.parse('abc')).toBeNull()
    expect(Money.workCents(7.5, 41)).toBe(30750)
    expect(Money.workCents(0.1 + 0.2, 33.33)).toBe(1000)
  })
})

describe('holidays', () => {
  it('Easter and the 14 statutory holidays', () => {
    expect(easter(2026)).toBe(epochDay(2026, 4, 5))
    expect(easter(2027)).toBe(epochDay(2027, 3, 28))
    expect(holidaysOfYear(2024).length).toBe(13)
    expect(holidaysOfYear(2026).length).toBe(14)
    expect(holidayOf(epochDay(2026, 6, 4))?.name).toBe('Boże Ciało')
    expect(holidayOf(epochDay(2026, 12, 24))?.name).toBe('Wigilia Bożego Narodzenia')
  })
  it('holiday without entry is an unpaid day off, worked holiday counts as work', () => {
    const empty = calculate(nov, [], [])
    expect(empty.holidaysOff.map((h) => h.epochDay)).toEqual([epochDay(2026, 11, 11)]) // 1.11 is a Sunday
    const s = calculate(nov, [work(2026, 11, 11, 'O', 'OTHER', 8, 60)], [])
    expect(s.holidaysOff.length).toBe(0)
    expect(s.holidaysWorked.length).toBe(1)
    expect(calculate({ year: 2026, month: 12 }, [], []).holidaysOff.length).toBe(3)
  })
})

describe('documents', () => {
  const profile = { firstName: 'Jan', lastName: 'Kowalski', city: 'Szczecin', position: 'Elektryk', address: 'ul. Zielona 15/7\n70-123 Szczecin' }
  const logo = new Uint8Array(readFileSync('public/logo_bolt.png'))
  const fonts = {
    regular: new Uint8Array(readFileSync('public/fonts/DejaVuSans.ttf')),
    bold: new Uint8Array(readFileSync('public/fonts/DejaVuSans-Bold.ttf')),
    italic: new Uint8Array(readFileSync('public/fonts/DejaVuSans-Oblique.ttf')),
  }
  mkdirSync('e2e-out/unit', { recursive: true })

  it('report DOCX + PDF', async () => {
    const s = calculate(nov, [...specEntries(), absence(2026, 11, 30, 'SICK_LEAVE')], [
      { id: 99, epochDay: epochDay(2026, 11, 20), name: 'Premia', amountCents: 50000, description: 'za terminowość', category: 'BONUS', isDeduction: false },
    ])
    const doc = ReportBuilder.build(profile, DEFAULT_EMPLOYER, s, 'UNSPECIFIED', epochDay(2026, 12, 1))
    expect(ReportBuilder.fileBaseName(profile, s)).toBe('Raport_godzin_i_wynagrodzenia_Jan_Kowalski_Listopad_2026')
    const docx = writeDocx(doc, logo)
    writeFileSync('e2e-out/unit/raport.docx', docx)
    const z = await JSZip.loadAsync(docx)
    const xml = await z.file('word/document.xml')!.async('string')
    expect(xml).toContain('RAPORT GODZIN I WYNAGRODZENIA – LISTOPAD 2026')
    expect(xml).toContain('Pracownik: Jan Kowalski')
    expect(xml).toContain('ŁĄCZNA LICZBA GODZIN: 186 godz.')
    expect(xml).toContain('ŁĄCZNE WYNAGRODZENIE: 8\u00A0681,25 PLN')
    expect(xml).toContain('NIP: 5472239515')
    expect(xml).toContain('Praca w dni świąteczne: 11.11.2026 (Narodowe Święto Niepodległości)')
    expect(z.file('word/media/logo.png')).not.toBeNull()
    expect(await z.file('word/footer1.xml')!.async('string')).toContain('Razem tworzymy przyszłość')
    const pdf = new Uint8Array(writePdf(doc, fonts))
    writeFileSync('e2e-out/unit/raport.pdf', pdf)
    expect(new TextDecoder().decode(pdf.slice(0, 4))).toBe('%PDF')
  })

  it('leave request with signature + notice', async () => {
    // simple signature image: 1x1 PNG
    const png = 'data:image/png;base64,' + readFileSync('public/logo_bolt.png').toString('base64')
    const a = { type: 'PAID' as const, from: epochDay(2027, 1, 1), to: epochDay(2027, 1, 8), otherText: '', comment: '' }
    const doc = AbsenceBuilder.build(profile, DEFAULT_EMPLOYER, a, epochDay(2026, 12, 17), { dataUrl: png, width: 231, height: 400 })
    expect(AbsenceBuilder.fileBaseName(profile, a)).toBe('Wniosek_urlop_wypoczynkowy_Jan_Kowalski_01-01-2027')
    const docx = writeDocx(doc, logo)
    writeFileSync('e2e-out/unit/wniosek.docx', docx)
    const z = await JSZip.loadAsync(docx)
    const xml = await z.file('word/document.xml')!.async('string')
    expect(xml).toContain('WNIOSEK O URLOP')
    expect(xml).toContain('w terminie od 01.01.2027 r. do 08.01.2027 r. (łącznie 8 dni)')
    expect(xml).toContain('Szczecin, dnia 17.12.2026 r.')
    expect(xml).toContain('Dane pracownika:')
    expect(z.file('word/media/signature.png')).not.toBeNull()
    writeFileSync('e2e-out/unit/wniosek.pdf', new Uint8Array(writePdf(doc, fonts)))
    const n = writeDocx(noticeDoc(DEFAULT_EMPLOYER), logo)
    writeFileSync('e2e-out/unit/komunikat.docx', n)
    const nx = await (await JSZip.loadAsync(n)).file('word/document.xml')!.async('string')
    expect(nx).toContain('Urlop na żądanie (do 4 dni w roku kalendarzowym).')
    expect(nx).toContain('Zarząd GPT-ELEKTRO Sp. z o.o.')
    writeFileSync('e2e-out/unit/komunikat.pdf', new Uint8Array(writePdf(noticeDoc(DEFAULT_EMPLOYER), fonts)))
  })
})

describe('signature & backup', () => {
  it('cleans a synthetic photo (shadow + table edge + noise)', () => {
    const w = 400, h = 160
    const px = new Uint8ClampedArray(w * h * 4)
    let seed = 7
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 9) - 4
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = 235 - Math.floor((x * 90) / w)
      if (x < 30) v = 80
      v += rnd()
      const curve = Math.floor(h / 2 + 18 * Math.sin(x / 14))
      if (x >= 60 && x <= 340 && Math.abs(y - curve) <= 2) v = Math.floor(v * 0.25)
      const o = (y * w + x) * 4
      px[o] = px[o + 1] = px[o + 2] = Math.max(0, Math.min(255, v)); px[o + 3] = 255
    }
    const r = cleanSignature(px, w, h, 0.5)!
    expect(r).not.toBeNull()
    expect(r.width).toBeGreaterThanOrEqual(280); expect(r.width).toBeLessThanOrEqual(320)
    expect(r.height).toBeGreaterThanOrEqual(40); expect(r.height).toBeLessThanOrEqual(70)
  })
  it('backup round trip compatible with Android format', () => {
    const entries = specEntries()
    const json = toBackupJson({ profile: { firstName: 'Jan', lastName: 'K', city: 'Szczecin', position: '', address: '' }, employer: DEFAULT_EMPLOYER, rates: { ...DEFAULT_RATES, weekdayRate: 41 }, workplaces: ['A'], entries, extras: [], signature: null })
    const b = fromBackupJson(json)
    expect(b.entries.length).toBe(entries.length)
    expect(calculate(nov, b.entries, b.extras).totalCents).toBe(804100)
    expect(b.rates.weekdayRate).toBe(41)
    expect(() => fromBackupJson('{"a":1}')).toThrow()
  })
})
