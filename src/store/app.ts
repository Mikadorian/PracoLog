import { useEffect, useState } from 'preact/hooks'
import type { EmployerData, ExtraItem, Profile, RateSettings, SignatureImage, WorkEntry } from '../logic/model'
import { DEFAULT_EMPLOYER, DEFAULT_RATES, EMPTY_PROFILE } from '../logic/model'
import { kvGet, kvSet } from './db'
import type { Lang } from '../i18n'

export interface AppData {
  profile: Profile
  employer: EmployerData
  rates: RateSettings
  workplaces: string[]
  entries: WorkEntry[]
  extras: ExtraItem[]
  signature: SignatureImage | null
  signatureEnabled: boolean
  lang: Lang
  nextId: number
  installHintShown: boolean
}

export const initialData = (): AppData => ({
  profile: { ...EMPTY_PROFILE },
  employer: { ...DEFAULT_EMPLOYER },
  rates: { ...DEFAULT_RATES },
  workplaces: ['LemonTree', 'Orlen Port', 'PUM Szczecin'],
  entries: [],
  extras: [],
  signature: null,
  signatureEnabled: true,
  lang: 'pl',
  nextId: 1,
  installHintShown: false,
})

let data: AppData = initialData()
const listeners = new Set<() => void>()
let saveTimer: number | undefined
let savePromise: Promise<unknown> = Promise.resolve()

export async function loadData() {
  const stored = await kvGet<AppData>('data')
  if (stored) {
    const base = initialData()
    data = { ...base, ...stored, profile: { ...base.profile, ...stored.profile }, employer: { ...base.employer, ...stored.employer }, rates: { ...base.rates, ...stored.rates } }
  }
  return data
}

export const getData = () => data

/** Immutable update + persist (debounced). */
export function update(fn: (d: AppData) => AppData) {
  data = fn(data)
  listeners.forEach((l) => l())
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => { savePromise = kvSet('data', data) }, 150)
}
export async function flush() {
  clearTimeout(saveTimer)
  savePromise = kvSet('data', data)
  await savePromise
}
export function newId(): number {
  const id = data.nextId
  data = { ...data, nextId: id + 1 }
  return id
}

export function useData(): AppData {
  const [, set] = useState(0)
  useEffect(() => {
    const l = () => set((n) => n + 1)
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [])
  return data
}

// save when the app goes to background (iOS may kill it)
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
}
