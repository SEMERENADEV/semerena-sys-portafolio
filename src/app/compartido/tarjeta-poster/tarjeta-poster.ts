import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Tarjeta } from '../modelos';

/** Póster con título, año y calificación. Lo usan las dos apps (la ruta de la ficha cambia). */
@Component({
  selector: 'app-tarjeta-poster',
  imports: [RouterLink, DecimalPipe],
  template: `
    <a class="tarjeta" [routerLink]="[ruta(), tarjeta().id]">
      <span class="caja-poster">
        @if (tarjeta().poster; as poster) {
          <img [src]="poster" [alt]="tarjeta().titulo" loading="lazy" decoding="async" width="342" height="513" />
        } @else {
          <span class="sin-poster">{{ tarjeta().titulo }}</span>
        }
        @if (tarjeta().calificacion; as cal) {
          <span class="calificacion">★ {{ cal | number: '1.1-1' }}</span>
        }
      </span>
      <span class="titulo">{{ tarjeta().titulo }}</span>
      @if (tarjeta().anio) {
        <span class="anio">{{ tarjeta().anio }}</span>
      }
    </a>
  `,
  styles: `
    :host { display: block; }
    .tarjeta { display: flex; flex-direction: column; gap: .3rem; color: inherit; text-decoration: none; }
    .caja-poster { position: relative; display: block; aspect-ratio: 2 / 3; border-radius: 8px; overflow: hidden;
      background: var(--tarjeta-fondo, var(--surface)); outline: 2px solid transparent; transition: outline-color .15s, transform .15s; }
    .tarjeta:hover .caja-poster, .tarjeta:focus-visible .caja-poster { outline-color: var(--tarjeta-acento, var(--accent)); transform: translateY(-2px); }
    img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .sin-poster { display: grid; place-items: center; height: 100%; padding: .75rem; text-align: center; font-weight: 600; }
    .calificacion { position: absolute; top: .4rem; left: .4rem; padding: .1rem .4rem; border-radius: 4px;
      background: rgb(0 0 0 / .75); font: 600 .75rem var(--font-mono); }
    .titulo { font-weight: 600; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .anio { font: .8rem var(--font-mono); color: var(--muted); }
    @media (prefers-reduced-motion: reduce) { .caja-poster { transition: none; } .tarjeta:hover .caja-poster { transform: none; } }
  `,
})
export class TarjetaPoster {
  readonly tarjeta = input.required<Tarjeta>();
  /** Ruta base de la ficha, p. ej. '/terror/pelicula'. */
  readonly ruta = input.required<string>();
}
