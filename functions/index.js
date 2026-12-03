// Cloudflare Pages Function: solo atiende la raíz "/".
// Manda al inglés si el navegador lo prefiere; si no, al español.
export function onRequest({ request }) {
  const idioma = (request.headers.get('Accept-Language') || '').trim().toLowerCase().startsWith('en') ? 'en' : 'es';
  return Response.redirect(new URL(`/${idioma}/`, request.url).toString(), 302);
}
