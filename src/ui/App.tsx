import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Icon } from './icons'
import { t } from '../i18n'
import { useData, update } from '../store/app'
import { currentYM, type YM } from '../logic/dates'
import { NavCtx, Toast, Dialog, type Route, type Nav } from './components'
import { HomeScreen, HoursScreen, EntryScreen } from './screens1'
import { SalaryScreen, DocumentsScreen, ReportScreen, NoticeScreen, AbsenceScreen } from './screens2'
import { ProfileScreen, RatesScreen, WorkplacesScreen, EmployerScreen, SignatureEditScreen, SignatureDrawScreen } from './screens3'

type Tab = Extract<Route, { name: 'tab' }>['tab']
const TABS: [Tab, string, string][] = [
  ['home', 'nav_home', 'home'], ['hours', 'nav_hours', 'clock'], ['salary', 'nav_salary', 'wallet'], ['documents', 'nav_documents', 'doc'], ['profile', 'nav_profile', 'person'],
]

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true

export function App() {
  const d = useData()
  const [stack, setStack] = useState<Route[]>([{ name: 'tab', tab: 'home' }])
  const [month, setMonth] = useState<YM>(currentYM())
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number>()
  const route = stack[stack.length - 1]
  const [showInstall, setShowInstall] = useState(() => isIos() && !isStandalone() && !d.installHintShown)

  // Hardware/browser back = in-app back
  useEffect(() => {
    const onPop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [stack.length, route.name === 'tab' ? route.tab : ''])

  const nav: Nav = useMemo(() => ({
    go: (r) => { history.pushState({}, ''); setStack((s) => [...s, r]) },
    back: () => { if (stack.length > 1) history.back() },
    tab: (tab) => { const n = stack.length - 1; setStack([{ name: 'tab', tab }]); if (n > 0) history.go(-n) },
    month, setMonth,
    toast: (s) => { setToast(s); clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(null), 2200) },
  }), [stack, month])

  let screen
  switch (route.name) {
    case 'tab': screen = route.tab === 'home' ? <HomeScreen /> : route.tab === 'hours' ? <HoursScreen /> : route.tab === 'salary' ? <SalaryScreen /> : route.tab === 'documents' ? <DocumentsScreen /> : <ProfileScreen />; break
    case 'entry': screen = <EntryScreen key={`${route.id}-${route.day}`} id={route.id} day={route.day} />; break
    case 'report': screen = <ReportScreen />; break
    case 'notice': screen = <NoticeScreen />; break
    case 'absence': screen = <AbsenceScreen />; break
    case 'rates': screen = <RatesScreen />; break
    case 'workplaces': screen = <WorkplacesScreen />; break
    case 'employer': screen = <EmployerScreen />; break
    case 'sigEdit': screen = <SignatureEditScreen file={route.file} />; break
    case 'sigDraw': screen = <SignatureDrawScreen />; break
  }
  return (
    <NavCtx.Provider value={nav}>
      <div key={d.lang}>
        {screen}
        {route.name === 'tab' && (
          <nav class="tabbar">
            {TABS.map(([tab, label, icon]) => (
              <button class={route.tab === tab ? 'on' : ''} onClick={() => nav.tab(tab)} data-testid={`tab-${tab}`}>
                <span class="ic"><Icon name={icon} size={22} /></span>{t(label)}
              </button>
            ))}
          </nav>
        )}
      </div>
      <Toast text={toast} />
      {showInstall && (
        <Dialog title={t('install_title')} onClose={() => setShowInstall(false)} actions={
          <button class="textbtn" onClick={() => { setShowInstall(false); update((x) => ({ ...x, installHintShown: true })) }} data-testid="install-close">{t('install_close')}</button>}>
          <div class="muted" style={{ fontSize: 15 }}>{t('install_text')}</div>
        </Dialog>
      )}
    </NavCtx.Provider>
  )
}
