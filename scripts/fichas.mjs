// Fichas curadas de VHS Videoclub (SEO-SYS-001 §2).
// Antes de compilar, pide los datos de cada ficha a la API del sitio publicado (la Función ya tiene la llave
// de TMDB, así que el build no necesita ningún secreto) y los guarda en un JSON que solo usa el prerender.
// Si la API no responde, deja la lista vacía: el build sigue y las fichas se dibujan en el navegador.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const API = process.env.VHS_API ?? 'https://semerena-sys-portafolio.pages.dev/api/terror';
const SALIDA = 'src/app/terror/datos/fichas.generadas.json';
const curadas = JSON.parse(readFileSync('src/app/terror/datos/curadas.json', 'utf8'));
const IDIOMAS = ['es', 'en'];
const MAXIMO = 120;

async function pedir(ruta) {
  const r = await fetch(`${API}${ruta}`, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${r.status} en ${ruta}`);
  return r.json();
}

async function enLotes(lista, tam, fn) {
  const salida = [];
  for (let i = 0; i < lista.length; i += tam) salida.push(...(await Promise.all(lista.slice(i, i + tam).map(fn))));
  return salida;
}

async function principal() {
  const ids = new Set(curadas.ids);

  // 1) Las filas de la portada de la app.
  for (const clave of curadas.listas) {
    try {
      for (const t of await pedir(`/lista/${clave}?idioma=es`)) ids.add(t.id);
    } catch (e) {
      console.warn(`fichas: no se pudo leer la lista ${clave}: ${e.message}`);
    }
  }

  // 2) Títulos sueltos buscados por nombre y año (sin adivinar ids de TMDB).
  for (const b of curadas.busquedas) {
    try {
      const res = await pedir(`/buscar?q=${encodeURIComponent(b.q)}&idioma=es`);
      const hallada = res.find((t) => t.anio && Math.abs(t.anio - b.anio) <= 1);
      if (hallada) ids.add(hallada.id);
      else console.warn(`fichas: sin resultado para «${b.q}» (${b.anio})`);
    } catch (e) {
      console.warn(`fichas: búsqueda «${b.q}» falló: ${e.message}`);
    }
  }

  // 3) La ficha completa de cada id, en los dos idiomas.
  const lista = [...ids].slice(0, MAXIMO);
  const fichas = { es: {}, en: {} };
  await enLotes(lista, 6, async (id) => {
    for (const idioma of IDIOMAS) {
      try {
        fichas[idioma][id] = await pedir(`/pelicula/${id}?idioma=${idioma}`);
      } catch (e) {
        console.warn(`fichas: ${id} (${idioma}) falló: ${e.message}`);
      }
    }
  });
  // Solo se prerenderizan las que salieron en los dos idiomas.
  const listas = lista.filter((id) => fichas.es[id] && fichas.en[id]);
  return { generado: new Date().toISOString(), ids: listas, fichas };
}

mkdirSync('src/app/terror/datos', { recursive: true });
let datos;
try {
  datos = await principal();
} catch (e) {
  console.warn(`fichas: ${e.message}. Se compila sin fichas prerenderizadas.`);
  datos = { generado: new Date().toISOString(), ids: [], fichas: { es: {}, en: {} } };
}
writeFileSync(SALIDA, JSON.stringify(datos));
console.log(`fichas: ${datos.ids.length} fichas curadas listas para prerender`);
