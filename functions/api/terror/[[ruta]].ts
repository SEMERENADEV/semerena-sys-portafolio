/**
 * VHS Videoclub · intermediario de TMDB (Cloudflare Pages Function). SPEC-SYS-001 §5 y §6.
 *
 * Solo GET y solo estas rutas (no es un proxy abierto):
 *   /api/terror/lista/:clave?idioma=es|en   clave: slashers-80 | gratis-mx | dominio-publico | elm-street | youtube
 *   /api/terror/spotlight?idioma=es|en       (estrenos, más votadas y mejor calificadas)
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
  /** Llave de YouTube Data API v3 (Secret en Cloudflare). */
  YOUTUBE_API_KEY?: string;
  /** KV opcional para guardar el catálogo de YouTube 24 h (binding «VHS_CACHE»). */
  VHS_CACHE?: {
    get(clave: string, tipo: 'json'): Promise<unknown>;
    put(clave: string, valor: string, opciones?: { expirationTtl?: number }): Promise<void>;
  };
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
const YOUTUBE_OFICIAL: { tmdb: number; titulos: string[]; anio: number; video: string; canal: string }[] = [
  { tmdb: 28090, titulos: ['maniac cop 2'], anio: 1990, video: 'N7uOkzNt8ik', canal: 'FilmRise Movies' },
  { tmdb: 50687, titulos: ['maniac cop 3', 'maniac cop iii'], anio: 1992, video: 'knTwPrTUyB8', canal: 'FilmRise Movies' },
  { tmdb: 40168, titulos: ['scarecrows'], anio: 1988, video: 'Q3Mj7qxt7-8', canal: 'Popcornflix' },
  { tmdb: 229138, titulos: ['djinn'], anio: 2013, video: 'uh3--b8EJAc', canal: 'Popcornflix' },
  { tmdb: 799982, titulos: ['lair'], anio: 2021, video: '_9uzCpsANQs', canal: 'Popcornflix' },
  { tmdb: 309013, titulos: ['scream at the devil'], anio: 2015, video: '6kaW6NKsPuQ', canal: 'Popcornflix' },
];

/** Episodios de VHS to the Edge donde se comentó la película (id de TMDB → episodio). Se llena conforme salen. */
const PODCAST: Record<number, { episodio: string; youtube?: string; spotify?: string }> = {};

const normalizar = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Busca la película en la lista manual y en el catálogo automático de los canales oficiales. */
async function youtubeOficial(env: Env, id: number, tituloOriginal: string, anioPeli: number | null) {
  const t = normalizar(tituloOriginal);
  const manual =
    YOUTUBE_OFICIAL.find((y) => y.tmdb === id) ??
    YOUTUBE_OFICIAL.find(
      (y) => anioPeli !== null && Math.abs(y.anio - anioPeli) <= 1 && y.titulos.some((k) => t === k || t.startsWith(k + ' ')),
    );
  if (manual) return { video: manual.video, canal: manual.canal, enlace: `https://www.youtube.com/watch?v=${manual.video}` };
  const cat = await leerCatalogo(env);
  const v = cat?.videos.find((x) => x.tmdb === id);
  return v ? { video: v.video, canal: v.canal, enlace: `https://www.youtube.com/watch?v=${v.video}` } : null;
}

// ---------- YouTube: catálogo de canales oficiales (INVEST-SYS-002) ----------

/** Canales OFICIALES revisados (distribuidoras verificadas). Para sumar uno, agrega su ID «UC…». */
const CANALES_YT: { id: string; nombre: string }[] = [
  { id: 'UC8IHAQMuiJdY6ALuhG7iU8Q', nombre: 'FilmRise Movies' },
  { id: 'UCVFYikepF-avelvuIaQ_lHA', nombre: 'Popcornflix' },
  { id: 'UCkL074VkFaNIJuhRa7TUEEQ', nombre: 'Midnight Pulp' },
  { id: 'UCpHaAKu74UHvcYCi2g_PvBQ', nombre: 'Shout! TV' },
];
// Cloudflare permite 50 peticiones por visita: ~16 páginas de subidas + hasta 6 de detalles + emparejados con TMDB.
const PAGINAS_POR_CANAL = Math.max(2, Math.floor(16 / CANALES_YT.length)); // 50 videos por página
const MAX_CANDIDATOS = 300;
const EMPAREJAR_AL_CONSTRUIR = 10;
const EMPAREJAR_POR_VISITA = 30;
const HORAS_CATALOGO = 24; // las políticas de YouTube piden refrescar antes de 30 días
const CLAVE_KV = 'yt-catalogo-v4';
const VERSION_CACHE = 4;

