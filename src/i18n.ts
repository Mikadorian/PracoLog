import base from './strings.json'

export type Lang = 'pl' | 'uk'

/** Web-only texts (the rest is shared with the Android app). */
const web: Record<Lang, Record<string, string>> = {
  pl: {
    install_title: 'Zainstaluj na iPhonie',
    install_text: 'W Safari dotknij „Udostępnij” (kwadrat ze strzałką), a potem „Do ekranu początkowego”. PracoLog otworzy się jak aplikacja i będzie działał bez Internetu.',
    install_close: 'Rozumiem',
    doc_open_sub_web: 'Podgląd w przeglądarce / Pliki',
    doc_share_sub_web: 'Mail, WhatsApp, AirDrop, Pliki…',
    doc_save_phone_sub_web: 'Zapisz w „Pliki” na iPhonie',
    storage_note: 'Dane są zapisane tylko w tej przeglądarce na tym urządzeniu. Rób kopię zapasową.',
    backup_compat: 'Kopia jest zgodna z aplikacją Android – możesz przenosić dane między telefonami.',
    preview_title: 'Podgląd',
    date: 'Data',
  },
  uk: {
    install_title: 'Встановіть на iPhone',
    install_text: 'У Safari торкніться «Поділитися» (квадрат зі стрілкою), потім «На початковий екран». PracoLog відкриватиметься як застосунок і працюватиме без Інтернету.',
    install_close: 'Зрозуміло',
    doc_open_sub_web: 'Перегляд у браузері / Файли',
    doc_share_sub_web: 'Пошта, WhatsApp, AirDrop, Файли…',
    doc_save_phone_sub_web: 'Зберегти у «Файли» на iPhone',
    storage_note: 'Дані зберігаються лише в цьому браузері на цьому пристрої. Робіть резервну копію.',
    backup_compat: 'Копія сумісна з Android-застосунком – можна переносити дані між телефонами.',
    preview_title: 'Перегляд',
    date: 'Дата',
  },
}

let current: Lang = 'pl'
export const setLang = (l: Lang) => { current = l; document.documentElement.lang = l }
export const getLang = () => current
export const locale = () => (current === 'uk' ? 'uk-UA' : 'pl-PL')

export function t(key: string, ...args: (string | number)[]): string {
  const dict = (base as Record<Lang, Record<string, string>>)[current]
  let s = web[current][key] ?? dict[key] ?? (base as any).pl[key] ?? key
  args.forEach((a, i) => { s = s.replace(new RegExp(`%${i + 1}\\$[sd]`, 'g'), String(a)) })
  return s.replace(/\\'/g, "'")
}

/** "Grudzień 2026" in the UI language. */
export function monthTitle(year: number, month: number): string {
  const name = new Intl.DateTimeFormat(locale(), { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)))
  // Polish/Ukrainian standalone forms: Intl gives nominative for month-only formatting
  return name.charAt(0).toLocaleUpperCase(locale()) + name.slice(1) + ' ' + year
}
export function dayTitle(epoch: number): string {
  const d = new Date(epoch * 86400000)
  const s = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)
  return s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1)
}
export function weekdayShortNames(): string[] {
  const f = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' })
  // 2024-01-01 is a Monday
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2024, 0, 1 + i))).replace('.', ''))
}
