# Identidad del autor en buscadores

Objetivo: que Google y sus funciones de IA identifiquen a Julián Cardozo como Engineering Manager en Uruguay y lo distingan de sus homónimos.

## Qué resuelve el sitio

- `/sobre-mi/` y `/en/about/`: página del autor, con `ProfilePage` y `Person`.
- Cada artículo muestra firma y bio, con enlace a esa página.
- Todas las páginas usan la misma entidad: `https://juliancardozo.github.io/#person`.
- `npm run check` falla si un artículo pierde la firma o si aparece otro `@id` de autor.

Los datos se editan en `about` (`src/data/site.js` y `src/data/en/site.js`) y en `personJsonLd` (`build.mjs`). Al cambiar de empleo, actualizar `worksFor` y la trayectoria.

## Pasos manuales, después de publicar

Google Search Console:

1. Confirmar que la propiedad está verificada y que `sitemap.xml` figura como procesado.
2. Inspeccionar la portada, `/sobre-mi/` y `/blog/`, y solicitar la indexación de cada una.
3. Revisar en el informe de páginas cuántos artículos están indexados y el motivo de los excluidos.
4. Confirmar que el sitio está incluido en las funciones de IA generativa de la Búsqueda. Google lo exige para mostrarlo en ellas.

Perfiles:

1. LinkedIn: mismo nombre y cargo que en el sitio, con enlace a `https://juliancardozo.github.io/sobre-mi/`.
2. GitHub: completar nombre, ubicación (Uruguay), descripción y el mismo enlace.
3. Perfiles en otros sitios donde ya se publique, como DEV: la misma frase de presentación y el mismo enlace.

## Seguimiento

Revisar una vez por mes en Search Console las impresiones y clics de:

- `julián cardozo engineering manager`
- `julián cardozo uruguay`
- `julián cardozo viggiano`

La aparición en respuestas de IA no se puede garantizar.

Fuente: [guía de Google sobre funciones de IA generativa en la Búsqueda](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).
