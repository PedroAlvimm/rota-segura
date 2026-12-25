import { useState } from 'react'
import { Copy, Smartphone } from 'lucide-react'
import { STEPS, useInstall } from '../lib/install'

/** Convite para instalar na tela inicial, com o caminho de cada navegador. Some quando o app já está instalado. */
export default function InstallHint() {
  const { show, ready, browser, install } = useInstall()
  const [copied, setCopied] = useState<boolean>()
  if (!show) return null
  const link = location.origin + location.pathname
  const copy = () => { navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false)) ?? setCopied(false) }
  return (
    <section aria-label="Instalar o app" className="flex gap-3 rounded-xl bg-accent-soft p-3 text-sm">
      <Smartphone size={20} className="mt-0.5 shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">Instale no celular</p>
        <p className="mt-0.5 text-ink-2">{ready ? 'Ele fica na tela inicial e abre mesmo sem internet.' : STEPS[browser]}</p>
        {ready && <button onClick={install} className="mt-2 min-h-11 w-full rounded-full bg-accent px-4 font-medium text-on-accent">Instalar</button>}
        {!ready && (browser === 'app' || browser === 'ios') && <button onClick={copy} className="mt-2 flex min-h-11 items-center gap-2 font-medium text-accent"><Copy size={16} />{copied ? 'Link copiado' : 'Copiar o link'}</button>}
        {copied === false && <p className="break-all select-all">{link}</p>}
      </div>
    </section>
  )
}
