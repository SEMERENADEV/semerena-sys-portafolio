import { Routes } from '@angular/router';

/** VHS Videoclub (SPEC-SYS-001 §5). Todo se carga solo al entrar a /terror. */
export const TERROR_RUTAS: Routes = [
  {
    path: '',
    loadComponent: () => import('./terror').then((m) => m.Terror),
    children: [
      { path: '', loadComponent: () => import('./inicio/inicio').then((m) => m.Inicio) },
      { path: 'buscar', loadComponent: () => import('./buscar/buscar').then((m) => m.Buscar) },
      { path: 'pelicula/:id', loadComponent: () => import('./pelicula/pelicula').then((m) => m.Pelicula) },
    ],
  },
];
