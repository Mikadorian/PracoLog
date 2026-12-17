import { useMemo, useState } from 'preact/hooks'
import { Icon } from './icons'
import { t, dayTitle } from '../i18n'
import { useData } from '../store/app'
import { summaryOf, saveEntry, deleteEntry, suggestRate } from '../store/actions'
import { Money, Rates } from '../logic/money'
import { addMonths, fromEpoch, todayEpoch, ymEq, currentYM, isoOf, fromIso, fmtDate, firstDay } from '../logic/dates'
import { holidayOf } from '../logic/holidays'
import { ABSENCE_TYPES, DAY_TYPES, type AbsenceType, type DayType, type EntryKind, type WorkEntry } from '../logic/model'
import { Card, EntryRow, MonthCalendar, MonthSwitcher, Tile, TopBar, BottomBar, Seg, Radio, Confirm, useNav, dayTypeLabel, absenceLabel } from './components'

export function HomeScreen() {
  const d = useData()
  const nav = useNav()
  const s = summaryOf(nav.month)
  const kind = d.rates.amountsKind
  const recent = [...s.entries].sort((a, b) => b.epochDay - a.epochDay || b.id - a.id).slice(0, 5)
  return (
    <div class="screen" data-testid="screen-home">
      <div>
        <div class="kicker">{d.employer.shortName}</div>
        <h1>{d.profile.firstName ? t('home_hello', d.profile.firstName) : 'PracoLog'}</h1>
      </div>
      <MonthSwitcher month={nav.month} onPrev={() => nav.setMonth(addMonths(nav.month, -1))} onNext={() => nav.setMonth(addMonths(nav.month, 1))} />
      <div class="hero">
        <div class="label">{t(kind === 'GROSS' ? 'home_total_gross' : kind === 'NET' ? 'home_total_net' : 'home_total_estimated')}</div>
        <div class="amount" data-testid="home-total">{Money.format(s.totalCents)}</div>
        <div class="chips">
          <span class="chip" data-testid="home-hours">{t('home_hours_short', Money.formatHours(s.totalHours))}</span>
          <span class="chip">{t('home_extras_short', Money.format(s.extrasNetCents))}</span>
        </div>
      </div>
      <button class="btn big mid" onClick={() => nav.go({ name: 'entry' })} data-testid="add-day">{t('add_work_day')}</button>
      <div class="grid2">
        <Tile label={t('stat_hours')} value={Money.formatHours(s.totalHours)} icon="clock" color="var(--green)" bg="var(--green-soft)" testid="stat-hours" />
        <Tile label={t('stat_work_days')} value={String(s.workDays)} icon="work" color="var(--green)" bg="var(--green-soft)" />
        <Tile label={t('stat_saturdays')} value={String(s.saturdays)} icon="weekend" color="var(--amber)" bg="var(--amber-soft)" />
        <Tile label={t('stat_leave')} value={String(s.paidLeaveDays)} icon="beach" color="var(--blue)" bg="var(--blue-soft)" />
        <Tile label={t('stat_sick')} value={String(s.sickDays)} icon="medical" color="var(--red)" bg="var(--red-soft)" />
        <Tile label={t('stat_extras')} value={Money.format(s.extrasNetCents)} icon="gift" color="var(--green-mid)" bg="var(--green-mist)" />
        <Tile label={t('stat_holidays')} value={String(s.holidaysOff.length)} icon="star" color="var(--amber)" bg="var(--amber-soft)" testid="stat-holidays" />
        <Tile label={t('stat_unpaid')} value={String(s.unpaidDays)} icon="ban" color="var(--ink-soft)" bg="var(--gray)" />
      </div>
      <Card title={t('home_recent')} action={<button class="textbtn" onClick={() => nav.tab('hours')}>{t('see_all')}</button>}>
        {recent.length === 0 ? <div class="muted">{t('home_no_entries')}</div>
          : recent.map((e) => <EntryRow e={e} onClick={() => nav.go({ name: 'entry', id: e.id })} />)}
      </Card>
    </div>
  )
}

