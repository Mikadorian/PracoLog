// Data model – identical to the Android app (and its JSON backups).
export type EntryKind = 'WORK' | 'ABSENCE'
export type DayType = 'WEEKDAY' | 'SATURDAY' | 'OTHER'
export type AbsenceType = 'PAID_LEAVE' | 'SICK_LEAVE' | 'UNPAID_LEAVE'
export type ExtraCategory = 'BONUS' | 'ALLOWANCE' | 'REIMBURSEMENT' | 'OTHER'
export type AmountsKind = 'UNSPECIFIED' | 'GROSS' | 'NET'

export const DAY_TYPES: DayType[] = ['WEEKDAY', 'SATURDAY', 'OTHER']
export const ABSENCE_TYPES: AbsenceType[] = ['PAID_LEAVE', 'SICK_LEAVE', 'UNPAID_LEAVE']
export const EXTRA_CATEGORIES: ExtraCategory[] = ['BONUS', 'ALLOWANCE', 'REIMBURSEMENT', 'OTHER']

export interface WorkEntry {
  id: number
  epochDay: number
  kind: EntryKind
  workplace: string
  dayType: DayType
  absenceType: AbsenceType | null
  hours: number
  rate: number
  amountCents: number
  note: string
  createdAt: number
}

export interface ExtraItem {
  id: number
  epochDay: number
  name: string
  amountCents: number
  description: string
  category: ExtraCategory
  isDeduction: boolean
}

export interface Profile {
  firstName: string
  lastName: string
  city: string
  position: string
  address: string
}

export interface EmployerData {
  fullName: string
  shortName: string
  nip: string
  regon: string
  krs: string
  street: string
  postalCode: string
  city: string
  country: string
  voivodeship: string
  county: string
  commune: string
  legalForm: string
  shareCapital: string
  email: string
  slogan: string
}

export interface RateSettings {
  weekdayRate: number
  saturdayRate: number
  otherRate: number
  paidLeavePerDay: number
  sickPercent: number
  sickBase: number
  amountsKind: AmountsKind
}

export interface SignatureImage {
  /** PNG as data URL */
  dataUrl: string
  width: number
  height: number
}

export const DEFAULT_EMPLOYER: EmployerData = {
  fullName: 'GPT-ELEKTRO SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ',
  shortName: 'GPT-ELEKTRO Sp. z o.o.',
  nip: '5472239515',
  regon: '526000910',
  krs: '0001049372',
  street: 'ul. prof. dr. Mieczysława Michałowicza 12',
  postalCode: '43-300',
  city: 'Bielsko-Biała',
  country: 'Polska',
  voivodeship: 'śląskie',
  county: 'Bielsko-Biała',
  commune: 'Bielsko-Biała',
  legalForm: 'Spółka z ograniczoną odpowiedzialnością',
  shareCapital: '5 000,00 zł',
  email: 'biuro@gpt-elektro.pl',
  slogan: 'Razem tworzymy przyszłość',
}

export const DEFAULT_RATES: RateSettings = {
  weekdayRate: 0,
  saturdayRate: 0,
  otherRate: 0,
  paidLeavePerDay: 165,
  sickPercent: 85,
  sickBase: 165,
  amountsKind: 'UNSPECIFIED',
}

export const EMPTY_PROFILE: Profile = { firstName: '', lastName: '', city: '', position: '', address: '' }

export const fullName = (p: Profile) => [p.firstName.trim(), p.lastName.trim()].filter(Boolean).join(' ')
export const profileComplete = (p: Profile) => p.firstName.trim() !== '' && p.lastName.trim() !== ''
export const postalCity = (e: EmployerData) => `${e.postalCode} ${e.city}`.trim()
