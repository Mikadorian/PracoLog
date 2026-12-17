import { update, getData, newId, flush } from './app'
import type { EmployerData, ExtraItem, Profile, RateSettings, SignatureImage, WorkEntry, DayType } from '../logic/model'
import { DEFAULT_EMPLOYER } from '../logic/model'
import { Rates } from '../logic/money'
import { calculate } from '../logic/calc'
import { firstDay, lastDay, fromEpoch, type YM } from '../logic/dates'
import { AbsenceBuilder, ReportBuilder, noticeDoc, NOTICE_FILE, type AbsenceParams } from '../logic/builders'
import type { DocModel } from '../logic/docmodel'
import { writeDocx } from '../logic/docx'
import { fromBackupJson, toBackupJson } from '../logic/backup'
import { docDelete, docPut, docsAll, type StoredDoc } from './db'

// ---------- entries
export function entriesOf(ym: YM): WorkEntry[] {
  const a = firstDay(ym), b = lastDay(ym)
  return getData().entries.filter((e) => e.epochDay >= a && e.epochDay <= b)
}
export function extrasOf(ym: YM): ExtraItem[] {
  const a = firstDay(ym), b = lastDay(ym)
  return getData().extras.filter((e) => e.epochDay >= a && e.epochDay <= b)
}
export const summaryOf = (ym: YM) => calculate(ym, entriesOf(ym), extrasOf(ym))

function addWorkplaceSilently(name: string) {
  const n = name.trim()
  if (!n) return
  update((d) => (d.workplaces.some((w) => w.toLowerCase() === n.toLowerCase()) ? d : { ...d, workplaces: [...d.workplaces, n] }))
}

export function saveEntry(e: WorkEntry, rangeEnd: number | null = null, skipWeekends = false) {
  if (e.kind === 'WORK') addWorkplaceSilently(e.workplace)
  if (e.id === 0 && e.kind === 'ABSENCE' && rangeEnd != null && rangeEnd > e.epochDay) {
    const list: WorkEntry[] = []
    for (let d = e.epochDay; d <= rangeEnd; d++) {
      if (skipWeekends && fromEpoch(d).dow >= 6) continue
      list.push({ ...e, id: newId(), epochDay: d, createdAt: Date.now() })
    }
    update((d) => ({ ...d, entries: [...d.entries, ...list] }))
    return
  }
  if (e.id === 0) {
    const n = { ...e, id: newId(), createdAt: Date.now() }
    update((d) => ({ ...d, entries: [...d.entries, n] }))
  } else {
    update((d) => ({ ...d, entries: d.entries.map((x) => (x.id === e.id ? e : x)) }))
  }
}
export const deleteEntry = (id: number) => update((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== id) }))

/** Last rate used at this workplace, then default from settings, then last rate of the day type. */
export function suggestRate(workplace: string, type: DayType): number {
  const d = getData()
  const sorted = [...d.entries].filter((e) => e.kind === 'WORK' && e.dayType === type).sort((a, b) => b.epochDay - a.epochDay || b.id - a.id)
  const at = sorted.find((e) => e.workplace.trim() === workplace.trim())
  if (at) return at.rate
  const def = Rates.defaultRate(d.rates, type)
  if (def > 0) return def
  return sorted[0]?.rate ?? 0
}

// ---------- extras
export function saveExtra(x: ExtraItem) {
  if (x.id === 0) { const n = { ...x, id: newId() }; update((d) => ({ ...d, extras: [...d.extras, n] })) }
  else update((d) => ({ ...d, extras: d.extras.map((e) => (e.id === x.id ? x : e)) }))
}
export const deleteExtra = (id: number) => update((d) => ({ ...d, extras: d.extras.filter((x) => x.id !== id) }))

// ---------- workplaces
export function addWorkplace(name: string): boolean {
  const n = name.trim()
  if (!n || getData().workplaces.some((w) => w.toLowerCase() === n.toLowerCase())) return false
  update((d) => ({ ...d, workplaces: [...d.workplaces, n] }))
  return true
}
export function renameWorkplace(old: string, name: string): boolean {
  const n = name.trim()
  if (!n || getData().workplaces.some((w) => w !== old && w.toLowerCase() === n.toLowerCase())) return false
  update((d) => ({
    ...d,
    workplaces: d.workplaces.map((w) => (w === old ? n : w)),
    entries: d.entries.map((e) => (e.workplace === old ? { ...e, workplace: n } : e)),
  }))
  return true
}
export const deleteWorkplace = (name: string) => update((d) => ({ ...d, workplaces: d.workplaces.filter((w) => w !== name) }))

// ---------- settings
export const saveProfile = (p: Profile) => update((d) => ({ ...d, profile: { ...p, firstName: p.firstName.trim(), lastName: p.lastName.trim(), city: p.city.trim(), position: p.position.trim(), address: p.address.trim() } }))
export const saveRates = (r: RateSettings) => update((d) => ({ ...d, rates: r }))
export function saveEmployer(e: EmployerData) {
  const fixed = { ...e }
  for (const k of Object.keys(DEFAULT_EMPLOYER) as (keyof EmployerData)[]) fixed[k] = e[k].trim() || DEFAULT_EMPLOYER[k]
  update((d) => ({ ...d, employer: fixed }))
}
export const resetEmployer = () => update((d) => ({ ...d, employer: { ...DEFAULT_EMPLOYER } }))
export const saveSignature = (s: SignatureImage) => update((d) => ({ ...d, signature: s, signatureEnabled: true }))
export const clearSignature = () => update((d) => ({ ...d, signature: null }))
export const setSignatureEnabled = (v: boolean) => update((d) => ({ ...d, signatureEnabled: v }))
const docSignature = () => { const d = getData(); return d.signatureEnabled ? d.signature : null }

