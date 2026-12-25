import { useEffect, useState } from 'react'

interface InstallEvent extends Event { prompt: () => Promise<unknown> }
let saved: InstallEvent | undefined // o evento chega uma vez só, muitas vezes antes de a tela abrir
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); saved = e as InstallEvent; window.dispatchEvent(new Event('rs:install')) })

export type Browser = 'app' | 'safari' | 'ios' | 'samsung' | 'firefox' | 'chrome'
/** Navegador em uso, para mostrar o caminho certo da instalação. `app`: aberto dentro do WhatsApp, Instagram etc. */
export function browserOf(ua: string, touch: number): Browser {
  // o iPad se apresenta como Mac, mas com tela de toque
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)
  if (/WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Telegram|Line\/|TikTok|musical_ly|; wv\)/i.test(ua) || (ios && !/Safari\//.test(ua))) return 'app'
  if (ios) return /CriOS|FxiOS|EdgiOS|OPT\//.test(ua) ? 'ios' : 'safari'
  return /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : 'chrome'
}
export const STEPS: Record<Browser, string> = {
  app: 'Este link abriu dentro de outro aplicativo, que não permite instalar. Copie o link e abra no Chrome (Android) ou no Safari (iPhone).',
  safari: 'Toque em Compartilhar (quadrado com a seta para cima), role a lista e toque em "Adicionar à Tela de Início". Se não aparecer Compartilhar, toque antes nos três pontos.',
  ios: 'Toque em Compartilhar, ao lado do endereço, e depois em "Adicionar à Tela de Início". Se não aparecer, abra este link no Safari.',
  samsung: 'Toque no menu (três risquinhos), em "Adicionar página a" e depois em "Tela inicial".',
  firefox: 'Toque no menu (três pontos) e em "Instalar" ou "Adicionar à tela inicial".',
  chrome: 'Toque nos três pontos, no canto superior direito, e em "Adicionar à tela inicial" ou "Instalar app". Se aparecer "Abrir Rota Segura", ele já está instalado: procure o ícone entre os seus aplicativos.',
}

/** Estado da instalação: `show` é falso no app já instalado e em computador sem suporte. */
export function useInstall() {
  const [ready, setReady] = useState(!!saved)
  const [done, setDone] = useState(false)
  useEffect(() => {
    const on = () => setReady(true), end = () => { saved = undefined; setReady(false); setDone(true) }
    window.addEventListener('rs:install', on); window.addEventListener('appinstalled', end)
    return () => { window.removeEventListener('rs:install', on); window.removeEventListener('appinstalled', end) }
  }, [])
  const standalone = matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone
  const mobile = navigator.maxTouchPoints > 1 && matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/.test(navigator.userAgent)
  return { show: !standalone && !done && (ready || mobile), ready, browser: browserOf(navigator.userAgent, navigator.maxTouchPoints), install: () => { saved?.prompt(); saved = undefined; setReady(false) } }
}
