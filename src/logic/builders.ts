import type { AmountsKind, EmployerData, Profile, SignatureImage } from './model'
import { fullName, postalCity } from './model'
import type { MonthSummary } from './calc'
import { Money } from './money'
import { PolishText } from './polish'
import { daysInMonth, epochDay, fmtDate, todayEpoch } from './dates'
import { Brand, type DocBlock, type DocModel } from './docmodel'

/** Formal Polish letter parts – same layout as the Android app. */
export const Letter = {
  letterhead(e: EmployerData): DocBlock {
    const [brand, sub] = Brand.split(e.shortName)
    return {
      t: 'letterhead', brand, brandSub: sub,
      lines: [e.shortName, e.street, postalCity(e), `NIP: ${e.nip}  |  REGON: ${e.regon}  |  KRS: ${e.krs}`, `Kapitał zakładowy: ${e.shareCapital}`, e.email],
    }
  },
  placeAndDate(p: Profile, day: number): DocBlock {
    return { t: 'para', text: (p.city.trim() ? `${p.city.trim()}, dnia ` : 'Dnia ') + `${fmtDate(day)} r.`, align: 'RIGHT', italic: true }
  },
  employeeBox(p: Profile): DocBlock {
    const lines = [fullName(p) || '—']
    if (p.position.trim()) lines.push(`Stanowisko: ${p.position.trim()}`)
    p.address.trim().split('\n').filter((l) => l.trim()).forEach((l) => lines.push(l.trim()))
    return { t: 'infobox', title: 'Dane pracownika:', lines }
  },
  footer: (e: EmployerData) => (e.slogan.trim() ? `${e.shortName} – ${e.slogan.trim()}` : e.shortName),
}

