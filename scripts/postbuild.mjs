// Crea la página raíz "/" de Cloudflare Pages.
// Angular genera /es/ y /en/, pero no la raíz: esta página manda al idioma
// del navegador (inglés si lo prefiere; si no, español).
import { writeFileSync } from 'node:fs';

const salida = 'dist/semerena-sys-portafolio/browser';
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
console.log('postbuild: index.html de la raíz escrito en', salida);
