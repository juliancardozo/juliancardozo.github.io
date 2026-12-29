import { esc, href } from './components.mjs';
import { site } from '../data/site.js';

const external = 'target="_blank" rel="noopener noreferrer"';

/** Puestos de la trayectoria, del más reciente al más antiguo. La formación se lista aparte. */
const rolesOf = (t) => {
  const roles = t.sections.recorrido.stages.flatMap((stage) => stage.roles || []);
  const years = (role) => role.dates.match(/\d{4}/g).map(Number);
  const isEducation = (role) => years(role).length === 1;
  return {
    education: roles.filter(isEducation),
    career: roles.filter((role) => !isEducation(role)).sort((a, b) => years(b)[1] - years(a)[1] || years(b)[0] - years(a)[0]),
  };
};

const roleItem = ({ org, role, dates }) => `<li><strong>${esc(org)}</strong>: ${esc(role)} (${esc(dates)})</li>`;

/** Página del autor: dice quién es, con qué lo respalda y qué perfiles le corresponden. */
export const aboutPage = ({ t, pillars }) => {
  const a = t.about;
  const { career, education } = rolesOf(t);
  return `
<section class="section prose-page">
  <div class="shell">
    <header class="section__head">
      <p class="section__eyebrow">${esc(a.navLabel)}</p>
      <h1 class="section__title">${esc(site.authorFullName)}</h1>
      <p class="section__lead">${esc(a.definition)}</p>
    </header>
    <div class="prose-page__content">
      <section>${a.intro.map((paragraph) => `<p>${esc(paragraph)}</p>`).join('')}</section>
      <section>
        <h2>${esc(a.topicsTitle)}</h2>
        <ul class="prose-list">${pillars.map((pillar) => `<li><a href="${href(t, 'topic', pillar.slug)}">${esc(pillar.title)}</a></li>`).join('')}</ul>
        <p><a href="${href(t, 'blog')}">${esc(a.blogCta)}</a></p>
      </section>
      <section>
        <h2>${esc(a.careerTitle)}</h2>
        <ul class="prose-list">${career.map(roleItem).join('')}</ul>
      </section>
      <section>
        <h2>${esc(a.educationTitle)}</h2>
        <ul class="prose-list">${education.map(roleItem).join('')}<li><a href="${esc(site.links.awsCert)}">${esc(a.awsCert)}</a> (${esc(a.awsCertNote)})</li></ul>
      </section>
      <section>
        <h2>${esc(a.profilesTitle)}</h2>
        <p>${esc(a.profilesLead)}</p>
        <ul class="prose-list">
          <li><a class="js-track-linkedin" href="${esc(site.links.linkedin)}" ${external}>LinkedIn</a></li>
          <li><a href="${esc(site.links.github)}" ${external}>GitHub</a></li>
          <li><a href="mailto:${esc(site.links.email)}">Email</a></li>
        </ul>
      </section>
    </div>
  </div>
</section>`;
};