export const ReportBuilder = {
  fileBaseName(p: Profile, s: MonthSummary): string {
    const name = PolishText.fileSafe(fullName(p)) || 'Pracownik'
    return `Raport_godzin_i_wynagrodzenia_${name}_${PolishText.monthName(s.month.month)}_${s.month.year}`
  },

  build(p: Profile, e: EmployerData, s: MonthSummary, kind: AmountsKind, today = todayEpoch(), signature: SignatureImage | null = null): DocModel {
    const b: DocBlock[] = []
    const title = `RAPORT GODZIN I WYNAGRODZENIA – ${PolishText.monthYearUpper(s.month)}`
    const name = fullName(p) || '—'
    b.push(Letter.letterhead(e), Letter.placeAndDate(p, today), { t: 'title', text: title })
    b.push({ t: 'para', text: `Pracownik: ${name}`, bold: true })
    if (p.position.trim()) b.push({ t: 'para', text: `Stanowisko: ${p.position.trim()}` })
    b.push({ t: 'para', text: `Firma: ${e.shortName}` })
    b.push({ t: 'para', text: `Okres rozliczeniowy: ${fmtDate(epochDay(s.month.year, s.month.month, 1))} – ${fmtDate(epochDay(s.month.year, s.month.month, daysInMonth(s.month)))}` })

    b.push({ t: 'heading', text: 'MIEJSCA PRACY' })
    if (s.workplaces.length === 0) b.push({ t: 'para', text: 'Brak wpisów czasu pracy w tym miesiącu.' })
    for (const w of s.workplaces) {
      b.push({ t: 'para', text: `${w.workplace}:`, bold: true })
      b.push({
        t: 'table', header: ['Rodzaj dnia', 'Godziny', 'Stawka', 'Wynagrodzenie'],
        rows: [
          ...w.lines.map((l) => [PolishText.dayTypePlural(l.dayType), `${Money.formatHours(l.hours)} godz.`, Money.formatRate(l.rate), Money.format(l.amountCents)]),
          ['Razem', `${Money.formatHours(w.hours)} godz.`, '', Money.format(w.amountCents)],
        ],
        weights: [3, 1.6, 1.6, 2], boldLastRow: true, rightAligned: [1, 2, 3],
      })
    }

    b.push({ t: 'heading', text: 'PODSUMOWANIE GODZIN' })
    if (s.byDayType.length === 0) b.push({ t: 'para', text: 'Brak przepracowanych godzin.' })
    else b.push({
      t: 'table', header: ['Rodzaj dnia', 'Godziny × stawka', 'Kwota'],
      rows: [
        ...s.byDayType.map((l) => [PolishText.dayTypePlural(l.dayType), `${Money.formatHours(l.hours)} godz. × ${Money.formatRate(l.rate)}`, Money.format(l.amountCents)]),
        ['Razem praca', `${Money.formatHours(s.totalHours)} godz.`, Money.format(s.workCents)],
      ],
      weights: [2.4, 3, 2], boldLastRow: true, rightAligned: [2],
    })
    if (s.holidaysWorked.length) {
      b.push({ t: 'para', small: true, text: 'Praca w dni świąteczne: ' + s.holidaysWorked.map((h) => `${fmtDate(h.epochDay)} (${h.name})`).join(', ') })
    }

    b.push({ t: 'heading', text: 'NIEOBECNOŚCI' })
    if (s.paidLeaveDays + s.sickDays + s.unpaidDays + s.holidaysOff.length === 0) {
      b.push({ t: 'para', text: 'Brak nieobecności w okresie rozliczeniowym.' })
    } else {
      if (s.holidaysOff.length) {
        b.push({ t: 'bullet', text: `Święta ustawowo wolne od pracy (dni wolne nieodpłatne): ${PolishText.days(s.holidaysOff.length)} – ` +
          s.holidaysOff.map((h) => `${fmtDate(h.epochDay)} ${h.name}`).join(', ') + ' – 0,00\u00A0zł' })
      }
      for (const a of s.absences) {
        b.push({ t: 'bullet', text: a.type === 'UNPAID_LEAVE'
          ? `${PolishText.absencePlural(a.type)}: ${PolishText.days(a.days)}`
          : `${PolishText.absencePlural(a.type)}: ${PolishText.days(a.days)} × ${Money.format(a.perDayCents)} = ${Money.format(a.amountCents)}` })
      }
    }

    b.push({ t: 'heading', text: 'DODATKOWE SKŁADNIKI' })
    if (s.extras.length === 0) b.push({ t: 'para', text: 'Brak dodatkowych składników.' })
    else {
      for (const x of s.extras) {
        const sign = x.isDeduction ? '−' : '+'
        const kindTxt = x.isDeduction ? 'Potrącenie' : PolishText.category(x.category)
        const desc = x.description.trim() ? ` (${x.description.trim()})` : ''
        b.push({ t: 'bullet', text: `${x.name} – ${sign}${Money.format(x.amountCents)} • ${kindTxt}, ${fmtDate(x.epochDay)}${desc}` })
      }
      b.push({ t: 'para', text: `Suma dodatków: ${Money.format(s.extrasAddCents)}; suma potrąceń: ${Money.format(s.extrasDeductCents)}` })
    }

    if (s.entries.length || s.holidaysOff.length) {
      b.push({ t: 'heading', text: 'SZCZEGÓŁOWY WYKAZ DNI' })
      const rows: [number, string[]][] = [
        ...s.entries.map((en): [number, string[]] => [en.epochDay, en.kind === 'WORK'
          ? [`${fmtDate(en.epochDay)} ${PolishText.weekdayShort(en.epochDay)}`, en.workplace, PolishText.dayTypeSingular(en.dayType), Money.formatHours(en.hours), Money.formatRate(en.rate), Money.format(en.amountCents)]
          : [`${fmtDate(en.epochDay)} ${PolishText.weekdayShort(en.epochDay)}`, '—', en.absenceType ? PolishText.absence(en.absenceType) : 'Nieobecność', '—', '—', Money.format(en.amountCents)]]),
        ...s.holidaysOff.map((h): [number, string[]] => [h.epochDay,
          [`${fmtDate(h.epochDay)} ${PolishText.weekdayShort(h.epochDay)}`, '—', `Święto: ${h.name} (dzień wolny)`, '—', '—', Money.format(0)]]),
      ]
      rows.sort((x, y) => x[0] - y[0])
      b.push({ t: 'table', header: ['Data', 'Miejsce pracy', 'Rodzaj', 'Godz.', 'Stawka', 'Kwota'], rows: rows.map((r) => r[1]), weights: [2, 2.4, 2.4, 1, 1.5, 1.7], rightAligned: [3, 4, 5] })
    }

    b.push({ t: 'heading', text: 'PODSUMOWANIE' })
    b.push({
      t: 'table', header: ['Składnik', 'Kwota'],
      rows: [
        ['Wynagrodzenie za dni robocze', Money.format(s.weekdayCents)],
        ['Wynagrodzenie za soboty', Money.format(s.saturdayCents)],
        ['Wynagrodzenie za inne dni pracy', Money.format(s.otherCents)],
        ['Urlopy płatne', Money.format(s.paidLeaveCents)],
        ['Zwolnienia L4', Money.format(s.sickCents)],
        [`Święta – dni wolne nieodpłatne (${PolishText.days(s.holidaysOff.length)})`, Money.format(0)],
        ['Dodatkowe składniki (dodatki − potrącenia)', Money.format(s.extrasNetCents)],
        ['RAZEM', Money.format(s.totalCents)],
      ],
      weights: [4, 2], boldLastRow: true, rightAligned: [1],
    })
    b.push({ t: 'para', text: `ŁĄCZNA LICZBA GODZIN: ${Money.formatHours(s.totalHours)} godz.`, bold: true })
    b.push({ t: 'para', text: `ŁĄCZNE WYNAGRODZENIE: ${Money.formatNumber(s.totalCents)} PLN`, bold: true })
    b.push({ t: 'para', text: `(${PolishText.amountsKindNote(kind)})`, small: true })
    b.push({ t: 'para', small: true, text: `Dni robocze: ${s.workDays} • Soboty: ${s.saturdays} • Inne dni pracy: ${s.otherDays} • ` +
      `Urlop płatny: ${s.paidLeaveDays} • L4: ${s.sickDays} • Urlop bezpłatny: ${s.unpaidDays} • Święta wolne: ${s.holidaysOff.length}` })
    b.push({ t: 'signature', label: 'Podpis pracownika', image: signature })
    b.push({ t: 'para', text: `Wygenerowano w aplikacji PracoLog dnia ${fmtDate(today)}.`, small: true })
    return { title, blocks: b, footer: Letter.footer(e) }
  },
}

