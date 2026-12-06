import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Fichas con parámetro: se dibujan en el navegador (los datos vienen de /api en tiempo real).
  { path: 'terror/pelicula/:id', renderMode: RenderMode.Client },
  // Todo lo demás sale prerenderizado (HTML listo para Google).
  { path: '**', renderMode: RenderMode.Prerender },
];
