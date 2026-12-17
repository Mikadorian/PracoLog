import { useEffect, useRef, useState } from 'preact/hooks'
import { Icon } from './icons'
import { t, setLang } from '../i18n'
import { useData, update } from '../store/app'
import { saveProfile, saveRates, saveEmployer, resetEmployer, addWorkplace, renameWorkplace, deleteWorkplace, exportBackup, importBackup, saveSignature, clearSignature, setSignatureEnabled } from '../store/actions'
import { Money, Rates } from '../logic/money'
import { DEFAULT_EMPLOYER, fullName, type AmountsKind, type EmployerData, type RateSettings } from '../logic/model'
import { cleanSignature, INK } from '../logic/signature'
import { Card, Confirm, Dialog, ListRow, Radio, Switch, TopBar, BottomBar, useNav } from './components'

declare const __APP_VERSION__: string

export function ProfileScreen() {
  const d = useData()
  const nav = useNav()
  const [p, setP] = useState(d.profile)
  // re-sync the form only when the stored profile really changes (save / backup import)
  const seen = useRef(d.profile)
  if (seen.current !== d.profile) { seen.current = d.profile; setP(d.profile) }
  const changed = JSON.stringify(p) !== JSON.stringify(d.profile)
  const [confirmImport, setConfirmImport] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const field = (k: keyof typeof p, label: string, testid?: string, area = false) => (
    <div class="field" style={{ marginTop: 10 }}><label>{label}</label>
      {area ? <textarea class="input" value={p[k]} onInput={(e) => setP({ ...p, [k]: (e.target as HTMLTextAreaElement).value.slice(0, 160) })} />
        : <input class="input" value={p[k]} data-testid={testid} onInput={(e) => setP({ ...p, [k]: (e.target as HTMLInputElement).value.slice(0, 60) })} />}
    </div>
  )
  const initials = (d.profile.firstName.slice(0, 1) + d.profile.lastName.slice(0, 1)).toUpperCase() || '?'
  return (
    <div class="screen" data-testid="screen-profile">
      <h1>{t('profile_title')}</h1>
      <Card><div class="row" style={{ justifyContent: 'flex-start' }}><div class="avatar">{initials}</div>
        <div><div style={{ fontSize: 20, fontWeight: 650 }} data-testid="profile-name">{fullName(d.profile) || t('profile_no_name')}</div><div class="muted">{d.employer.shortName}</div></div></div></Card>
      <Card title={t('my_data')}>
        {field('firstName', t('first_name'), 'profile-first')}
        {field('lastName', t('last_name'), 'profile-last')}
        {field('position', t('position'), 'profile-position')}
        {field('city', t('city'), 'profile-city')}
        {field('address', t('employee_address'), undefined, true)}
        <div class="muted small" style={{ margin: '8px 0 12px' }}>{t('profile_used_in_docs')}</div>
        <button class="btn" disabled={!changed} onClick={() => { saveProfile(p); nav.toast(t('saved')) }} data-testid="profile-save">{t('save')}</button>
      </Card>
      <SignatureCard />
      <Card title={t('settings')}>
        <ListRow icon="business" title={t('employer_title')} sub={`${d.employer.shortName} • NIP ${d.employer.nip}`} onClick={() => nav.go({ name: 'employer' })} testid="open-employer" />
        <ListRow icon="money" title={t('rates_title')} sub={t('rates_sub', Money.formatRate(d.rates.weekdayRate), Money.formatRate(d.rates.saturdayRate))} onClick={() => nav.go({ name: 'rates' })} testid="open-rates" />
        <ListRow icon="place" title={t('workplaces_title')} sub={t('workplaces_sub', d.workplaces.length)} onClick={() => nav.go({ name: 'workplaces' })} testid="open-workplaces" />
      </Card>
      <Card title={t('language')}>
        <div class="row" style={{ alignItems: 'flex-start' }}><Icon name="lang" color="var(--green-mid)" /><div class="muted" style={{ flex: 1 }}>{t('language_info')}</div></div>
        <Radio on={d.lang === 'pl'} label="Polski" onClick={() => { setLang('pl'); update((x) => ({ ...x, lang: 'pl' })) }} testid="lang-pl" />
        <Radio on={d.lang === 'uk'} label="Українська" onClick={() => { setLang('uk'); update((x) => ({ ...x, lang: 'uk' })) }} testid="lang-uk" />
      </Card>
      <Card title={t('backup_title')}>
        <div class="muted">{t('backup_info')} {t('backup_compat')}</div>
        <ListRow icon="upload" title={t('backup_export')} sub={t('backup_export_sub')} onClick={() => exportBackup()} trailing={<span />} testid="backup-export" />
        <ListRow icon="download" title={t('backup_import')} sub={t('backup_import_sub')} onClick={() => setConfirmImport(true)} trailing={<span />} testid="backup-import" />
        <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} data-testid="backup-file" onChange={async (e) => {
          const f = (e.target as HTMLInputElement).files?.[0]
          if (!f) return
          try { const n = await importBackup(await f.text()); nav.toast(t('backup_import_ok', n)) } catch { nav.toast(t('backup_error')) }
          ;(e.target as HTMLInputElement).value = ''
        }} />
      </Card>
      <Card><div class="row" style={{ alignItems: 'flex-start' }}><Icon name="lock" color="var(--green-mid)" />
        <div style={{ flex: 1 }}><b>{t('privacy_title')}</b><div class="muted">{t('privacy_text')} {t('storage_note')}</div><div class="muted small" style={{ marginTop: 6 }}>PracoLog Web {__APP_VERSION__}</div></div></div></Card>
      {confirmImport && <Confirm title={t('backup_import_title')} text={t('backup_import_text')} confirm={t('backup_import_confirm')} onConfirm={() => fileRef.current?.click()} onClose={() => setConfirmImport(false)} />}
    </div>
  )
}