export function HoursScreen() {
  useData()
  const nav = useNav()
  const s = summaryOf(nav.month)
  const byDay = new Map<number, WorkEntry[]>()
  s.entries.forEach((e) => { const l = byDay.get(e.epochDay); if (l) l.push(e); else byDay.set(e.epochDay, [e]) })
  const days = [...byDay.keys()].sort((a, b) => b - a)
  return (
    <div class="screen" data-testid="screen-hours">
      <h1>{t('hours_title')}</h1>
      <MonthSwitcher month={nav.month} onPrev={() => nav.setMonth(addMonths(nav.month, -1))} onNext={() => nav.setMonth(addMonths(nav.month, 1))} />
      <Card><MonthCalendar s={s} onDay={(day) => nav.go({ name: 'entry', day })} /></Card>
      {s.holidays.length > 0 && (
        <Card title={t('holidays_title')}>
          {s.holidays.map((h) => {
            const status = s.holidaysWorked.includes(h) ? t('holiday_worked') : s.holidaysOff.includes(h) ? t('holiday_off') : fromEpoch(h.epochDay).dow === 7 ? t('holiday_sunday') : t('holiday_other_entry')
            const f = fromEpoch(h.epochDay)
            return (
              <button class="listrow" onClick={() => nav.go({ name: 'entry', day: h.epochDay })} data-testid={`holiday-${f.d}`}>
                <div style={{ width: 52, color: 'var(--red)', fontWeight: 650 }}>{String(f.d).padStart(2, '0')}.{String(f.m).padStart(2, '0')}</div>
                <div class="grow"><div>{h.name}</div><div class="s">{status}</div></div>
              </button>
            )
          })}
          <div class="muted small" style={{ marginTop: 6 }}>{t('holidays_info')}</div>
        </Card>
      )}
      <Card>
        <div class="row" style={{ alignItems: 'flex-start' }}>
          {[[t('field_hours'), Money.formatHours(s.totalHours)], [t('stat_work_days'), s.workDays], [t('stat_saturdays'), s.saturdays], [t('stat_absence_days'), s.paidLeaveDays + s.sickDays + s.unpaidDays]].map(([l, v]) => (
            <div><div style={{ fontSize: 22, fontWeight: 650 }}>{v}</div><div class="muted small">{l}</div></div>
          ))}
        </div>
        {s.workplaces.length > 0 && <div style={{ marginTop: 12 }}>{s.workplaces.map((w) => (
          <div class="row" style={{ padding: '3px 0' }}><span>{w.workplace}</span><span class="muted" style={{ textAlign: 'right' }}>{t('hours_value', Money.formatHours(w.hours))}</span></div>))}</div>}
      </Card>
      <button class="btn outline" onClick={() => nav.go({ name: 'entry' })} data-testid="hours-add">{t('add_work_day')}</button>
      {days.length === 0 && <div class="muted" style={{ textAlign: 'center', padding: 24 }}><b>{t('hours_empty_title')}</b><br />{t('hours_empty_text')}</div>}
      {days.map((day) => {
        const list = byDay.get(day)!
        return (
          <Card class="" testid={`day-${day}`}>
            <div class="row" style={{ marginBottom: 4 }}>
              <b style={{ flex: 1 }}>{dayTitle(day)}</b>
              <span class="muted" style={{ flex: 'none' }}>{Money.format(list.reduce((a, e) => a + e.amountCents, 0))}</span>
              <button class="iconbtn" style={{ flex: 'none' }} onClick={() => nav.go({ name: 'entry', day })} aria-label={t('add_to_day')}><Icon name="add" color="var(--green-mid)" /></button>
            </div>
            {list.map((e) => <EntryRow e={e} showDate={false} onClick={() => nav.go({ name: 'entry', id: e.id })} />)}
          </Card>
        )
      })}
    </div>
  )
}

const defaultDayType = (e: number): DayType => (holidayOf(e) ? 'OTHER' : fromEpoch(e).dow === 6 ? 'SATURDAY' : 'WEEKDAY')
const cleanNum = (v: string, max: number) => v.replace(/[^0-9.,]/g, '').slice(0, max)

