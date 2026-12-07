import { Component, DestroyRef, ElementRef, LOCALE_ID, PLATFORM_ID, afterNextRender, computed, effect, inject, input, signal } from '@angular/core';
import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PeliculaSpot } from '../terror-api';

const SEGUNDOS = 8;

/**
 * Spotlight de VHS Videoclub (mock-up aprobado el 6 dic): billboard tipo Netflix con identidad VHS.
 * Pantalla con OSD (REC, canal, timecode), etiqueta, título, portadas y contador de cinta.
 * Cambia sola cada 8 s; se pausa con el cursor, el foco o si el usuario pidió menos animación.
 */
@Component({
  selector: 'app-spotlight',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './spotlight.html',
  styleUrl: './spotlight.scss',
  host: { '(mouseenter)': 'detener()', '(mouseleave)': 'seguir()', '(focusin)': 'detener()', '(focusout)': 'seguir()' },
})
export class Spotlight {
  /** null = cargando · [] = sin datos (no se muestra). */
  readonly pelis = input<PeliculaSpot[] | null>(null);

  protected readonly i = signal(0);
  protected readonly auto = signal(true);
  protected readonly cambio = signal(0); // reinicia la animación de tracking y la barra
  protected readonly tc = signal('SP 00:00:00');
  protected readonly actual = computed(() => this.pelis()?.[this.i()] ?? null);

  private readonly fechaCorta = new Intl.DateTimeFormat(inject(LOCALE_ID), { month: 'short', year: 'numeric' });
  private reloj: ReturnType<typeof setInterval> | undefined;
  private temporizador: ReturnType<typeof setTimeout> | undefined;
  private enPausa = false;
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly gratisEn = $localize`:@@spotGratisEn:Gratis en`;

  protected readonly textoPausa = computed(() =>
    this.auto() ? $localize`:@@spotPausar:Pausar` : $localize`:@@spotReproducir:Reproducir`,
  );

  protected readonly canal = computed(() => {
    const p = this.actual();
    if (!p) return '';
    return {
      estreno: $localize`:@@spotCanalEstrenos:CH 01 · ESTRENOS`,
      top: $localize`:@@spotCanalTop:CH 02 · TOP 10 MÉXICO`,
      mejor: $localize`:@@spotCanalMejor:CH 03 · MEJOR CALIFICADAS`,
    }[p.grupo];
  });

  constructor() {
    // Si cambia la lista, vuelve a la primera.
    effect(() => {
      this.pelis();
      this.i.set(0);
    });
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.auto.set(false);
      let seg = 0;
      this.reloj = setInterval(() => {
        seg++;
        const d = (n: number) => String(n).padStart(2, '0');
        this.tc.set(`SP ${d(Math.floor(seg / 3600))}:${d(Math.floor(seg / 60) % 60)}:${d(seg % 60)}`);
      }, 1000);
      this.programar();
    });
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.reloj);
      clearTimeout(this.temporizador);
    });
  }

  protected etiqueta(p: PeliculaSpot) {
    if (p.grupo === 'estreno') return { fuerte: $localize`:@@spotEstreno:ESTRENO`, resto: p.fecha ? this.fechaCorta.format(new Date(p.fecha + 'T12:00:00')).toUpperCase().replace('.', '') : '' };
    if (p.grupo === 'top') return { fuerte: 'TOP 10', resto: $localize`:@@spotMasVotada:#${p.rango}:rango: MÁS VOTADA` };
    return { fuerte: `★ ${(p.calificacion ?? 0).toFixed(1)}`, resto: $localize`:@@spotMejor:MEJOR CALIFICADA` };
  }

  protected ir(paso: number) {
    const n = this.pelis()?.length ?? 0;
    if (!n) return;
    this.i.set((this.i() + paso + n) % n);
    this.cambio.update((c) => c + 1);
    this.programar();
  }

  protected elegir(k: number) {
    this.i.set(k);
    this.cambio.update((c) => c + 1);
    this.programar();
  }

  protected alternar() {
    this.auto.update((a) => !a);
    this.programar();
  }

  protected tecla(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') this.ir(1);
    if (e.key === 'ArrowLeft') this.ir(-1);
  }

  detener() {
    this.enPausa = true;
    clearTimeout(this.temporizador);
  }

  seguir() {
    if (this.host.nativeElement.contains(document.activeElement)) return;
    this.enPausa = false;
    this.programar();
  }

  private programar() {
    clearTimeout(this.temporizador);
    if (!this.navegador || !this.auto() || this.enPausa) return;
    this.temporizador = setTimeout(() => this.ir(1), SEGUNDOS * 1000);
  }
}
