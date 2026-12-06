import { InjectionToken } from '@angular/core';

/** Datos de las fichas curadas que genera scripts/fichas.mjs antes de compilar. */
export interface FichasPrerender {
  generado: string;
  ids: number[];
  fichas: Record<'es' | 'en', Record<string, unknown>>;
}

/**
 * Solo existe al prerenderizar (lo provee app.config.server.ts); en el navegador es null.
 * TerrorApi.pelicula() lo usa para dibujar las fichas curadas sin servidor de /api.
 */
export const FICHAS_PRERENDER = new InjectionToken<FichasPrerender | null>('FICHAS_PRERENDER', {
  factory: () => null,
});
