import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-proximamente',
  imports: [RouterLink],
  template: `
    <section class="contenedor caja">
      <p class="mono">{{ app() === 'anime' ? 'Waifus Wonderland Stream' : 'VHS Videoclub' }}</p>
      <h1 class="cursor" i18n="@@proxTitulo">En construcción</h1>
      <p i18n="@@proxTexto">Esta app se está construyendo según su especificación. Vuelve pronto.</p>
      <a class="boton secundario" routerLink="/" i18n="@@volver">Volver al portafolio</a>
    </section>
  `,
  styles: `.caja { padding: 5rem 0; } .mono { color: var(--accent); }`,
})
export class Proximamente {
  private readonly datos = toSignal(inject(ActivatedRoute).data);
  protected readonly app = computed(() => this.datos()?.['app'] as string);
}
