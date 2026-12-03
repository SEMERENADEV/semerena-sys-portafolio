/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { register } from 'swiper/element/bundle';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Swiper Element (componentes web): solo en el navegador.
register();

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
