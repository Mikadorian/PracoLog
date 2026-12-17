import { useEffect, useMemo, useState } from 'preact/hooks'
import { Icon } from './icons'
import { t, monthTitle } from '../i18n'
import { useData } from '../store/app'
import { summaryOf, saveExtra, deleteExtra, reportModel, noticeModel, absenceModel, generateReport, generateNotice, generateAbsence, listDocs, removeDoc, regenerate } from '../store/actions'
import { history, hoursOf } from '../logic/calc'
import { Money } from '../logic/money'
import { addMonths, currentYM, fmtDate, fromIso, isoOf, todayEpoch, ymEq, ymOf, lastDay, type YM } from '../logic/dates'
import { EXTRA_CATEGORIES, profileComplete, type ExtraCategory, type ExtraItem } from '../logic/model'
import { NOTICE_TYPES, type AbsenceParams, type NoticeType } from '../logic/builders'
import type { DocModel } from '../logic/docmodel'
import type { StoredDoc } from '../store/db'
import { AmountRow, Card, Confirm, Dialog, DocActions, DocPreview, ListRow, MonthSwitcher, Radio, Seg, TopBar, BottomBar, useNav, categoryLabel, absenceLabel, dayTypeLabel } from './components'

export function SalaryScreen() {
  const d = useData()
  const nav = useNav()
  const s = summaryOf(nav.month)
  const hist = useMemo(() => history(d.entries, d.extras), [d.entries, d.extras])
  const [edit, setEdit] = useState<ExtraItem | null>(null)
  const [del, setDel] = useState<ExtraItem | null>(null)
  const kind = d.rates.amountsKind
  const newExtra = (): ExtraItem => ({ id: 0, epochDay: ymEq(nav.month, currentYM()) ? todayEpoch() : lastDay(nav.month), name: '', amountCents: 0, description: '', category: 'BONUS', isDeduction: false })
  return (
    <div class="screen" data-testid="screen-salary">
      <h1>{t('salary_title')}</h1>
      <MonthSwitcher month={nav.month} onPrev={() => nav.setMonth(addMonths(nav.month, -1))} onNext={() => nav.setMonth(addMonths(nav.month, 1))} />
      <Card>
        <div style={{ color: 'var(--green-mid)', fontWeight: 650, fontSize: 14 }}>{t(kind === 'GROSS' ? 'home_total_gross' : kind === 'NET' ? 'home_total_net' : 'home_total_estimated')}</div>
        <div style={{ fontSize: 34, fontWeight: 700, color: 'var(--green)' }} data-testid="salary-total">{Money.format(s.totalCents)}</div>
        <div class="muted">{t('hours_value', Money.formatHours(s.totalHours))}</div>
        <hr />
        <AmountRow label={t('pay_weekdays')} value={Money.format(s.weekdayCents)} sub={t('hours_value', Money.formatHours(hoursOf(s, 'WEEKDAY')))} />
        <AmountRow label={t('pay_saturdays')} value={Money.format(s.saturdayCents)} sub={t('hours_value', Money.formatHours(hoursOf(s, 'SATURDAY')))} />
        <AmountRow label={t('pay_other_days')} value={Money.format(s.otherCents)} sub={t('hours_value', Money.formatHours(hoursOf(s, 'OTHER')))} />
        <AmountRow label={t('pay_paid_leave')} value={Money.format(s.paidLeaveCents)} sub={t('days_value', s.paidLeaveDays)} />
        <AmountRow label={t('pay_sick')} value={Money.format(s.sickCents)} sub={t('days_value', s.sickDays)} />
        {s.holidaysOff.length > 0 && <AmountRow label={t('pay_holidays')} value={Money.format(0)} sub={t('days_value', s.holidaysOff.length)} />}
        {s.unpaidDays > 0 && <AmountRow label={t('absence_unpaid')} value={Money.format(0)} sub={t('days_value', s.unpaidDays)} />}
        <AmountRow label={t('pay_extras')} value={Money.format(s.extrasNetCents)} sub={t('extras_sub', Money.format(s.extrasAddCents), Money.format(s.extrasDeductCents))} />
        <hr />
        <AmountRow label={t('total')} value={Money.format(s.totalCents)} bold />
      </Card>
      {s.byDayType.length > 0 && (
        <Card title={t('salary_rates_breakdown')}>
          {s.byDayType.map((l) => <div class="row" style={{ padding: '6px 0' }}><span class={`pill ${l.dayType}`} style={{ flex: 'none' }}>{dayTypeLabel(l.dayType)}</span>
            <span>{t('hours_times_rate', Money.formatHours(l.hours), Money.formatRate(l.rate))}</span><b style={{ flex: 'none' }}>{Money.format(l.amountCents)}</b></div>)}
          {s.absences.map((a) => <div class="row" style={{ padding: '6px 0' }}><span>{absenceLabel(a.type)}: {a.days} × {Money.format(a.perDayCents)}</span><b style={{ flex: 'none' }}>{Money.format(a.amountCents)}</b></div>)}
        </Card>
      )}
      <Card title={t('extras_title')} action={<button class="textbtn" onClick={() => setEdit(newExtra())} data-testid="extra-add"><Icon name="add" size={20} />{t('add')}</button>}>
        {s.extras.length === 0 && <div class="muted">{t('extras_empty')}</div>}
        {s.extras.map((x) => (
          <div class="row" style={{ padding: '8px 0' }}>
            <button style={{ textAlign: 'left' }} onClick={() => setEdit(x)}>
              <div style={{ fontWeight: 550 }}>{x.name}</div>
              <div class="muted small">{(x.isDeduction ? t('deduction') : categoryLabel(x.category)) + ' · ' + fmtDate(x.epochDay) + (x.description ? ' · ' + x.description : '')}</div>
            </button>
            <b style={{ flex: 'none', color: x.isDeduction ? 'var(--red)' : 'var(--green-mid)' }}>{(x.isDeduction ? '−' : '+') + Money.format(x.amountCents)}</b>
            <button class="iconbtn" style={{ flex: 'none' }} onClick={() => setDel(x)} aria-label={t('delete')}><Icon name="delete" color="var(--ink-soft)" /></button>
          </div>
        ))}
      </Card>
      <Card><div class="row" style={{ alignItems: 'flex-start' }}><Icon name="info" color="var(--green-mid)" class="" /><div class="muted" style={{ flex: 1 }}>{t('salary_net_info')}</div></div></Card>
      {hist.length > 0 && <Comparison hist={hist} sel={nav.month} onSelect={nav.setMonth} />}
      <button class="btn big" onClick={() => nav.go({ name: 'report' })} data-testid="salary-report"><Icon name="doc" />{t('generate_report')}</button>
      {edit && <ExtraDialog initial={edit} onClose={() => setEdit(null)} onSave={(x) => { saveExtra(x); nav.setMonth(ymOf(x.epochDay)); setEdit(null) }} />}
      {del && <Confirm title={t('extra_delete_title')} text={t('extra_delete_text', del.name)} confirm={t('delete')} onConfirm={() => deleteExtra(del.id)} onClose={() => setDel(null)} />}
    </div>
  )
}

