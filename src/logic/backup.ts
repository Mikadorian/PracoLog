import type { EmployerData, ExtraItem, Profile, RateSettings, SignatureImage, WorkEntry } from './model'
import { DEFAULT_EMPLOYER, DEFAULT_RATES, EMPTY_PROFILE, ABSENCE_TYPES, DAY_TYPES, EXTRA_CATEGORIES } from './model'

/** JSON backup – same format as the Android app ("PracoLog-backup", version 1). */
export interface BackupContent {
  profile: Profile
  employer: EmployerData
  rates: RateSettings
  workplaces: string[]
  entries: WorkEntry[]
  extras: ExtraItem[]
  signature: SignatureImage | null
}

export function toBackupJson(c: BackupContent): string {
  const root: Record<string, unknown> = {
    format: 'PracoLog-backup', version: 1, exportedAt: Date.now(),
    profile: { ...c.profile }, employer: { ...c.employer }, settings: { ...c.rates },
    workplaces: c.workplaces,
    entries: c.entries.map((e) => ({ epochDay: e.epochDay, kind: e.kind, workplace: e.workplace, dayType: e.dayType, absenceType: e.absenceType, hours: e.hours, rate: e.rate, amountCents: e.amountCents, note: e.note, createdAt: e.createdAt })),
    extras: c.extras.map((x) => ({ epochDay: x.epochDay, name: x.name, amountCents: x.amountCents, description: x.description, category: x.category, isDeduction: x.isDeduction })),
  }
  if (c.signature) root.signature = { png: c.signature.dataUrl.slice(c.signature.dataUrl.indexOf(',') + 1), width: c.signature.width, height: c.signature.height }
  return JSON.stringify(root, null, 2)
}

const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d)
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d)

export function fromBackupJson(text: string): BackupContent {
  let root: any
  try { root = JSON.parse(text) } catch { throw new Error('Not JSON') }
  if (!root || root.format !== 'PracoLog-backup') throw new Error('Not a PracoLog backup')
  const p = root.profile ?? {}, s = root.settings ?? {}, em = root.employer ?? {}
  const employer = { ...DEFAULT_EMPLOYER }
  for (const k of Object.keys(DEFAULT_EMPLOYER) as (keyof EmployerData)[]) {
    const v = str(em[k]).trim(); if (v) employer[k] = v
  }
  let id = 1
  return {
    profile: { ...EMPTY_PROFILE, firstName: str(p.firstName), lastName: str(p.lastName), city: str(p.city), position: str(p.position), address: str(p.address) },
    employer,
    rates: {
      weekdayRate: num(s.weekdayRate, DEFAULT_RATES.weekdayRate), saturdayRate: num(s.saturdayRate, DEFAULT_RATES.saturdayRate),
      otherRate: num(s.otherRate, DEFAULT_RATES.otherRate), paidLeavePerDay: num(s.paidLeavePerDay, DEFAULT_RATES.paidLeavePerDay),
      sickPercent: num(s.sickPercent, DEFAULT_RATES.sickPercent), sickBase: num(s.sickBase, DEFAULT_RATES.sickBase),
      amountsKind: oneOf(s.amountsKind, ['UNSPECIFIED', 'GROSS', 'NET'] as const, 'UNSPECIFIED'),
    },
    workplaces: Array.isArray(root.workplaces) ? root.workplaces.filter((w: unknown) => typeof w === 'string') : [],
    entries: (Array.isArray(root.entries) ? root.entries : []).map((o: any) => ({
      id: id++, epochDay: num(o.epochDay), kind: o.kind === 'ABSENCE' ? 'ABSENCE' : 'WORK', workplace: str(o.workplace),
      dayType: oneOf(o.dayType, DAY_TYPES, 'WEEKDAY'), absenceType: o.absenceType ? oneOf(o.absenceType, ABSENCE_TYPES, 'PAID_LEAVE') : null,
      hours: num(o.hours), rate: num(o.rate), amountCents: Math.round(num(o.amountCents)), note: str(o.note), createdAt: num(o.createdAt, Date.now()),
    })),
    extras: (Array.isArray(root.extras) ? root.extras : []).map((o: any) => ({
      id: id++, epochDay: num(o.epochDay), name: str(o.name), amountCents: Math.round(num(o.amountCents)), description: str(o.description),
      category: oneOf(o.category, EXTRA_CATEGORIES, 'OTHER'), isDeduction: !!o.isDeduction,
    })),
    signature: root.signature?.png ? { dataUrl: 'data:image/png;base64,' + root.signature.png, width: num(root.signature.width, 300), height: num(root.signature.height, 100) } : null,
  }
}
