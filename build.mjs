/**
 * Generador estatico del portfolio.
 *
 * Sin dependencias: lee `src/data`, renderiza con las plantillas de `src/templates`
 * y escribe HTML plano en la raiz del repositorio, que es lo que sirve GitHub Pages
 * (hay un `.nojekyll` para que no intente construir nada del lado del servidor).
 *
 *   node build.mjs
 */

import { mkdir, writeFile, rm, cp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { site, content } from './src/data/site.js';
import { dataFor } from './src/data/i18n.js';
import { layout } from './src/templates/layout.mjs';
import { home } from './src/templates/home.mjs';
import { projectPage } from './src/templates/project.mjs';
import { blogIndex, articlePage } from './src/templates/blog.mjs';
import { pillarPage } from './src/templates/pillar.mjs';
import { newsletterIndex, newsletterIssuePage } from './src/templates/newsletter.mjs';
import { prosePage } from './src/templates/prose-page.mjs';
import { aboutPage } from './src/templates/about.mjs';
import { portfolioPage } from './src/templates/portfolio.mjs';
import { href } from './src/templates/components.mjs';
import { articles as articlesEs } from './src/data/articles.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = (...parts) => path.join(root, ...parts);

/** Locales activos. El primero es el idioma por defecto y se sirve en la raiz; el resto bajo su `prefix`. */
const locales = ['es', 'en'];

const write = async (relPath, body) => {
  const target = out(relPath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, body, 'utf8');
  return relPath;
};

/** Ruta de una pagina en cada idioma, para hreflang y el selector de idioma. */
const alternatesFor = (kind, slug = '') =>
  Object.fromEntries(locales.map((code) => [code, href(content[code], kind, slug)]));

const fileFor = (pagePath) => `${pagePath.replace(/^\//, '')}index.html`;

/** Una sola entidad Person en todo el sitio: mismo @id y misma URL en cualquier idioma. */
const personId = `${site.baseUrl}/#person`;
const aboutUrl = (t) => `${site.baseUrl}${href(t, 'about')}`;
const authorRef = () => ({ '@type': 'Person', '@id': personId, name: site.author, url: aboutUrl(content[site.defaultLocale]) });

const personJsonLd = (t) => ({
  ...authorRef(),
  alternateName: site.authorFullName,
  jobTitle: t.about.jobTitle,
  description: t.about.definition,
  homeLocation: { '@type': 'Country', name: 'Uruguay' },
  worksFor: { '@type': 'Organization', name: 'itti' },
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidad Católica del Uruguay' },
  hasCredential: {
    '@type': 'EducationalOccupationalCredential',
    name: t.about.awsCert,
    credentialCategory: 'certification',
    recognizedBy: { '@type': 'Organization', name: 'Amazon Web Services' },
  },
  sameAs: [site.links.github, site.links.linkedin].filter(Boolean),
  // El puesto y los lugares tienen su propia propiedad: acá van solo temas.
  knowsAbout: t.meta.keywords.filter((keyword) => !['Engineering Manager', 'Product Builder', 'Uruguay', 'LATAM'].includes(keyword)),
});

const homeJsonLd = (t) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${site.baseUrl}/#website`,
      url: site.baseUrl,
      name: site.author,
      inLanguage: locales,
      description: t.meta.description,
      publisher: authorRef(),
    },
    personJsonLd(t),
  ],
});

const aboutJsonLd = (t) => ({
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  '@id': `${aboutUrl(t)}#profile`,
  url: aboutUrl(t),
  name: t.about.meta.title,
  inLanguage: t.lang,
  isPartOf: { '@id': `${site.baseUrl}/#website` },
  mainEntity: personJsonLd(t),
});

const projectJsonLd = (project, t, url) => ({
  '@context': 'https://schema.org',
  '@type': 'CreativeWork',
  name: project.title,
  headline: `${project.title} — ${project.tagline}`,
  description: project.problem,
  url,
  inLanguage: t.lang,
  author: authorRef(),
  keywords: project.stack.join(', '),
  ...(project.repositoryUrl ? { codeRepository: project.repositoryUrl } : {}),
});

