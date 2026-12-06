import { DOCUMENT, Injectable, LOCALE_ID, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITIO } from './sitio';

export interface DatosSeo {
  titulo: string;
  descripcion: string;
  /** Ruta sin idioma y con barra final, p. ej. '/terror/pelicula/653/'. */
  ruta: string;
  /** URL absoluta de la imagen para compartir. Si falta, se queda la de la app. */
  imagen?: string | null;
  tipo?: 'website' | 'video.movie';
  /** false para páginas que no deben salir en Google (búsquedas, errores). */
  indexar?: boolean;
  /** Datos estructurados (schema.org) en JSON-LD. */
  jsonLd?: object[];
}

/**
 * Metadatos para Google y redes (SEO-SYS-001 §4–5, Rachel): título, descripción, canonical,
 * hreflang es/en, Open Graph y JSON-LD. Funciona igual al prerenderizar que en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly idioma = inject(LOCALE_ID).startsWith('en') ? 'en' : 'es';

  aplicar(d: DatosSeo) {
    const url = `${SITIO}/${this.idioma}${d.ruta}`;
    const descripcion = d.descripcion.length > 160 ? d.descripcion.slice(0, 157).trimEnd() + '…' : d.descripcion;

    this.title.setTitle(d.titulo);
    this.meta.updateTag({ name: 'description', content: descripcion });
    this.meta.updateTag({ name: 'robots', content: d.indexar === false ? 'noindex, follow' : 'index, follow' });
    this.meta.updateTag({ property: 'og:title', content: d.titulo });
    this.meta.updateTag({ property: 'og:description', content: descripcion });
    this.meta.updateTag({ property: 'og:type', content: d.tipo ?? 'website' });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:locale', content: this.idioma === 'en' ? 'en_US' : 'es_MX' });
    if (d.imagen) {
      this.meta.updateTag({ property: 'og:image', content: d.imagen });
      this.meta.removeTag('property="og:image:width"');
      this.meta.removeTag('property="og:image:height"');
    }

    this.enlace('canonical', url);
    this.enlace('alternate', `${SITIO}/es${d.ruta}`, 'es');
    this.enlace('alternate', `${SITIO}/en${d.ruta}`, 'en');
    this.enlace('alternate', `${SITIO}/es${d.ruta}`, 'x-default');

    const previo = this.doc.getElementById('seo-jsonld');
    if (previo) previo.remove();
    if (d.jsonLd?.length) {
      const script = this.doc.createElement('script');
      script.id = 'seo-jsonld';
      script.setAttribute('type', 'application/ld+json');
      // Escapa «<» para que ningún texto de TMDB pueda cerrar la etiqueta <script>.
      script.textContent = JSON.stringify(d.jsonLd.length === 1 ? d.jsonLd[0] : d.jsonLd).replace(/</g, '\\u003c');
      this.doc.head.appendChild(script);
    }
  }

  /** URL absoluta de una ruta en el idioma actual (para JSON-LD). */
  url(ruta: string) {
    return `${SITIO}/${this.idioma}${ruta}`;
  }

  private enlace(rel: string, href: string, hreflang?: string) {
    const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
    let el = this.doc.head.querySelector<HTMLLinkElement>(selector);
    if (!el) {
      el = this.doc.createElement('link');
      el.setAttribute('rel', rel);
      if (hreflang) el.setAttribute('hreflang', hreflang);
      this.doc.head.appendChild(el);
    }
    el.setAttribute('href', href);
  }
}
