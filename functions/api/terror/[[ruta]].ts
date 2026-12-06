/**
 * VHS Videoclub · intermediario de TMDB (Cloudflare Pages Function). SPEC-SYS-001 §5 y §6.
 *
 * Solo GET y solo estas rutas (no es un proxy abierto):
 *   /api/terror/lista/:clave?idioma=es|en   clave: slashers-80 | gratis-mx | dominio-publico | elm-street
 *   /api/terror/buscar?q=texto&idioma=es|en
 *   /api/terror/pelicula/:id?idioma=es|en
 *
 * La llave de TMDB vive SOLO en Cloudflare (Settings → Variables and Secrets, tipo Secret):
 *   TMDB_TOKEN   = token de lectura (v4), preferido
 *   TMDB_API_KEY = llave v3, respaldo
 */

interface Env {
  TMDB_TOKEN?: string;
  TMDB_API_KEY?: string;
}
interface Contexto {
  request: Request;
  env: Env;
  params: { ruta?: string | string[] };
  waitUntil(promesa: Promise<unknown>): void;
}

const TMDB = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';
const TERROR = 27; // género «Terror» en TMDB
const ELM_STREET = 8581; // colección «Pesadilla en la calle del infierno»

/**
 * Dominio público verificado título por título (Alice). `archivo` es el identificador de
 * Internet Archive (lo que va después de archive.org/details/). Mientras sea null,
 * la ficha muestra la película pero no el reproductor.
 */
const DOMINIO_PUBLICO: { tmdb: number; archivo: string | null }[] = [
  { tmdb: 653, archivo: null }, // Nosferatu (1922)
  { tmdb: 234, archivo: null }, // El gabinete del Dr. Caligari (1920)
  { tmdb: 10331, archivo: null }, // La noche de los muertos vivientes (1968)
];

/**
 * Películas completas subidas por canales OFICIALES de YouTube (distribuidoras verificadas).
 * Revisadas una por una por Georgie y Claude (SEO-SYS-001 §7). Se emparejan con TMDB por título original y año.
 */
const YOUTUBE_OFICIAL: { titulos: string[]; anio: number; video: string; canal: string }[] = [
  { titulos: ['maniac cop 2'], anio: 1990, video: 'N7uOkzNt8ik', canal: 'FilmRise Movies' },
  { titulos: ['maniac cop 3', 'maniac cop iii'], anio: 1993, video: 'knTwPrTUyB8', canal: 'FilmRise Movies' },
  { titulos: ['scarecrows'], anio: 1988, video: 'Q3Mj7qxt7-8', canal: 'Popcornflix' },
  { titulos: ['djinn'], anio: 2013, video: 'uh3--b8EJAc', canal: 'Popcornflix' },
  { titulos: ['lair'], anio: 2021, video: '_9uzCpsANQs', canal: 'Popcornflix' },
  { titulos: ['scream at the devil'], anio: 2015, video: '6kaW6NKsPuQ', canal: 'Popcornflix' },
];

/** Episodios de VHS to the Edge donde se comentó la película (id de TMDB → episodio). Se llena conforme salen. */
const PODCAST: Record<number, { episodio: string; youtube?: string; spotify?: string }> = {};

const normalizar = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

function youtubeOficial(tituloOriginal: string, anioPeli: number | null) {
  const t = normalizar(tituloOriginal);
  const v = YOUTUBE_OFICIAL.find(
    (y) => anioPeli !== null && Math.abs(y.anio - anioPeli) <= 1 && y.titulos.some((k) => t === k || t.startsWith(k + ' ')),
  );
  return v ? { video: v.video, canal: v.canal, enlace: `https://www.youtube.com/watch?v=${v.video}` } : null;
}

class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string) {
    super(mensaje);
  }
}

// ---------- utilidades ----------

type Params = Record<string, string | number | boolean>;

async function tmdb<T>(env: Env, ruta: string, params: Params = {}): Promise<T> {
  const url = new URL(TMDB + ruta);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const headers: Record<string, string> = { accept: 'application/json' };
  if (env.TMDB_TOKEN) headers['authorization'] = `Bearer ${env.TMDB_TOKEN}`;
  else if (env.TMDB_API_KEY) url.searchParams.set('api_key', env.TMDB_API_KEY);
  else throw new ErrorApi(500, 'Falta configurar la llave de TMDB en Cloudflare.');

  const r = await fetch(url, { headers, cf: { cacheTtl: 3600, cacheEverything: true } } as RequestInit);
  if (r.status === 404) throw new ErrorApi(404, 'No encontrada.');
  if (!r.ok) throw new ErrorApi(502, `TMDB respondió ${r.status}.`);
  return (await r.json()) as T;
}