function SignatureCard() {
  const d = useData()
  const nav = useNav()
  const camRef = useRef<HTMLInputElement>(null)
  const galRef = useRef<HTMLInputElement>(null)
  const [del, setDel] = useState(false)
  const onFile = (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0]
    ;(e.target as HTMLInputElement).value = ''
    if (f) nav.go({ name: 'sigEdit', file: f })
  }
  return (
    <Card title={t('signature_title')} testid="signature-card">
      <div class="muted">{t('signature_info')}</div>
      <div style={{ height: 10 }} />
      <SigSheet src={d.signature?.dataUrl ?? null} empty={t('signature_none')} />
      <ListRow icon="camera" title={t('signature_photo')} sub={t('signature_photo_sub')} onClick={() => camRef.current?.click()} testid="signature-photo" />
      <ListRow icon="image" title={t('signature_gallery')} sub={t('signature_gallery_sub')} onClick={() => galRef.current?.click()} testid="signature-gallery" />
      <ListRow icon="edit" title={t('signature_draw')} sub={t('signature_draw_sub')} onClick={() => nav.go({ name: 'sigDraw' })} testid="signature-draw" />
      <input ref={camRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={onFile} />
      <input ref={galRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onFile} data-testid="signature-file" />
      {d.signature && (<>
        <div class="row" style={{ marginTop: 6 }}><span>{t('signature_use')}</span><span style={{ flex: 'none' }}><Switch on={d.signatureEnabled} onChange={setSignatureEnabled} testid="signature-switch" /></span></div>
        <button class="textbtn red" onClick={() => setDel(true)}><Icon name="delete" size={20} />{t('signature_delete')}</button>
      </>)}
      {del && <Confirm title={t('signature_delete_title')} text={t('signature_delete_text')} confirm={t('delete')} onConfirm={clearSignature} onClose={() => setDel(false)} />}
    </Card>
  )
}

