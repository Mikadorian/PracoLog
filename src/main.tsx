import { render } from 'preact'
import './ui/styles.css'
import { App } from './ui/App'
import { loadData } from './store/app'
import { persist } from './store/db'
import { setLang } from './i18n'

async function start() {
  const data = await loadData()
  setLang(data.lang)
  render(<App />, document.getElementById('app')!)
  persist()
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support unavailable */ })
  }
}
start()
