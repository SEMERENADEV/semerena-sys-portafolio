import { Component, afterNextRender, inject, signal } from '@angular/core';
import { EstadoLista } from '../../compartido/modelos';
import { Carrusel } from '../../compartido/carrusel/carrusel';
import { Sello } from '../../compartido/sello';
import { Seo } from '../../compartido/seo';
import { ClaveLista, PeliculaSpot, TerrorApi } from '../terror-api';
import { Spotlight } from '../spotlight/spotlight';

interface Fila {
  clave: ClaveLista;
  titulo: string;
  nota: string;
}

@Component({
  selector: 'app-terror-inicio',
  imports: [Carrusel, Sello, Spotlight],
  template: `
    <app-spotlight [pelis]="spot()" />

    <section class="contenedor heroe">
      <p class="mono cinta">▶ PLAY · SP · 00:00:00</p>
      <h1 i18n="@@vhsHeroeTitulo">El videoclub de terror que nunca cierra</h1>
      <p class="bajada" i18n="@@vhsHeroeBajada">Encuentra dónde ver cada película de terror en México, legalmente. Y si es de dominio público, ponla aquí mismo.</p>
      <p class="sellos"><app-sello host="alice" /> <app-sello host="aria" /></p>
    </section>

    <div class="contenedor">
      @for (f of filas; track f.clave) {
        <app-carrusel [titulo]="f.titulo" [nota]="f.nota" [tarjetas]="datos()[f.clave] ?? null" ruta="/terror/pelicula" />
      }
    </div>
  `,
  styles: `
    .heroe { padding: 2rem 0 .5rem; }
    .cinta { margin: 0; color: var(--vhs-ambar); letter-spacing: .08em; }
    h1 { font-size: clamp(2.4rem, 6vw, 3.8rem); line-height: .95; margin: .5rem 0 1rem; text-transform: uppercase; letter-spacing: .02em;
      text-shadow: 3px 3px 0 var(--vhs-carmesi), 4px 4px 0 var(--vhs-ambar); }
    .bajada { max-width: 60ch; color: var(--muted); font-size: 1.1rem; }
    .sellos { display: flex; gap: .5rem; flex-wrap: wrap; }
  `,
})
export class Inicio {
  private readonly api = inject(TerrorApi);

  protected readonly filas: Fila[] = [
    {
      clave: 'slashers-80',
      titulo: $localize`:@@vhsFilaSlashers:Slashers de los 80`,
      nota: $localize`:@@vhsNotaSlashers:Máscaras, cuchillos y campamentos: lo más visto de la década.`,
    },
    {
      clave: 'gratis-mx',
      titulo: $localize`:@@vhsFilaGratis:Terror gratis y legal en México`,
      nota: $localize`:@@vhsNotaGratis:Gratis o con anuncios en plataformas oficiales (según JustWatch).`,
    },
    {
      clave: 'youtube',
      titulo: $localize`:@@vhsFilaYoutube:Gratis en YouTube · canales oficiales`,
      nota: $localize`:@@vhsNotaYoutube:Películas completas, gratis y legales, de canales oficiales como FilmRise, Popcornflix, Midnight Pulp y Shout! TV. Se ven aquí mismo.`,
    },
    {
      clave: 'dominio-publico',
      titulo: $localize`:@@vhsFilaDominio:Clásicos de dominio público`,
      nota: $localize`:@@vhsNotaDominio:Se reproducen aquí mismo, desde Internet Archive.`,
    },
    {
      clave: 'elm-street',
      titulo: $localize`:@@vhsFilaElm:Lo que vimos en VHS to the Edge`,
      nota: $localize`:@@vhsNotaElm:La saga de Pesadilla en la calle del infierno, como en el podcast.`,
    },
  ];

  /** null = cargando · [] = sin datos (el Spotlight no se muestra). */
  protected readonly spot = signal<PeliculaSpot[] | null>(null);

  protected readonly datos = signal<Partial<Record<ClaveLista, EstadoLista>>>({});

  constructor() {
    const seo = inject(Seo);
    seo.aplicar({
      titulo: $localize`:@@vhsTituloInicio:VHS Videoclub · Cine de terror y dónde verlo en México`,
      descripcion: $localize`:@@vhsMetaInicio:Catálogo de cine de terror: slashers de los 80, terror gratis y legal en México y clásicos de dominio público que puedes ver aquí.`,
      ruta: '/terror/',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'VHS Videoclub',
          url: seo.url('/terror/'),
          potentialAction: {
            '@type': 'SearchAction',
            target: seo.url('/terror/buscar?q={q}'),
            'query-input': 'required name=q',
          },
        },
      ],
    });
    // Los datos se piden solo en el navegador: el HTML prerenderizado sale con esqueletos.
    afterNextRender(() => {
      this.api.spotlight().subscribe({ next: (p) => this.spot.set(p), error: () => this.spot.set([]) });
      for (const f of this.filas) {
        this.api.lista(f.clave).subscribe({
          next: (t) => this.datos.update((d) => ({ ...d, [f.clave]: t })),
          error: () => this.datos.update((d) => ({ ...d, [f.clave]: 'error' })),
        });
      }
    });
  }
}