function SigSheet({ src, empty }: { src: string | null; empty: string }) {
  return (
    <div class="sigsheet" data-testid="signature-sheet">
      <div class="imgwrap">{src ? <img src={src} alt="" data-testid="signature-image" /> : <div class="muted" style={{ paddingBottom: 30 }}>{empty}</div>}</div>
      <div style={{ color: 'var(--ink-soft)' }}>..........................................................</div>
      <div class="muted small">{t('signature_line')}</div>
    </div>
  )
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('decode'))
    img.src = url
  })
}

/** Photo → cleaned signature (paper, shadows and table removed, cropped). */
export function SignatureEditScreen({ file }: { file: File }) {
  const nav = useNav()
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [err, setErr] = useState(false)
  const [rot, setRot] = useState(0)
  const [sens, setSens] = useState(0.5)
  const [res, setRes] = useState<{ url: string; w: number; h: number } | null>(null)
  const [busy, setBusy] = useState(true)
  useEffect(() => { loadImage(file).then(setImg).catch(() => { setErr(true); setBusy(false) }) }, [file])
  useEffect(() => {
    if (!img) return
    setBusy(true)
    const tm = setTimeout(() => {
      const max = 1000
      const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      const w0 = Math.round(img.naturalWidth * f), h0 = Math.round(img.naturalHeight * f)
      const swap = rot % 180 !== 0
      const c = document.createElement('canvas')
      c.width = swap ? h0 : w0; c.height = swap ? w0 : h0
      const g = c.getContext('2d', { willReadFrequently: true })!
      g.translate(c.width / 2, c.height / 2); g.rotate((rot * Math.PI) / 180); g.drawImage(img, -w0 / 2, -h0 / 2, w0, h0)
      const data = g.getImageData(0, 0, c.width, c.height)
      const r = cleanSignature(data.data, c.width, c.height, sens)
      if (r) {
        const o = document.createElement('canvas'); o.width = r.width; o.height = r.height
        o.getContext('2d')!.putImageData(new ImageData(r.rgba as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0)
        setRes({ url: o.toDataURL('image/png'), w: r.width, h: r.height })
      } else setRes(null)
      setBusy(false)
    }, 120)
    return () => clearTimeout(tm)
  }, [img, rot, sens])
  return (
    <div class="screen sub" data-testid="screen-sig-edit">
      <TopBar title={t('signature_edit_title')} onBack={nav.back} />
      <Card title={t('signature_result')}>
        {busy ? <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div class="spinner" /></div> : <SigSheet src={res?.url ?? null} empty={t('signature_not_found')} />}
        <div style={{ marginTop: 12, fontWeight: 600 }}>{t('signature_sensitivity')}</div>
        <input class="slider" type="range" min="0" max="1" step="0.05" value={sens} onInput={(e) => setSens(Number((e.target as HTMLInputElement).value))} />
        <div class="muted small">{t('signature_sensitivity_info')}</div>
      </Card>
      {err && <div style={{ color: 'var(--red)' }}>{t('signature_load_error')}</div>}
      {img && <Card title={t('signature_original')}><img src={img.src} alt="" style={{ width: '100%', maxHeight: 220, objectFit: 'contain', transform: `rotate(${rot}deg)` }} /></Card>}
      <Card><div class="row" style={{ alignItems: 'flex-start' }}><Icon name="info" color="var(--green-mid)" /><div class="muted" style={{ flex: 1 }}>{t('signature_tips')}</div></div></Card>
      <div style={{ height: 40 }} />
      <BottomBar><div class="row">
        <button class="btn outline" disabled={!img} onClick={() => setRot((rot + 90) % 360)}><Icon name="rotate" />{t('signature_rotate')}</button>
        <button class="btn" disabled={!res || busy} data-testid="signature-save" onClick={() => { if (res) { saveSignature({ dataUrl: res.url, width: res.w, height: res.h }); nav.toast(t('signature_saved')); nav.back() } }}>{t('save')}</button>
      </div></BottomBar>
    </div>
  )
}

export function SignatureDrawScreen() {
  const nav = useNav()
  const ref = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<[number, number][][]>([])
  const [count, setCount] = useState(0)
  const draw = () => {
    const c = ref.current!
    const dpr = window.devicePixelRatio || 1
    const g = c.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, c.width, c.height)
    const h = c.height / dpr, w = c.width / dpr
    g.strokeStyle = '#D9D8D1'; g.lineWidth = 1; g.beginPath(); g.moveTo(16, h * 0.78); g.lineTo(w - 16, h * 0.78); g.stroke()
    g.strokeStyle = `rgb(${INK.join(',')})`; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'
    for (const s of strokes.current) { if (s.length < 2) continue; g.beginPath(); g.moveTo(s[0][0], s[0][1]); s.slice(1).forEach(([x, y]) => g.lineTo(x, y)); g.stroke() }
  }
  useEffect(() => {
    const c = ref.current!
    const dpr = window.devicePixelRatio || 1
    const r = c.getBoundingClientRect()
    c.width = r.width * dpr; c.height = r.height * dpr
    draw()
  }, [])
  const pos = (e: PointerEvent): [number, number] => { const r = ref.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const save = () => {
    const all = strokes.current.flat()
    if (all.length < 2) return
    const scale = 2, pad = 8
    const minX = Math.min(...all.map((p) => p[0])) - pad, minY = Math.min(...all.map((p) => p[1])) - pad
    const maxX = Math.max(...all.map((p) => p[0])) + pad, maxY = Math.max(...all.map((p) => p[1])) + pad
    const o = document.createElement('canvas')
    o.width = Math.max(2, Math.round((maxX - minX) * scale)); o.height = Math.max(2, Math.round((maxY - minY) * scale))
    const g = o.getContext('2d')!
    g.scale(scale, scale); g.translate(-minX, -minY)
    g.strokeStyle = `rgb(${INK.join(',')})`; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'
    for (const s of strokes.current) { if (s.length < 2) continue; g.beginPath(); g.moveTo(s[0][0], s[0][1]); s.slice(1).forEach(([x, y]) => g.lineTo(x, y)); g.stroke() }
    saveSignature({ dataUrl: o.toDataURL('image/png'), width: o.width, height: o.height })
    nav.toast(t('signature_saved'))
    nav.back()
  }
  return (
    <div class="screen sub" data-testid="screen-sig-draw">
      <TopBar title={t('signature_draw')} onBack={nav.back} />
      <div class="muted">{t('signature_draw_hint')}</div>
      <canvas ref={ref} class="pad" data-testid="signature-pad"
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); strokes.current.push([pos(e)]); draw() }}
        onPointerMove={(e) => { if (e.buttons === 0 && e.pointerType === 'mouse') return; const s = strokes.current[strokes.current.length - 1]; if (s && (e.target as Element).hasPointerCapture(e.pointerId)) { s.push(pos(e)); draw() } }}
        onPointerUp={() => setCount(strokes.current.filter((s) => s.length > 1).length)} />
      <BottomBar><div class="row">
        <button class="btn outline" onClick={() => { strokes.current = []; setCount(0); draw() }}>{t('signature_clear')}</button>
        <button class="btn" disabled={count === 0} onClick={save} data-testid="signature-draw-save">{t('save')}</button>
      </div></BottomBar>
    </div>
  )
}

