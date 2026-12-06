import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap, tap } from 'rxjs';
import { Sello } from '../../compartido/sello';
import { Pelicula as PeliculaDatos, Proveedor, TerrorApi } from '../terror-api';
import { Reproductor } from '../reproductor/reproductor';

type Vista = { estado: 'cargando' } | { estado: 'error'; noExiste: boolean } | { estado: 'lista'; p: PeliculaDatos };

/** Ficha de una película. Se dibuja en el navegador (ruta con parámetro: RenderMode.Client). */
@Component({
  selector: 'app-terror-pelicula',
  imports: [RouterLink, DecimalPipe, Sello, Reproductor],
  templateUrl: './pelicula.html',
  styleUrl: './pelicula.scss',
})
export class Pelicula {
  private readonly api = inject(TerrorApi);
  private readonly titulo = inject(Title);
  private readonly meta = inject(Meta);

  protected readonly vista = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((p) => Number.parseInt(p.get('id') ?? '', 10)),
      switchMap((id) =>
        Number.isFinite(id) && id > 0
          ? this.api.pelicula(id).pipe(
              tap((p) => this.metadatos(p)),
              map((p): Vista => ({ estado: 'lista', p })),
              catchError((e) => of<Vista>({ estado: 'error', noExiste: e?.status === 404 })),
              startWith<Vista>({ estado: 'cargando' }),
            )
          : of<Vista>({ estado: 'error', noExiste: true }),
      ),
    ),
    { initialValue: { estado: 'cargando' } as Vista },
  );

  protected readonly peli = computed(() => {
    const v = this.vista();
    return v.estado === 'lista' ? v.p : null;
  });

  /** Grupos de «Dónde verlo», en orden: gratis primero (lo que más le sirve a quien visita). */
  protected grupos(p: PeliculaDatos): { titulo: string; lista: Proveedor[] }[] {
    const d = p.dondeVerlo;
    if (!d) return [];
    return [
      { titulo: $localize`:@@vhsGratis:Gratis o con anuncios`, lista: d.gratis },
      { titulo: $localize`:@@vhsSuscripcion:Con suscripción`, lista: d.suscripcion },
      { titulo: $localize`:@@vhsRenta:Renta`, lista: d.renta },
      { titulo: $localize`:@@vhsCompra:Compra`, lista: d.compra },
    ].filter((g) => g.lista.length);
  }

  private metadatos(p: PeliculaDatos) {
    const anio = p.anio ? ` (${p.anio})` : '';
    this.titulo.setTitle($localize`:@@vhsTituloFicha:${p.titulo}:titulo:${anio}:anio: · dónde verla en México · VHS Videoclub`);
    this.meta.updateTag({ name: 'description', content: p.sinopsis.slice(0, 155) });
  }
}
