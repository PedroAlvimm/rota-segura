import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// gera o service worker com a lista de arquivos do build, para o app abrir sem internet
const offline = (): Plugin => ({
  name: 'offline-sw',
  generateBundle(_, bundle) {
    const files = ['./', './index.html', './manifest.webmanifest', './icon.svg', ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => './' + f)]
    const version = Date.now().toString(36)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const C='rota-${version}',F=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html',{ignoreVary:true})));return}
e.respondWith(caches.match(e.request,{ignoreVary:true}).then(r=>r||fetch(e.request)))});` })
  },
})
export default defineConfig({ base: './', plugins: [react(), tailwindcss(), offline()] })
