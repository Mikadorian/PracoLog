import { createContext, type ComponentChildren } from 'preact'
import { useContext, useEffect, useMemo, useState } from 'preact/hooks'
import { Icon } from './icons'
import { t, monthTitle, weekdayShortNames } from '../i18n'
import type { YM } from '../logic/dates'
import { fromEpoch, todayEpoch, daysInMonth, epochDay, pad2 } from '../logic/dates'
import type { MonthSummary } from '../logic/calc'
import type { WorkEntry, DayType, AbsenceType, ExtraCategory } from '../logic/model'
import { Money } from '../logic/money'
import type { DocModel } from '../logic/docmodel'
import { Brand } from '../logic/docmodel'
import type { StoredDoc } from '../store/db'
import { emailFile, downloadFile, openFile, shareFile } from '../store/actions'
import { getData } from '../store/app'

// ---------- navigation
export type Route =
  | { name: 'tab'; tab: 'home' | 'hours' | 'salary' | 'documents' | 'profile' }
  | { name: 'entry'; id?: number; day?: number }
  | { name: 'report' } | { name: 'notice' } | { name: 'absence' }
  | { name: 'rates' } | { name: 'workplaces' } | { name: 'employer' }
  | { name: 'sigEdit'; file: File } | { name: 'sigDraw' }
export interface Nav { go: (r: Route) => void; back: () => void; tab: (t: Extract<Route, { name: 'tab' }>['tab']) => void; month: YM; setMonth: (m: YM) => void; toast: (s: string) => void }
export const NavCtx = createContext<Nav>(null as unknown as Nav)
export const useNav = () => useContext(NavCtx)

// ---------- labels
export const dayTypeLabel = (d: DayType) => t(({ WEEKDAY: 'day_weekday', SATURDAY: 'day_saturday', OTHER: 'day_other' } as const)[d])
export const absenceLabel = (a: AbsenceType) => t(({ PAID_LEAVE: 'absence_paid', SICK_LEAVE: 'absence_sick', UNPAID_LEAVE: 'absence_unpaid' } as const)[a])
export const categoryLabel = (c: ExtraCategory) => t(({ BONUS: 'cat_bonus', ALLOWANCE: 'cat_allowance', REIMBURSEMENT: 'cat_reimbursement', OTHER: 'cat_other' } as const)[c])

