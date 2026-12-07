import { Component, DOCUMENT, PLATFORM_ID, afterNextRender, computed, inject, signal } from '@angular/core';
import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap, tap } from 'rxjs';
import { Seo } from '../../compartido/seo';
import { Sello } from '../../compartido/sello';
import { Pelicula as PeliculaDatos, Proveedor, TerrorApi } from '../terror-api';
import { Reproductor } from '../reproductor/reproductor';
import { Youtube } from '../youtube/youtube';

type Vista = { estado: 'cargando' } | { estado: 'error'; noExiste: boolean } | { estado: 'lista'; p: PeliculaDatos };

/** Una fila de la tarjeta de renta («Dónde verla en México»). */
interface Renglon {
  nombre: string;
  detalle: string;
  logo: string | null;
  sello: 'gratis' | 'suscripcion' | 'renta' | 'compra';
  enlace?: string | null;
}

const COLORES_LOMO = ['#9E2A2B', '#431E3D', '#162F24', '#7A4A12', '#2A2A31'];

/**
 * Ficha de una película con el diseño de «caja de renta» (mock-up aprobado, AVANCE-SYS-M3).
 * Las fichas curadas salen prerenderizadas con sus datos (SEO); las demás se dibujan en el navegador.
 */
@Component({
  selector: 'app-terror-pelicula',
  imports: [RouterLink, DecimalPipe, Sello, Reproductor, Youtube],
  templateUrl: './pelicula.html',
  styleUrl: './pelicula.scss',
})
export class Pelicula {
  private readonly api = inject(TerrorApi);
  private readonly seo = inject(Seo);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));
  /** La página vino prerenderizada (Angular marca la raíz con ng-server-context). */
  private readonly prerenderizada = !!inject(DOCUMENT).querySelector('[ng-server-context]');
  private id = 0;

  protected readonly colores = COLORES_LOMO;

  /** «Dónde verla» actualizado en el navegador (las fichas prerenderizadas traen datos del día del build). */
  private readonly fresca = signal<PeliculaDatos | null>(null);

  protected readonly vista = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((p) => Number.parseInt(p.get('id') ?? '', 10)),
      switchMap((id) => {
        this.id = id;
        this.fresca.set(null);
        if (!Number.isFinite(id) || id <= 0) return of<Vista>({ estado: 'error', noExiste: true });
        return this.api.pelicula(id).pipe(
          tap((p) => this.metadatos(p)),
          map((p): Vista => ({ estado: 'lista', p })),
          catchError((e) => {
            this.metadatosError();
            return of<Vista>({ estado: 'error', noExiste: e?.status === 404 });
          }),
          startWith<Vista>({ estado: 'cargando' }),
        );
      }),
    ),
    { initialValue: { estado: 'cargando' } as Vista },
  );

  protected readonly peli = computed(() => {
    const v = this.vista();
    return this.fresca() ?? (v.estado === 'lista' ? v.p : null);
  });

  protected readonly etiqueta = computed(() => {
    const p = this.peli();
    if (!p) return null;
    if (p.dominioPublico) return $localize`:@@vhsEtiquetaDominio:Dominio público ✓`;
    if (p.youtubeOficial) return $localize`:@@vhsEtiquetaYoutube:Gratis en YouTube`;
    if (p.podcast) return $localize`:@@vhsEtiquetaPodcast:Lo vimos en el podcast`;
    if (p.dondeVerlo?.gratis.length) return $localize`:@@vhsEtiquetaGratis:Gratis en MX`;
    return null;
  });

  protected readonly renglones = computed<Renglon[]>(() => {
    const p = this.peli();
    if (!p) return [];
    const filas: Renglon[] = [];
    if (p.dominioPublico?.video) {
      filas.push({ nombre: $localize`:@@vhsAquiMismo:Aquí mismo`, detalle: $localize`:@@vhsCopiaVerificada:Copia verificada de Internet Archive`, logo: null, sello: 'gratis', enlace: '#funcion' });
    }
    if (p.youtubeOficial) {
      filas.push({ nombre: 'YouTube', detalle: $localize`:@@vhsCanalOficial:Película completa · ${p.youtubeOficial.canal}:canal: (canal oficial)`, logo: null, sello: 'gratis', enlace: '#funcion' });
    }
    const d = p.dondeVerlo;
    if (d) {
      const agregar = (lista: Proveedor[], sello: Renglon['sello'], detalle: string) => {
        for (const prov of lista) {
          if (!filas.some((f) => f.nombre === prov.nombre && f.sello === sello)) filas.push({ nombre: prov.nombre, detalle, logo: prov.logo, sello });
        }
      };
      agregar(d.gratis, 'gratis', $localize`:@@vhsDetalleGratis:Gratis o con anuncios`);
      agregar(d.suscripcion, 'suscripcion', $localize`:@@vhsDetalleSuscripcion:Incluida en la suscripción`);
      agregar(d.renta, 'renta', $localize`:@@vhsDetalleRenta:Renta digital`);
      agregar(d.compra, 'compra', $localize`:@@vhsDetalleCompra:Compra digital`);
    }
    return filas;
  });

  protected readonly textoSello: Record<Renglon['sello'], string> = {
    gratis: $localize`:@@vhsSelloGratis:Gratis`,
    suscripcion: $localize`:@@vhsSelloSuscripcion:Suscripción`,
    renta: $localize`:@@vhsSelloRenta:Renta`,
    compra: $localize`:@@vhsSelloCompra:Compra`,
  };

  protected readonly mesAnio = new Intl.DateTimeFormat(inject(DOCUMENT).documentElement.lang || 'es', { month: 'short', year: 'numeric' })
    .format(new Date())
    .toUpperCase();

  constructor() {
    // En fichas prerenderizadas, al abrir la página se pide «dónde verla» al día.
    afterNextRender(() => {
      if (!this.navegador || !this.prerenderizada || !this.id) return;
      this.api.pelicula(this.id, true).subscribe({ next: (p) => this.fresca.set(p), error: () => {} });
    });
  }

  private metadatos(p: PeliculaDatos) {
    const anio = p.anio ? ` (${p.anio})` : '';
    const gratis = !!(p.dominioPublico?.video || p.youtubeOficial);
    const titulo = gratis
      ? $localize`:@@vhsTituloFichaGratis:${p.titulo}:titulo:${anio}:anio: película completa gratis y legal | VHS Videoclub`
      : $localize`:@@vhsTituloFicha:${p.titulo}:titulo:${anio}:anio: · dónde verla en México · VHS Videoclub`;
    const plataformas = this.renglonesDe(p).slice(0, 4).join(', ');
    const descripcion = plataformas
      ? $localize`:@@vhsDescFicha:Dónde ver ${p.titulo}:titulo: en México: ${plataformas}:plataformas:. ${p.sinopsis}:sinopsis:`
      : p.sinopsis || $localize`:@@vhsDescFichaSin:Ficha de ${p.titulo}:titulo: en VHS Videoclub: datos, calificación y dónde verla en México.`;
    const ruta = `/terror/pelicula/${p.id}/`;
    this.seo.aplicar({
      titulo,
      descripcion,
      ruta,
      imagen: p.poster?.replace('/w342/', '/w780/') ?? null,
      tipo: 'video.movie',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Movie',
          name: p.titulo,
          ...(p.tituloOriginal !== p.titulo ? { alternateName: p.tituloOriginal } : {}),
          url: this.seo.url(ruta),
          ...(p.anio ? { datePublished: String(p.anio) } : {}),
          ...(p.poster ? { image: p.poster.replace('/w342/', '/w780/') } : {}),
          ...(p.sinopsis ? { description: p.sinopsis } : {}),
          ...(p.direccion.length ? { director: p.direccion.map((name) => ({ '@type': 'Person', name })) } : {}),
          ...(p.generos.length ? { genre: p.generos } : {}),
          ...(p.duracion ? { duration: `PT${p.duracion}M` } : {}),
          ...(p.calificacion && p.votos
            ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.calificacion, bestRating: 10, ratingCount: p.votos } }
            : {}),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'VHS Videoclub', item: this.seo.url('/terror/') },
            { '@type': 'ListItem', position: 2, name: p.titulo, item: this.seo.url(ruta) },
          ],
        },
      ],
    });
  }

  private metadatosError() {
    this.seo.aplicar({
      titulo: $localize`:@@vhsTituloFichaError:Cinta no encontrada · VHS Videoclub`,
      descripcion: $localize`:@@vhsFichaErrorTexto:No pudimos cargar la película. Puede que no exista o que TMDB no responda ahora.`,
      ruta: `/terror/pelicula/${this.id}/`,
      indexar: false,
    });
  }

  private renglonesDe(p: PeliculaDatos) {
    const nombres = [
      ...(p.dominioPublico?.video ? ['Internet Archive'] : []),
      ...(p.youtubeOficial ? ['YouTube'] : []),
      ...(p.dondeVerlo ? [...p.dondeVerlo.gratis, ...p.dondeVerlo.suscripcion, ...p.dondeVerlo.renta].map((x) => x.nombre) : []),
    ];
    return [...new Set(nombres)];
  }
}