export const NOTICE_TITLE = 'KOMUNIKAT DLA WSZYSTKICH PRACOWNIKÓW GPT-ELEKTRO'
export const NOTICE_FILE = 'Komunikat_dla_wszystkich_pracownikow_GPT-ELEKTRO'

/** The company notice – text kept exactly as provided. */
export function noticeDoc(e: EmployerData): DocModel {
  return {
    title: NOTICE_TITLE,
    footer: Letter.footer(e),
    blocks: [
      Letter.letterhead(e),
      { t: 'title', text: NOTICE_TITLE },
      { t: 'para', align: 'JUSTIFY', text: 'Każda nieobecność w pracy wymaga odpowiedniego udokumentowania oraz pisemnego zgłoszenia na adres\nbiuro@gpt-elektro.pl.' },
      { t: 'para', bold: true, text: 'Podstawy nieobecności:' },
      { t: 'numbered', n: 1, text: 'Zwolnienie lekarskie (L4).' },
      { t: 'numbered', n: 2, text: 'Urlop na żądanie (do 4 dni w roku kalendarzowym).' },
      { t: 'numbered', n: 3, text: 'Urlop bezpłatny (po uzyskaniu zgody pracodawcy).' },
      { t: 'numbered', n: 4, text: 'Pozostałe urlopy i zwolnienia przewidziane przepisami prawa.' },
      { t: 'spacer' },
      { t: 'para', align: 'JUSTIFY', text: 'W związku z rosnącą liczbą realizowanych kontraktów i zakresów prac, rozwojem firmy oraz zaostrzeniem procedur związanych z KSeF i obsługą księgową wymagane jest pełne uporządkowanie i udokumentowanie wszystkich spraw formalnych.' },
      { t: 'para', align: 'JUSTIFY', bold: true, text: 'Powyższe zasady obowiązują wszystkich pracowników i wymagają bezwzględnego przestrzegania.' },
      { t: 'spacer' },
      { t: 'spacer' },
      { t: 'para', align: 'RIGHT', bold: true, text: 'Zarząd GPT-ELEKTRO Sp. z o.o.' },
    ],
  }
}

