// Escribe los archivos de Cloudflare Pages en la raíz de la salida
// (Angular copia "public/" dentro de cada idioma, no en la raíz).
import { writeFileSync } from 'node:fs';

const salida = 'dist/semerena-sys-portafolio/browser';
writeFileSync(`${salida}/_redirects`, '# Respaldo: español por defecto si la función de la raíz no corre.\n/  /es/  302\n');
console.log('postbuild: _redirects escrito en', salida);
