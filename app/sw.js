/* Service worker de FinanzasPro: abre al instante y sin conexión. scripts/build.mjs reemplaza __VERSION__, __APP_JS__ y __SHELL__.
   · La "cáscara" (HTML, estilos, código, fuentes, logo) se guarda completa al instalar cada versión; nunca se mezclan archivos de dos versiones.
   · Lo pesado (Excel, PDF) se guarda la primera vez que se usa.
   · Los datos NO pasan por aquí: Supabase y las tasas de cambio van siempre directo a la red. */
const SHELL = 'fp-app-__VERSION__';
const RUNTIME = 'fp-archivos-v1';
const FILES = __SHELL__;
const APP = '/app/';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // 'reload' evita la copia que el navegador pudo guardar 10 minutos: el HTML debe ser el de ESTA versión
    const html = await fetch(APP, { cache: 'reload' });
    if (!html.ok || !(await html.clone().text()).includes('__APP_JS__')) throw new Error('El HTML publicado aún no corresponde a esta versión; se reintenta luego');
    await cache.put(APP, html);
    await cache.addAll(FILES);
  })().catch(async (e) => { await caches.delete(SHELL); throw e; }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('fp-app-') && name !== SHELL) await caches.delete(name);
    // De lo pesado se conservan solo los archivos que esta versión todavía usa
    const runtime = await caches.open(RUNTIME);
    const keep = new Set(__LAZY__);
    for (const req of await runtime.keys()) { const p = new URL(req.url).pathname; if (p.startsWith('/_assets/') && !keep.has(p)) await runtime.delete(req); }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => { if (event.data === 'ACTUALIZAR') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Incluye /app/?code=… (regreso de Google) y /app/?accion=gasto: el código de la página lee la dirección, el HTML es el mismo
    if (url.pathname === APP || url.pathname === '/app/index.html') {
      event.respondWith(caches.open(SHELL).then((c) => c.match(APP)).then((hit) => hit || fetch(request)));
    } else if (url.pathname === '/app') {
      event.respondWith(fetch(request).catch(() => Response.redirect(APP + url.search, 302)));
    }
    return;                                  // la página de inicio y las legales van directo a la red
  }

  const cacheable = url.pathname.startsWith('/_assets/') || url.pathname.startsWith('/vendor/') || url.pathname.startsWith('/assets/fonts/') || FILES.includes(url.pathname);
  if (!cacheable) return;
  event.respondWith((async () => {
    const hit = await caches.match(url.pathname);
    if (hit) return hit;
    const res = await fetch(request);
    if (res.ok && res.status === 200) { const copy = res.clone(); event.waitUntil(caches.open(RUNTIME).then((c) => c.put(url.pathname, copy))); }
    return res;
  })());
});