export type NoticeType = 'SICK' | 'ON_DEMAND' | 'PAID' | 'UNPAID' | 'OTHER'
export const NOTICE_TYPES: NoticeType[] = ['SICK', 'ON_DEMAND', 'PAID', 'UNPAID', 'OTHER']
export interface AbsenceParams { type: NoticeType; from: number; to: number; otherText: string; comment: string }

export const AbsenceBuilder = {
  title: (t: NoticeType) => (t === 'SICK' ? 'ZAWIADOMIENIE O NIEOBECNOŚCI' : t === 'OTHER' ? 'ZGŁOSZENIE NIEOBECNOŚCI' : 'WNIOSEK O URLOP'),
  prefix: (t: NoticeType) => ({ SICK: 'Zawiadomienie_L4', ON_DEMAND: 'Wniosek_urlop_na_zadanie', PAID: 'Wniosek_urlop_wypoczynkowy', UNPAID: 'Wniosek_urlop_bezplatny', OTHER: 'Zgloszenie_nieobecnosci' })[t],
  fileBaseName(p: Profile, a: AbsenceParams) {
    const name = PolishText.fileSafe(fullName(p)) || 'Pracownik'
    return `${AbsenceBuilder.prefix(a.type)}_${name}_${fmtDate(a.from).replace(/\./g, '-')}`
  },
  period(a: AbsenceParams): string {
    const days = a.to - a.from + 1
    return a.from === a.to
      ? `w dniu ${fmtDate(a.from)} r. (1 dzień)`
      : `w terminie od ${fmtDate(a.from)} r. do ${fmtDate(a.to)} r. (łącznie ${PolishText.days(days)})`
  },
  build(p: Profile, e: EmployerData, a: AbsenceParams, created = todayEpoch(), signature: SignatureImage | null = null): DocModel {
    const period = AbsenceBuilder.period(a)
    const title = AbsenceBuilder.title(a.type)
    const isRequest = a.type === 'PAID' || a.type === 'ON_DEMAND' || a.type === 'UNPAID'
    const body = ({
      SICK: `Uprzejmie informuję o mojej nieobecności w pracy z powodu choroby ${period}. Zaświadczenie lekarskie (e-ZLA) zostanie przekazane pracodawcy zgodnie z obowiązującymi przepisami.`,
      ON_DEMAND: `Na podstawie art. 167² Kodeksu pracy zwracam się z prośbą o udzielenie urlopu na żądanie ${period}.`,
      PAID: `Zwracam się z prośbą o udzielenie urlopu wypoczynkowego ${period}.`,
      UNPAID: `Na podstawie art. 174 § 1 Kodeksu pracy zwracam się z prośbą o udzielenie urlopu bezpłatnego ${period}.`,
      OTHER: `Uprzejmie informuję o mojej nieobecności w pracy ${period}.`,
    } as Record<NoticeType, string>)[a.type]
    const checked = ({ SICK: 'Zwolnienie lekarskie (L4)', ON_DEMAND: 'Urlop na żądanie', PAID: 'Urlop wypoczynkowy', UNPAID: 'Urlop bezpłatny', OTHER: a.otherText.trim() || 'Inna nieobecność' } as Record<NoticeType, string>)[a.type]
    const blocks: DocBlock[] = [
      Letter.letterhead(e), Letter.placeAndDate(p, created), Letter.employeeBox(p),
      { t: 'title', text: title },
      { t: 'para', text: body, align: 'JUSTIFY' },
      { t: 'para', text: isRequest ? 'Rodzaj urlopu:' : 'Przyczyna nieobecności:', bold: true },
      { t: 'check', text: checked },
    ]
    if (a.comment.trim()) blocks.push({ t: 'para', text: `Uwagi: ${a.comment.trim()}` })
    blocks.push({ t: 'spacer' }, { t: 'para', text: 'Z poważaniem,' }, { t: 'signature', label: 'Podpis pracownika', image: signature })
    return { title, blocks, footer: Letter.footer(e) }
  },
}
