# Identidad del autor para buscadores y respuestas de IA

Estado: aprobado el 29 de diciembre de 2026.

## Objetivo
Que Google y sus funciones de IA puedan identificar a Julián Cardozo como Engineering Manager en Uruguay, distinguirlo de sus homónimos y enlazar el blog. Consultas objetivo: el nombre junto con "Engineering Manager" o "Uruguay".

## Enfoques
- **Identidad primero (elegido):** página de autor, firma visible y datos estructurados coherentes. Acotado y verificable.
- **Temas primero:** reforzar artículos con experiencia propia. Mayor alcance, más trabajo editorial; queda para después.
- **Archivos especiales para IA (`llms.txt`):** descartado; Google declara que los ignora.

## Diseño
1. Página "Sobre mí" en español e inglés, enlazada desde el menú y el sitemap. Abre con una frase que define a la persona; sigue con trayectoria, temas, certificación y perfiles.
2. Firma en cada artículo con enlace a esa página y bio breve al final.
3. Nombre dentro del título principal de la portada, sin cambiar el aspecto.
4. Una sola entidad `Person` en todo el sitio: nombre completo, empleo, universidad y perfiles.
5. Lista de pasos manuales: Search Console, LinkedIn y GitHub.

## Restricciones
- Solo datos ya publicados en el sitio o en los perfiles enlazados. "Viggiano" y la residencia en Uruguay se propusieron como supuestos corregibles.
- Editar `src/` y `build.mjs`, nunca el HTML generado. Tono sobrio, sin voseo imperativo en los textos nuevos.
- Vista previa local y aprobación antes de publicar.

## Fuera de alcance
Reescribir artículos, crear contenido en serie, cambiar URLs existentes.
