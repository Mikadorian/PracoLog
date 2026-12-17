import type { AbsenceType, DayType, RateSettings } from './model'

/** Decimal helpers on integers to avoid floating point errors (all money in grosze). */
function toScaled(v: number, scale: number): bigint {
  // round half up at given decimal scale using string conversion
  const s = Math.abs(v).toFixed(scale + 2)
  const [i, f = ''] = s.split('.')
  let n = BigInt(i + f.slice(0, scale).padEnd(scale, '0'))
  if (Number(f.charAt(scale) || '0') >= 5) n += 1n
  return v < 0 ? -n : n
}

export const Money = {
  toCents(pln: number): number {
    return Number(toScaled(pln, 2))
  },
  /** hours × rate rounded to grosze (half up). */
  workCents(hours: number, rate: number): number {
    const h = toScaled(hours, 4) // 1e-4 h
    const r = toScaled(rate, 4) // 1e-4 zł
    const prod = h * r // 1e-8 zł
    const cents = (prod + 500000n) / 1000000n // to 1e-2 zł, half up (positive values)
    return Number(cents)
  },
  /** percent % of base (PLN) in grosze: 85% of 165 = 14025 */
  percentCents(base: number, percent: number): number {
    const b = toScaled(base, 4)
    const p = toScaled(percent, 4)
    // b, p in 1e-4 units → product in 1e-8 "zł·%"; zł × % / 100 = grosze × 1, so divide by 1e8
    return Number((b * p + 50000000n) / 100000000n)
  },
  formatNumber(cents: number): string {
    const neg = cents < 0
    const abs = Math.abs(Math.round(cents))
    const whole = Math.floor(abs / 100).toString()
    const frac = (abs % 100).toString().padStart(2, '0')
    let grouped = ''
    for (let i = 0; i < whole.length; i++) {
      if (i > 0 && (whole.length - i) % 3 === 0) grouped += '\u00A0'
      grouped += whole[i]
    }
    return (neg ? '−' : '') + grouped + ',' + frac
  },
  format(cents: number, currency = 'zł'): string {
    return `${Money.formatNumber(cents)}\u00A0${currency}`
  },
  formatRate(rate: number): string {
    return Money.format(Money.toCents(rate))
  },
  formatHours(hours: number): string {
    const r = Math.round(hours * 100) / 100
    let s = r.toFixed(2).replace(/\.?0+$/, '')
    if (s === '' || s === '-0') s = '0'
    return s.replace('.', ',')
  },
  parse(input: string): number | null {
    const c = input.trim().replace(/[\u00A0 ]/g, '').replace(',', '.')
    if (c === '') return null
    if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(c)) return null
    const n = Number(c)
    return Number.isFinite(n) ? n : null
  },
  toInput(v: number): string {
    return v === 0 ? '' : Money.formatHours(v)
  },
}

export const Rates = {
  paidLeaveCents: (r: RateSettings) => Money.toCents(r.paidLeavePerDay),
  sickPerDayCents: (r: RateSettings) => Money.percentCents(r.sickBase, r.sickPercent),
  defaultRate(r: RateSettings, t: DayType): number {
    return t === 'WEEKDAY' ? r.weekdayRate : t === 'SATURDAY' ? r.saturdayRate : r.otherRate
  },
  absenceCents(r: RateSettings, t: AbsenceType): number {
    return t === 'PAID_LEAVE' ? Rates.paidLeaveCents(r) : t === 'SICK_LEAVE' ? Rates.sickPerDayCents(r) : 0
  },
}
