import { esc, inlineCode, href, projectHref, prompt } from './components.mjs';
import { site } from '../data/site.js';
import { newsletterForm } from './newsletter-form.mjs';

const formattedDate = (t, date) =>
  new Intl.DateTimeFormat(t.dateLocale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`));
const tagKey = (tag) =>
  tag.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** Permite cortar identificadores largos (PaymentProviderGateway, payment_events) en sus límites naturales. */
const breakable = (value) => esc(value).replace(/([a-z])(?=[A-Z])|(_)/g, '$1$2<wbr>');

const architectureDiagram = (architecture, t) => {
  if (!architecture?.layers?.length) return '';
  return `
    <figure class="architecture" aria-labelledby="architecture-title architecture-caption">
      <figcaption id="architecture-caption">
        <span>${esc(t.article.architectureLabel)}</span>${esc(architecture.caption)}
      </figcaption>
      <div class="architecture__flow" role="img" aria-label="${esc(architecture.description)}">
        ${architecture.layers.map((layer, index) => `
          ${index ? '<span class="architecture__arrow" aria-hidden="true">→</span>' : ''}
          <div class="architecture__layer">
            <p>${esc(layer.label)}</p>
            <ul>${layer.items.map((item) => `<li>${breakable(item)}</li>`).join('')}</ul>
          </div>`).join('')}
      </div>
      <p class="architecture__description" id="architecture-title">${esc(architecture.description)}</p>
    </figure>`;
};

/** Cierre del artículo: escribir (acción principal) o seguir en LinkedIn (secundaria). */
const contactCta = (article, t) => {
  const c = t.article.conversation;
  const prompt = article.tags.map((tag) => c.byTag[tag]).find(Boolean) || c.fallback;
  const subject = encodeURIComponent(`${c.subjectPrefix}${article.title}`);
  const body = encodeURIComponent(`${prompt}\n\n${c.cameFrom}${article.title}\n${site.baseUrl}${href(t, 'blog', article.slug)}`);
  return `<aside class="article__contact" aria-labelledby="article-contact-title">
      <h2 id="article-contact-title">${esc(prompt)}</h2>
      <p>${esc(c.body)}${site.links.linkedin ? ` ${esc(c.linkedinNote)}` : ''}</p>
      <div class="article__contact-actions">
        <a class="btn btn--primary js-track-conversation" href="mailto:${esc(site.links.email)}?subject=${subject}&amp;body=${body}">${esc(c.button)}</a>
        ${site.links.linkedin ? `<a class="btn btn--ghost js-track-linkedin" href="${esc(site.links.linkedin)}" target="_blank" rel="noopener noreferrer">${esc(t.article.followLinkedin)}</a>` : ''}
      </div>
    </aside>`;
};

/**
 * Consola: acepta comandos (ver main.js). Los accesos son enlaces o botones reales, así
 * que sirve también en pantallas táctiles. Sin JS quedan solo los enlaces.
 */
const consoleBlock = (t) => {
  const c = t.console;
  const places = { home: href(t), blog: href(t, 'blog'), portfolio: href(t, 'portfolio'), newsletter: href(t, 'newsletter'), contact: `${href(t)}#contacto` };
  const { label, chips, ph, hint, ...texts } = c;
  return `<section class="console" aria-label="${esc(label)}" data-console data-places="${esc(JSON.stringify(places))}" data-texts="${esc(JSON.stringify(texts))}">
      <div class="console__output" role="log" data-console-output></div>
      <form class="console__line" data-console-form hidden>
        <label for="console-input"><span class="visually-hidden">${esc(label)}</span><span aria-hidden="true"><span class="prompt__user">julian@cardozo</span>:<span class="prompt__dir">~/blog</span>$</span></label>
        <input id="console-input" type="text" placeholder="${esc(ph)}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" />
      </form>
      <p class="console__hints">
        ${chips.map((chip) => `<button type="button" data-console-run="${esc(chip)}" hidden>${esc(chip)}</button>`).join('')}
        <a href="${places.portfolio}">cd portfolio</a>
        <a href="${places.newsletter}">cd newsletter</a>
        <span class="console__key" data-console-key hidden><kbd>Ctrl K</kbd> ${esc(hint)}</span>
      </p>
    </section>`;
};

