import { useEffect, useState } from 'react'
import type { Fix } from './trip'

export type GpsState = 'desligado' | 'procurando' | 'ok' | 'negado' | 'sem-sinal' | 'inseguro'

/** Acompanha a posição do aparelho enquanto `active`. A posição fica só no aparelho: nada é enviado. */
export function useGps(active: boolean) {
  const [fix, setFix] = useState<Fix>()
  const [state, setState] = useState<GpsState>('desligado')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!active) { setState('desligado'); setFix(undefined); return }
    if (!window.isSecureContext || !navigator.geolocation) return setState('inseguro')
    setState('procurando')
    const id = navigator.geolocation.watchPosition(({ coords: c, timestamp }) => {
      setState('ok')
      setFix({ coords: [c.latitude, c.longitude], accuracy: c.accuracy, speed: c.speed, heading: c.heading, at: timestamp })
    }, e => setState(e.code === e.PERMISSION_DENIED ? 'negado' : 'sem-sinal'), { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 })
    return () => navigator.geolocation.clearWatch(id)
  }, [active, attempt])
  return { fix, state, retry: () => setAttempt(n => n + 1) }
}

/** Mantém a tela acesa durante a viagem: com a tela apagada o navegador pausa o GPS. */
export function useAwake(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined, off = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try { const l = await navigator.wakeLock.request('screen'); if (off) l.release(); else lock = l } catch { /* bateria fraca ou bloqueado */ }
    }
    ask()
    document.addEventListener('visibilitychange', ask) // o sistema solta a trava ao trocar de app
    return () => { off = true; document.removeEventListener('visibilitychange', ask); lock?.release() }
  }, [active])
}

/** Relógio que atualiza a tela a cada 15 s, e na hora ao voltar para o app. */
export function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, 15000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [active])
  return now
}
