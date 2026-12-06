/** Forma corta de un título: la usan los carruseles, la búsqueda y las tarjetas de las dos apps. */
export interface Tarjeta {
  id: number;
  titulo: string;
  anio: number | null;
  /** URL completa del póster (TMDB o AniList), o null si no hay. */
  poster: string | null;
  /** Calificación sobre 10, o null si aún no tiene votos. */
  calificacion: number | null;
}

/** null = cargando · 'error' = no se pudo cargar. */
export type EstadoLista = Tarjeta[] | null | 'error';