function Comparison({ hist, sel, onSelect }: { hist: ReturnType<typeof history>; sel: YM; onSelect: (m: YM) => void }) {
  const last = hist.slice(0, 6).reverse()
  const max = Math.max(1, ...last.map((m) => m.totalCents))
  return (
    <Card title={t('compare_title')}>
      <div class="bars">
        {last.map((m) => (
          <button class={`b ${ymEq(m.month, sel) ? 'sel' : ''}`} onClick={() => onSelect(m.month)}>
            <span>{Money.formatNumber(m.totalCents).split(',')[0]}</span>
            <div class="bar" style={{ height: `${Math.max(2, (Math.max(0, m.totalCents) / max) * 75)}%` }} />
            <span style={{ fontWeight: ymEq(m.month, sel) ? 700 : 400 }}>{monthTitle(m.month.year, m.month.month).slice(0, 3)}</span>
          </button>
        ))}
      </div>
      <hr />
      {hist.slice(0, 12).map((m, i) => {
        const prev = hist[i + 1]
        const diff = prev ? m.totalCents - prev.totalCents : null
        return (
          <button class="row" style={{ width: '100%', padding: '8px 0', textAlign: 'left' }} onClick={() => onSelect(m.month)}>
            <div><div style={{ fontWeight: ymEq(m.month, sel) ? 700 : 400 }}>{monthTitle(m.month.year, m.month.month)}</div><div class="muted small">{t('hours_value', Money.formatHours(m.totalHours))}</div></div>
            <div style={{ textAlign: 'right' }}><b>{Money.format(m.totalCents)}</b>
              {diff != null && <div class="small" style={{ color: diff >= 0 ? 'var(--green-mid)' : 'var(--red)' }}>{(diff >= 0 ? '+' : '') + Money.format(diff)}</div>}</div>
          </button>
        )
      })}
    </Card>
  )
}

