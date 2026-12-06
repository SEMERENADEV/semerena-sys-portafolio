/**
 * Fichas de VHS Videoclub: /es|en/terror/pelicula/:id
 *
 * - Si la ficha está prerenderizada (fichas curadas, con HTML completo para Google), se sirve tal cual.
 * - Requiere un 404.html en la raíz (lo escribe el postbuild): así Cloudflare responde 404 de verdad a lo que no existe.
 * - Si no, se sirve la página base de la app (index.csr.html copiada por el postbuild a
 *   /<idioma>/terror/pelicula/) y Angular la dibuja en el navegador.
 */
interface Contexto {
  request: Request;
  params: { id?: string | string[] };
  env: { ASSETS: { fetch(entrada: Request | URL | string): Promise<Response> } };
}

export const fichaConRespaldo = (idioma: 'es' | 'en') => async (ctx: Contexto): Promise<Response> => {
  const estatica = await ctx.env.ASSETS.fetch(ctx.request);
  if (estatica.status !== 404) return estatica; // prerenderizada (200) o redirección a la barra final (308)

  const base = new URL(`/${idioma}/terror/pelicula/`, ctx.request.url);
  const pagina = await ctx.env.ASSETS.fetch(base);
  return new Response(pagina.body, {
    status: pagina.ok ? 200 : pagina.status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' },
  });
};
