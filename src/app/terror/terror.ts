import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';

/**
 * Marco de VHS Videoclub: tema de videoclub (negro, rojo y estática), buscador y atribuciones.
 * Sus estilos solo se cargan en /terror (lazy loading).
 */
@Component({
  selector: 'app-terror',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './terror.html',
  styleUrl: './terror.scss',
})
export class Terror {
  private readonly router = inject(Router);

  protected buscar(evento: Event, texto: string) {
    evento.preventDefault();
    const q = texto.trim();
    if (q) this.router.navigate(['/terror/buscar'], { queryParams: { q } });
  }
}
