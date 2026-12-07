import { Component, computed, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { inject } from '@angular/core';

/**
 * Reproductor incrustado de YouTube para películas completas de canales oficiales (INVEST-SYS-002).
 * Reglas de YouTube: se usa SU reproductor, nada encima de él, miniatura sin alterar y mínimo 200 × 200 px.
 * Hasta que el usuario pulsa «reproducir» se muestra la miniatura (sin cargar YouTube ni sus cookies).
 */
@Component({
  selector: 'app-youtube',
  template: `
    @if (activo()) {
      <iframe
        [src]="url()"
        [title]="titulo()"
        width="560"
        height="315"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>
    } @else {
      <button type="button" class="portada" (click)="activo.set(true)" [attr.aria-label]="textoPlay() + ' ' + titulo()">
        <img [src]="'https://i.ytimg.com/vi/' + video() + '/hqdefault.jpg'" alt="" width="480" height="360" loading="lazy" />
        <span class="play" aria-hidden="true"></span>
      </button>
    }
  `,
  styles: `
    :host { display: block; aspect-ratio: 16 / 9; min-width: 200px; min-height: 200px; background: #000; }
    iframe, .portada { display: block; width: 100%; height: 100%; border: 0; }
    .portada { position: relative; padding: 0; cursor: pointer; background: #000; }
    .portada img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .play { position: absolute; left: 50%; top: 50%; width: 72px; height: 50px; margin: -25px 0 0 -36px; border-radius: 12px; background: #9E2A2B; }
    .play::after { content: ""; position: absolute; left: 29px; top: 14px; border-left: 20px solid #fff; border-top: 11px solid transparent; border-bottom: 11px solid transparent; }
    .portada:hover .play, .portada:focus-visible .play { background: #C4373A; }
    .portada:focus-visible { outline: 3px solid #E09F3E; outline-offset: 2px; }
  `,
})
export class Youtube {
  readonly video = input.required<string>();
  readonly titulo = input('');
  protected readonly activo = signal(false);
  protected readonly textoPlay = computed(() => $localize`:@@ytReproducir:Reproducir`);
  private readonly sanitizer = inject(DomSanitizer);
  // youtube-nocookie: el modo de privacidad mejorada del reproductor oficial de YouTube.
  protected readonly url = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube-nocookie.com/embed/${encodeURIComponent(this.video())}?autoplay=1&rel=0&playsinline=1`,
    ),
  );
}