export function EntryScreen({ id, day }: { id?: number; day?: number }) {
  const d = useData()
  const nav = useNav()
  const original = id ? d.entries.find((e) => e.id === id) ?? null : null
  const startDay = original?.epochDay ?? day ?? (ymEq(nav.month, currentYM()) ? todayEpoch() : firstDay(nav.month))
  const [epoch, setEpoch] = useState(startDay)
  const [kind, setKind] = useState<EntryKind>(original?.kind ?? 'WORK')
  const [workplace, setWorkplace] = useState(original?.workplace ?? '')
  const [dayType, setDayTypeRaw] = useState<DayType>(original?.dayType ?? defaultDayType(startDay))
  const [absType, setAbsType] = useState<AbsenceType>(original?.absenceType ?? 'PAID_LEAVE')
  const [hours, setHours] = useState(original ? Money.toInput(original.hours) : '')
  const [rate, setRate] = useState(original ? Money.toInput(original.rate) : Money.toInput(suggestRate('', defaultDayType(startDay))))
  const [rateTouched, setRateTouched] = useState(!!original)
  const [note, setNote] = useState(original?.note ?? '')
  const [range, setRange] = useState(false)
  const [rangeEnd, setRangeEnd] = useState(startDay)
  const [skipWeekends, setSkipWeekends] = useState(true)
  const [errors, setErrors] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)

  const refreshRate = (wp: string, dt: DayType) => { if (!rateTouched) setRate(Money.toInput(suggestRate(wp, dt))) }
  const setDayType = (dt: DayType) => { setDayTypeRaw(dt); refreshRate(workplace, dt) }
  const h = Money.parse(hours), r = Money.parse(rate)
  const hoursOk = h != null && h > 0 && h <= 24
  const rateOk = r != null && r >= 0
  const wpOk = workplace.trim() !== ''
  const workAmount = hoursOk && rateOk ? Money.workCents(h!, r!) : 0
  const absAmount = original && original.kind === 'ABSENCE' && original.absenceType === absType ? original.amountCents : Rates.absenceCents(d.rates, absType)
  const holiday = holidayOf(epoch)
  const suggestions = useMemo(() => d.workplaces.filter((w) => !workplace.trim() || w.toLowerCase().includes(workplace.trim().toLowerCase())), [d.workplaces, workplace])

  const save = () => {
    if (kind === 'WORK' && !(hoursOk && rateOk && wpOk)) { setErrors(true); return }
    const base: WorkEntry = original ?? { id: 0, epochDay: epoch, kind, workplace: '', dayType: 'WEEKDAY', absenceType: null, hours: 0, rate: 0, amountCents: 0, note: '', createdAt: Date.now() }
    const e: WorkEntry = kind === 'WORK'
      ? { ...base, epochDay: epoch, kind, workplace: workplace.trim(), dayType, absenceType: null, hours: h!, rate: r!, amountCents: workAmount, note: note.trim() }
      : { ...base, epochDay: epoch, kind, workplace: '', dayType: 'WEEKDAY', absenceType: absType, hours: 0, rate: 0, amountCents: absAmount, note: note.trim() }
    saveEntry(e, range && kind === 'ABSENCE' && !original ? Math.max(rangeEnd, epoch) : null, skipWeekends)
    const f = fromEpoch(epoch)
    nav.setMonth({ year: f.y, month: f.m })
    nav.back()
  }

  return (
    <div class="screen sub" data-testid="screen-entry">
      <TopBar title={t(original ? 'entry_edit' : 'entry_new')} onBack={nav.back}
        actions={original && <button class="iconbtn" onClick={() => setConfirmDel(true)} aria-label={t('delete')} data-testid="entry-delete"><Icon name="delete" color="var(--red)" /></button>} />
      <Seg value={kind} options={[['WORK', t('kind_work')], ['ABSENCE', t('kind_absence')]]} onChange={setKind} />
      <Card>
        <div class="field">
          <label>{t('field_date')}</label>
          <input class="input" type="date" value={isoOf(epoch)} data-testid="field-date"
            onInput={(e) => { const v = fromIso((e.target as HTMLInputElement).value); if (v != null) { setEpoch(v); if (!original && kind === 'WORK') setDayType(defaultDayType(v)); if (rangeEnd < v) setRangeEnd(v) } }} />
          <div class="muted small">{dayTitle(epoch)}</div>
        </div>
        {holiday && <div class="banner" style={{ marginTop: 10 }} data-testid="holiday-banner"><Icon name="star" color="var(--amber)" /><div>{t('holiday_banner', holiday.name)}</div></div>}
        {kind === 'ABSENCE' && !original && (<>
          <button class={`radio ${range ? 'on' : ''}`} onClick={() => setRange(!range)} style={{ marginTop: 8 }}><span class="dot" /><span>{t('field_range')}</span></button>
          {range && (<div class="field">
            <label>{t('field_range_end')}</label>
            <input class="input" type="date" value={isoOf(Math.max(rangeEnd, epoch))} min={isoOf(epoch)} onInput={(e) => { const v = fromIso((e.target as HTMLInputElement).value); if (v != null) setRangeEnd(v) }} />
            <button class={`radio ${skipWeekends ? 'on' : ''}`} onClick={() => setSkipWeekends(!skipWeekends)}><span class="dot" /><span>{t('field_skip_weekends')}</span></button>
          </div>)}
        </>)}
      </Card>
      {kind === 'WORK' ? (<>
        <Card>
          <div class="field">
            <label>{t('field_workplace')}</label>
            <input class={`input ${errors && !wpOk ? 'err' : ''}`} value={workplace} placeholder={t('field_workplace_hint')} data-testid="field-workplace"
              onInput={(e) => setWorkplace((e.target as HTMLInputElement).value.slice(0, 60))} onBlur={() => refreshRate(workplace, dayType)} />
            {errors && !wpOk && <div class="errtxt">{t('error_workplace')}</div>}
            {suggestions.length > 0 && !d.workplaces.includes(workplace.trim()) && (
              <div class="chipset">{suggestions.map((w) => <button class="fchip" onClick={() => { setWorkplace(w); refreshRate(w, dayType) }} data-testid={`wp-${w}`}>{w}</button>)}</div>)}
          </div>
          <div class="field" style={{ marginTop: 14 }}>
            <label>{t('field_day_type')}</label>
            <div class="chipset">{DAY_TYPES.map((dt) => <button class={`fchip ${dayType === dt ? 'on' : ''}`} onClick={() => setDayType(dt)} data-testid={`daytype-${dt}`} aria-pressed={dayType === dt}>{dayTypeLabel(dt)}</button>)}</div>
          </div>
          <div class="row" style={{ marginTop: 14, alignItems: 'flex-start' }}>
            <div class="field"><label>{t('field_hours')}</label>
              <input class={`input ${errors && !hoursOk ? 'err' : ''}`} inputMode="decimal" value={hours} data-testid="field-hours" onInput={(e) => setHours(cleanNum((e.target as HTMLInputElement).value, 5))} />
              {errors && !hoursOk && <div class="errtxt">{t('error_hours')}</div>}</div>
            <div class="field"><label>{t('field_rate')}</label>
              <div class="suffix"><input class="input" inputMode="decimal" value={rate} data-testid="field-rate" onInput={(e) => { setRate(cleanNum((e.target as HTMLInputElement).value, 8)); setRateTouched(true) }} /><span>zł</span></div></div>
          </div>
        </Card>
        <div class="amountcard"><div class="grow"><div style={{ color: 'var(--green-mid)', fontWeight: 650 }}>{t('entry_amount')}</div>
          <div class="muted small">{hoursOk && rateOk ? t('hours_times_rate', Money.formatHours(h!), Money.formatRate(r!)) : t('entry_amount_hint')}</div></div>
          <div class="v" data-testid="amount-value">{Money.format(workAmount)}</div></div>
      </>) : (<>
        <Card>
          <div class="flabel">{t('field_absence_type')}</div>
          {ABSENCE_TYPES.map((a) => <Radio on={absType === a} label={absenceLabel(a)} sub={t('per_day', Money.format(Rates.absenceCents(d.rates, a)))} onClick={() => setAbsType(a)} testid={`absence-${a}`} />)}
          <div class="muted small">{t('absence_not_hours')}</div>
        </Card>
        <div class="amountcard"><div class="grow"><div style={{ color: 'var(--green-mid)', fontWeight: 650 }}>{t('entry_amount_absence')}</div><div class="muted small">{absenceLabel(absType)}</div></div>
          <div class="v" data-testid="amount-value">{Money.format(absAmount)}</div></div>
      </>)}
      <Card><div class="field"><label>{t('field_note')}</label><textarea class="input" value={note} onInput={(e) => setNote((e.target as HTMLTextAreaElement).value.slice(0, 300))} /></div></Card>
      <BottomBar><button class="btn" onClick={save} data-testid="entry-save"><Icon name="check" />{t('save')}</button></BottomBar>
      {confirmDel && original && <Confirm title={t('entry_delete_title')} text={t('entry_delete_text')} confirm={t('delete')} onConfirm={() => { deleteEntry(original.id); nav.back() }} onClose={() => setConfirmDel(false)} />}
    </div>
  )
}

export const fmt = fmtDate
