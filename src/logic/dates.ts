/** Dates as epoch days (UTC) like java.time LocalDate.toEpochDay(). */
export const DAY_MS = 86400000

export interface YM { year: number; month: number } // month 1..12

export function epochDay(y: number, m: number, d: number): number {
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS)
}
export function fromEpoch(e: number): { y: number; m: number; d: number; dow: number } {
  const dt = new Date(e * DAY_MS)
  // dow: 1 = Monday … 7 = Sunday
  const js = dt.getUTCDay()
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), dow: js === 0 ? 7 : js }
}
export function todayEpoch(): number {
  const n = new Date()
  return epochDay(n.getFullYear(), n.getMonth() + 1, n.getDate())
}
export function currentYM(): YM {
  const n = new Date()
  return { year: n.getFullYear(), month: n.getMonth() + 1 }
}
export const daysInMonth = (ym: YM) => new Date(Date.UTC(ym.year, ym.month, 0)).getUTCDate()
export const firstDay = (ym: YM) => epochDay(ym.year, ym.month, 1)
export const lastDay = (ym: YM) => epochDay(ym.year, ym.month, daysInMonth(ym))
export const ymOf = (e: number): YM => { const f = fromEpoch(e); return { year: f.y, month: f.m } }
export const ymKey = (ym: YM) => ym.year * 100 + ym.month
export const ymEq = (a: YM, b: YM) => a.year === b.year && a.month === b.month
export function addMonths(ym: YM, n: number): YM {
  const t = ym.year * 12 + (ym.month - 1) + n
  return { year: Math.floor(t / 12), month: (t % 12) + 1 }
}
export const pad2 = (n: number) => n.toString().padStart(2, '0')
export function fmtDate(e: number): string {
  const f = fromEpoch(e)
  return `${pad2(f.d)}.${pad2(f.m)}.${f.y}`
}
export function isoOf(e: number): string {
  const f = fromEpoch(e)
  return `${f.y}-${pad2(f.m)}-${pad2(f.d)}`
}
export function fromIso(s: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  return m ? epochDay(+m[1], +m[2], +m[3]) : null
}