// ---------- basic pieces
export function MonthSwitcher({ month, onPrev, onNext }: { month: YM; onPrev: () => void; onNext: () => void }) {
  return (
    <div class="month">
      <button class="iconbtn" onClick={onPrev} aria-label={t('prev_month')} data-testid="month-prev"><Icon name="left" /></button>
      <div class="title" data-testid="month-title">{monthTitle(month.year, month.month)}</div>
      <button class="iconbtn" onClick={onNext} aria-label={t('next_month')} data-testid="month-next"><Icon name="right" /></button>
    </div>
  )
}
export function Card({ title, action, children, class: cls = '', testid }: { title?: string; action?: ComponentChildren; children: ComponentChildren; class?: string; testid?: string }) {
  return (
    <div class={`card ${cls}`} data-testid={testid}>
      {title && <div class="card-title"><h2>{title}</h2>{action}</div>}
      {children}
    </div>
  )
}
export function Tile({ label, value, icon, color, bg, testid }: { label: string; value: string; icon: string; color: string; bg: string; testid?: string }) {
  return (
    <div class="tile" data-testid={testid}>
      <div class="ic" style={{ background: bg }}><Icon name={icon} size={20} color={color} /></div>
      <div class="v">{value}</div>
      <div class="l">{label}</div>
    </div>
  )
}
export function ListRow({ icon, title, sub, onClick, trailing, testid }: { icon: string; title: string; sub?: string; onClick?: () => void; trailing?: ComponentChildren; testid?: string }) {
  return (
    <button class="listrow" onClick={onClick} data-testid={testid}>
      <div class="ic"><Icon name={icon} /></div>
      <div class="grow"><div class="t">{title}</div>{sub && <div class="s">{sub}</div>}</div>
      {trailing ?? (onClick && <Icon name="right" color="var(--ink-soft)" />)}
    </button>
  )
}
export function AmountRow({ label, value, sub, bold }: { label: string; value: string; sub?: string; bold?: boolean }) {
  return (
    <div class={`amountrow ${bold ? 'bold' : ''}`}>
      <div class="grow"><div style={{ fontWeight: bold ? 650 : 400 }}>{label}</div>{sub && <div class="muted small">{sub}</div>}</div>
      <div class="v">{value}</div>
    </div>
  )
}
export function EntryRow({ e, showDate = true, onClick }: { e: WorkEntry; showDate?: boolean; onClick: () => void }) {
  const f = fromEpoch(e.epochDay)
  const date = `${pad2(f.d)}.${pad2(f.m)}`
  return (
    <button class="entry" onClick={onClick} data-testid={`entry-${e.id}`}>
      <div class="grow">
        {e.kind === 'WORK' ? (<>
          <div class="name">{e.workplace}</div>
          <div class="meta"><span class={`pill ${e.dayType}`}>{dayTypeLabel(e.dayType)}</span>
            <span>{showDate ? date + ' · ' : ''}{t('hours_times_rate', Money.formatHours(e.hours), Money.formatRate(e.rate))}</span></div>
        </>) : (<>
          <div class="name">{e.absenceType ? absenceLabel(e.absenceType) : t('absence')}</div>
          <div class="meta"><span class={`pill ${e.absenceType ?? ''}`}>{t('absence')}</span>{showDate && <span>{date}</span>}</div>
        </>)}
        {e.note && <div class="muted small" style={{ marginTop: 2 }}>{e.note}</div>}
      </div>
      <div class="amt">{Money.format(e.amountCents)}</div>
    </button>
  )
}
export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div class="seg">{options.map(([v, l]) => <button class={v === value ? 'on' : ''} onClick={() => onChange(v)} data-testid={`seg-${v}`}>{v === value && '✓ '}{l}</button>)}</div>
}
export function Radio({ on, label, sub, onClick, testid }: { on: boolean; label: string; sub?: string; onClick: () => void; testid?: string }) {
  return <button class={`radio ${on ? 'on' : ''}`} onClick={onClick} data-testid={testid}><span class="dot" /><span class="grow"><div>{label}</div>{sub && <div class="muted small">{sub}</div>}</span></button>
}
export function Switch({ on, onChange, testid }: { on: boolean; onChange: (v: boolean) => void; testid?: string }) {
  return <button class={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)} role="switch" aria-checked={on} data-testid={testid} />
}
export function TopBar({ title, onBack, actions }: { title: string; onBack: () => void; actions?: ComponentChildren }) {
  return (
    <div class="topbar">
      <button class="iconbtn" onClick={onBack} aria-label={t('back')} data-testid="back"><Icon name="back" /></button>
      <h2>{title}</h2>
      {actions}
    </div>
  )
}
export function BottomBar({ children }: { children: ComponentChildren }) {
  return <div class="bottombar"><div>{children}</div></div>
}
export function Dialog({ title, children, actions, onClose }: { title: string; children: ComponentChildren; actions: ComponentChildren; onClose: () => void }) {
  return (
    <div class="dialog-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div class="dialog" role="dialog"><h3>{title}</h3>{children}<div class="actions">{actions}</div></div>
    </div>
  )
}
export function Confirm({ title, text, confirm, onConfirm, onClose, destructive = true }: { title: string; text: string; confirm: string; onConfirm: () => void; onClose: () => void; destructive?: boolean }) {
  return (
    <Dialog title={title} onClose={onClose} actions={<>
      <button class="textbtn" onClick={onClose}>{t('cancel')}</button>
      <button class={`textbtn ${destructive ? 'red' : ''}`} onClick={() => { onConfirm(); onClose() }} data-testid="confirm-ok">{confirm}</button>
    </>}>
      <div class="muted" style={{ fontSize: 15 }}>{text}</div>
    </Dialog>
  )
}
export function Sheet({ children, onClose, testid }: { children: ComponentChildren; onClose: () => void; testid?: string }) {
  return (
    <div class="sheet-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div class="sheet" data-testid={testid}><div class="grab" />{children}</div>
    </div>
  )
}

// ---------- calendar
export function MonthCalendar({ s, onDay }: { s: MonthSummary; onDay: (epoch: number) => void }) {
  const names = useMemo(() => weekdayShortNames(), [])
  const first = epochDay(s.month.year, s.month.month, 1)
  const offset = fromEpoch(first).dow - 1
  const days = daysInMonth(s.month)
  const today = todayEpoch()
  const byDay = new Map<number, WorkEntry[]>()
  s.entries.forEach((e) => { const l = byDay.get(e.epochDay); if (l) l.push(e); else byDay.set(e.epochDay, [e]) })
  const hol = new Map(s.holidays.map((h) => [h.epochDay, h]))
  const cells = []
  for (let i = 0; i < offset; i++) cells.push(<div />)
  for (let d = 1; d <= days; d++) {
    const e = first + d - 1
    const list = byDay.get(e) ?? []
    const work = list.some((x) => x.kind === 'WORK')
    const abs = list.find((x) => x.kind === 'ABSENCE')?.absenceType
    const h = hol.get(e)
    const cls = ['day', work ? 'work' : abs === 'SICK_LEAVE' ? 'sick' : abs ? 'abs' : h ? 'hol' : '', h ? 'holtxt' : '', fromEpoch(e).dow === 7 || h ? 'sun' : '', e === today ? 'today' : ''].join(' ')
    cells.push(
      <button class={cls} onClick={() => onDay(e)} data-testid={`cal-${d}`} style={h ? { color: 'var(--red)' } : undefined}>
        {d}
        {h ? <span class="mark">{t('calendar_holiday_short')}</span> : list.length ? <span class="dotm" style={{ background: work ? 'var(--green-mid)' : 'var(--blue)' }} /> : null}
      </button>,
    )
  }
  return (
    <div data-testid="calendar">
      <div class="cal">
        {names.map((n, i) => <div class={`wd ${i === 6 ? 'sun' : ''}`}>{n}</div>)}
        {cells}
      </div>
      <div class="legend">
        <span><i style={{ background: 'var(--green-soft)' }} />{t('calendar_legend_work')}</span>
        <span><i style={{ background: 'var(--blue-soft)' }} />{t('calendar_legend_absence')}</span>
        <span><i style={{ background: 'var(--amber-soft)' }} />{t('calendar_legend_holiday')}</span>
      </div>
    </div>
  )
}