const imagen = (ruta: string | null | undefined, tam: string) => (ruta ? IMG + tam + ruta : null);
const anio = (fecha?: string) => (fecha ? Number(fecha.slice(0, 4)) || null : null);

interface PeliculaTmdb {
  id: number;
  title: string;
  original_title: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
  overview?: string;
}

/** Forma corta que usan los carruseles y la búsqueda. */
const tarjeta = (p: PeliculaTmdb) => ({
  id: p.id,
  titulo: p.title,
  anio: anio(p.release_date),
  poster: imagen(p.poster_path, 'w342'),
  calificacion: p.vote_count ? Math.round((p.vote_average ?? 0) * 10) / 10 : null,
});

// ---------- listas (carruseles) ----------

let slasherId: number | null = null;
async function palabraSlasher(env: Env): Promise<number | null> {
  if (slasherId !== null) return slasherId;
  const r = await tmdb<{ results: { id: number; name: string }[] }>(env, '/search/keyword', { query: 'slasher' });
  slasherId = r.results.find((k) => k.name.toLowerCase() === 'slasher')?.id ?? null;
  return slasherId;
}

async function lista(env: Env, clave: string, idioma: string) {
  switch (clave) {
    case 'slashers-80': {
      const palabra = await palabraSlasher(env);
      const r = await tmdb<{ results: PeliculaTmdb[] }>(env, '/discover/movie', {
        language: idioma,
        with_genres: TERROR,
        ...(palabra ? { with_keywords: palabra } : {}),
        'primary_release_date.gte': '1980-01-01',
        'primary_release_date.lte': '1989-12-31',
        sort_by: 'vote_count.desc',
        include_adult: false,
      });
      return r.results.map(tarjeta);
    }
    case 'gratis-mx': {
      const r = await tmdb<{ results: PeliculaTmdb[] }>(env, '/discover/movie', {
        language: idioma,
        with_genres: TERROR,
        watch_region: 'MX',
        with_watch_monetization_types: 'free|ads',
        'vote_count.gte': 50,
        sort_by: 'popularity.desc',
        include_adult: false,
      });
      return r.results.map(tarjeta);
    }
    case 'dominio-publico': {
      const pelis = await Promise.all(
        DOMINIO_PUBLICO.map((d) => tmdb<PeliculaTmdb>(env, `/movie/${d.tmdb}`, { language: idioma })),
      );
      return pelis.map(tarjeta);
    }
    case 'elm-street': {
      const r = await tmdb<{ parts: PeliculaTmdb[] }>(env, `/collection/${ELM_STREET}`, { language: idioma });
      return r.parts
        .filter((p) => p.release_date)
        .sort((a, b) => (a.release_date! < b.release_date! ? -1 : 1))
        .map(tarjeta);
    }
    default:
      throw new ErrorApi(404, 'Lista desconocida.');
  }
}

// ---------- búsqueda ----------

async function buscar(env: Env, q: string, idioma: string) {
  const texto = q.trim().slice(0, 100);
  if (texto.length < 2) return [];
  const r = await tmdb<{ results: PeliculaTmdb[] }>(env, '/search/movie', {
    query: texto,
    language: idioma,
    include_adult: false,
  });
  // VHS Videoclub es de terror: solo películas con el género Terror.
  return r.results.filter((p) => p.genre_ids?.includes(TERROR)).map(tarjeta);
}

// ---------- ficha ----------

interface Proveedor {
  provider_name: string;
  logo_path: string | null;
}
interface DetalleTmdb extends PeliculaTmdb {
  runtime?: number | null;
  genres?: { id: number; name: string }[];
  credits?: { crew: { job: string; name: string }[] };
  recommendations?: { results: PeliculaTmdb[] };
  'watch/providers'?: {
    results?: Record<
      string,
      { link?: string; flatrate?: Proveedor[]; free?: Proveedor[]; ads?: Proveedor[]; rent?: Proveedor[]; buy?: Proveedor[] }
    >;
  };
}

const proveedores = (lista?: Proveedor[]) =>
  (lista ?? []).map((p) => ({ nombre: p.provider_name, logo: imagen(p.logo_path, 'w92') }));

