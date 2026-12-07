import { HttpClient } from '@angular/common/http';
import { Injectable, LOCALE_ID, TransferState, inject, makeStateKey } from '@angular/core';
import { of } from 'rxjs';
import { FICHAS_PRERENDER } from './datos/fichas-prerender';
import { Tarjeta } from '../compartido/modelos';

export type ClaveLista = 'slashers-80' | 'gratis-mx' | 'youtube' | 'dominio-publico' | 'elm-street';

export interface Proveedor {
  nombre: string;
  logo: string | null;
}

export interface Pelicula extends Tarjeta {
  tituloOriginal: string;
  fondo: string | null;
  votos: number;
  duracion: number | null;
  generos: string[];
  direccion: string[];
  sinopsis: string;
  sinopsisEnIngles: boolean;
  dondeVerlo: {
    enlace: string | null;
    suscripcion: Proveedor[];
    gratis: Proveedor[];
    renta: Proveedor[];
    compra: Proveedor[];
  } | null;
  dominioPublico: { pagina: string | null; video: string | null } | null;
  /** Película completa gratis en un canal oficial de YouTube (FilmRise, Popcornflix…). */
  youtubeOficial: { video: string; canal: string; enlace: string } | null;
  /** Episodio de VHS to the Edge donde se comentó. */
  podcast: { episodio: string; youtube?: string; spotify?: string } | null;
  /** Puede faltar en datos guardados antes de esta versión de la Función. */
  recomendaciones?: Tarjeta[];
}

/** Una película del Spotlight (portada tipo billboard). */
export interface PeliculaSpot extends Tarjeta {
  fondo: string | null;
  sinopsis: string;
  fecha: string | null;
  grupo: 'estreno' | 'top' | 'mejor';
  rango: number;
  dondeVer: string | null;
  gratis: boolean;
}

/** Cliente de la Pages Function /api/terror/* (la llave de TMDB nunca llega al navegador). */
@Injectable({ providedIn: 'root' })
export class TerrorApi {
  private readonly http = inject(HttpClient);
  private readonly idioma = inject(LOCALE_ID).startsWith('en') ? 'en' : 'es';
  private readonly estado = inject(TransferState);
  /** Solo existe al prerenderizar. */
  private readonly fichas = inject(FICHAS_PRERENDER);

  lista(clave: ClaveLista) {
    return this.http.get<Tarjeta[]>(`/api/terror/lista/${clave}`, { params: { idioma: this.idioma } });
  }

  spotlight() {
    return this.http.get<PeliculaSpot[]>('/api/terror/spotlight', { params: { idioma: this.idioma } });
  }

  buscar(q: string) {
    return this.http.get<Tarjeta[]>('/api/terror/buscar', { params: { q, idioma: this.idioma } });
  }

  /** @param alDia true para pedirla al día aunque haya venido en el HTML prerenderizado. */
  pelicula(id: number, alDia = false) {
    // Fichas curadas: al prerenderizar se toman de los datos guardados y viajan en el HTML (TransferState);
    // el navegador las lee de ahí en lugar de volver a pedirlas.
    const clave = makeStateKey<Pelicula>(`vhs-ficha-${this.idioma}-${id}`);
    const guardada = this.fichas?.fichas[this.idioma]?.[String(id)] as Pelicula | undefined;
    if (guardada) {
      this.estado.set(clave, guardada);
      return of(guardada);
    }
    if (!alDia && this.estado.hasKey(clave)) {
      const datos = this.estado.get(clave, null as unknown as Pelicula);
      this.estado.remove(clave);
      return of(datos);
    }
    return this.http.get<Pelicula>(`/api/terror/pelicula/${id}`, {
      params: { idioma: this.idioma },
    });
  }
}
