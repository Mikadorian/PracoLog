import { epochDay, fromEpoch, type YM } from './dates'

/** Polish public holidays (ustawa o dniach wolnych od pracy), names in Polish. */
export interface Holiday { epochDay: number; name: string }

export function easter(year: number): number {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return epochDay(year, month, day)
}

const cache = new Map<number, Holiday[]>()

export function holidaysOfYear(year: number): Holiday[] {
  const c = cache.get(year)
  if (c) return c
  const e = easter(year)
  const list: Holiday[] = [
    { epochDay: epochDay(year, 1, 1), name: 'Nowy Rok' },
    ...(year >= 2011 ? [{ epochDay: epochDay(year, 1, 6), name: 'Święto Trzech Króli' }] : []),
    { epochDay: e, name: 'Wielkanoc' },
    { epochDay: e + 1, name: 'Poniedziałek Wielkanocny' },
    { epochDay: epochDay(year, 5, 1), name: 'Święto Pracy' },
    { epochDay: epochDay(year, 5, 3), name: 'Święto Konstytucji 3 Maja' },
    { epochDay: e + 49, name: 'Zielone Świątki' },
    { epochDay: e + 60, name: 'Boże Ciało' },
    { epochDay: epochDay(year, 8, 15), name: 'Wniebowzięcie NMP' },
    { epochDay: epochDay(year, 11, 1), name: 'Wszystkich Świętych' },
    { epochDay: epochDay(year, 11, 11), name: 'Narodowe Święto Niepodległości' },
    ...(year >= 2025 ? [{ epochDay: epochDay(year, 12, 24), name: 'Wigilia Bożego Narodzenia' }] : []),
    { epochDay: epochDay(year, 12, 25), name: 'Boże Narodzenie' },
    { epochDay: epochDay(year, 12, 26), name: 'Drugi dzień Bożego Narodzenia' },
  ].sort((a, b) => a.epochDay - b.epochDay)
  cache.set(year, list)
  return list
}

export const holidaysInMonth = (ym: YM) =>
  holidaysOfYear(ym.year).filter((h) => fromEpoch(h.epochDay).m === ym.month)

export const holidayOf = (e: number) => holidaysOfYear(fromEpoch(e).y).find((h) => h.epochDay === e) ?? null

export const isSunday = (e: number) => fromEpoch(e).dow === 7
