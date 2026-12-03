import { Component, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-creditos',
  templateUrl: './creditos.html',
  styles: `.caja { padding: 3rem 0; max-width: 75ch; } h2 { margin-top: 2rem; } .aviso { color: var(--muted); }`,
})
export class Creditos {
  constructor() {
    inject(Title).setTitle($localize`:@@tituloCreditos:Créditos · SEMERENA_DEV.sys`);
  }
}
