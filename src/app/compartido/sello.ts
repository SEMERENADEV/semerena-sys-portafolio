import { Component, computed, input } from '@angular/core';

/** Sello de un host del equipo (SPEC-SYS-001 §1.1): «Datos curados por Alice», «Arte curado por Aria». */
@Component({
  selector: 'app-sello',
  template: `<span class="sello" [attr.data-host]="host()">{{ texto() }}</span>`,
  styles: `
    .sello { display: inline-block; padding: .2rem .6rem; border: 1px dashed currentColor; border-radius: 999px;
      font: 600 .75rem var(--font-mono); letter-spacing: .03em; color: var(--muted); }
    [data-host='alice'] { color: #00D5FE; }
    [data-host='aria'] { color: #E8901C; }
  `,
})
export class Sello {
  readonly host = input.required<'alice' | 'aria'>();
  protected readonly texto = computed(() =>
    this.host() === 'alice'
      ? $localize`:@@selloAlice:Datos curados por Alice`
      : $localize`:@@selloAria:Arte curado por Aria`,
  );
}
