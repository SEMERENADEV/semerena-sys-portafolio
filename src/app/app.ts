import { Component, LOCALE_ID, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  /** Idioma de esta versión del sitio (es o en). */
  protected readonly idioma = inject(LOCALE_ID).startsWith('en') ? 'en' : 'es';
  protected readonly anio = 2026;
}
