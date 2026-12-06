import { CUSTOM_ELEMENTS_SCHEMA, Component, computed, input } from '@angular/core';
import { EstadoLista } from '../modelos';
import { TarjetaPoster } from '../tarjeta-poster/tarjeta-poster';

/** Fila de pósters con Swiper Element. Muestra esqueletos mientras carga y un aviso si falla. */
@Component({
  selector: 'app-carrusel',
  imports: [TarjetaPoster],
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // <swiper-container> es un componente web
  template: `
    <section class="fila" [attr.aria-label]="titulo()">
      <h2>{{ titulo() }}</h2>
      @if (nota()) {
        <p class="nota">{{ nota() }}</p>
      }
      @switch (estado()) {
        @case ('cargando') {
          <div class="esqueletos" aria-hidden="true">
            @for (i of [1, 2, 3, 4, 5, 6]; track i) {
              <span class="esqueleto"></span>
            }
          </div>
        }
        @case ('error') {
          <p class="aviso" i18n="@@carruselError">No se pudo cargar esta fila. Intenta más tarde.</p>
        }
        @case ('vacio') {
          <p class="aviso" i18n="@@carruselVacio">Por ahora no hay títulos en esta fila.</p>
        }
        @default {
          <swiper-container
            slides-per-view="2.3"
            space-between="12"
            free-mode="true"
            keyboard="true"
            a11y="true"
            breakpoints='{"600": {"slidesPerView": 3.5, "spaceBetween": 16}, "960": {"slidesPerView": 5.5, "spaceBetween": 16}}'
          >
            @for (t of lista(); track t.id) {
              <swiper-slide><app-tarjeta-poster [tarjeta]="t" [ruta]="ruta()" /></swiper-slide>
            }
          </swiper-container>
        }
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .fila { margin-top: 2.5rem; }
    h2 { margin: 0 0 .25rem; font-size: clamp(1.3rem, 3vw, 1.75rem); }
    .nota { margin: 0 0 1rem; color: var(--muted); }
    h2:not(:has(+ .nota)) { margin-bottom: 1rem; }
    .esqueletos { display: grid; grid-auto-flow: column; grid-auto-columns: calc((100% - 2 * 12px) / 2.3); gap: 12px; overflow: hidden; }
    @media (min-width: 600px) { .esqueletos { grid-auto-columns: calc((100% - 3 * 16px) / 3.5); gap: 16px; } }
    @media (min-width: 960px) { .esqueletos { grid-auto-columns: calc((100% - 5 * 16px) / 5.5); } }
    .esqueleto { aspect-ratio: 2 / 3; border-radius: 8px; background: var(--surface); animation: pulso 1.2s ease-in-out infinite alternate; }
    @keyframes pulso { to { opacity: .45; } }
    @media (prefers-reduced-motion: reduce) { .esqueleto { animation: none; } }
    .aviso { color: var(--muted); }
  `,
})
export class Carrusel {
  readonly titulo = input.required<string>();
  readonly nota = input<string>();
  readonly tarjetas = input<EstadoLista>(null);
  /** Ruta base de la ficha de cada tarjeta. */
  readonly ruta = input.required<string>();

  protected readonly estado = computed(() => {
    const t = this.tarjetas();
    if (t === null) return 'cargando';
    if (t === 'error') return 'error';
    return t.length ? 'lista' : 'vacio';
  });
  protected readonly lista = computed(() => {
    const t = this.tarjetas();
    return Array.isArray(t) ? t : [];
  });
}