// ---------- document preview (HTML render of the DocModel)
function Bolt({ h = 31 }: { h?: number }) {
  const w = h * Brand.RATIO
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}><polygon fill="#1F4E9C" points={Brand.BOLT.map(([x, y]) => `${x * w},${y * h}`).join(' ')} /></svg>
}
export function DocPreview({ model }: { model: DocModel }) {
  return (
    <div class="paper" data-testid="doc-preview">
      {model.blocks.map((b) => {
        switch (b.t) {
          case 'letterhead': return (
            <div class="lh"><Bolt /><div class="brand"><b>{b.brand}</b><span>{b.brandSub}</span></div>
              <div class="data">{b.lines.map((l, i) => (i === 0 ? <div><b>{l}</b></div> : <div>{l}</div>))}</div></div>)
          case 'title': return <div class="p-title">{b.text}</div>
          case 'heading': return <div class="p-head">{b.text}</div>
          case 'para': return <div class={b.small ? 'p-small p-para' : 'p-para'} style={{ textAlign: b.align === 'RIGHT' ? 'right' : b.align === 'CENTER' ? 'center' : b.align === 'JUSTIFY' ? 'justify' : 'left', fontWeight: b.bold ? 700 : 400, fontStyle: b.italic ? 'italic' : 'normal' }}>{b.text}</div>
          case 'bullet': return <div class="p-para" style={{ display: 'flex', gap: 6 }}><span>•</span><span style={{ fontWeight: b.bold ? 700 : 400 }}>{b.text}</span></div>
          case 'numbered': return <div class="p-para" style={{ display: 'flex', gap: 6 }}><span>{b.n}.</span><span>{b.text}</span></div>
          case 'spacer': return <div style={{ height: 8 }} />
          case 'table': return (
            <table><thead><tr>{b.header.map((h, i) => <th class={b.rightAligned?.includes(i) ? 'r' : ''}>{h}</th>)}</tr></thead>
              <tbody>{b.rows.map((r, ri) => <tr class={b.boldLastRow && ri === b.rows.length - 1 ? 'tot' : ''}>{r.map((c, i) => <td class={b.rightAligned?.includes(i) ? 'r' : ''}>{c}</td>)}</tr>)}</tbody></table>)
          case 'infobox': return <div class="box"><b>{b.title}</b>{b.lines.map((l, i) => (i === 0 ? <b class="n">{l}</b> : <div>{l}</div>))}</div>
          case 'check': return <div class="chk"><i><Icon name="check" size={13} color="#fff" /></i>{b.text}</div>
          case 'signature': return (
            <div class="sig">{b.image && <img src={b.image.dataUrl} alt="" data-testid="preview-signature" />}
              <div style={{ color: '#888' }}>........................................</div>
              <div style={{ fontSize: 11, fontStyle: 'italic', marginRight: 18 }}>{b.label}</div></div>)
        }
      })}
      {model.footer && <div class="foot">{model.footer}</div>}
    </div>
  )
}

// ---------- document actions
export function DocActions({ doc, onClose, extra }: { doc: StoredDoc; onClose: () => void; extra?: ComponentChildren }) {
  const nav = useNav()
  return (
    <Sheet onClose={onClose} testid="doc-sheet">
      <div class="row" style={{ justifyContent: 'flex-start' }}><Icon name="check" color="var(--green-mid)" /><h2 style={{ flex: 'none', fontSize: 20 }}>{t('doc_ready')}</h2></div>
      <div class="muted" style={{ margin: '6px 0 14px', wordBreak: 'break-all' }} data-testid="doc-filename">{doc.fileName}</div>
      <div class="card tight">
        <ListRow icon="share" title={t('doc_share')} sub={t('doc_share_sub_web')} onClick={async () => { await shareFile(doc) }} trailing={<span />} testid="doc-share" />
        <ListRow icon="mail" title={t('doc_email')} sub={doc.docType === 'ABSENCE' ? getData().employer.email : t('doc_email_sub')} onClick={async () => { await emailFile(doc) }} trailing={<span />} />
        <ListRow icon="open" title={t('doc_open')} sub={t('doc_open_sub_web')} onClick={() => openFile(doc)} trailing={<span />} testid="doc-open" />
        <ListRow icon="download" title={t('doc_save_phone')} sub={t('doc_save_phone_sub_web')} onClick={() => { downloadFile(doc); nav.toast(t('doc_saved_to_phone')) }} trailing={<span />} testid="doc-download" />
        {extra}
      </div>
    </Sheet>
  )
}

// ---------- toast
export function Toast({ text }: { text: string | null }) {
  const [v, setV] = useState(text)
  useEffect(() => { setV(text) }, [text])
  return v ? <div class="toast" role="status">{v}</div> : null
}
