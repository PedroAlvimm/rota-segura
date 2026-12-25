import { useEffect, useState } from 'react'
import { Smartphone } from 'lucide-react'

interface InstallEvent extends Event { prompt: () => Promise<unknown> }
let saved: InstallEvent | undefined // o evento chega uma vez só, muitas vezes antes deste painel abrir
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); saved = e as InstallEvent; window.dispatchEvent(new Event('rs:install')) })

/** Convite para instalar na tela inicial. Some quando o app já está instalado. */
export default function InstallHint() {
  const [ready, setReady] = useState(!!saved)
  useEffect(() => {
    const on = () => setReady(true), done = () => { saved = undefined; setReady(false) }
    window.addEventListener('rs:install', on); window.addEventListener('appinstalled', done)
    return () => { window.removeEventListener('rs:install', on); window.removeEventListener('appinstalled', done) }
  }, [])
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  // o iPad se apresenta como Mac, mas com tela de toque
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  if (standalone || (!ready && !ios)) return null
  return (
    <div className="flex items-center gap-3 rounded-xl bg-accent-soft p-3 text-sm">
      <Smartphone size={20} className="shrink-0 text-accent" />
      <p className="min-w-0 flex-1">{ready ? 'Instale na tela inicial para usar como aplicativo.' : 'Para instalar: toque em Compartilhar e depois em "Adicionar à Tela de Início".'}</p>
      {ready && <button onClick={() => { saved?.prompt(); saved = undefined; setReady(false) }} className="min-h-11 shrink-0 rounded-full bg-accent px-4 font-medium text-on-accent">Instalar</button>}
    </div>
  )
}
