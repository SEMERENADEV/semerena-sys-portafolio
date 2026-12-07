// Prepara la salida para Cloudflare Pages:
// 1) Página raíz "/": manda al idioma del navegador (inglés si lo prefiere; si no, español).
// 2) 404.html en la raíz: Cloudflare deja de servir la raíz para lo que no existe y responde 404 de verdad.
// 3) Página base de las fichas que no están prerenderizadas: /<idioma>/terror/pelicula/index.html
//    (la sirve la Función functions/<idioma>/terror/pelicula/[id].ts).
// 4) sitemap.xml y robots.txt para Google (SEO-SYS-001 §5).
// 5) Archivos de raiz/ (p. ej. el de verificación de Google Search Console) se copian tal cual a la raíz.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITIO = 'https://semerena-sys-portafolio.pages.dev';
const salida = 'dist/semerena-sys-portafolio/browser';
const idiomas = ['es', 'en'];

// ---------- 1) raíz ----------
const raiz = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>SEMERENA_DEV.sys · Portafolio</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="canonical" href="${SITIO}/es/">
  <link rel="alternate" hreflang="es" href="${SITIO}/es/">
  <link rel="alternate" hreflang="en" href="${SITIO}/en/">
  <link rel="alternate" hreflang="x-default" href="${SITIO}/es/">
  <script>
    var en = (navigator.language || '').toLowerCase().indexOf('en') === 0;
    location.replace(en ? '/en/' : '/es/');
  </script>
  <noscript><meta http-equiv="refresh" content="0; url=/es/"></noscript>
  <style>body{margin:0;background:#131C2D;color:#F2F4F7;font:16px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}a{color:#0BB0CB}</style>
</head>
<body>
  <p><a href="/es/">Español</a> · <a href="/en/">English</a></p>
</body>
</html>
`;
writeFileSync(`${salida}/index.html`, raiz);

// ---------- 2) 404 ----------
writeFileSync(
  `${salida}/404.html`,
  `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>No encontrado · SEMERENA_DEV.sys</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <style>body{margin:0;background:#0A0B0E;color:#F2EFEA;font:17px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center;padding:16px}h1{font:600 2.4rem/1.1 Impact,'Arial Narrow',sans-serif;letter-spacing:.03em;margin:.3rem 0;text-shadow:3px 0 #9E2A2B}p{color:#A9A6A2}a{color:#E09F3E}.tc{font-family:ui-monospace,monospace;color:#E09F3E;letter-spacing:.1em}</style>
</head>
<body>
  <main>
    <p class="tc">■ STOP · NO SIGNAL · 404</p>
    <h1>Esta página no existe</h1>
    <p>This page does not exist.</p>
    <p><a href="/es/">Portafolio</a> · <a href="/es/terror/">VHS Videoclub</a> · <a href="/en/">English</a></p>
  </main>
</body>
</html>
`,
);

// ---------- 3) página base de fichas no prerenderizadas ----------
for (const idioma of idiomas) {
  const base = `${salida}/${idioma}/index.csr.html`;
  if (!existsSync(base)) {
    throw new Error(`postbuild: no existe ${base}. ¿Cambió el nombre de la página sin prerender en Angular?`);
  }
  mkdirSync(`${salida}/${idioma}/terror/pelicula`, { recursive: true });
  copyFileSync(base, `${salida}/${idioma}/terror/pelicula/index.html`);
}

// ---------- 4) sitemap.xml y robots.txt ----------
// Rutas indexables (sin idioma, con barra final). Las de «En construcción» y la búsqueda no entran.
const rutas = ['/', '/creditos/', '/privacidad/', '/terror/'];
const archivoFichas = 'src/app/terror/datos/fichas.generadas.json';
let fichas = [];
if (existsSync(archivoFichas)) fichas = JSON.parse(readFileSync(archivoFichas, 'utf8')).ids ?? [];
for (const id of fichas) {
  if (existsSync(`${salida}/es/terror/pelicula/${id}/index.html`)) rutas.push(`/terror/pelicula/${id}/`);
}
const hoy = new Date().toISOString().slice(0, 10);
const urls = rutas.flatMap((ruta) =>
  idiomas.map(
    (idioma) => `  <url>
    <loc>${SITIO}/${idioma}${ruta}</loc>
    <lastmod>${hoy}</lastmod>
${idiomas.map((i) => `    <xhtml:link rel="alternate" hreflang="${i}" href="${SITIO}/${i}${ruta}"/>`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITIO}/es${ruta}"/>
  </url>`,
  ),
);
writeFileSync(
  `${salida}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`,
);
writeFileSync(
  `${salida}/robots.txt`,
  `User-agent: *
Allow: /
Disallow: /api/
Disallow: /es/terror/buscar
Disallow: /en/terror/buscar

Sitemap: ${SITIO}/sitemap.xml
`,
);

// ---------- 5) archivos de raiz/ ----------
if (existsSync('raiz')) {
  for (const nombre of readdirSync('raiz')) {
    if (statSync(join('raiz', nombre)).isFile() && nombre !== 'LEEME.md') copyFileSync(join('raiz', nombre), join(salida, nombre));
  }
}

console.log(`postbuild: raíz, 404, fichas base, sitemap (${urls.length} URL) y robots listos en ${salida}`);