export function RatesScreen() {
  const d = useData()
  const nav = useNav()
  const [v, setV] = useState({
    weekday: Money.toInput(d.rates.weekdayRate), saturday: Money.toInput(d.rates.saturdayRate), other: Money.toInput(d.rates.otherRate),
    paid: Money.toInput(d.rates.paidLeavePerDay), base: Money.toInput(d.rates.sickBase), pct: Money.toInput(d.rates.sickPercent),
  })
  const [kind, setKind] = useState<AmountsKind>(d.rates.amountsKind)
  const num = (s: string) => Money.parse(s) ?? 0
  const f = (k: keyof typeof v, label: string, suffix: string) => (
    <div class="field" style={{ marginBottom: 10 }}><label>{label}</label>
      <div class="suffix"><input class="input" inputMode="decimal" value={v[k]} data-testid={`rate-${k}`} onInput={(e) => setV({ ...v, [k]: (e.target as HTMLInputElement).value.replace(/[^0-9.,]/g, '').slice(0, 8) })} /><span>{suffix}</span></div></div>
  )
  const sick = Rates.sickPerDayCents({ ...d.rates, sickBase: num(v.base), sickPercent: num(v.pct) } as RateSettings)
  return (
    <div class="screen sub" data-testid="screen-rates">
      <TopBar title={t('rates_title')} onBack={nav.back} />
      <Card title={t('rates_hourly')}>
        <div class="muted" style={{ marginBottom: 10 }}>{t('rates_hourly_info')}</div>
        {f('weekday', t('rate_weekday'), 'zł/h')}{f('saturday', t('rate_saturday'), 'zł/h')}{f('other', t('rate_other'), 'zł/h')}
      </Card>
      <Card title={t('rates_absence')}>
        {f('paid', t('rate_paid_leave'), 'zł')}{f('base', t('rate_sick_base'), 'zł')}{f('pct', t('rate_sick_percent'), '%')}
        <div style={{ color: 'var(--green-mid)', fontWeight: 650 }} data-testid="sick-result">{t('rate_sick_result', Money.format(sick))}</div>
        <div class="muted small">{t('rates_absence_info')}</div>
      </Card>
      <Card title={t('amounts_kind_title')}>
        <div class="muted">{t('amounts_kind_info')}</div>
        {(['UNSPECIFIED', 'GROSS', 'NET'] as AmountsKind[]).map((k) => <Radio on={kind === k} label={t(k === 'GROSS' ? 'amounts_gross' : k === 'NET' ? 'amounts_net' : 'amounts_unspecified')} onClick={() => setKind(k)} />)}
      </Card>
      <div style={{ height: 40 }} />
      <BottomBar><button class="btn" data-testid="rates-save" onClick={() => {
        saveRates({ weekdayRate: num(v.weekday), saturdayRate: num(v.saturday), otherRate: num(v.other), paidLeavePerDay: num(v.paid), sickBase: num(v.base), sickPercent: Math.min(100, Math.max(0, num(v.pct))), amountsKind: kind })
        nav.toast(t('saved')); nav.back()
      }}>{t('save')}</button></BottomBar>
    </div>
  )
}

