import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { FICHAS_PRERENDER, FichasPrerender } from './terror/datos/fichas-prerender';
import fichas from './terror/datos/fichas.generadas.json';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // Datos de las fichas curadas: solo existen al prerenderizar (no llegan al navegador).
    { provide: FICHAS_PRERENDER, useValue: fichas as unknown as FichasPrerender },
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
