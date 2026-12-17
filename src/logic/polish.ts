import type { AbsenceType, AmountsKind, DayType, ExtraCategory } from './model'
import { fromEpoch, type YM } from './dates'

/** Polish texts for generated documents (always Polish). */
export const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień']
export const PolishText = {
  monthName: (m: number) => MONTHS[m - 1],
  monthYear: (ym: YM) => `${MONTHS[ym.month - 1]} ${ym.year}`,
  monthYearUpper: (ym: YM) => `${MONTHS[ym.month - 1]} ${ym.year}`.toLocaleUpperCase('pl'),
  weekdayShort: (e: number) => ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'][fromEpoch(e).dow - 1],
  dayTypePlural: (t: DayType) => ({ WEEKDAY: 'Dni robocze', SATURDAY: 'Soboty', OTHER: 'Inne dni pracy' })[t],
  dayTypeSingular: (t: DayType) => ({ WEEKDAY: 'Dzień roboczy', SATURDAY: 'Sobota', OTHER: 'Inny dzień pracy' })[t],
  absence: (t: AbsenceType) => ({ PAID_LEAVE: 'Urlop płatny', SICK_LEAVE: 'Zwolnienie lekarskie (L4)', UNPAID_LEAVE: 'Urlop bezpłatny' })[t],
  absencePlural: (t: AbsenceType) => ({ PAID_LEAVE: 'Urlopy płatne', SICK_LEAVE: 'Zwolnienia L4', UNPAID_LEAVE: 'Urlopy bezpłatne' })[t],
  category: (c: ExtraCategory) => ({ BONUS: 'Premia', ALLOWANCE: 'Dodatek', REIMBURSEMENT: 'Zwrot kosztów', OTHER: 'Inne wynagrodzenie' })[c],
  amountsKindNote: (k: AmountsKind) => ({
    GROSS: 'kwota brutto obliczona na podstawie wpisanych godzin i stawek',
    NET: 'kwota netto obliczona na podstawie wpisanych godzin i stawek',
    UNSPECIFIED: 'kwota szacunkowa obliczona na podstawie wpisanych godzin i stawek',
  })[k],
  days: (n: number) => (n === 1 ? '1 dzień' : `${n} dni`),
  fileSafe: (t: string) => t.trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, ''),
}