// ---------- documents
export const MIME = { DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', PDF: 'application/pdf' }
let logoCache: Uint8Array | null = null
async function logo() {
  if (!logoCache) logoCache = new Uint8Array(await (await fetch('./logo_bolt.png')).arrayBuffer())
  return logoCache
}
let fontsCache: { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array } | null = null
async function fonts() {
  if (!fontsCache) {
    const get = async (f: string) => new Uint8Array(await (await fetch(`./fonts/${f}`)).arrayBuffer())
    fontsCache = { regular: await get('DejaVuSans.ttf'), bold: await get('DejaVuSans-Bold.ttf'), italic: await get('DejaVuSans-Oblique.ttf') }
  }
  return fontsCache
}

export const reportModel = (ym: YM): DocModel => {
  const d = getData()
  return ReportBuilder.build(d.profile, d.employer, summaryOf(ym), d.rates.amountsKind, undefined, docSignature())
}
export const noticeModel = () => noticeDoc(getData().employer)
export const absenceModel = (a: AbsenceParams) => { const d = getData(); return AbsenceBuilder.build(d.profile, d.employer, a, undefined, docSignature()) }

async function render(model: DocModel, format: 'DOCX' | 'PDF'): Promise<Blob> {
  if (format === 'DOCX') return new Blob([writeDocx(model, await logo()) as BlobPart], { type: MIME.DOCX })
  const { writePdf } = await import('../logic/pdf')
  return new Blob([writePdf(model, await fonts())], { type: MIME.PDF })
}

async function store(model: DocModel, base: string, format: 'DOCX' | 'PDF', docType: StoredDoc['docType'], ym: YM, title: string, params = ''): Promise<StoredDoc> {
  const blob = await render(model, format)
  const fileName = `${base}.${format.toLowerCase()}`
  const doc: StoredDoc = { id: fileName, title, fileName, format, docType, year: ym.year, month: ym.month, params, createdAt: Date.now(), blob }
  await docPut(doc)
  await flush()
  return doc
}

export async function generateReport(ym: YM, format: 'DOCX' | 'PDF') {
  const d = getData()
  const model = reportModel(ym)
  return store(model, ReportBuilder.fileBaseName(d.profile, summaryOf(ym)), format, 'REPORT', ym, model.title)
}
export async function generateNotice(format: 'DOCX' | 'PDF') {
  const model = noticeModel()
  const n = new Date()
  return store(model, NOTICE_FILE, format, 'NOTICE', { year: n.getFullYear(), month: n.getMonth() + 1 }, model.title)
}
export async function generateAbsence(a: AbsenceParams, format: 'DOCX' | 'PDF') {
  const d = getData()
  const model = absenceModel(a)
  const f = fromEpoch(a.from)
  const dd = `${String(f.d).padStart(2, '0')}.${String(f.m).padStart(2, '0')}.${f.y}`
  return store(model, AbsenceBuilder.fileBaseName(d.profile, a), format, 'ABSENCE', { year: f.y, month: f.m }, `${model.title} – ${dd}`, JSON.stringify(a))
}
export async function regenerate(doc: StoredDoc) {
  if (doc.docType === 'REPORT') return generateReport({ year: doc.year, month: doc.month }, doc.format)
  if (doc.docType === 'ABSENCE') return generateAbsence(JSON.parse(doc.params), doc.format)
  return generateNotice(doc.format)
}
export const listDocs = async () => (await docsAll()).sort((a, b) => b.createdAt - a.createdAt)
export const removeDoc = (id: string) => docDelete(id)

// ---------- file actions (iPhone: share sheet = Mail, Files, WhatsApp, AirDrop…)
export function fileOf(doc: { fileName: string; blob: Blob }) {
  return new File([doc.blob], doc.fileName, { type: doc.blob.type })
}
export async function shareFile(doc: { fileName: string; blob: Blob; title?: string }, text?: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = fileOf(doc)
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: doc.title ?? doc.fileName, text }); return 'shared' }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled' }
  }
  downloadFile(doc)
  return 'downloaded'
}
export function downloadFile(doc: { fileName: string; blob: Blob }) {
  const url = URL.createObjectURL(doc.blob)
  const a = document.createElement('a')
  a.href = url; a.download = doc.fileName
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function openFile(doc: { fileName: string; blob: Blob }) {
  const url = URL.createObjectURL(doc.blob)
  const w = window.open(url, '_blank')
  if (!w) downloadFile(doc)
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
export function emailFile(doc: StoredDoc) {
  const to = doc.docType === 'ABSENCE' ? getData().employer.email : ''
  return shareFile(doc, to ? `Do: ${to}\n${doc.title}` : doc.title)
}

// ---------- backup
export function exportBackup() {
  const d = getData()
  const json = toBackupJson({ profile: d.profile, employer: d.employer, rates: d.rates, workplaces: d.workplaces, entries: d.entries, extras: d.extras, signature: d.signature })
  const n = new Date()
  const name = `PracoLog_kopia_${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}.json`
  return shareFile({ fileName: name, blob: new Blob([json], { type: 'application/json' }), title: name })
}
export async function importBackup(text: string): Promise<number> {
  const c = fromBackupJson(text)
  let id = getData().nextId
  const entries = c.entries.map((e) => ({ ...e, id: id++ }))
  const extras = c.extras.map((x) => ({ ...x, id: id++ }))
  update((d) => ({ ...d, profile: c.profile, employer: c.employer, rates: c.rates, workplaces: c.workplaces, entries, extras, signature: c.signature ?? d.signature, nextId: id }))
  await flush()
  return entries.length
}