interface VideoYt {
  video: string;
  canal: string;
  titulo: string; // título limpio, sin «Full Movie»
  anio: number | null;
  minutos: number;
  publicado: string;
  /** undefined = aún sin emparejar · null = no es terror o no se encontró en TMDB */
  tmdb?: number | null;
  poster?: string | null;
  titulos?: { es: string; en: string };
  calificacion?: number | null;
}
interface CatalogoYt {
  generado: number;
  videos: VideoYt[];
}

let catalogoMemoria: CatalogoYt | null = null;

async function yt<T>(env: Env, ruta: string, params: Params): Promise<T> {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${ruta}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  url.searchParams.set('key', env.YOUTUBE_API_KEY ?? '');
  const r = await fetch(url);
  if (!r.ok) throw new ErrorApi(502, `YouTube respondió ${r.status}.`);
  return (await r.json()) as T;
}

/** «PT1H32M10S» → 92 */
const minutosIso = (d: string) => {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(d);
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : 0;
};

/** «Maniac Cop III: Badge of Silence | Serial Killer | Full Movie» → «Maniac Cop III: Badge of Silence» */
const limpiarTitulo = (t: string) =>
  t.split(/[|([]| - /)[0].replace(/full movie|pel[ií]cula completa/gi, '').replace(/\s+/g, ' ').trim();

const anioDeTitulo = (t: string) => {
  const m = /\b(19[2-9]\d|20[0-2]\d)\b/.exec(t);
  return m ? Number(m[1]) : null;
};

async function leerCatalogo(env: Env): Promise<CatalogoYt | null> {
  if (catalogoMemoria) return catalogoMemoria;
  const guardado = (await env.VHS_CACHE?.get(CLAVE_KV, 'json').catch(() => null)) as CatalogoYt | null;
  if (guardado) catalogoMemoria = guardado;
  return guardado ?? null;
}

async function guardarCatalogo(env: Env, cat: CatalogoYt) {
  catalogoMemoria = cat;
  await env.VHS_CACHE?.put(CLAVE_KV, JSON.stringify(cat), { expirationTtl: 25 * 86400 }).catch(() => {});
}

/** Lee las subidas de cada canal y se queda con películas completas (≥ 60 min), incrustables y no bloqueadas en México. */
async function construirCatalogo(env: Env, previo: CatalogoYt | null): Promise<CatalogoYt> {
  const anteriores = new Map((previo?.videos ?? []).map((v) => [v.video, v]));
  const candidatos: { video: string; canal: string; titulo: string; publicado: string }[] = [];
  for (const canal of CANALES_YT) {
    let pagina: string | undefined;
    for (let n = 0; n < PAGINAS_POR_CANAL; n++) {
      const r = await yt<{ nextPageToken?: string; items: { snippet: { title: string; publishedAt: string; resourceId: { videoId: string } } }[] }>(
        env,
        'playlistItems',
        { part: 'snippet', playlistId: 'UU' + canal.id.slice(2), maxResults: 50, ...(pagina ? { pageToken: pagina } : {}) },
      );
      for (const it of r.items) {
        if (/full movie|pel[ií]cula completa/i.test(it.snippet.title)) {
          candidatos.push({ video: it.snippet.resourceId.videoId, canal: canal.nombre, titulo: it.snippet.title, publicado: it.snippet.publishedAt });
        }
      }
      pagina = r.nextPageToken;
      if (!pagina) break;
    }
  }
  candidatos.sort((a, b) => (a.publicado < b.publicado ? 1 : -1));
  candidatos.length = Math.min(candidatos.length, MAX_CANDIDATOS);
  const videos: VideoYt[] = [];
  for (let i = 0; i < candidatos.length; i += 50) {
    const lote = candidatos.slice(i, i + 50);
    const r = await yt<{ items: { id: string; contentDetails: { duration: string; regionRestriction?: { allowed?: string[]; blocked?: string[] } }; status: { embeddable: boolean; privacyStatus: string } }[] }>(
      env,
      'videos',
      { part: 'contentDetails,status', id: lote.map((c) => c.video).join(',') },
    );
    for (const it of r.items) {
      const c = lote.find((x) => x.video === it.id)!;
      const rr = it.contentDetails.regionRestriction;
      const bloqueado = rr?.blocked?.includes('MX') || (rr?.allowed && !rr.allowed.includes('MX'));
      const minutos = minutosIso(it.contentDetails.duration);
      if (!it.status.embeddable || it.status.privacyStatus !== 'public' || bloqueado || minutos < 60) continue;
      const previoV = anteriores.get(it.id);
      videos.push({
        video: it.id,
        canal: c.canal,
        titulo: limpiarTitulo(c.titulo),
        anio: anioDeTitulo(c.titulo),
        minutos,
        publicado: c.publicado,
        ...(previoV && previoV.tmdb !== undefined
          ? { tmdb: previoV.tmdb, poster: previoV.poster, titulos: previoV.titulos, calificacion: previoV.calificacion }
          : {}),
      });
    }
  }
  // Las revisadas a mano (YOUTUBE_OFICIAL) van primero y siempre están en la fila.
  const manuales: VideoYt[] = YOUTUBE_OFICIAL.map((m) => {
    const previoV = anteriores.get(m.video);
    return {
      video: m.video,
      canal: m.canal,
      titulo: m.titulos[0],
      anio: m.anio,
      minutos: 0,
      publicado: '9999',
      ...(previoV && previoV.tmdb !== undefined
        ? { tmdb: previoV.tmdb, poster: previoV.poster, titulos: previoV.titulos, calificacion: previoV.calificacion }
        : {}),
    };
  });
  const propias = new Set(YOUTUBE_OFICIAL.map((m) => m.video));
  return { generado: Date.now(), videos: [...manuales, ...videos.filter((v) => !propias.has(v.video))] };
}

/** Empareja con TMDB unos cuantos videos pendientes por visita (límite de peticiones de Cloudflare). */
async function emparejar(env: Env, cat: CatalogoYt, maximo: number) {
  let hechos = 0;
  for (const v of cat.videos) {
    if (v.tmdb !== undefined) continue;
    if (hechos++ >= maximo) break;
    try {
      // Las revisadas a mano ya traen su id de TMDB: no se buscan por título.
      const conocida = YOUTUBE_OFICIAL.find((m) => m.video === v.video);
      if (conocida) {
        const p = await tmdb<PeliculaTmdb>(env, `/movie/${conocida.tmdb}`, { language: 'es-MX' });
        v.tmdb = p.id;
        v.poster = imagen(p.poster_path, 'w342');
        v.titulos = { es: p.title, en: p.original_language === 'en' ? p.original_title : p.title };
        v.calificacion = p.vote_count ? Math.round((p.vote_average ?? 0) * 10) / 10 : null;
        continue;
      }
      const r = await tmdb<{ results: PeliculaTmdb[] }>(env, '/search/movie', {
        query: v.titulo,
        language: 'es-MX',
        include_adult: false,
        ...(v.anio ? { year: v.anio } : {}),
      });
      const p = r.results.find((x) => x.genre_ids?.includes(TERROR) && (!v.anio || Math.abs((anio(x.release_date) ?? 0) - v.anio) <= 1));
      if (!p) {
        v.tmdb = null;
        continue;
      }
      v.tmdb = p.id;
      v.poster = imagen(p.poster_path, 'w342');
      // Una sola petición por película: en inglés se usa el título original si la película es en inglés.
      v.titulos = { es: p.title, en: p.original_language === 'en' ? p.original_title : p.title };
      v.calificacion = p.vote_count ? Math.round((p.vote_average ?? 0) * 10) / 10 : null;
      v.anio = v.anio ?? anio(p.release_date);
    } catch {
      hechos--; // TMDB falló: se reintenta en otra visita
      break;
    }
  }
  return hechos > 0;
}

/** Fila «Gratis en YouTube · canales oficiales». */
async function listaYoutube(env: Env, idioma: string) {
  if (!env.YOUTUBE_API_KEY) throw new ErrorApi(500, 'Falta configurar la llave de YouTube en Cloudflare.');
  let cat = await leerCatalogo(env);
  let cambio = false;
  if (!cat || Date.now() - cat.generado > HORAS_CATALOGO * 3600000) {
    cat = await construirCatalogo(env, cat);
    cambio = true;
    if (await emparejar(env, cat, EMPAREJAR_AL_CONSTRUIR)) cambio = true;
  } else if (await emparejar(env, cat, EMPAREJAR_POR_VISITA)) {
    cambio = true;
  }
  if (cambio) await guardarCatalogo(env, cat);
  const lang = idioma === 'en-US' ? 'en' : 'es';
  const pendientes = cat.videos.some((v) => v.tmdb === undefined);
  const tarjetas = cat.videos
    .filter((v) => v.tmdb)
    .sort((a, b) => (a.publicado < b.publicado ? 1 : -1))
    .slice(0, 30)
    .map((v) => ({
      id: v.tmdb as number,
      titulo: v.titulos?.[lang] ?? v.titulo,
      anio: v.anio,
      poster: v.poster ?? null,
      calificacion: v.calificacion ?? null,
    }));
  return { tarjetas, pendientes };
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
  original_language?: string;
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
    case 'youtube':
      return (await listaYoutube(env, idioma)).tarjetas;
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

// ---------- Spotlight (portada tipo billboard) ----------

type GrupoSpot = 'estreno' | 'top' | 'mejor';

const isoDia = (d: Date) => d.toISOString().slice(0, 10);

/** Estrenos, más votadas y mejor calificadas de terror: 2 de cada grupo, con dónde verla en México. */
async function spotlight(env: Env, idioma: string) {
  const hoy = new Date();
  const hace90 = new Date(hoy.getTime() - 90 * 86400000);
  const base = { language: idioma, with_genres: TERROR, include_adult: false };
  const [estrenos, top, mejor] = await Promise.all([
    tmdb<{ results: PeliculaTmdb[] }>(env, '/discover/movie', {
      ...base,
      region: 'MX',
      'primary_release_date.gte': isoDia(hace90),
      'primary_release_date.lte': isoDia(hoy),
      'vote_count.gte': 20,
      sort_by: 'popularity.desc',
    }),
    tmdb<{ results: PeliculaTmdb[] }>(env, '/discover/movie', { ...base, sort_by: 'vote_count.desc' }),
    tmdb<{ results: PeliculaTmdb[] }>(env, '/discover/movie', { ...base, sort_by: 'vote_average.desc', 'vote_count.gte': 1000 }),
  ]);

  const vistos = new Set<number>();
  const elegir = (lista: PeliculaTmdb[], grupo: GrupoSpot) =>
    lista
      .filter((p) => p.backdrop_path && p.poster_path && !vistos.has(p.id))
      .slice(0, 2)
      .map((p, k) => {
        vistos.add(p.id);
        return { p, grupo, rango: k + 1 };
      });
  const elegidas = [...elegir(estrenos.results, 'estreno'), ...elegir(top.results, 'top'), ...elegir(mejor.results, 'mejor')];

  return Promise.all(
    elegidas.map(async ({ p, grupo, rango }) => {
      let dondeVer: string | null = null;
      let gratis = false;
      const ytOf = await youtubeOficial(env, p.id, p.original_title, anio(p.release_date));
      if (ytOf) {
        dondeVer = 'YouTube';
        gratis = true;
      } else {
        try {
          const prov = await tmdb<{ results?: Record<string, { flatrate?: Proveedor[]; free?: Proveedor[]; ads?: Proveedor[]; rent?: Proveedor[] }> }>(
            env,
            `/movie/${p.id}/watch/providers`,
          );
          const mx = prov.results?.['MX'];
          const libre = mx?.free?.[0] ?? mx?.ads?.[0];
          const primero = libre ?? mx?.flatrate?.[0] ?? mx?.rent?.[0];
          dondeVer = primero?.provider_name ?? null;
          gratis = !!libre;
        } catch {
          /* sin datos de plataformas: la ficha lo explica */
        }
      }
      return {
        ...tarjeta(p),
        fondo: imagen(p.backdrop_path, 'w1280'),
        sinopsis: p.overview ?? '',
        fecha: p.release_date ?? null,
        grupo,
        rango,
        dondeVer,
        gratis,
      };
    }),
  );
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
    youtubeOficial: await youtubeOficial(env, id, p.original_title, anio(p.release_date)),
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
      'cache-control': estado === 200 ? `public, max-age=${Math.min(600, segundos)}, s-maxage=${segundos}` : 'no-store',
    },
  });

export const onRequestGet = async (ctx: Contexto): Promise<Response> => {
  const url = new URL(ctx.request.url);
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  // La versión en la llave invalida lo guardado por despliegues anteriores (subir el número al cambiar respuestas).
  const llave = new Request(`${url.origin}${url.pathname}?${url.searchParams.toString()}&_v=${VERSION_CACHE}`);
  const guardada = await cache?.match(llave);
  if (guardada) return guardada;

  const ruta = ([] as string[]).concat(ctx.params.ruta ?? []);
  const idioma = url.searchParams.get('idioma') === 'en' ? 'en-US' : 'es-MX';

  try {
    let datos: unknown;
    let segundos = 3600;
    if (ruta[0] === 'spotlight' && ruta.length === 1) {
      datos = await spotlight(ctx.env, idioma);
      segundos = 21600; // 6 h
    } else if (ruta[0] === 'lista' && ruta[1] === 'youtube' && ruta.length === 2) {
      const r = await listaYoutube(ctx.env, idioma);
      datos = r.tarjetas;
      // Mientras falten películas por emparejar, la fila se vuelve a pedir pronto para que se vaya llenando.
      segundos = r.pendientes ? 60 : 21600;
    } else if (ruta[0] === 'lista' && ruta.length === 2) {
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
    if (cache) ctx.waitUntil(cache.put(llave, respuesta.clone()));
    return respuesta;
  } catch (e) {
    const estado = e instanceof ErrorApi ? e.estado : 500;
    const mensaje = e instanceof ErrorApi ? e.message : 'Error inesperado.';
    return json({ error: mensaje }, estado);
  }
};
