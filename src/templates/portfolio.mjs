import { esc, statusBadge, cover, href, projectHref, originExcerpt, githubIcon } from './components.mjs';
import { site } from '../data/site.js';

/**
 * Pagina /portfolio/: vitrina de todos los proyectos.
 *
 * Todo sale de `src/data/projects.js`: cada proyecto muestra su sitio (`demoUrl`), su repositorio
 * (`repositoryUrl`, publico o privado segun `repoVisibility`) y los articulos que lo declaran
 * con `projectSlug`. Para un repositorio privado se habilita el contacto por email.
 */

const external = 'target="_blank" rel="noopener noreferrer"';

const lockIcon =
  '<svg class="pf-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 4 15h8a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 12 6h-.5V4.5A3.5 3.5 0 0 0 8 1Zm2 5H6V4.5a2 2 0 1 1 4 0V6Z"/></svg>';

const mailIcon =
  '<svg class="pf-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M2 3.5A1.5 1.5 0 0 1 3.5 2h9A1.5 1.5 0 0 1 14 3.5v.38L8 7.9 2 3.88V3.5Zm0 1.68V12.5A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5V5.18L8.42 8.93a.75.75 0 0 1-.84 0L2 5.18Z"/></svg>';

const isPrivate = (project) => project.repoVisibility === 'private';
const hasCaseStudy = (project) => project.featured && !project.redirectUrl;

const pad = (n) => String(n).padStart(2, '0');

