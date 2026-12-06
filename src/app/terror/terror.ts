import { Component, DOCUMENT, LOCALE_ID, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { SITIO } from '../compartido/sitio';

/** Íconos que solo aplican dentro de /terror (identidad de VHS to the Edge). */
const ICONOS: Record<string, string> = {
  'icon:image/svg+xml': 'vhs/vhs-icono.svg',
  'icon:image/png': 'vhs/vhs-favicon-32.png',
  'icon:image/x-icon': 'vhs/vhs-favicon.ico',
  'apple-touch-icon:': 'vhs/vhs-apple-touch-icon-180.png',
};

/**
 * Marco de VHS Videoclub: identidad de VHS to the Edge (paleta, Bebas Neue, Share Tech Mono, logos),
 * buscador y atribuciones. Sus estilos, fuentes e íconos solo se cargan en /terror.
 */
@Component({
  selector: 'app-terror',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './terror.html',
  styleUrl: './terror.scss',
})
export class Terror {
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  protected readonly idioma = inject(LOCALE_ID).startsWith('en') ? 'en' : 'es';

  constructor() {
    this.aplicarIdentidad();
    // Imagen para compartir por defecto de la app (las fichas la cambian por su póster).
    const meta = inject(Meta);
    const og = `${SITIO}/${this.idioma}/vhs/vhs-og-${this.idioma}-1200x630.png`;
    meta.updateTag({ property: 'og:image', content: og });
    meta.updateTag({ property: 'og:image:width', content: '1200' });
    meta.updateTag({ property: 'og:image:height', content: '630' });
    meta.updateTag({ property: 'og:site_name', content: 'VHS Videoclub' });
    meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
  }

  /** Al salir de /terror se devuelven los íconos del portafolio. */
  ngOnDestroy() {
    for (const link of Array.from(this.doc.head.querySelectorAll<HTMLLinkElement>('link[data-original]'))) {
      link.setAttribute('href', link.getAttribute('data-original')!);
      link.removeAttribute('data-original');
    }
    for (const el of Array.from(this.doc.head.querySelectorAll('[data-vhs]'))) el.remove();
  }

  /** Se ejecuta también al prerenderizar, así el HTML estático ya sale con los íconos de VHS. */
  private aplicarIdentidad() {
    const head = this.doc.head;
    for (const link of Array.from(head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]'))) {
      const clave = `${link.getAttribute('rel')}:${link.getAttribute('rel') === 'icon' ? this.tipo(link) : ''}`;
      const nuevo = ICONOS[clave];
      // data-original guarda el ícono del portafolio (también sobrevive al prerender y la hidratación).
      if (nuevo && !link.hasAttribute('data-original') && !link.hasAttribute('data-vhs')) {
        link.setAttribute('data-original', link.getAttribute('href') ?? '');
        link.setAttribute('href', nuevo);
      }
    }
    // Ícono SVG (nítido a cualquier tamaño), solo en esta app. Las fuentes van en terror.scss.
    if (!head.querySelector('link[data-vhs="icono"]')) {
      this.agregar('link', { rel: 'icon', type: 'image/svg+xml', href: ICONOS['icon:image/svg+xml'], 'data-vhs': 'icono' });
    }
  }

  private tipo(link: HTMLLinkElement) {
    const t = link.getAttribute('type');
    if (t) return t;
    return (link.getAttribute('href') ?? '').endsWith('.ico') ? 'image/x-icon' : 'image/png';
  }

  private agregar(etiqueta: string, atributos: Record<string, string>) {
    const el = this.doc.createElement(etiqueta);
    for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
    this.doc.head.appendChild(el);
  }

  protected buscar(evento: Event, texto: string) {
    evento.preventDefault();
    const q = texto.trim();
    if (q) this.router.navigate(['/terror/buscar'], { queryParams: { q } });
  }
}
