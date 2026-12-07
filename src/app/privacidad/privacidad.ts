import { Component, LOCALE_ID, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../compartido/seo';

/**
 * Política de privacidad (requisito de los Servicios de API de YouTube, INVEST-SYS-002).
 * El texto va en los dos idiomas aquí mismo: es legal y conviene leerlo completo, no por fragmentos.
 */
@Component({
  selector: 'app-privacidad',
  imports: [RouterLink],
  template: `
    <article class="contenedor caja">
      @if (idioma === 'en') {
        <h1>Privacy policy</h1>
        <p class="fecha">Last updated: December 6, 2026</p>
        <p>This portfolio (SEMERENA_DEV.sys, including VHS Videoclub and Waifus Wonderland Stream) is a non-commercial demo. It has no user accounts, no forms, no ads and does not sell or share personal data.</p>
        <h2>What we collect</h2>
        <p>Nothing directly. We do not set our own cookies and we do not use analytics at this time. If that changes, this page will say so first.</p>
        <h2>Hosting</h2>
        <p>The site is hosted on Cloudflare Pages. Cloudflare processes technical data such as your IP address to deliver the site and protect it from abuse, under its <a href="https://www.cloudflare.com/privacypolicy/" rel="noopener">privacy policy</a>.</p>
        <h2>Third-party services</h2>
        <ul>
          <li><b>YouTube.</b> VHS Videoclub uses YouTube API Services to list full movies uploaded by official channels, and plays them with YouTube's embedded player. The player only loads when you press play. If YouTube asks you to sign in, you do it on YouTube itself, inside its player: this site never sees your account. From then on YouTube and Google may use cookies and collect data under the <a href="https://policies.google.com/privacy" rel="noopener">Google Privacy Policy</a>. By watching, you agree to the <a href="https://www.youtube.com/t/terms" rel="noopener">YouTube Terms of Service</a>. You can revoke access at any time in your <a href="https://myaccount.google.com/permissions" rel="noopener">Google security settings</a> (this site never asks for access to your account).</li>
          <li><b>TMDB.</b> Movie data and posters come from The Movie Database; your browser loads the images from its servers.</li>
          <li><b>Internet Archive.</b> Public-domain movies are streamed from archive.org.</li>
          <li><b>AniList.</b> Anime data for Waifus Wonderland Stream.</li>
        </ul>
        <h2>Contact</h2>
        <p>Questions about this policy: <a href="https://github.com/SEMERENADEV" rel="noopener">GitHub · SEMERENADEV</a>.</p>
      } @else {
        <h1>Política de privacidad</h1>
        <p class="fecha">Última actualización: 6 de diciembre de 2026</p>
        <p>Este portafolio (SEMERENA_DEV.sys, que incluye VHS Videoclub y Waifus Wonderland Stream) es una demostración sin fines comerciales. No tiene cuentas de usuario, formularios ni anuncios, y no vende ni comparte datos personales.</p>
        <h2>Qué datos recopilamos</h2>
        <p>Ninguno de forma directa. No usamos cookies propias ni herramientas de analítica por ahora. Si eso cambia, lo diremos primero en esta página.</p>
        <h2>Alojamiento</h2>
        <p>El sitio está alojado en Cloudflare Pages. Cloudflare procesa datos técnicos, como tu dirección IP, para entregar el sitio y protegerlo de abusos, según su <a href="https://www.cloudflare.com/es-es/privacypolicy/" rel="noopener">política de privacidad</a>.</p>
        <h2>Servicios de terceros</h2>
        <ul>
          <li><b>YouTube.</b> VHS Videoclub usa los Servicios de API de YouTube para mostrar películas completas que suben canales oficiales y las reproduce con el reproductor incrustado de YouTube. El reproductor solo se carga cuando pulsas «reproducir». Si YouTube te pide iniciar sesión, lo haces en el propio YouTube, dentro de su reproductor: este sitio nunca ve tu cuenta. A partir de ese momento, YouTube y Google pueden usar cookies y recopilar datos según la <a href="https://policies.google.com/privacy?hl=es" rel="noopener">Política de privacidad de Google</a>. Al ver un video aceptas las <a href="https://www.youtube.com/t/terms" rel="noopener">Condiciones del servicio de YouTube</a>. Puedes revocar accesos cuando quieras en la <a href="https://myaccount.google.com/permissions" rel="noopener">configuración de seguridad de Google</a> (este sitio nunca pide acceso a tu cuenta).</li>
          <li><b>TMDB.</b> Los datos y pósters de películas vienen de The Movie Database; tu navegador carga las imágenes desde sus servidores.</li>
          <li><b>Internet Archive.</b> Las películas de dominio público se transmiten desde archive.org.</li>
          <li><b>AniList.</b> Datos de anime de Waifus Wonderland Stream.</li>
        </ul>
        <h2>Contacto</h2>
        <p>Dudas sobre esta política: <a href="https://github.com/SEMERENADEV" rel="noopener">GitHub · SEMERENADEV</a>.</p>
      }
      <p><a routerLink="/creditos">{{ idioma === 'en' ? 'Credits and legal notices' : 'Créditos y avisos legales' }}</a></p>
    </article>
  `,
  styles: `.caja { padding: 3rem 0; max-width: 75ch; } h2 { margin-top: 2rem; } .fecha { color: var(--muted); } li { margin-bottom: .75rem; }`,
})
export class Privacidad {
  protected readonly idioma = inject(LOCALE_ID).startsWith('en') ? 'en' : 'es';

  constructor() {
    inject(Seo).aplicar({
      titulo: this.idioma === 'en' ? 'Privacy policy · SEMERENA_DEV.sys' : 'Política de privacidad · SEMERENA_DEV.sys',
      descripcion:
        this.idioma === 'en'
          ? 'How SEMERENA_DEV.sys and VHS Videoclub handle data: no accounts, no own cookies; YouTube, TMDB and Cloudflare services.'
          : 'Cómo manejan los datos SEMERENA_DEV.sys y VHS Videoclub: sin cuentas ni cookies propias; servicios de YouTube, TMDB y Cloudflare.',
      ruta: '/privacidad/',
    });
  }
}
