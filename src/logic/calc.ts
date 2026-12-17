import type { AbsenceType, DayType, ExtraItem, WorkEntry } from './model'
import { DAY_TYPES, ABSENCE_TYPES } from './model'
import { holidaysInMonth, isSunday, type Holiday } from './holidays'
import { ymKey, ymOf, type YM } from './dates'

export interface RateLine { dayType: DayType; rate: number; hours: number; amountCents: number; days: number }
export interface WorkplaceGroup { workplace: string; lines: RateLine[]; hours: number; amountCents: number }
export interface AbsenceLine { type: AbsenceType; perDayCents: number; days: number; amountCents: number }

export interface MonthSummary {
  month: YM
  entries: WorkEntry[]
  workplaces: WorkplaceGroup[]
  byDayType: RateLine[]
  totalHours: number
  workDays: number
  saturdays: number
  otherDays: number
  weekdayCents: number
  saturdayCents: number
  otherCents: number
  absences: AbsenceLine[]
  paidLeaveDays: number
  sickDays: number
  unpaidDays: number
  paidLeaveCents: number
  sickCents: number
  extras: ExtraItem[]
  extrasAddCents: number
  extrasDeductCents: number
  holidays: Holiday[]
  holidaysOff: Holiday[]
  holidaysWorked: Holiday[]
  workCents: number
  absenceCents: number
  extrasNetCents: number
  totalCents: number
  isEmpty: boolean
}

/** Sum of hours with 4-decimal precision (avoids 0.1 + 0.2 issues). */
const sumHours = (l: WorkEntry[]) => Math.round(l.reduce((a, e) => a + Math.round(e.hours * 10000), 0)) / 10000
const sum = <T>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0)
const distinctDays = (l: WorkEntry[]) => new Set(l.map((e) => e.epochDay)).size

function rateLines(work: WorkEntry[]): RateLine[] {
  const groups = new Map<string, WorkEntry[]>()
  for (const e of work) {
    const k = `${e.dayType}|${Math.round(e.rate * 10000)}`
    const g = groups.get(k)
    if (g) g.push(e); else groups.set(k, [e])
  }
  return [...groups.values()]
    .map((l) => ({ dayType: l[0].dayType, rate: l[0].rate, hours: sumHours(l), amountCents: sum(l, (e) => e.amountCents), days: distinctDays(l) }))
    .sort((a, b) => DAY_TYPES.indexOf(a.dayType) - DAY_TYPES.indexOf(b.dayType) || a.rate - b.rate)
}

export function calculate(month: YM, entries: WorkEntry[], extras: ExtraItem[]): MonthSummary {
  const sorted = [...entries].sort((a, b) => a.epochDay - b.epochDay || a.id - b.id)
  const work = sorted.filter((e) => e.kind === 'WORK')
  const absence = sorted.filter((e) => e.kind === 'ABSENCE')

  const wpMap = new Map<string, WorkEntry[]>()
  for (const e of work) {
    const name = e.workplace.trim() || '—'
    const g = wpMap.get(name)
    if (g) g.push(e); else wpMap.set(name, [e])
  }
  const workplaces = [...wpMap.entries()].map(([workplace, l]) => ({
    workplace, lines: rateLines(l), hours: sumHours(l), amountCents: sum(l, (e) => e.amountCents),
  }))
  const byDayType = rateLines(work)
  const ofType = (t: DayType) => work.filter((e) => e.dayType === t)

  const absMap = new Map<string, WorkEntry[]>()
  for (const e of absence) {
    if (!e.absenceType) continue
    const k = `${e.absenceType}|${e.amountCents}`
    const g = absMap.get(k)
    if (g) g.push(e); else absMap.set(k, [e])
  }
  const absences = [...absMap.values()]
    .map((l) => ({ type: l[0].absenceType!, perDayCents: l[0].amountCents, days: distinctDays(l), amountCents: sum(l, (e) => e.amountCents) }))
    .sort((a, b) => ABSENCE_TYPES.indexOf(a.type) - ABSENCE_TYPES.indexOf(b.type) || a.perDayCents - b.perDayCents)
  const absOf = (t: AbsenceType) => absence.filter((e) => e.absenceType === t)

  const used = new Set(sorted.map((e) => e.epochDay))
  const workSet = new Set(work.map((e) => e.epochDay))
  const holidays = holidaysInMonth(month)
  const holidaysOff = holidays.filter((h) => !isSunday(h.epochDay) && !used.has(h.epochDay))
  const holidaysWorked = holidays.filter((h) => workSet.has(h.epochDay))

  const sortedExtras = [...extras].sort((a, b) => a.epochDay - b.epochDay || a.id - b.id)
  const extrasAddCents = sum(sortedExtras.filter((x) => !x.isDeduction), (x) => x.amountCents)
  const extrasDeductCents = sum(sortedExtras.filter((x) => x.isDeduction), (x) => x.amountCents)

  const weekdayCents = sum(ofType('WEEKDAY'), (e) => e.amountCents)
  const saturdayCents = sum(ofType('SATURDAY'), (e) => e.amountCents)
  const otherCents = sum(ofType('OTHER'), (e) => e.amountCents)
  const paidLeaveCents = sum(absOf('PAID_LEAVE'), (e) => e.amountCents)
  const sickCents = sum(absOf('SICK_LEAVE'), (e) => e.amountCents)
  const workCents = weekdayCents + saturdayCents + otherCents
  const absenceCents = paidLeaveCents + sickCents
  const extrasNetCents = extrasAddCents - extrasDeductCents

  return {
    month, entries: sorted, workplaces, byDayType,
    totalHours: sumHours(work),
    workDays: distinctDays(ofType('WEEKDAY')),
    saturdays: distinctDays(ofType('SATURDAY')),
    otherDays: distinctDays(ofType('OTHER')),
    weekdayCents, saturdayCents, otherCents,
    absences,
    paidLeaveDays: distinctDays(absOf('PAID_LEAVE')),
    sickDays: distinctDays(absOf('SICK_LEAVE')),
    unpaidDays: distinctDays(absOf('UNPAID_LEAVE')),
    paidLeaveCents, sickCents,
    extras: sortedExtras, extrasAddCents, extrasDeductCents,
    holidays, holidaysOff, holidaysWorked,
    workCents, absenceCents, extrasNetCents,
    totalCents: workCents + absenceCents + extrasNetCents,
    isEmpty: sorted.length === 0 && sortedExtras.length === 0,
  }
}

export function hoursOf(s: MonthSummary, t: DayType): number {
  return Math.round(s.byDayType.filter((l) => l.dayType === t).reduce((a, l) => a + Math.round(l.hours * 10000), 0)) / 10000
}

/** Summaries of all months with data, newest first. */
export function history(entries: WorkEntry[], extras: ExtraItem[]): MonthSummary[] {
  const keys = new Map<number, YM>()
  for (const e of entries) { const ym = ymOf(e.epochDay); keys.set(ymKey(ym), ym) }
  for (const x of extras) { const ym = ymOf(x.epochDay); keys.set(ymKey(ym), ym) }
  return [...keys.entries()].sort((a, b) => b[0] - a[0]).map(([k, ym]) =>
    calculate(ym, entries.filter((e) => ymKey(ymOf(e.epochDay)) === k), extras.filter((x) => ymKey(ymOf(x.epochDay)) === k)))
}
