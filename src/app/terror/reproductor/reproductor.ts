import { CUSTOM_ELEMENTS_SCHEMA, Component, afterNextRender, input, signal } from '@angular/core';

/**
 * Reproductor de Video.js 10 (@videojs/html), solo para películas de dominio público verificadas.
 * Los componentes web de Video.js se cargan bajo demanda y solo en el navegador.
 */
@Component({
  selector: 'app-reproductor',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    @if (listo()) {
      <video-player [attr.poster]="poster()">
        <video-skin class="piel">
          <video [src]="src()" playsinline preload="metadata" [attr.aria-label]="titulo()"></video>
        </video-skin>
      </video-player>
    } @else if (fallo()) {
      <video class="piel" [src]="src()" controls playsinline preload="metadata" [attr.poster]="poster()" [attr.aria-label]="titulo()"></video>
    } @else {
      <div class="piel cargando mono" i18n="@@vhsCargandoReproductor">Cargando el reproductor…</div>
    }
  `,
  styles: `
    :host { display: block; }
    .piel { display: block; width: 100%; aspect-ratio: 4 / 3; background: #000; border-radius: 10px;
      --media-accent-color: #E09F3E; --media-accent-text-color: #0A0B0E; --media-border-radius: 10px;
      --media-border-color: #9E2A2B; --media-object-fit: contain; --media-font-family: Inter, system-ui, sans-serif; }
    .cargando { display: grid; place-items: center; color: var(--muted); }
  `,
})
export class Reproductor {
  readonly src = input.required<string>();
  readonly poster = input<string | null>(null);
  readonly titulo = input('');

  protected readonly listo = signal(false);
  protected readonly fallo = signal(false);

  constructor() {
    afterNextRender(async () => {
      try {
        await Promise.all([import('@videojs/html/video/player'), import('@videojs/html/video/skin')]);
        this.listo.set(true);
      } catch {
        // Si Video.js no carga, queda el reproductor nativo del navegador.
        this.fallo.set(true);
      }
    });
  }
}
