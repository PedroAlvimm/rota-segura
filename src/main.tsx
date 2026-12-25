import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './index.css'
import App from './App'

/** Se algo quebrar, mostra uma saída em vez de uma tela em branco no meio da estrada. */
class Rescue extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <div className="grid h-dvh place-content-center gap-3 p-6 text-center">
      <h1 className="text-xl font-medium">O app teve um problema</h1>
      <p className="max-w-sm text-muted">Seus dados continuam guardados neste aparelho.</p>
      <button onClick={() => location.reload()} className="min-h-12 rounded-full bg-accent px-6 font-medium text-on-accent">Abrir de novo</button>
    </div>
  }
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'))
createRoot(document.getElementById('root')!).render(<Rescue><App /></Rescue>)
