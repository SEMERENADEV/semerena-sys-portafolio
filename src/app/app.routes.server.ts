import { PrerenderFallback, RenderMode, ServerRoute } from '@angular/ssr';
import fichas from './terror/datos/fichas.generadas.json';

export const serverRoutes: ServerRoute[] = [
  // Fichas curadas (SEO-SYS-001 §2): salen prerenderizadas con sus datos para que Google las lea.
  // Las demás fichas se dibujan en el navegador (Función functions/<idioma>/terror/pelicula/[id].ts).
  {
    path: 'terror/pelicula/:id',
    renderMode: RenderMode.Prerender,
    fallback: PrerenderFallback.Client,
    getPrerenderParams: async () => fichas.ids.map((id) => ({ id: String(id) })),
  },
  // Todo lo demás sale prerenderizado (HTML listo para Google).
  { path: '**', renderMode: RenderMode.Prerender },
];
