// Prepara la salida para Cloudflare Pages:
// 1) La página raíz "/": Angular genera /es/ y /en/, pero no la raíz. Esta página manda al
//    idioma del navegador (inglés si lo prefiere; si no, español).
// 2) Las fichas /terror/pelicula/:id se dibujan en el navegador (RenderMode.Client): se copia la
//    página base sin prerender (index.csr.html) a /<idioma>/terror/pelicula/ y _redirects manda ahí
//    cualquier /<idioma>/terror/pelicula/<id>.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

const salida = 'dist/semerena-sys-portafolio/browser';
const idiomas = ['es', 'en'];

const raiz = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>SEMERENA_DEV.sys · Portafolio</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="alternate" hreflang="es" href="/es/">
  <link rel="alternate" hreflang="en" href="/en/">
  <link rel="alternate" hreflang="x-default" href="/es/">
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

// Rutas que se dibujan en el navegador (deben coincidir con RenderMode.Client en app.routes.server.ts).
const rutasCliente = ['terror/pelicula'];
const reglas = [];
for (const idioma of idiomas) {
  const base = `${salida}/${idioma}/index.csr.html`;
  if (!existsSync(base)) {
    throw new Error(`postbuild: no existe ${base}. ¿Cambió el nombre de la página sin prerender en Angular?`);
  }
  for (const ruta of rutasCliente) {
    mkdirSync(`${salida}/${idioma}/${ruta}`, { recursive: true });
    copyFileSync(base, `${salida}/${idioma}/${ruta}/index.html`);
    reglas.push(`/${idioma}/${ruta}/* /${idioma}/${ruta}/ 200`);
  }
}
writeFileSync(`${salida}/_redirects`, reglas.join('\n') + '\n');

console.log('postbuild: raíz, páginas de cliente y _redirects listos en', salida);
