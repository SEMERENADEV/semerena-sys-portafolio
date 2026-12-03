import { CUSTOM_ELEMENTS_SCHEMA, Component, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

interface Proyecto {
  clave: 'anime' | 'terror';
  nombre: string;
  descripcion: string;
  estado: string;
}

@Component({
  selector: 'app-portafolio',
  imports: [RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // <swiper-container> es un componente web
  templateUrl: './portafolio.html',
  styleUrl: './portafolio.scss',
})
export class Portafolio {
  protected readonly proyectos: Proyecto[] = [
    {
      clave: 'anime',
      nombre: 'Waifus Wonderland Stream',
      descripcion: $localize`:@@proyAnimeDesc:Catálogo de anime con fichas, búsqueda y «dónde verlo» en plataformas oficiales. Datos de AniList.`,
      estado: $localize`:@@estadoM2:En construcción · M2`,
    },
    {
      clave: 'terror',
      nombre: 'VHS Videoclub',
      descripcion: $localize`:@@proyTerrorDesc:Videoclub de cine de terror: dónde ver cada película en México y clásicos de dominio público que sí se reproducen. Datos de TMDB.`,
      estado: $localize`:@@estadoM3:En construcción · M3`,
    },
  ];

  constructor() {
    inject(Title).setTitle($localize`:@@tituloPortada:SEMERENA_DEV.sys · Portafolio`);
    inject(Meta).updateTag({
      name: 'description',
      content: $localize`:@@metaPortada:Ingeniería que se puede usar: dos apps reales de SEMERENA_DEV.sys, hechas con Angular.`,
    });
  }
}