/**
 * Artículos relacionados para el enlazado interno, por puntuación:
 * relación explícita (relatedSlugs) > misma categoría > mismo pilar > tags compartidos.
 * A igual puntuación gana el más reciente. Siempre devuelve 3 si hay candidatos.
 */
const relatedFor = (article, articles, pillars) => {
  const pillarsOf = (slug) => pillars.filter((pillar) => pillar.articleSlugs.includes(slug)).map((pillar) => pillar.slug);
  const ownPillars = pillarsOf(article.slug);
  const explicit = article.relatedSlugs || [];
  return articles
    .filter((candidate) => candidate.slug !== article.slug)
    .map((candidate) => {
      const explicitIndex = explicit.indexOf(candidate.slug);
      const score =
        (explicitIndex === -1 ? 0 : 100 - explicitIndex) +
        (candidate.categorySlug === article.categorySlug ? 4 : 0) +
        (pillarsOf(candidate.slug).some((slug) => ownPillars.includes(slug)) ? 2 : 0) +
        candidate.tags.filter((tag) => article.tags.includes(tag)).length;
      return { ...candidate, score };
    })
    .sort((a, b) => b.score - a.score || b.date.localeCompare(a.date))
    .slice(0, 3);
};

const articleJsonLd = (article, t, url) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'BlogPosting',
      '@id': `${url}#article`,
      headline: article.title,
      description: article.description,
      datePublished: article.date,
      dateModified: article.updated || article.date,
      inLanguage: t.lang,
      url,
      mainEntityOfPage: url,
      articleSection: article.category,
      keywords: article.tags.join(', '),
      isPartOf: { '@type': 'Blog', '@id': `${site.baseUrl}${href(t, 'blog')}#blog` },
      author: authorRef(),
      publisher: authorRef(),
      ...(article.sourceUrl ? { citation: article.sourceUrl } : {}),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: site.author, item: `${site.baseUrl}${href(t, 'home')}` },
        { '@type': 'ListItem', position: 2, name: t.pages.blogTitle, item: `${site.baseUrl}${href(t, 'blog')}` },
        { '@type': 'ListItem', position: 3, name: article.title, item: url },
      ],
    },
  ],
});

const portfolioJsonLd = (projects, t, url) => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: t.portfolio.meta.title,
  description: t.portfolio.meta.description,
  url,
  inLanguage: t.lang,
  author: authorRef(),
  mainEntity: {
    '@type': 'ItemList',
    numberOfItems: projects.length,
    itemListElement: projects.map((project, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'CreativeWork',
        name: project.title,
        description: project.tagline,
        url: project.demoUrl || (project.featured && !project.redirectUrl ? `${site.baseUrl}${href(t, 'project', project.slug)}` : project.repositoryUrl || url),
        keywords: (project.stack || []).join(', '),
        // El repositorio privado no se publica como `codeRepository`: no es accesible para quien lo lea.
        ...(project.repositoryUrl && project.repoVisibility !== 'private' ? { codeRepository: project.repositoryUrl } : {}),
      },
    })),
  },
});

const pillarJsonLd = (pillar, t, url, articles, projects) => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: pillar.title,
  description: pillar.description,
  url,
  inLanguage: t.lang,
  author: authorRef(),
  hasPart: [
    ...articles.map((article) => ({ '@type': 'BlogPosting', name: article.title, url: `${site.baseUrl}${href(t, 'blog', article.slug)}` })),
    ...projects.map((project) => ({ '@type': 'CreativeWork', name: project.title, url: `${site.baseUrl}${href(t, 'project', project.slug)}` })),
  ],
});

const newsletterJsonLd = (newsletter, t, url) => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: newsletter.fullTitle,
  description: newsletter.description,
  url,
  inLanguage: t.lang,
  author: authorRef(),
  hasPart: newsletter.issues.map((issue) => ({
    '@type': 'BlogPosting',
    headline: issue.title,
    url: `${site.baseUrl}${href(t, 'newsletter', issue.slug)}`,
  })),
});

const newsletterIssueJsonLd = (newsletter, issue, t, url) => ({
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: issue.title,
  description: issue.excerpt,
  datePublished: issue.date,
  dateModified: issue.date,
  inLanguage: t.lang,
  url,
  author: authorRef(),
  publisher: authorRef(),
  isPartOf: { '@type': 'CreativeWorkSeries', name: newsletter.fullTitle, url: `${site.baseUrl}${href(t, 'newsletter')}` },
});