export function WorkplacesScreen() {
  const d = useData()
  const nav = useNav()
  const [name, setName] = useState('')
  const [ren, setRen] = useState<{ old: string; v: string } | null>(null)
  const [del, setDel] = useState<string | null>(null)
  return (
    <div class="screen sub" data-testid="screen-workplaces">
      <TopBar title={t('workplaces_title')} onBack={nav.back} />
      <Card title={t('workplace_add')}>
        <div class="row">
          <input class="input" value={name} placeholder={t('field_workplace_hint')} onInput={(e) => setName((e.target as HTMLInputElement).value.slice(0, 60))} data-testid="workplace-new" />
          <button class="iconbtn" style={{ flex: 'none', background: 'var(--green)' }} onClick={() => { if (name.trim()) { if (addWorkplace(name)) setName(''); else nav.toast(t('workplace_exists')) } }} aria-label={t('add')} data-testid="workplace-add"><Icon name="add" color="#fff" /></button>
        </div>
      </Card>
      <Card title={t('workplaces_list')}>
        {d.workplaces.length === 0 && <div class="muted">{t('workplaces_empty')}</div>}
        {d.workplaces.map((w) => <ListRow icon="place" title={w} trailing={<span style={{ display: 'flex' }}>
          <button class="iconbtn" onClick={() => setRen({ old: w, v: w })} aria-label={t('edit')}><Icon name="edit" color="var(--ink-soft)" /></button>
          <button class="iconbtn" onClick={() => setDel(w)} aria-label={t('delete')}><Icon name="delete" color="var(--red)" /></button></span>} />)}
        <div class="muted small" style={{ marginTop: 6 }}>{t('workplaces_info')}</div>
      </Card>
      {ren && <Dialog title={t('workplace_rename')} onClose={() => setRen(null)} actions={<>
        <button class="textbtn" onClick={() => setRen(null)}>{t('cancel')}</button>
        <button class="textbtn" onClick={() => { if (renameWorkplace(ren.old, ren.v)) setRen(null); else nav.toast(t('workplace_exists')) }}>{t('save')}</button></>}>
        <input class="input" value={ren.v} onInput={(e) => setRen({ ...ren, v: (e.target as HTMLInputElement).value.slice(0, 60) })} />
      </Dialog>}
      {del && <Confirm title={t('workplace_delete_title')} text={t('workplace_delete_text', del)} confirm={t('delete')} onConfirm={() => deleteWorkplace(del)} onClose={() => setDel(null)} />}
    </div>
  )
}

