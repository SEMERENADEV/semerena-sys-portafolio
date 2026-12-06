import { HttpClient } from '@angular/common/http';
import { Injectable, LOCALE_ID, inject } from '@angular/core';
import { Tarjeta } from '../compartido/modelos';

export type ClaveLista = 'slashers-80' | 'gratis-mx' | 'dominio-publico' | 'elm-street';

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
}

/** Cliente de la Pages Function /api/terror/* (la llave de TMDB nunca llega al navegador). */
@Injectable({ providedIn: 'root' })
export class TerrorApi {
  private readonly http = inject(HttpClient);
  private readonly idioma = inject(LOCALE_ID).startsWith('en') ? 'en' : 'es';

  lista(clave: ClaveLista) {
    return this.http.get<Tarjeta[]>(`/api/terror/lista/${clave}`, { params: { idioma: this.idioma } });
  }

  buscar(q: string) {
    return this.http.get<Tarjeta[]>('/api/terror/buscar', { params: { q, idioma: this.idioma } });
  }

  pelicula(id: number) {
    return this.http.get<Pelicula>(`/api/terror/pelicula/${id}`, { params: { idioma: this.idioma } });
  }
}