/** Busca en Internet Archive un MP4 que se pueda reproducir en el navegador. */
async function videoArchivo(identificador: string): Promise<string | null> {
  const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(identificador)}`, {
    cf: { cacheTtl: 86400, cacheEverything: true },
  } as RequestInit);
  if (!r.ok) return null;
  const datos = (await r.json()) as { files?: { name: string; format?: string; height?: string; size?: string }[] };
  const mp4 = (datos.files ?? []).filter((f) => f.name.toLowerCase().endsWith('.mp4'));
  if (!mp4.length) return null;
  // Prefiere la versión h.264 que genera Internet Archive; si no, la de mayor resolución hasta 1080p.
  mp4.sort((a, b) => {
    const ha = /h\.264/i.test(a.format ?? '') ? 1 : 0;
    const hb = /h\.264/i.test(b.format ?? '') ? 1 : 0;
    if (ha !== hb) return hb - ha;
    const altura = (f: { height?: string }) => Math.min(Number(f.height) || 0, 1080);
    return altura(b) - altura(a);
  });
  return `https://archive.org/download/${encodeURIComponent(identificador)}/${mp4[0].name
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
}

async function pelicula(env: Env, id: number, idioma: string) {
  const p = await tmdb<DetalleTmdb>(env, `/movie/${id}`, {
    language: idioma,
    append_to_response: 'credits,watch/providers,recommendations',
  });

  let sinopsis = p.overview ?? '';
  let sinopsisEnIngles = false;
  if (!sinopsis && idioma !== 'en-US') {
    const en = await tmdb<PeliculaTmdb>(env, `/movie/${id}`, { language: 'en-US' });
    sinopsis = en.overview ?? '';
    sinopsisEnIngles = Boolean(sinopsis);
  }

  const mx = p['watch/providers']?.results?.['MX'];
  const dp = DOMINIO_PUBLICO.find((d) => d.tmdb === id);

  return {
    ...tarjeta(p),
    tituloOriginal: p.original_title,
    fondo: imagen(p.backdrop_path, 'w1280'),
    votos: p.vote_count ?? 0,
    duracion: p.runtime ?? null,
    generos: (p.genres ?? []).map((g) => g.name),
    direccion: (p.credits?.crew ?? []).filter((c) => c.job === 'Director').map((c) => c.name),
    sinopsis,
    sinopsisEnIngles,
    dondeVerlo: mx
      ? {
          enlace: mx.link ?? null,
          suscripcion: proveedores(mx.flatrate),
          gratis: [...proveedores(mx.free), ...proveedores(mx.ads)],
          renta: proveedores(mx.rent),
          compra: proveedores(mx.buy),
        }
      : null,
    youtubeOficial: youtubeOficial(p.original_title, anio(p.release_date)),
    podcast: PODCAST[id] ?? null,
    recomendaciones: (p.recommendations?.results ?? [])
      .filter((r) => r.genre_ids?.includes(TERROR))
      .slice(0, 10)
      .map(tarjeta),
    dominioPublico: dp
      ? {
          pagina: dp.archivo ? `https://archive.org/details/${encodeURIComponent(dp.archivo)}` : null,
          video: dp.archivo ? await videoArchivo(dp.archivo) : null,
        }
      : null,
  };
}

// ---------- entrada ----------

const json = (datos: unknown, estado = 200, segundos = 3600) =>
  new Response(JSON.stringify(datos), {
    status: estado,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': estado === 200 ? `public, max-age=600, s-maxage=${segundos}` : 'no-store',
    },
  });

export const onRequestGet = async (ctx: Contexto): Promise<Response> => {
  const url = new URL(ctx.request.url);
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const guardada = await cache?.match(ctx.request);
  if (guardada) return guardada;

  const ruta = ([] as string[]).concat(ctx.params.ruta ?? []);
  const idioma = url.searchParams.get('idioma') === 'en' ? 'en-US' : 'es-MX';

  try {
    let datos: unknown;
    let segundos = 3600;
    if (ruta[0] === 'lista' && ruta.length === 2) {
      datos = await lista(ctx.env, ruta[1], idioma);
      segundos = 21600; // 6 h
    } else if (ruta[0] === 'buscar' && ruta.length === 1) {
      datos = await buscar(ctx.env, url.searchParams.get('q') ?? '', idioma);
    } else if (ruta[0] === 'pelicula' && ruta.length === 2 && /^\d{1,9}$/.test(ruta[1])) {
      datos = await pelicula(ctx.env, Number(ruta[1]), idioma);
    } else {
      throw new ErrorApi(404, 'Ruta desconocida.');
    }
    const respuesta = json(datos, 200, segundos);
    if (cache) ctx.waitUntil(cache.put(ctx.request, respuesta.clone()));
    return respuesta;
  } catch (e) {
    const estado = e instanceof ErrorApi ? e.estado : 500;
    const mensaje = e instanceof ErrorApi ? e.message : 'Error inesperado.';
    return json({ error: mensaje }, estado);
  }
};