export function EmployerScreen() {
  const d = useData()
  const nav = useNav()
  const [e, setE] = useState<EmployerData>(d.employer)
  const [ask, setAsk] = useState<'save' | 'reset' | null>(null)
  const changed = JSON.stringify(e) !== JSON.stringify(d.employer)
  const groups: [string, (keyof EmployerData)[]][] = [
    ['employer_group_name', ['fullName', 'shortName', 'legalForm', 'shareCapital']],
    ['employer_group_ids', ['nip', 'regon', 'krs']],
    ['employer_group_address', ['street', 'postalCode', 'city', 'country', 'voivodeship', 'county', 'commune', 'email', 'slogan']],
  ]
  const labelKey: Record<keyof EmployerData, string> = {
    fullName: 'employer_full_name', shortName: 'employer_short_name', legalForm: 'employer_legal_form', shareCapital: 'employer_capital',
    nip: 'employer_nip', regon: 'employer_regon', krs: 'employer_krs', street: 'employer_street', postalCode: 'employer_postal', city: 'employer_city',
    country: 'employer_country', voivodeship: 'employer_voivodeship', county: 'employer_county', commune: 'employer_commune', email: 'employer_email', slogan: 'employer_slogan',
  }
  return (
    <div class="screen sub" data-testid="screen-employer">
      <TopBar title={t('employer_title')} onBack={nav.back} />
      <Card><div class="row" style={{ alignItems: 'flex-start' }}><Icon name="info" color="var(--green-mid)" /><div class="muted" style={{ flex: 1 }}>{t('employer_info')}</div></div></Card>
      {groups.map(([g, keys]) => (
        <Card title={t(g)}>{keys.map((k) => (
          <div class="field" style={{ marginBottom: 10 }}><label>{t(labelKey[k])}</label>
            <input class="input" value={e[k]} data-testid={`employer-${k}`} onInput={(ev) => setE({ ...e, [k]: (ev.target as HTMLInputElement).value.slice(0, 120) })} /></div>))}
        </Card>
      ))}
      <div style={{ height: 40 }} />
      <BottomBar><div class="row">
        <button class="btn outline" onClick={() => setAsk('reset')}>{t('employer_reset')}</button>
        <button class="btn" disabled={!changed} onClick={() => setAsk('save')} data-testid="employer-save">{t('save')}</button>
      </div></BottomBar>
      {ask === 'save' && <Confirm title={t('employer_save_title')} text={t('employer_save_text')} confirm={t('save')} destructive={false} onConfirm={() => { saveEmployer(e); nav.toast(t('saved')) }} onClose={() => setAsk(null)} />}
      {ask === 'reset' && <Confirm title={t('employer_reset_title')} text={t('employer_reset_text')} confirm={t('employer_reset')} onConfirm={() => { resetEmployer(); setE({ ...DEFAULT_EMPLOYER }); nav.toast(t('saved')) }} onClose={() => setAsk(null)} />}
    </div>
  )
}