const build = async () => {
  const written = [];
  const urls = [];

  // Limpieza de la salida generada (nunca toca src/, assets/img ni archivos de configuracion).
  const generatedDirs = new Set(['blog', 'newsletter', ...locales.flatMap((code) => {
    const t = content[code];
    return t.prefix ? [t.prefix.replace(/^\//, '')] : [t.routes.project, t.routes.topic, t.routes.privacy, t.routes.portfolio, t.routes.about];
  })]);
  for (const dir of generatedDirs) {
    if (existsSync(out(dir))) await rm(out(dir), { recursive: true, force: true });
  }
  await rm(out('assets/css'), { recursive: true, force: true });
  await rm(out('assets/js'), { recursive: true, force: true });

  for (const code of locales) {
    const t = content[code];
    const { projects, articles, pillars, newsletter, categories, labFilters } = dataFor(code);
    const featured = projects
      .filter((p) => p.featured)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    const lab = projects.filter((p) => !p.featured);

    const page = async (kind, slug, options, priority, lastmod = '') => {
      const pagePath = href(t, kind, slug);
      written.push(await write(fileFor(pagePath), layout({ t, path: pagePath, alternates: alternatesFor(kind, slug), ...options })));
      urls.push({ kind, slug, code, priority, lastmod });
      return pagePath;
    };

    // Home
    await page('home', '', {
      title: t.meta.title,
      description: t.meta.description,
      bodyClass: 'page-home',
      theme: 'home',
      content: home({ t, featured, lab, labFilters, pillars, newsletter }),
      jsonLd: homeJsonLd(t),
    }, '1.0');

    await page('about', '', {
      title: t.about.meta.title,
      description: t.about.meta.description,
      bodyClass: 'page-about',
      content: aboutPage({ t, pillars }),
      jsonLd: aboutJsonLd(t),
      ogType: 'profile',
    }, '0.9');

    await page('portfolio', '', {
      title: `${t.portfolio.meta.title} | ${site.author}`,
      description: t.portfolio.meta.description,
      bodyClass: 'page-portfolio',
      theme: 'portfolio',
      content: portfolioPage({ t, projects, featured, lab, articles }),
      jsonLd: portfolioJsonLd([...featured, ...lab], t, `${site.baseUrl}${href(t, 'portfolio')}`),
    }, '0.9');

    const latest = (dates) => dates.reduce((max, date) => (date > max ? date : max), '');
    const blogPath = href(t, 'blog');
    await page('blog', '', {
      title: `${t.pages.blogTitle} | ${site.author}`,
      description: t.pages.blogDescription,
      bodyClass: 'page-blog',
      theme: 'blog',
      content: blogIndex({ t, articles, pillars, newsletter, categories }),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        '@id': `${site.baseUrl}${blogPath}#blog`,
        name: `${t.pages.blogName} ${site.author}`,
        url: `${site.baseUrl}${blogPath}`,
        inLanguage: t.lang,
        author: authorRef(),
        blogPost: [...articles]
          .sort((a, z) => z.date.localeCompare(a.date))
          .slice(0, 10)
          .map((article) => ({ '@type': 'BlogPosting', headline: article.title, datePublished: article.date, url: `${site.baseUrl}${href(t, 'blog', article.slug)}` })),
      },
    }, '0.8', latest(articles.map((article) => article.updated || article.date)));

    await page('privacy', '', {
      title: `${t.pages.privacyTitle} | ${site.author}`,
      description: t.pages.privacyDescription,
      bodyClass: 'page-privacy',
      content: prosePage(t.privacy),
    }, '0.4');

    const articleBySlug = Object.fromEntries(articles.map((article) => [article.slug, article]));
    const projectBySlug = Object.fromEntries(featured.map((project) => [project.slug, project]));
    const issues = [...newsletter.issues].sort((a, b) => b.date.localeCompare(a.date));
    await page('newsletter', '', {
      title: `${newsletter.fullTitle} | ${site.author}`,
      description: newsletter.description,
      bodyClass: 'page-newsletter',
      content: newsletterIndex({
        t,
        newsletter,
        issues,
        articlesBySlug: articleBySlug,
        projectsBySlug: projectBySlug,
      }),
      jsonLd: newsletterJsonLd(newsletter, t, `${site.baseUrl}${href(t, 'newsletter')}`),
    }, '0.78', latest(issues.map((issue) => issue.date)));

    for (const issue of issues) {
      const relatedArticle = articles.find((article) => article.slug === issue.articleSlug) || null;
      const relatedProject = featured.find((project) => project.slug === issue.projectSlug) || null;
      await page('newsletter', issue.slug, {
        title: `${issue.title} | ${newsletter.fullTitle}`,
        description: issue.metaDescription,
        bodyClass: 'page-newsletter-issue',
        content: newsletterIssuePage({ t, issue, relatedArticle, relatedProject }),
        jsonLd: newsletterIssueJsonLd(newsletter, issue, t, `${site.baseUrl}${href(t, 'newsletter', issue.slug)}`),
        ogType: 'article',
      }, '0.68', issue.date);
    }

    for (const pillar of pillars) {
      const pillarArticles = articles.filter((article) => pillar.articleSlugs.includes(article.slug));
      const pillarProjects = featured.filter((project) => pillar.projectSlugs.includes(project.slug));
      await page('topic', pillar.slug, {
        title: `${pillar.title} | ${site.author}`,
        description: pillar.description,
        bodyClass: 'page-pillar',
        content: pillarPage({
          t,
          pillar,
          articles: pillarArticles,
          projects: pillarProjects,
          contactEmail: site.links.email,
        }),
        jsonLd: pillarJsonLd(pillar, t, `${site.baseUrl}${href(t, 'topic', pillar.slug)}`, pillarArticles, pillarProjects),
      }, '0.75');
    }

    for (const article of articles) {
      const relatedProject = projects.find((project) => project.slug === article.projectSlug);
      if (article.projectSlug && !relatedProject) throw new Error(`Article "${article.slug}" references an unknown project.`);
      const articlePillar = pillars.find((pillar) => pillar.articleSlugs.includes(article.slug)) || null;
      const relatedArticles = relatedFor(article, articles, pillars);
      await page('blog', article.slug, {
        title: `${article.seoTitle || article.title} | ${site.author}`,
        description: article.seoDescription || article.description,
        bodyClass: 'page-article',
        theme: 'blog',
        content: articlePage({ t, article, relatedProject, relatedArticles, pillar: articlePillar, articles, category: categories.find((c) => c.slug === article.categorySlug) }),
        jsonLd: articleJsonLd(article, t, `${site.baseUrl}${href(t, 'blog', article.slug)}`),
        ogType: 'article',
      }, '0.7', article.updated || article.date);

      // Slugs anteriores: la ruta vieja redirige a la nueva y queda fuera del sitemap.
      for (const oldSlug of article.previousSlugs || []) {
        const target = `${site.baseUrl}${href(t, 'blog', article.slug)}`;
        written.push(await write(fileFor(href(t, 'blog', oldSlug)), `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8" />
<title>${article.title}</title>
<meta name="robots" content="noindex, follow" />
<link rel="canonical" href="${target}" />
<meta http-equiv="refresh" content="0; url=${target}" />
<script>location.replace(${JSON.stringify(target)});</script>
</head>
<body><p><a href="${target}">${target}</a></p></body>
</html>
`));
      }
    }

    // Casos de estudio
    for (const project of featured) {
      // Proyectos con sitio propio: la ruta del caso de estudio redirige ahi y sale del sitemap.
      if (project.redirectUrl) {
        const pagePath = href(t, 'project', project.slug);
        const target = project.redirectUrl;
        written.push(await write(fileFor(pagePath), `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8" />
<title>${project.title}</title>
<meta name="robots" content="noindex, follow" />
<link rel="canonical" href="${target}" />
<meta http-equiv="refresh" content="0; url=${target}" />
<script>location.replace(${JSON.stringify(target)});</script>
</head>
<body><p><a href="${target}">${target}</a></p></body>
</html>
`));
        continue;
      }
      const others = featured.filter((p) => p.slug !== project.slug).slice(0, 3);
      await page('project', project.slug, {
        title: `${project.title} — ${project.tagline} | ${site.author}`,
        description: `${project.tagline} ${project.problem}`.slice(0, 300),
        bodyClass: 'page-case',
        content: projectPage({
          t,
          project,
          others,
          articles: articles.filter((article) => article.projectSlug === project.slug),
        }),
        jsonLd: projectJsonLd(project, t, `${site.baseUrl}${href(t, 'project', project.slug)}`),
      }, '0.8');
    }
  }

  // 404 (GitHub Pages sirve /404.html ante rutas inexistentes). Bilingue: no sabemos de que idioma llega.
  const t404 = content[site.defaultLocale];
  const tEn = content.en;
  written.push(
    await write('404.html', layout({
      t: t404,
      title: `${t404.notFound.title} — ${site.author}`,
      description: t404.notFound.description,
      path: '/404.html',
      bodyClass: 'page-404',
      robots: 'noindex, follow',
      content: `<section class="section notfound"><div class="shell">
        <p class="section__eyebrow">Error 404</p>
        <h1 class="section__title">${t404.notFound.heading}</h1>
        <p class="section__lead">${t404.notFound.lead}</p>
        <p class="section__lead" lang="en">${tEn.notFound.heading}. ${tEn.notFound.lead}</p>
        <div class="hero__ctas"><a class="btn btn--primary" href="/">${t404.ui.backHome}</a>
        <a class="btn btn--ghost" href="/#productos">${t404.notFound.productsCta}</a>
        <a class="btn btn--ghost" href="${href(tEn)}" lang="en">${tEn.ui.backHome}</a></div>
      </div></section>`,
    })),
  );

  // Assets estaticos
  await cp(out('src/assets'), out('assets'), { recursive: true });
  const assetFiles = await readdir(out('assets'), { recursive: true });
  written.push(...assetFiles.filter((f) => path.extname(f)).map((f) => `assets/${f}`));

  // sitemap.xml, con las versiones de cada idioma enlazadas entre si
  // lastmod solo donde hay una fecha editorial real; una fecha inventada (p. ej. la del build) le resta credibilidad.
  const sitemapEntry = ({ kind, slug, code, priority, lastmod }) => {
    const alternates = alternatesFor(kind, slug);
    const links = Object.entries(alternates)
      .map(([lang, altPath]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${site.baseUrl}${altPath}"/>`)
      .join('');
    return `  <url><loc>${site.baseUrl}${alternates[code]}</loc>${links}${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<priority>${priority}</priority></url>`;
  };
  written.push(
    await write(
      'sitemap.xml',
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls
        .map(sitemapEntry)
        .join('\n')}\n</urlset>\n`,
    ),
  );

  // feed.xml (RSS 2.0) con los últimos artículos en español
  const xml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const feedItems = [...articlesEs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 20)
    .map((a) => {
      const link = `${site.baseUrl}${href(content.es, 'blog', a.slug)}`;
      const pubDate = new Date(`${a.date}T12:00:00Z`).toUTCString();
      return `  <item><title>${xml(a.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${pubDate}</pubDate><category>${xml(a.category)}</category><description>${xml(a.description)}</description></item>`;
    });
  written.push(
    await write(
      'feed.xml',
      `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n  <title>${xml(`${site.author} · ${content.es.pages.blogTitle}`)}</title>\n  <link>${site.baseUrl}/blog/</link>\n  <atom:link href="${site.baseUrl}/feed.xml" rel="self" type="application/rss+xml"/>\n  <description>${xml(content.es.pages.blogDescription)}</description>\n  <language>es</language>\n${feedItems.join('\n')}\n</channel>\n</rss>\n`,
    ),
  );

  // robots.txt
  written.push(
    await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.baseUrl}/sitemap.xml\n`),
  );

  console.log(`Build OK — ${written.length} archivos`);
  console.log(`  ${locales.length} idiomas: ${locales.join(', ')}`);
  for (const file of written.filter((f) => f.endsWith('.html'))) console.log(`  · ${file}`);
};

build().catch((error) => {
  console.error('Build FAILED');
  console.error(error);
  process.exit(1);
});