const mailto = (email, subject, body) =>
  `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

const fill = (template, project) => template.replaceAll('{title}', project.title);

/** Direccion que se muestra en la barra del marco de navegador. */
const frameAddress = (project, labels) => {
  try {
    if (project.demoUrl) {
      const url = new URL(project.demoUrl);
      return `${url.host}${url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '')}`;
    }
    if (project.repositoryUrl) {
      const path = new URL(project.repositoryUrl).pathname.replace(/^\//, '');
      return `github.com/${path}${isPrivate(project) ? ` · ${labels.repoPrivate.toLowerCase()}` : ''}`;
    }
  } catch {
    /* URL invalida: se muestra el titulo */
  }
  return project.title;
};

const formatDate = (iso, t) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(t.dateLocale, { month: 'short', year: 'numeric', timeZone: 'UTC' });

const articleList = (articles, t, labels) =>
  articles.length
    ? `<div class="pf-articles">
        <p class="pf-articles__title">${esc(labels.articles)}</p>
        <ul>${articles
          .map(
            (article) => `<li><a class="js-track-project-insight" href="${href(t, 'blog', article.slug)}">
              <span class="pf-articles__name">${esc(article.title)}</span>
              <span class="pf-articles__date">${esc(formatDate(article.date, t))}</span>
            </a></li>`,
          )
          .join('')}</ul>
      </div>`
    : '';

/** Bloque de enlaces de codigo: GitHub publico, o repositorio privado + contacto por email. */
const codeLinks = (project, t, labels, email) => {
  if (!project.repositoryUrl) return '';
  if (!isPrivate(project)) {
    return `<a class="btn btn--ghost" href="${esc(project.repositoryUrl)}" ${external}>${githubIcon}${esc(labels.code)}<span class="link__arrow" aria-hidden="true">↗</span></a>`;
  }
  const contact = email
    ? `<a class="btn btn--primary js-track-portfolio-contact" href="${esc(mailto(email, fill(t.portfolio.mailto.subject, project), fill(t.portfolio.mailto.body, project)))}">${mailIcon}${esc(labels.contribute)}</a>`
    : '';
  return `<div class="pf-private">
      <p class="pf-private__label">${lockIcon}<span><strong>${esc(labels.repoPrivate)}</strong> · ${esc(labels.repoPrivateHint)}</span></p>
      <div class="pf-private__actions">
        <a class="btn btn--ghost" href="${esc(project.repositoryUrl)}" title="${esc(labels.repoPrivateTitle)}" ${external}>${githubIcon}GitHub<span class="link__arrow" aria-hidden="true">↗</span></a>
        ${contact}
      </div>
    </div>`;
};

const showcaseItem = ({ project, index, group, t, articles, email, labels }) => {
  const target = project.demoUrl || (hasCaseStudy(project) ? projectHref(project, t) : project.repositoryUrl || '');
  const targetExternal = target && /^https?:/.test(target);
  const media = `<div class="pf-frame">
        <div class="pf-frame__bar" aria-hidden="true"><i></i><i></i><i></i><span>${esc(frameAddress(project, labels))}</span></div>
        <div class="pf-frame__screen">${cover(project, t, { eager: index === 0 })}</div>
      </div>`;

  return `<li class="pf-item${index % 2 ? ' pf-item--flip' : ''}" data-pf-item data-group="${esc(group)}">
  <article class="pf-project" data-reveal>
    ${
      target
        ? `<a class="pf-project__media" href="${esc(target)}"${targetExternal ? ` ${external}` : ''} tabindex="-1" aria-hidden="true">${media}</a>`
        : `<div class="pf-project__media">${media}</div>`
    }
    <div class="pf-project__body">
      <p class="pf-project__index" aria-hidden="true">${pad(index + 1)}</p>
      <p class="card__meta">
        <span class="card__category">${esc(project.categoryLabel)}</span>
        ${statusBadge(project.status, t)}
        <span class="card__year">${esc(project.year)}</span>
      </p>
      <h3 class="pf-project__title">${esc(project.title)}</h3>
      <p class="pf-project__tagline">${esc(project.tagline)}</p>
      <p class="card__origin"><span class="card__origin-label">${esc(t.ui.originLabel)}</span>${esc(originExcerpt(project.originStory))}</p>
      <ul class="chips">${project.stack.slice(0, 6).map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
      <div class="pf-links">
        ${project.demoUrl ? `<a class="btn btn--primary" href="${esc(project.demoUrl)}" ${external}>${esc(project.demoLabel || labels.web)}<span class="link__arrow" aria-hidden="true">↗</span></a>` : ''}
        ${isPrivate(project) ? '' : codeLinks(project, t, labels, email)}
        ${hasCaseStudy(project) ? `<a class="link link--strong" href="${projectHref(project, t)}">${esc(labels.caseStudy)}<span class="link__arrow" aria-hidden="true">→</span></a>` : ''}
      </div>
      ${project.demoNote ? `<p class="demo-note">${esc(project.demoNote)}</p>` : ''}
      ${isPrivate(project) ? codeLinks(project, t, labels, email) : ''}
      ${articleList(articles, t, labels)}
    </div>
  </article>
</li>`;
};

const labItem = ({ project, group, t, email, labels }) => `<li class="pf-lab-card" data-pf-item data-group="${esc(group)}" data-reveal>
  <p class="card__meta">
    <span class="card__category">${esc(project.categoryLabel)}</span>
    ${statusBadge(project.status, t)}
    <span class="card__year">${esc(project.year)}</span>
  </p>
  <h3 class="pf-lab-card__title">${esc(project.title)}</h3>
  <p class="pf-lab-card__tagline">${esc(project.tagline)}</p>
  <ul class="chips chips--sm">${(project.stack || []).slice(0, 5).map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
  <div class="pf-lab-card__links">
    ${project.demoUrl ? `<a class="link link--strong" href="${esc(project.demoUrl)}" ${external}>${esc(labels.web)}<span class="link__arrow" aria-hidden="true">↗</span></a>` : ''}
    ${
      project.repositoryUrl
        ? isPrivate(project)
          ? `<a class="link" href="${esc(project.repositoryUrl)}" title="${esc(labels.repoPrivateTitle)}" ${external}>${lockIcon}${esc(labels.repoPrivate)}<span class="link__arrow" aria-hidden="true">↗</span></a>
             ${email ? `<a class="link link--strong js-track-portfolio-contact" href="${esc(mailto(email, fill(t.portfolio.mailto.subject, project), fill(t.portfolio.mailto.body, project)))}">${mailIcon}${esc(labels.contribute)}</a>` : ''}`
          : `<a class="link" href="${esc(project.repositoryUrl)}" ${external}>${githubIcon}GitHub<span class="link__arrow" aria-hidden="true">↗</span></a>`
        : `<span class="pf-lab-card__note">${esc(labels.client)}</span>`
    }
  </div>
</li>`;

export const portfolioPage = ({ t, projects, featured, lab, articles }) => {
  const p = t.portfolio;
  const email = site.links.email;
  const groupOf = (project) => {
    const group = p.groups.find((item) => item.categories.includes(project.category));
    if (!group) console.warn(`  ! El proyecto "${project.slug}" tiene una categoría sin grupo en el portfolio: ${project.category}`);
    return group?.key || 'otros';
  };

  const stats = [
    { value: projects.length, label: p.stats.projects },
    { value: projects.filter((project) => project.demoUrl).length, label: p.stats.online },
    { value: projects.filter((project) => project.repositoryUrl && !isPrivate(project)).length, label: p.stats.publicRepos },
    { value: projects.filter(isPrivate).length, label: p.stats.privateRepos },
  ];

  // Solo los grupos con proyectos detras, con su conteo real.
  const groupCounts = p.groups
    .map((group) => ({ ...group, count: projects.filter((project) => groupOf(project) === group.key).length }))
    .filter((group) => group.count > 0);

  const names = [...featured, ...lab].map((project) => project.title);

  return `
<section class="pf-hero">
  <div class="pf-hero__glow" aria-hidden="true"></div>
  <div class="shell pf-hero__inner">
    <p class="section__eyebrow">${esc(p.eyebrow)}</p>
    <h1 class="pf-hero__title">${esc(p.title)}</h1>
    <p class="pf-hero__lead">${esc(p.lead)}</p>
    <dl class="pf-stats">
      ${stats
        .map(
          (stat) => `<div class="pf-stats__item"><dt class="pf-stats__value" data-count="${stat.value}">${stat.value}</dt><dd class="pf-stats__label">${esc(stat.label)}</dd></div>`,
        )
        .join('')}
    </dl>
  </div>
  <div class="pf-marquee" aria-hidden="true">
    <ul class="pf-marquee__track">${[...names, ...names].map((name) => `<li>${esc(name)}</li>`).join('')}</ul>
  </div>
</section>

<div class="pf-toolbar" data-pf-toolbar>
  <div class="shell">
    <div class="pf-filters" data-pf-filters role="group" aria-label="${esc(p.filterLabel)}">
      <button type="button" class="pf-filter" data-pf-filter="all" aria-pressed="true">${esc(p.filterAll)}<span class="pf-filter__count">${projects.length}</span></button>
      ${groupCounts
        .map(
          (group) => `<button type="button" class="pf-filter" data-pf-filter="${esc(group.key)}" aria-pressed="false">${esc(group.label)}<span class="pf-filter__count">${group.count}</span></button>`,
        )
        .join('')}
    </div>
  </div>
</div>

<section class="section pf-showcase" id="productos" aria-labelledby="pf-showcase-title" data-pf-section>
  <div class="shell">
    <header class="section__head" data-reveal>
      <p class="section__eyebrow">${esc(p.showcase.eyebrow)}</p>
      <h2 class="section__title" id="pf-showcase-title">${esc(p.showcase.title)}</h2>
      <p class="section__lead">${esc(p.showcase.lead)}</p>
    </header>
    <ol class="pf-list">
      ${featured
        .map((project, index) =>
          showcaseItem({
            project,
            index,
            group: groupOf(project),
            t,
            articles: articles.filter((article) => article.projectSlug === project.slug),
            email,
            labels: p.labels,
          }),
        )
        .join('\n      ')}
    </ol>
  </div>
</section>

<section class="section section--alt pf-lab" id="laboratorio" aria-labelledby="pf-lab-title" data-pf-section>
  <div class="shell">
    <header class="section__head" data-reveal>
      <p class="section__eyebrow">${esc(p.lab.eyebrow)}</p>
      <h2 class="section__title" id="pf-lab-title">${esc(p.lab.title)}</h2>
      <p class="section__lead">${esc(p.lab.lead)}</p>
    </header>
    <ul class="pf-lab-grid">
      ${lab.map((project) => labItem({ project, group: groupOf(project), t, email, labels: p.labels })).join('\n      ')}
    </ul>
  </div>
</section>

<p class="shell pf-empty" data-pf-empty hidden>${esc(p.empty)}</p>

<section class="section section--contact pf-closing" id="colaborar" aria-labelledby="pf-closing-title">
  <div class="shell">
    <header class="section__head" data-reveal>
      <p class="section__eyebrow">${esc(p.closing.eyebrow)}</p>
      <h2 class="section__title" id="pf-closing-title">${esc(p.closing.title)}</h2>
      <p class="section__lead">${esc(p.closing.lead)}</p>
    </header>
    <div class="contact-links">
      ${email ? `<a class="btn btn--primary js-track-portfolio-contact" href="${esc(mailto(email, p.closing.subject, p.closing.body))}">${mailIcon}${esc(p.closing.cta)}</a>` : ''}
      <a class="btn btn--ghost" href="${esc(site.links.github)}" ${external}>${githubIcon}GitHub</a>
      ${site.links.linkedin ? `<a class="btn btn--ghost js-track-linkedin" href="${esc(site.links.linkedin)}" ${external}>LinkedIn</a>` : ''}
    </div>
  </div>
</section>
`;
};
