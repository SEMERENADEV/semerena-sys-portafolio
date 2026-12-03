# SEMERENA_DEV.sys · Portafolio

*Frictionless Integration. Value-Driven Engineering.*

Dos apps reales y navegables de la división `.sys` de SEMERENA_DEV:

| App | Qué es | Datos |
| :-- | :-- | :-- |
| **Waifus Wonderland Stream** | Catálogo de anime y «dónde verlo» en plataformas oficiales | AniList |
| **VHS Videoclub** | Cine de terror: dónde verlo en México y clásicos de dominio público | TMDB + Internet Archive |

## Equipo

Georgie orquesta · Alice, curadora de datos · Aria, curadora del arte · Rachel, arquitecta del SEO y la estrategia.

## Tecnología

- **Angular 22** (componentes *standalone*, *signals*, prerender estático)
- **Swiper 14** con Swiper Element (carruseles)
- **i18n:** español (`/es/`) e inglés (`/en/`) con `@angular/localize`
- **Cloudflare Pages** (alojamiento y Pages Functions como intermediario de las APIs)

## Desarrollo

Requiere Node.js 20.19 o superior.

```bash
npm install
npm start                 # servidor local en español: http://localhost:4200
npm run build             # versión de producción en dist/ (es + en)
npx ng extract-i18n --output-path src/locale --format xlf2   # actualiza los textos a traducir
```

## Créditos

This product uses the TMDB API but is not endorsed or certified by TMDB. Datos de anime de AniList (sitio no oficial). Información de «dónde verlo» de JustWatch vía TMDB.

Especificación: SPEC-SYS-001 (desarrollo guiado por especificaciones).