function ExtraDialog({ initial, onClose, onSave }: { initial: ExtraItem; onClose: () => void; onSave: (x: ExtraItem) => void }) {
  const [name, setName] = useState(initial.name)
  const [amount, setAmount] = useState(initial.amountCents ? Money.formatNumber(initial.amountCents).replace(/\u00A0/g, '') : '')
  const [desc, setDesc] = useState(initial.description)
  const [cat, setCat] = useState<ExtraCategory>(initial.category)
  const [ded, setDed] = useState(initial.isDeduction)
  const [day, setDay] = useState(initial.epochDay)
  const [err, setErr] = useState(false)
  const v = Money.parse(amount)
  const ok = name.trim() !== '' && v != null && v > 0
  return (
    <Dialog title={t(initial.id ? 'extra_edit' : 'extra_new')} onClose={onClose} actions={<>
      <button class="textbtn" onClick={onClose}>{t('cancel')}</button>
      <button class="textbtn" data-testid="extra-save" onClick={() => (ok ? onSave({ ...initial, name: name.trim(), amountCents: Money.toCents(v!), description: desc.trim(), category: cat, isDeduction: ded, epochDay: day }) : setErr(true))}>{t('save')}</button>
    </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Seg value={ded ? 'D' : 'A'} options={[['A', t('addition')], ['D', t('deduction')]]} onChange={(x) => setDed(x === 'D')} />
        {!ded && <div class="chipset">{EXTRA_CATEGORIES.map((c) => <button class={`fchip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{categoryLabel(c)}</button>)}</div>}
        <div class="field"><label>{t('field_name')}</label><input class={`input ${err && !name.trim() ? 'err' : ''}`} value={name} placeholder={ded ? t('deduction') : categoryLabel(cat)} data-testid="extra-name" onInput={(e) => setName((e.target as HTMLInputElement).value.slice(0, 80))} /></div>
        <div class="field"><label>{t('field_amount')}</label><div class="suffix"><input class={`input ${err && !(v && v > 0) ? 'err' : ''}`} inputMode="decimal" value={amount} data-testid="extra-amount" onInput={(e) => setAmount((e.target as HTMLInputElement).value.replace(/[^0-9.,]/g, '').slice(0, 10))} /><span>zł</span></div></div>
        <div class="field"><label>{t('date')}</label><input class="input" type="date" value={isoOf(day)} onInput={(e) => { const x = fromIso((e.target as HTMLInputElement).value); if (x != null) setDay(x) }} /></div>
        <div class="field"><label>{t('field_description')}</label><input class="input" value={desc} onInput={(e) => setDesc((e.target as HTMLInputElement).value.slice(0, 200))} /></div>
      </div>
    </Dialog>
  )
}

export function DocumentsScreen() {
  useData()
  const nav = useNav()
  const [docs, setDocs] = useState<StoredDoc[]>([])
  const [sel, setSel] = useState<StoredDoc | null>(null)
  const [del, setDel] = useState<StoredDoc | null>(null)
  const reload = () => listDocs().then(setDocs)
  useEffect(() => { reload() }, [])
  return (
    <div class="screen" data-testid="screen-documents">
      <h1>{t('documents_title')}</h1>
      <Card>
        <div style={{ color: 'var(--green-mid)', fontWeight: 650, marginBottom: 8 }}>{t('report_for_month')}</div>
        <MonthSwitcher month={nav.month} onPrev={() => nav.setMonth(addMonths(nav.month, -1))} onNext={() => nav.setMonth(addMonths(nav.month, 1))} />
        <button class="btn big" style={{ marginTop: 12 }} onClick={() => nav.go({ name: 'report' })} data-testid="generate-report"><Icon name="doc" />{t('generate_report_caps')}</button>
      </Card>
      <Card title={t('company_documents')}>
        <ListRow icon="campaign" title={t('notice_title')} sub={t('notice_sub')} onClick={() => nav.go({ name: 'notice' })} testid="open-notice" />
        <ListRow icon="event" title={t('absence_notice_title')} sub={t('absence_notice_sub')} onClick={() => nav.go({ name: 'absence' })} testid="open-absence" />
      </Card>
      <Card title={t('archive_title')} testid="archive">
        {docs.length === 0 && <div class="muted">{t('archive_empty')}</div>}
        {docs.map((d) => <ListRow icon={d.format === 'PDF' ? 'doc' : 'edit'} title={d.title} sub={`${d.format} · ${new Date(d.createdAt).toLocaleString()}`} onClick={() => setSel(d)} trailing={<span />} />)}
      </Card>
      {sel && <DocActions doc={sel} onClose={() => setSel(null)} extra={<>
        <ListRow icon="refresh" title={t('doc_regenerate')} onClick={async () => { const n = await regenerate(sel); setSel(n); reload(); nav.toast(t('doc_regenerated')) }} trailing={<span />} />
        <ListRow icon="delete" title={t('delete')} onClick={() => setDel(sel)} trailing={<span />} />
      </>} />}
      {del && <Confirm title={t('doc_delete_title')} text={t('doc_delete_text', del.fileName)} confirm={t('delete')} onConfirm={async () => { await removeDoc(del.id); setSel(null); reload() }} onClose={() => setDel(null)} />}
    </div>
  )
}

function PreviewGenerate({ title, testid, model, header, check, generate }: { title: string; testid: string; model: DocModel; header?: preact.ComponentChildren; check?: () => boolean; generate: (f: 'DOCX' | 'PDF') => Promise<StoredDoc> }) {
  const nav = useNav()
  const [busy, setBusy] = useState(false)
  const [doc, setDoc] = useState<StoredDoc | null>(null)
  const run = async (f: 'DOCX' | 'PDF') => {
    if (check && !check()) return
    setBusy(true)
    try { setDoc(await generate(f)) } catch (e) { console.error(e); nav.toast(t('error_generic')) } finally { setBusy(false) }
  }
  return (
    <div class="screen sub" data-testid={testid}>
      <TopBar title={title} onBack={nav.back} />
      {header}
      <div class="kicker">{t('preview_label')}</div>
      <DocPreview model={model} />
      <div style={{ height: 40 }} />
      <BottomBar><div class="row">
        <button class="btn" disabled={busy} onClick={() => run('DOCX')} data-testid="gen-docx"><Icon name="doc" />{t('generate_docx')}</button>
        <button class="btn outline" disabled={busy} onClick={() => run('PDF')} data-testid="gen-pdf"><Icon name="doc" />{t('generate_pdf')}</button>
      </div></BottomBar>
      {busy && <div class="dialog-bg"><div class="spinner" /></div>}
      {doc && <DocActions doc={doc} onClose={() => setDoc(null)} />}
    </div>
  )
}

function useProfileCheck(): [() => boolean, preact.ComponentChildren] {
  const d = useData()
  const nav = useNav()
  const [ask, setAsk] = useState(false)
  const dialog = ask && (
    <Dialog title={t('profile_missing_title')} onClose={() => setAsk(false)} actions={<>
      <button class="textbtn" onClick={() => setAsk(false)}>{t('cancel')}</button>
      <button class="textbtn" onClick={() => { setAsk(false); nav.tab('profile') }} data-testid="go-profile">{t('go_to_profile')}</button></>}>
      <div class="muted">{t('profile_missing_text')}</div>
    </Dialog>
  )
  return [() => { if (!profileComplete(d.profile)) { setAsk(true); return false } return true }, dialog]
}

export function ReportScreen() {
  useData()
  const nav = useNav()
  const s = summaryOf(nav.month)
  const [check, dialog] = useProfileCheck()
  return (<>
    <PreviewGenerate title={t('report_title_month', monthTitle(nav.month.year, nav.month.month))} testid="screen-report" model={reportModel(nav.month)} check={check}
      header={s.isEmpty && <Card><div style={{ color: 'var(--amber)' }}>{t('report_empty_warning')}</div></Card>}
      generate={(f) => generateReport(nav.month, f)} />
    {dialog}
  </>)
}

export function NoticeScreen() {
  useData()
  return <PreviewGenerate title={t('notice_short')} testid="screen-notice" model={noticeModel()} generate={(f) => generateNotice(f)} />
}

const noticeLabel = (n: NoticeType) => t(({ SICK: 'notice_type_sick', ON_DEMAND: 'notice_type_on_demand', PAID: 'notice_type_paid', UNPAID: 'notice_type_unpaid', OTHER: 'notice_type_other' } as const)[n])

export function AbsenceScreen() {
  const d = useData()
  const [check, dialog] = useProfileCheck()
  const [p, setP] = useState<AbsenceParams>({ type: 'SICK', from: todayEpoch(), to: todayEpoch(), otherText: '', comment: '' })
  const params = { ...p, to: Math.max(p.from, p.to) }
  return (<>
    <PreviewGenerate title={t('absence_notice_title')} testid="screen-absence" model={absenceModel(params)} check={check} generate={(f) => generateAbsence(params, f)}
      header={<>
        <Card>
          <div class="flabel">{t('field_absence_type')}</div>
          {NOTICE_TYPES.map((n) => <Radio on={p.type === n} label={noticeLabel(n)} onClick={() => setP({ ...p, type: n })} testid={`notice-${n}`} />)}
          {p.type === 'OTHER' && <input class="input" placeholder={t('notice_other_hint')} value={p.otherText} onInput={(e) => setP({ ...p, otherText: (e.target as HTMLInputElement).value.slice(0, 100) })} />}
        </Card>
        <Card>
          <div class="row">
            <div class="field"><label>{t('notice_from')}</label><input class="input" type="date" value={isoOf(p.from)} data-testid="notice-from" onInput={(e) => { const v = fromIso((e.target as HTMLInputElement).value); if (v != null) setP({ ...p, from: v, to: Math.max(v, p.to) }) }} /></div>
            <div class="field"><label>{t('notice_to')}</label><input class="input" type="date" value={isoOf(params.to)} min={isoOf(p.from)} data-testid="notice-to" onInput={(e) => { const v = fromIso((e.target as HTMLInputElement).value); if (v != null) setP({ ...p, to: v }) }} /></div>
          </div>
          <div class="field" style={{ marginTop: 10 }}><label>{t('notice_comment')}</label><textarea class="input" value={p.comment} onInput={(e) => setP({ ...p, comment: (e.target as HTMLTextAreaElement).value.slice(0, 300) })} /></div>
          <div class="muted small" style={{ marginTop: 8 }}>{t('notice_recipient', `${d.employer.shortName}, ${d.employer.email}`)}<br />{t('notice_disclaimer')}</div>
        </Card>
      </>} />
    {dialog}
  </>)
}
