import { Component, DestroyRef, PLATFORM_ID, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isPlatformBrowser } from '@angular/common';
import { Seo } from '../../compartido/seo';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { Tarjeta } from '../../compartido/modelos';
import { TarjetaPoster } from '../../compartido/tarjeta-poster/tarjeta-poster';
import { TerrorApi } from '../terror-api';

type Estado = 'inicio' | 'cargando' | 'listo' | 'error';

@Component({
  selector: 'app-terror-buscar',
  imports: [TarjetaPoster],
  template: `
    <section class="contenedor caja">
      <h1 i18n="@@vhsBuscarTitulo">Buscar en el videoclub</h1>
      <label for="vhs-busqueda" class="oculto" i18n="@@vhsBuscarEtiqueta">Buscar una película de terror</label>
      <input id="vhs-busqueda" type="search" class="entrada" autocomplete="off" enterkeyhint="search"
        [value]="q()" (input)="teclear($any($event.target).value)"
        placeholder="Escribe un título: Halloween, Scream, Suspiria…" i18n-placeholder="@@vhsBuscarEjemplo" />

      <div aria-live="polite">
        @switch (estado()) {
          @case ('cargando') {
            <p class="aviso mono" i18n="@@vhsBuscando">Rebobinando…</p>
          }
          @case ('error') {
            <p class="aviso" i18n="@@vhsBuscarError">La búsqueda falló. Intenta de nuevo en un momento.</p>
          }
          @case ('listo') {
            @if (resultados().length) {
              <p class="aviso" i18n="@@vhsResultados">{{ resultados().length }} películas de terror</p>
              <div class="rejilla">
                @for (t of resultados(); track t.id) {
                  <app-tarjeta-poster [tarjeta]="t" ruta="/terror/pelicula" />
                }
              </div>
            } @else {
              <p class="aviso" i18n="@@vhsSinResultados">No encontramos películas de terror con ese título. Prueba con el título original.</p>
            }
          }
        }
      </div>
    </section>
  `,
  styles: `
    .caja { padding: 2.5rem 0; }
    .entrada { width: 100%; max-width: 640px; padding: .85rem 1rem; border: 1px solid #3A3636; border-radius: 8px;
      background: #000; color: var(--text); font: inherit; font-size: 1.1rem; }
    .entrada:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
    .aviso { color: var(--muted); margin: 1.25rem 0; }
    .rejilla { display: grid; gap: 1.25rem 1rem; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
    .oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  `,
})
export class Buscar {
  private readonly api = inject(TerrorApi);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly q = signal('');
  protected readonly estado = signal<Estado>('inicio');
  protected readonly resultados = signal<Tarjeta[]>([]);

  constructor() {
    // Las páginas de resultados no se indexan (Google prefiere las fichas).
    inject(Seo).aplicar({
      titulo: $localize`:@@vhsTituloBuscar:Buscar · VHS Videoclub`,
      descripcion: $localize`:@@vhsDescBuscar:Busca cualquier película de terror y descubre dónde verla en México.`,
      ruta: '/terror/buscar/',
      indexar: false,
    });
    const destruir = inject(DestroyRef);
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;

    // Resultados al teclear: el texto vive en la URL (?q=) para poder compartir la búsqueda.
    this.ruta.queryParamMap
      .pipe(
        map((p) => (p.get('q') ?? '').trim()),
        distinctUntilChanged(),
        debounceTime(300),
        switchMap((q) => {
          this.q.set(q);
          if (q.length < 2) return of({ estado: 'inicio' as Estado, lista: [] as Tarjeta[] });
          this.estado.set('cargando');
          return this.api.buscar(q).pipe(
            map((lista) => ({ estado: 'listo' as Estado, lista })),
            catchError(() => of({ estado: 'error' as Estado, lista: [] as Tarjeta[] })),
          );
        }),
        takeUntilDestroyed(destruir),
      )
      .subscribe(({ estado, lista }) => {
        this.resultados.set(lista);
        this.estado.set(estado);
      });

    afterNextRender(() => document.getElementById('vhs-busqueda')?.focus());
  }

  protected teclear(texto: string) {
    this.router.navigate([], { relativeTo: this.ruta, queryParams: { q: texto || null }, replaceUrl: true });
  }
}
