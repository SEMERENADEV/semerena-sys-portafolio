import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./portafolio/portafolio').then(m => m.Portafolio) },
  { path: 'privacidad', loadComponent: () => import('./privacidad/privacidad').then(m => m.Privacidad) },
  { path: 'creditos', loadComponent: () => import('./creditos/creditos').then(m => m.Creditos) },
  { path: 'anime', loadComponent: () => import('./proximamente/proximamente').then(m => m.Proximamente), data: { app: 'anime' } },
  { path: 'terror', loadChildren: () => import('./terror/terror.routes').then(m => m.TERROR_RUTAS) },
  { path: 'casos/anime', loadComponent: () => import('./proximamente/proximamente').then(m => m.Proximamente), data: { app: 'anime' } },
  { path: 'casos/terror', loadComponent: () => import('./proximamente/proximamente').then(m => m.Proximamente), data: { app: 'terror' } },
  { path: '**', redirectTo: '' },
];