/** Texto normalizado para la búsqueda del índice: sin tildes, en minúsculas. */
const searchText = (...parts) =>
  parts.join(' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const fill = (template, n) => template.replace('{n}', n);
const blogFilterHref = (t, slug) => `${href(t, 'blog')}?categoria=${encodeURIComponent(slug)}#articulos`;

const categoryLink = (t, article, attrs = '') =>
  `<a class="cat-label" data-cat="${esc(article.categorySlug)}" href="${blogFilterHref(t, article.categorySlug)}"${attrs}>${esc(article.category)}</a>`;
const filterLink = (t, article) => categoryLink(t, article, ` data-blog-category-link="${esc(article.categorySlug)}"`);

/** "9 min de lectura" -> "9 min": la columna ya dice de qué se trata. */
const shortReadingTime = (article) => (article.readingTime.match(/^\d+\s*min/) || [article.readingTime])[0];

/**
 * Fecha de una fila. En escritorio se ve solo el día, porque el mes encabeza el grupo;
 * en móvil y para lectores de pantalla se lee también el mes.
 */
const rowDate = (t, date) => {
  const parts = new Intl.DateTimeFormat(t.dateLocale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .formatToParts(new Date(`${date}T00:00:00Z`));
  const day = parts.findIndex((part) => part.type === 'day');
  const text = (list) => list.map((part) => part.value).join('');
  const month = (list) => (list.length ? `<span class="ledger__month">${esc(text(list))}</span>` : '');
  return `<time class="ledger__date" datetime="${esc(date)}">${month(parts.slice(0, day))}${esc(parts[day].value)}${month(parts.slice(day + 1))}</time>`;
};

const monthTitle = (t, date) => {
  const text = new Intl.DateTimeFormat(t.dateLocale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Artículos ya ordenados por fecha -> [{ key: '2026-12', items: [...] }] */
const groupByMonth = (articles) => {
  const groups = new Map();
  for (const article of articles) {
    const key = article.date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(article);
  }
  return [...groups].map(([key, items]) => ({ key, items }));
};

const archiveRow = (t, article) => `
          <li class="ledger__row" data-blog-card data-category="${esc(article.categorySlug)}" data-tags="${esc(article.tags.map(tagKey).join(' '))}" data-search="${esc(searchText(article.title, article.description, article.category, article.tags.join(' ')))}">
            <h4 class="ledger__title"><a href="${href(t, 'blog', article.slug)}" class="js-track-article-card">${esc(article.title)}</a></h4>
            ${rowDate(t, article.date)}
            ${filterLink(t, article)}
            <span class="ledger__time">${esc(shortReadingTime(article))}</span>
          </li>`;

export const blogIndex = ({ t, articles, pillars, newsletter, categories }) => {
  const b = t.blog;
  const sorted = [...articles].sort((a, z) => z.date.localeCompare(a.date));
  // Un artículo con `featured: true` queda como principal aunque haya otros más recientes.
  const featured = sorted.find((article) => article.featured) || sorted[0];
  const withCount = categories
    .map((category) => ({ ...category, count: sorted.filter((article) => article.categorySlug === category.slug).length }))
    .filter((category) => category.count);
  return `
<section class="blog-index">
  <div class="shell">
    ${prompt(`cat ${b.commands.intro}`, '~/blog')}
    <header class="blog-head">
      <h1 class="blog-head__title">${esc(b.title)}</h1>
      <p class="blog-head__lead">${esc(b.lead)}</p>
      <a class="btn btn--primary blog-head__cta js-track-newsletter-interest" href="${href(t, 'newsletter')}#suscribirme">${esc(b.subscribeCta)}</a>
    </header>

    ${prompt(`cat ${b.commands.featured}`, '~/blog')}
    <article class="blog-feature">
      <h2 class="blog-feature__title"><a href="${href(t, 'blog', featured.slug)}" class="js-track-article-card">${esc(featured.title)}</a></h2>
      <p class="blog-feature__label">${esc(b.featuredLabel)}</p>
      <p class="blog-feature__description">${esc(featured.description)}</p>
      ${filterLink(t, featured)}
      <span class="ledger__time">${esc(shortReadingTime(featured))}</span>
    </article>

    <section class="blog-archive" id="articulos" aria-labelledby="blog-archive-title">
      <h2 id="blog-archive-title" class="visually-hidden">${esc(b.archiveTitle)}</h2>
      <div class="blog-toolbar">
        <label class="blog-search">
          <span class="visually-hidden">${esc(b.searchLabel)}</span>
          <span class="blog-search__command" aria-hidden="true"><span class="prompt__user">julian@cardozo</span>:<span class="prompt__dir">~/blog</span>$ ls -R | grep -i</span>
          <input type="search" placeholder="${esc(b.searchPlaceholder)}" autocomplete="off" data-blog-search />
          <kbd class="blog-search__key" aria-hidden="true" data-blog-key hidden>Ctrl K</kbd>
        </label>
        <div class="blog-filters" role="group" aria-label="${esc(b.filterLabel)}" data-blog-filters>
          <button type="button" class="blog-filters__btn" data-blog-filter="all" aria-pressed="true">${esc(b.allLabel)} <span class="blog-filters__count">${sorted.length}</span></button>
          ${withCount.map((category) => `<button type="button" class="blog-filters__btn" data-blog-filter="${esc(category.slug)}" aria-pressed="false">${esc(category.name)} <span class="blog-filters__count">${category.count}</span></button>`).join('')}
        </div>
      </div>
      <p class="blog-results" aria-live="polite" data-blog-results data-template="${esc(b.resultsLabel)}"${b.resultsLabelOne ? ` data-template-one="${esc(b.resultsLabelOne)}"` : ''}></p>
      <div data-blog-grid>
        ${groupByMonth(sorted).map(({ key, items }) => `<section class="ledger" data-blog-month aria-labelledby="mes-${key}">
        <h3 class="ledger__heading" id="mes-${key}">${esc(monthTitle(t, items[0].date))}:</h3>
        <ol>${items.map((article) => archiveRow(t, article)).join('')}
        </ol>
      </section>`).join('')}
      </div>
      <p class="blog-empty" data-blog-empty hidden>${esc(b.emptyLabel)} <button type="button" class="btn btn--ghost" data-blog-clear>${esc(t.console.clear)}</button></p>
      <div class="blog-more"><button type="button" class="btn btn--ghost" data-blog-load-more>--${esc(b.more)}--<span aria-hidden="true" data-blog-progress></span><span class="visually-hidden"> ${esc(b.moreSuffix)}</span></button></div>
    </section>

    <section class="blog-pillars" id="pilares" aria-labelledby="blog-pillars-title">
      ${prompt(`ls ${b.commands.pillars}/`, '~/blog')}
      <h2 id="blog-pillars-title" class="blog-section-title">${esc(b.pillarsTitle)}</h2>
      <div class="pillar-strip">
        ${pillars.map((pillar) => `<article class="pillar-card">
          <h3><a href="${href(t, 'topic', pillar.slug)}" class="js-track-pillar-hub">${esc(pillar.title)}</a></h3>
          <p>${esc(pillar.description)}</p>
          <p class="pillar-card__meta">${esc(fill(b.countLabel, pillar.articleSlugs.length))}</p>
        </article>`).join('')}
      </div>
    </section>

    <div class="blog-newsletter">
      ${prompt(`./${b.commands.subscribe}.sh`, '~/blog')}
      ${newsletterForm({
        t,
        newsletter,
        source: 'blog-index',
        path: href(t, 'blog'),
        compact: true,
        label: '',
        title: b.formTitle,
        lead: b.formLead,
        buttonLabel: b.subscribeCta,
      })}
    </div>
    ${consoleBlock(t)}
  </div>
</section>`;
};

/** Ficha de estudio: filas etiqueta / valor (explicación, ejemplo, comparación, error frecuente). */
const fieldRows = (fields = []) =>
  fields.length
    ? `<dl class="notes-fields">${fields
        .map((field) => `<div class="notes-fields__row${field.tone ? ` notes-fields__row--${esc(field.tone)}` : ''}"><dt>${esc(field.label)}</dt><dd>${inlineCode(field.text)}</dd></div>`)
        .join('')}</dl>`
    : '';

/** Bloque de descarga del material del artículo, con salida hacia el perfil. */
const downloadBox = (download, t, articles = []) => {
  if (!download) return '';
  const a = t.article;
  const companion = download.companion ? articles.find((item) => item.slug === download.companion) : null;
  return `<aside class="notes-download" aria-labelledby="notes-download-title${download.idSuffix || ''}">
      <p class="article__conversation-label">${esc(download.meta)}</p>
      <h2 id="notes-download-title${download.idSuffix || ''}">${esc(download.title)}</h2>
      <p>${esc(download.body)}</p>
      <div class="hero__ctas">
        <a class="btn btn--primary js-track-notes-download" href="${esc(download.href)}" download="${esc(download.filename)}" type="application/pdf">${esc(download.label)}<span aria-hidden="true">↓</span></a>
        ${site.links.linkedin ? `<a class="btn btn--ghost js-track-linkedin" href="${esc(site.links.linkedin)}" target="_blank" rel="noopener noreferrer">${esc(a.followLinkedin)}</a>` : ''}
        <a class="btn btn--ghost" href="${href(t, 'about')}">${esc(a.aboutAuthor)}</a>
      </div>
      ${companion ? `<p class="notes-download__companion"><a href="${href(t, 'blog', companion.slug)}" class="js-track-related-article">${esc(download.companionLabel || companion.title)} <span aria-hidden="true">→</span></a></p>` : ''}
      ${download.credentialLabel && site.links.awsCert ? `<p class="notes-download__companion"><a href="${esc(site.links.awsCert)}" type="application/pdf" target="_blank" rel="noopener noreferrer" class="js-track-cert">${esc(download.credentialLabel)} <span aria-hidden="true">↗</span></a></p>` : ''}
      ${download.disclaimer ? `<p class="notes-download__disclaimer">${esc(download.disclaimer)}</p>` : ''}
    </aside>`;
};


/** Infografía del artículo: imagen optimizada que abre la versión original en alta resolución. */
const infographic = (image) =>
  image
    ? `<figure class="article__infographic">
      <a href="${esc(image.full || image.src)}" target="_blank" rel="noopener" class="js-track-infographic">
        <img src="${esc(image.src)}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy" decoding="async" />
      </a>
      ${image.caption ? `<figcaption>${esc(image.caption)}${image.full ? ` <a href="${esc(image.full)}" download>${esc(image.downloadLabel || 'Descargar en alta resolución')}</a>` : ''}</figcaption>` : ''}
    </figure>`
    : '';

/**
 * Bloques de contenido largo, en orden: subtítulos, listas, tablas, código y diagramas Mermaid.
 *   { type: 'h3' | 'p' | 'ul' | 'ol' | 'table' | 'code' | 'mermaid' | 'note', ... }
 */
const contentBlocks = (blocks = []) =>
  blocks
    .map((block) => {
      switch (block.type) {
        case 'h3':
          return `<h3>${esc(block.text)}</h3>`;
        case 'p':
          return `<p>${inlineCode(block.text)}</p>`;
        case 'note':
          return `<p class="article__note">${block.label ? `<span>${esc(block.label)}</span>` : ''}${inlineCode(block.text)}</p>`;
        case 'ul':
        case 'ol':
          return `<${block.type} class="article__list">${block.items.map((item) => `<li>${inlineCode(item)}</li>`).join('')}</${block.type}>`;
        case 'table':
          return `<figure class="article__table">
            ${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}
            <div class="article__table-scroll" tabindex="0" role="region" aria-label="${esc(block.caption || 'Tabla')}"><table>
              <thead><tr>${block.head.map((cell) => `<th scope="col">${inlineCode(cell)}</th>`).join('')}</tr></thead>
              <tbody>${block.rows.map((row) => `<tr>${row.map((cell, index) => (index ? `<td>${inlineCode(cell)}</td>` : `<th scope="row">${inlineCode(cell)}</th>`)).join('')}</tr>`).join('')}</tbody>
            </table></div>
          </figure>`;
        case 'code':
          return `<figure class="article__code">
            ${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}
            <pre tabindex="0"><code${block.lang ? ` class="language-${esc(block.lang)}"` : ''}>${esc(block.text)}</code></pre>
          </figure>`;
        case 'mermaid':
          return `<figure class="article__mermaid">
            ${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}
            <pre class="mermaid" tabindex="0" aria-label="${esc(block.description || block.caption || '')}">${esc(block.text)}</pre>
            ${block.description ? `<p class="architecture__description">${esc(block.description)}</p>` : ''}
          </figure>`;
        default:
          return '';
      }
    })
    .join('');

/** Mermaid se carga solo en artículos que tienen diagramas y toma los colores de los tokens del sitio. */
const mermaidScript = (article) =>
  article.sections.some((section) => (section.blocks || []).some((block) => block.type === 'mermaid'))
    ? `<script type="module">
  // Import dinámico: uno estático demoraría main.js (menú, índice) hasta que responda el CDN.
  const blocks = document.querySelectorAll('pre.mermaid');
  const showSource = (visible) => blocks.forEach((block) => { block.style.color = visible ? '' : 'transparent'; });
  showSource(false);
  try {
  const { default: mermaid } = await import('https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs');
  const css = getComputedStyle(document.documentElement);
  const token = (name) => css.getPropertyValue('--' + name).trim();
  const [paper, surface, soft, ink, muted, line, accent, accentSoft] = ['paper', 'surface', 'surface-2', 'ink', 'muted', 'line-strong', 'accent', 'accent-soft'].map(token);
  mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    securityLevel: 'strict',
    fontFamily: '"DejaVu Sans Mono", Menlo, monospace',
    flowchart: { padding: 16 },
    themeVariables: {
      darkMode: true,
      fontSize: '14px', background: paper,
      primaryColor: surface, primaryTextColor: ink, primaryBorderColor: muted,
      secondaryColor: accentSoft, secondaryTextColor: ink, secondaryBorderColor: line,
      tertiaryColor: soft, tertiaryTextColor: ink, tertiaryBorderColor: line,
      lineColor: muted, textColor: ink, titleColor: ink, edgeLabelBackground: paper,
      clusterBkg: soft, clusterBorder: line,
      noteBkgColor: accentSoft, noteTextColor: ink, noteBorderColor: line,
      pie1: accent, pie2: muted, pie3: line, pie4: accentSoft, pie5: soft, pie6: surface,
      pieSectionTextColor: paper, pieTitleTextColor: ink, pieLegendTextColor: ink, pieStrokeColor: paper, pieOuterStrokeColor: line
    }
  });
  // Mermaid mide el texto al dibujar: la fuente tiene que estar cargada antes.
  await document.fonts.load('14px "DejaVu Sans Mono"');
  await mermaid.run({ nodes: blocks });
  // Un diagrama ancho se desplaza dentro de su bloque en lugar de achicarse hasta ser ilegible.
  blocks.forEach((block) => {
    const svg = block.querySelector('svg');
    if (svg && svg.viewBox.baseVal) svg.style.minWidth = Math.round(svg.viewBox.baseVal.width * 0.93) + 'px';
  });
  } finally { showSource(true); }
</script>`
    : '';

/** Índice navegable para artículos largos (`toc: true`): enlaza cada sección por el slug de su título. */
const tableOfContents = (article, t) =>
  article.toc
    ? `<nav class="article__toc" id="indice" aria-label="${esc(t.article.tocLabel)}">
        <details data-article-toc>
          <summary>${esc(t.article.tocLabel)}</summary>
          <ol>${article.sections.map((section) => `<li><a href="#${tagKey(section.title)}">${esc(section.title)}</a></li>`).join('')}</ol>
        </details>
      </nav>`
    : '';

export const articlePage = ({ t, article, relatedProject, relatedArticles = [], pillar = null, articles = [], category = null }) => {
  const a = t.article;
  return `
<article class="article">
  <header class="shell article__grid article__head">
    <a class="article__back" href="${href(t, 'blog')}"><span aria-hidden="true">cd .. </span>${esc(a.back)}</a>
    <div class="article__intro">
      ${prompt(`less ${article.slug}.md`, '~/blog')}
      <h1 class="article__title">${esc(article.title)}</h1>
      <p class="article__lead">${esc(article.lead)}</p>
      <p class="article__meta"><span>${esc(t.about.byline)} <a rel="author" href="${href(t, 'about')}">${esc(site.author)}</a> · ${esc(t.about.jobTitle)}</span>${categoryLink(t, article)}<time datetime="${esc(article.date)}">${esc(formattedDate(t, article.date))}</time><span>${esc(article.readingTime)}</span></p>
    </div>
  </header>
  <div class="shell article__grid article__layout">
    <aside class="article__aside">
      ${tableOfContents(article, t)}
      <dl class="article__context">
      ${pillar ? `<div><dt>${esc(a.pillarLabel)}</dt><dd><a href="${href(t, 'topic', pillar.slug)}" class="js-track-pillar-hub">${esc(pillar.title)}</a></dd></div>` : ''}
      ${
        relatedProject
          ? `<div><dt>${esc(a.bornFrom)}</dt><dd><a href="${projectHref(relatedProject, t)}" class="js-track-origin-project">${esc(article.projectName)}</a></dd></div>`
          : `<div><dt>${esc(a.contextLabel)}</dt><dd>${esc(article.contextLabel || a.defaultContext)}${article.sourceUrl ? `<br /><a href="${esc(article.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(article.sourceLabel || a.viewRepo)}</a>` : ''}</dd></div>`
      }
      </dl>
    </aside>
    <div class="article__content">
      ${downloadBox(article.download, t, articles)}
      ${infographic(article.infographic)}
      ${article.sections.map((section) => `
        <section${section.kicker ? ' class="notes-concept"' : ''}>
          ${section.kicker ? `<p class="notes-concept__kicker">${esc(section.kicker)}</p>` : ''}
          <h2${article.toc ? ` id="${tagKey(section.title)}"` : ''}>${esc(section.title)}</h2>
          ${(section.paragraphs || []).map((paragraph) => `<p>${inlineCode(paragraph)}</p>`).join('')}
          ${fieldRows(section.fields)}
          ${architectureDiagram(section.architecture, t)}
          ${fieldRows(section.fieldsAfter)}
          ${contentBlocks(section.blocks)}
          ${section.check ? `<p class="notes-concept__check"><span>${esc(a.checkLabel)}</span>${esc(section.check)}</p>` : ''}
        </section>`).join('')}
      ${architectureDiagram(article.architecture, t)}
      <p class="article__takeaway">${esc(article.takeaway)}</p>
      ${article.download ? downloadBox({ ...article.download, companion: null, disclaimer: null, credentialLabel: null, idSuffix: '-end' }, t) : ''}
      <aside class="article__bio" aria-labelledby="article-bio-title">
        <h2 id="article-bio-title">${esc(t.about.bioTitle)}</h2>
        <p>${esc(t.about.definition)} <a href="${href(t, 'about')}">${esc(t.about.bioCta)}</a></p>
      </aside>
      ${prompt(`mail julian`, '~/blog')}
      ${contactCta(article, t)}
    </div>
  </div>
  ${
    relatedArticles.length
      ? `<section class="shell article__grid article__related" aria-labelledby="related-articles-title">
    <h2 id="related-articles-title">${esc(a.relatedTitle)}</h2>
    <div>
      <ul class="ledger ledger--undated">
        ${relatedArticles.map((related) => `<li class="ledger__row">
          <h3 class="ledger__title"><a href="${href(t, 'blog', related.slug)}" class="js-track-related-article">${esc(related.title)}</a></h3>
          ${categoryLink(t, related)}
          <span class="ledger__time">${esc(shortReadingTime(related))}</span>
        </li>`).join('')}
      </ul>
      <p class="article__related-more">
        ${category ? `<a href="${blogFilterHref(t, category.slug)}" class="js-track-related-category">${esc(fill(a.moreInCategory, category.name))}</a>` : ''}
        ${pillar ? `<a href="${href(t, 'topic', pillar.slug)}" class="js-track-pillar-hub">${esc(fill(a.morePillar, pillar.title))}</a>` : ''}
      </p>
    </div>
  </section>`
      : ''
  }
  <div class="shell article__grid article__console">${consoleBlock(t)}</div>
  <div class="statusbar" data-statusbar data-minutes="${esc(parseInt(article.readingTime, 10) || 1)}" hidden>
    <div class="shell">
      ${article.toc ? `<a href="#indice">${esc(t.console.toc)}</a>` : ''}
      <span class="statusbar__section" aria-hidden="true" data-statusbar-section>${esc(article.slug)}.md</span>
      <span aria-hidden="true" data-statusbar-left></span>
      <span class="statusbar__percent" aria-hidden="true" data-statusbar-percent>0%</span>
    </div>
  </div>
</article>${mermaidScript(article)}`;
};
