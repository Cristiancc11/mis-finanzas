# FinanzasPro

Dashboard financiero personal — https://finanzaspro.com.co

## Desarrollo

```bash
npm ci            # instala dependencias fijadas (package-lock.json)
npm run build     # genera dist/ (minificado, con hash, librerías autohospedadas)
npm run preview   # sirve dist/ en http://localhost:4173
npm run check     # node --check app/app.js
```

El código fuente sigue siendo `index.html` (landing), `app/` (la aplicación) y `assets/img/`.
**Lo que se publica es `dist/`**, nunca edites ese directorio.

## Estructura

| Ruta | Qué es |
|---|---|
| `index.html`, `contacto.html`, `privacidad.html`, `terminos.html` | Landing y páginas legales |
| `app/index.html`, `app/app.js`, `app/styles.css` | La aplicación |
| `app/lazy-libs.js` | Carga bajo demanda de Excel, PDF.js y jsPDF |
| `app/pwa.js`, `app/sw.js`, `public/manifest.webmanifest` | App instalable: botón de instalar, versión nueva, modo sin conexión |
| `src/core/finance.ts` | Todos los cálculos, con pruebas (`npm test`). Explicados en `docs/calculos.md` |
| `src/core/sync.ts` | Mezcla de datos entre equipos, con pruebas |
| `assets/img/` | Imágenes (WebP) y favicons |
| `public/` | `_headers` (seguridad y caché), `robots.txt`, `sitemap.xml` |
| `scripts/build.mjs` | Build: minifica, pone hash a los archivos y verifica referencias |

## Despliegue

- **GitHub Pages:** Settings → Pages → *Build and deployment* → Source: **GitHub Actions**. Cada push a `main` ejecuta `.github/workflows/deploy.yml`.
- **Cloudflare Pages / Netlify (recomendado):** comando de build `npm run build`, directorio de salida `dist`. Aplican `public/_headers` (HSTS, CSP, caché).

## App instalable

- `npm run build` genera `dist/sw.js` con la lista de archivos de esa versión. No hay que cambiar números de versión a mano.
- Al publicar, quien tenga la app abierta ve "Hay una versión nueva" y decide cuándo actualizar; si la cierra, la próxima vez abre la nueva.
- Para probarla: `npm run build && npm run preview` y abrir http://localhost:4173/app/ (el service worker solo funciona en `localhost` o HTTPS).

## Cada año

En diciembre la DIAN publica la UVT del año siguiente: agregarla en `UVT`, dentro de `src/core/finance.ts`.
