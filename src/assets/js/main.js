/**
 * Portfolio — interacciones minimas.
 *   1. Filtros del laboratorio (accesibles, con aria-pressed y conteo real)
 *   2. Reveal on scroll (respeta prefers-reduced-motion)
 *   3. Seccion activa en la navegacion y en el indice del caso de estudio
 *
 * Sin dependencias. Todo degrada a contenido visible si algo falla.
 */
(function () {
  'use strict';

  // El fallback de reveal definido en el <head> ya no hace falta: JS esta vivo.
  if (window.__revealFallback) clearTimeout(window.__revealFallback);

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 0. Menú en pantallas chicas ───────────────────────────────────────── */
  var menuToggle = document.querySelector('[data-menu-toggle]');
  var menuPanel = menuToggle && document.getElementById(menuToggle.getAttribute('aria-controls'));

  if (menuToggle && menuPanel) {
    var setMenu = function (open) {
      menuToggle.setAttribute('aria-expanded', String(open));
      menuPanel.classList.toggle('is-open', open);
    };
    menuToggle.addEventListener('click', function () {
      setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    menuPanel.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('click', function (event) {
      if (!menuPanel.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
      setMenu(false);
      menuToggle.focus();
    });
  }

  /* ── 1. Filtros del laboratorio ────────────────────────────────────────── */
  var filterBar = document.querySelector('[data-filters]');
  var grid = document.querySelector('[data-lab-grid]');
  var empty = document.querySelector('[data-lab-empty]');

  if (filterBar && grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-category]'));
    var buttons = Array.prototype.slice.call(filterBar.querySelectorAll('[data-filter]'));

    // Oculta filtros que no tienen ningun proyecto detras.
    buttons.forEach(function (button) {
      var key = button.getAttribute('data-filter');
      if (key === 'all') return;
      var matches = cards.some(function (card) {
        return card.getAttribute('data-category') === key;
      });
      if (!matches) button.hidden = true;
    });

    filterBar.addEventListener('click', function (event) {
      var button = event.target.closest('[data-filter]');
      if (!button) return;

      var key = button.getAttribute('data-filter');
      var visible = 0;

      buttons.forEach(function (other) {
        other.setAttribute('aria-pressed', String(other === button));
      });

      cards.forEach(function (card) {
        var show = key === 'all' || card.getAttribute('data-category') === key;
        card.hidden = !show;
        if (show) visible++;
      });

      if (empty) empty.hidden = visible !== 0;
    });
  }

  /* ── 2. Índice del blog: categoría, búsqueda y carga progresiva ────────── */
  var blogFilterBar = document.querySelector('[data-blog-filters]');
  var blogGrid = document.querySelector('[data-blog-grid]');
  var blogEmpty = document.querySelector('[data-blog-empty]');
  var blogResults = document.querySelector('[data-blog-results]');
  var blogSearch = document.querySelector('[data-blog-search]');
  var loadMore = document.querySelector('[data-blog-load-more]');

  if (blogFilterBar && blogGrid) {
    var blogCards = Array.prototype.slice.call(blogGrid.querySelectorAll('[data-blog-card]'));
    var blogButtons = Array.prototype.slice.call(blogFilterBar.querySelectorAll('[data-blog-filter]'));
    var blogMonths = Array.prototype.slice.call(blogGrid.querySelectorAll('[data-blog-month]'));
    var PAGE = 20;
    var state = { category: 'all', tag: null, query: '', limit: PAGE };

    var normalize = function (value) {
      return (value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    };

    var syncUrl = function () {
      try {
        var url = new URL(window.location.href);
        url.searchParams.delete('tag');
        if (state.category === 'all') url.searchParams.delete('categoria');
        else url.searchParams.set('categoria', state.category);
        if (state.query.trim()) url.searchParams.set('q', state.query.trim());
        else url.searchParams.delete('q');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      } catch (e) {}
    };

    // Resalta las coincidencias del título, como grep --color. Compara sin tildes, letra por letra.
    var highlight = function (link, terms) {
      if (!link.hasAttribute('data-title')) {
        if (!terms.length) return;
        link.setAttribute('data-title', link.textContent);
      }
      var title = link.getAttribute('data-title');
      var chars = Array.from(title);
      var plain = chars.map(function (c) { return c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().charAt(0) || ' '; }).join('');
      var hit = chars.map(function () { return false; });
      terms.forEach(function (term) {
        for (var at = plain.indexOf(term); at !== -1; at = plain.indexOf(term, at + 1)) {
          for (var i = 0; i < term.length; i++) hit[at + i] = true;
        }
      });
      link.textContent = '';
      for (var from = 0; from < chars.length;) {
        var to = from;
        while (to < chars.length && hit[to] === hit[from]) to++;
        var text = document.createTextNode(chars.slice(from, to).join(''));
        if (hit[from]) {
          var mark = document.createElement('mark');
          mark.appendChild(text);
          link.appendChild(mark);
        } else link.appendChild(text);
        from = to;
      }
    };

    var updateBlog = function () {
      var terms = normalize(state.query).split(/\s+/).filter(Boolean);
      var matches = blogCards.filter(function (card) {
        if (state.category !== 'all' && card.getAttribute('data-category') !== state.category) return false;
        if (state.tag && card.getAttribute('data-tags').split(' ').indexOf(state.tag) === -1) return false;
        var text = card.getAttribute('data-search');
        return terms.every(function (term) { return text.indexOf(term) !== -1; });
      });

      blogCards.forEach(function (card) {
        var matchIndex = matches.indexOf(card);
        var show = matchIndex !== -1 && matchIndex < state.limit;
        card.hidden = !show;
        if (show) highlight(card.querySelector('a'), terms);
      });
      // Un mes sin filas visibles no muestra su encabezado.
      blogMonths.forEach(function (month) {
        month.hidden = !month.querySelector('[data-blog-card]:not([hidden])');
      });

      if (blogEmpty) blogEmpty.hidden = matches.length !== 0;
      if (loadMore) {
        loadMore.hidden = matches.length <= state.limit;
        var progress = loadMore.querySelector('[data-blog-progress]');
        if (progress) progress.textContent = '(' + Math.min(100, Math.round((state.limit / matches.length) * 100)) + '%)';
      }
      if (blogResults) {
        var filtered = state.category !== 'all' || state.tag || terms.length;
        var template = (matches.length === 1 && blogResults.getAttribute('data-template-one')) || blogResults.getAttribute('data-template');
        blogResults.textContent = filtered ? template.replace('{n}', matches.length) : '';
      }
    };

    var setCategory = function (category) {
      var button = blogButtons.filter(function (b) { return b.getAttribute('data-blog-filter') === category; })[0];
      if (!button) { category = 'all'; button = blogButtons[0]; }
      state.category = category;
      state.tag = null;
      state.limit = PAGE;
      blogButtons.forEach(function (other) { other.setAttribute('aria-pressed', String(other === button)); });
      updateBlog();
      syncUrl();
    };

    // Estado inicial desde la URL: ?categoria=<slug>, o el formato anterior ?tag=<tag>.
    var params = null;
    try { params = new URLSearchParams(window.location.search); } catch (e) {}
    var initialQuery = params && params.get('q');
    if (initialQuery && blogSearch) { blogSearch.value = initialQuery; state.query = initialQuery; }
    var initialCategory = params && params.get('categoria');
    var initialTag = params && params.get('tag');
    if (initialCategory) setCategory(initialCategory);
    else {
      if (initialTag) state.tag = initialTag;
      updateBlog();
    }

    blogFilterBar.addEventListener('click', function (event) {
      var button = event.target.closest('[data-blog-filter]');
      if (button) setCategory(button.getAttribute('data-blog-filter'));
    });

    // Enlaces de categoría dentro de la página (tarjetas, etiquetas): filtran sin recargar.
    document.addEventListener('click', function (event) {
      var link = event.target.closest('[data-blog-category-link]');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      setCategory(link.getAttribute('data-blog-category-link'));
      var target = document.getElementById('articulos');
      if (target) target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });

    if (blogSearch) {
      var searchTimer;
      blogSearch.addEventListener('input', function () {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(function () {
          state.query = blogSearch.value;
          state.limit = PAGE;
          updateBlog();
          syncUrl();
        }, 120);
      });

      // Flechas: del campo a los resultados y entre resultados. Escape limpia la búsqueda.
      document.querySelector('.blog-archive').addEventListener('keydown', function (event) {
        var inSearch = event.target === blogSearch;
        if (event.key === 'Escape' && inSearch) {
          event.preventDefault();
          blogSearch.value = '';
          blogSearch.dispatchEvent(new Event('input'));
          return;
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        var rows = blogCards.filter(function (card) { return !card.hidden; }).map(function (card) { return card.querySelector('.ledger__title a'); });
        var at = rows.indexOf(event.target);
        if (!inSearch && at === -1) return;
        var next = at + (event.key === 'ArrowDown' ? 1 : -1);
        if (inSearch && event.key === 'ArrowUp') return;
        event.preventDefault();
        if (next < 0) blogSearch.focus();
        else if (rows[next]) rows[next].focus();
      });

      var clearButton = document.querySelector('[data-blog-clear]');
      if (clearButton) {
        clearButton.addEventListener('click', function () {
          blogSearch.value = '';
          state.query = '';
          setCategory('all');
          blogSearch.focus();
        });
      }
    }

    if (loadMore) {
      loadMore.addEventListener('click', function () {
        var visible = blogCards.filter(function (card) { return !card.hidden; }).length;
        state.limit += PAGE;
        updateBlog();
        // El foco sigue en la primera fila nueva: el botón puede haber desaparecido.
        var next = blogCards.filter(function (card) { return !card.hidden; })[visible];
        if (next) next.querySelector('a').focus({ preventScroll: true });
      });
    }
  }

  /* ── 3. Suscripción a la newsletter ────────────────────────────────────── */
  var newsletterForms = document.querySelectorAll('[data-newsletter-form]');
  var isEnglish = document.documentElement.lang === 'en';
  var formCopy = isEnglish
    ? { sending: 'Sending...', error: 'I could not process the subscription.' }
    : { sending: 'Enviando...', error: 'No pude procesar la suscripción.' };
  // El Worker responde en español; en la versión en inglés se traducen sus mensajes conocidos.
  var workerMessages = {
    'Ingresá un email válido.': 'Please enter a valid email.',
    'Elegí un interés principal.': 'Please choose a main interest.',
    'Necesito tu consentimiento para suscribirte.': 'I need your consent to subscribe you.',
    'No pude procesar la suscripción.': 'I could not process the subscription.',
    'Listo. Ya te sumé a la newsletter y vas a recibir la primera edición cuando se publique.':
      "Done. You're on the list and will get the first issue when it's published.",
    'Tu email ya estaba en la lista. Actualicé tus preferencias para próximas ediciones.':
      'Your email was already on the list. I updated your preferences for upcoming issues.'
  };
  var localize = function (message) {
    if (!isEnglish) return message;
    return workerMessages[message] || formCopy.error;
  };
  if (newsletterForms.length && 'fetch' in window) {
    window.dataLayer = window.dataLayer || [];
    Array.prototype.forEach.call(newsletterForms, function (form) {
      var status = form.querySelector('[data-newsletter-status]');
      var submit = form.querySelector('button[type="submit"]');
      var originalLabel = submit ? submit.textContent : '';

      form.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!submit) return;

        var formData = new FormData(form);
        var payload = {
          name: formData.get('name') || '',
          email: formData.get('email') || '',
          interest: formData.get('interest') || '',
          consent: formData.get('consent') || '',
          company: formData.get('company') || '',
          source: formData.get('source') || '',
          page_path: window.location.pathname,
          form_kind: formData.get('form_kind') || '',
          lang: document.documentElement.lang || 'es'
        };

        submit.disabled = true;
        submit.textContent = formCopy.sending;
        if (status) {
          status.textContent = '';
          status.dataset.state = 'idle';
        }

        window.dataLayer.push({
          event: 'newsletter_subscribe_submit',
          source: payload.source,
          interest: payload.interest,
          page_path: payload.page_path
        });

        fetch(form.action, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Requested-With': 'fetch'
          },
          body: JSON.stringify(payload)
        })
          .then(function (response) {
            return response.json().then(function (body) {
              return { ok: response.ok, body: body };
            });
          })
          .then(function (result) {
            if (!result.ok || !result.body.ok) {
              throw new Error(localize(result.body.message || formCopy.error));
            }
            form.reset();
            if (status) {
              status.textContent = localize(result.body.message);
              status.dataset.state = 'success';
            }
            window.dataLayer.push({
              event: 'newsletter_subscribe_success',
              source: payload.source,
              interest: payload.interest,
              page_path: payload.page_path
            });
          })
          .catch(function (error) {
            if (status) {
              status.textContent = error.message;
              status.dataset.state = 'error';
            }
            window.dataLayer.push({
              event: 'newsletter_subscribe_error',
              source: payload.source,
              interest: payload.interest,
              page_path: payload.page_path,
              error_message: error.message
            });
          })
          .finally(function () {
            submit.disabled = false;
            submit.textContent = originalLabel;
          });
      });
    });
  }

  /* ── 4. dataLayer para medición editorial ──────────────────────────────── */
  var trackedClicks = document.querySelectorAll(
    '.js-track-conversation, .js-track-portfolio-contact, .js-track-linkedin, .js-track-related-article, .js-track-origin-project, .js-track-project-insight, .js-track-pillar-hub, .js-track-article-card, .js-track-newsletter-interest, .js-track-newsletter-issue'
  );
  if (trackedClicks.length) {
    window.dataLayer = window.dataLayer || [];
    Array.prototype.forEach.call(trackedClicks, function (link) {
      link.addEventListener('click', function () {
        var href = link.getAttribute('href') || '';
        var eventName = 'content_navigation_click';
        if (link.classList.contains('js-track-conversation')) eventName = 'conversation_cta_click';
        else if (link.classList.contains('js-track-portfolio-contact')) eventName = 'portfolio_contact_click';
        else if (link.classList.contains('js-track-linkedin')) eventName = 'linkedin_cta_click';
        else if (link.classList.contains('js-track-related-article')) eventName = 'related_article_click';
        else if (link.classList.contains('js-track-origin-project')) eventName = 'article_to_project_click';
        else if (link.classList.contains('js-track-project-insight')) eventName = 'project_to_article_click';
        else if (link.classList.contains('js-track-pillar-hub')) eventName = 'pillar_hub_click';
        else if (link.classList.contains('js-track-article-card')) eventName = 'blog_card_click';
        else if (link.classList.contains('js-track-newsletter-interest')) eventName = 'newsletter_interest_click';
        else if (link.classList.contains('js-track-newsletter-issue')) eventName = 'newsletter_issue_click';
        if (eventName === 'linkedin_cta_click' && typeof window.oaiq === 'function') {
          /* Clic hacia el perfil de LinkedIn: conversión de OpenAI Ads (estándar para optimizar, custom para reportar). */
          window.oaiq('measure', 'lead_created', { type: 'customer_action' });
          window.oaiq('measure', 'custom', { type: 'custom' }, { custom_event_name: 'linkedin_profile_click' });
        }
        window.dataLayer.push({
          event: eventName,
          link_url: href,
          link_text: (link.textContent || '').trim().slice(0, 140),
          page_path: window.location.pathname,
        });
      });
    });
  }

  /* ── 5. Reveal on scroll ───────────────────────────────────────────────── */
  var revealTargets = document.querySelectorAll('[data-reveal]');

  if (reduceMotion || !('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(revealTargets, function (el) {
      el.classList.add('is-visible');
    });
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.06 }
    );
    Array.prototype.forEach.call(revealTargets, function (el) {
      revealObserver.observe(el);
    });
  }

  /* ── 6. Portfolio: filtros por categoría ─────────────────── */
  var pfFilters = document.querySelector('[data-pf-filters]');
  if (pfFilters) {
    var pfItems = Array.prototype.slice.call(document.querySelectorAll('[data-pf-item]'));
    var pfSections = Array.prototype.slice.call(document.querySelectorAll('[data-pf-section]'));
    var pfButtons = Array.prototype.slice.call(pfFilters.querySelectorAll('[data-pf-filter]'));
    var pfEmpty = document.querySelector('[data-pf-empty]');

    var applyPfFilter = function (key, pushUrl) {
      pfButtons.forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-pf-filter') === key));
      });
      pfItems.forEach(function (item) {
        var show = key === 'all' || item.getAttribute('data-group') === key;
        item.hidden = !show;
        // Lo que vuelve a aparecer no debe quedar con la animación de entrada pendiente.
        if (show) item.querySelectorAll('[data-reveal]').forEach(function (el) { el.classList.add('is-visible'); });
        if (show && item.hasAttribute('data-reveal')) item.classList.add('is-visible');
      });
      var anyVisible = false;
      pfSections.forEach(function (section) {
        var visible = section.querySelector('[data-pf-item]:not([hidden])');
        section.hidden = !visible;
        if (visible) anyVisible = true;
      });
      if (pfEmpty) pfEmpty.hidden = anyVisible;
      if (pushUrl) {
        try {
          var url = new URL(window.location.href);
          if (key === 'all') url.searchParams.delete('categoria');
          else url.searchParams.set('categoria', key);
          window.history.replaceState(null, '', url);
        } catch (e) { /* sin historial: el filtro igual funciona */ }
      }
    };

    pfFilters.addEventListener('click', function (event) {
      var button = event.target.closest('[data-pf-filter]');
      if (button) applyPfFilter(button.getAttribute('data-pf-filter'), true);
    });

    // Un enlace con ?categoria=ia abre el portfolio ya filtrado.
    try {
      var initial = new URL(window.location.href).searchParams.get('categoria');
      if (initial && pfButtons.some(function (b) { return b.getAttribute('data-pf-filter') === initial; })) applyPfFilter(initial, false);
    } catch (e) { /* ignorar */ }
  }

  /* ── 7. Seccion activa ─────────────────────────────────────────────────── */
  var trackSections = function (linkSelector) {
    var links = Array.prototype.slice.call(document.querySelectorAll(linkSelector));
    if (!links.length || !('IntersectionObserver' in window)) return;

    // Pares sección / enlace, en el mismo orden.
    var sectionLinks = [];
    var sections = links
      .map(function (link) {
        var id = (link.getAttribute('href') || '').split('#')[1];
        var section = id && document.getElementById(id);
        // Si el id está en el título se observa la sección entera, para que siempre haya una activa.
        if (section && section.tagName === 'H2') section = section.closest('section') || section;
        if (section) sectionLinks.push(link);
        return section;
      })
      .filter(Boolean);

    if (!sections.length) return;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var link = sectionLinks[sections.indexOf(entry.target)];
          if (!link) return;
          if (entry.isIntersecting) {
            links.forEach(function (other) {
              other.removeAttribute('aria-current');
            });
            link.setAttribute('aria-current', 'true');
          }
        });
      },
      { rootMargin: '-20% 0px -70% 0px' }
    );

    sections.forEach(function (section) {
      observer.observe(section);
    });
  };

  trackSections('.site-nav a[href*="#"]');
  trackSections('.case__toc a[href^="#"]');
  trackSections('.article__toc a[href^="#"]');

  /* ── 8. Índice del artículo: abierto al costado, plegado en pantallas chicas ── */
  var articleToc = document.querySelector('[data-article-toc]');
  if (articleToc) {
    var wide = window.matchMedia('(min-width: 961px)');
    var syncToc = function () { articleToc.open = wide.matches; };
    syncToc();
    if (wide.addEventListener) wide.addEventListener('change', syncToc);
    articleToc.addEventListener('click', function (event) {
      if (event.target.closest('a') && !wide.matches) articleToc.open = false;
    });
  }

  /* ── 9. Consola: comandos sobre los artículos y las secciones ───────────── */
  var consoleEl = document.querySelector('[data-console]');
  var texts = consoleEl ? JSON.parse(consoleEl.getAttribute('data-texts')) : {};

  if (consoleEl) {
    var places = JSON.parse(consoleEl.getAttribute('data-places'));
    var output = consoleEl.querySelector('[data-console-output]');
    var form = consoleEl.querySelector('[data-console-form]');
    var input = form.querySelector('input');
    var aliases = {
      ayuda: 'help', '?': 'help', dir: 'ls', buscar: 'grep', search: 'grep', find: 'grep',
      abrir: 'open', cat: 'open', less: 'open', more: 'open', limpiar: 'clear', cls: 'clear', quien: 'whoami'
    };
    var placeAliases = { '~': 'home', '/': 'home', inicio: 'home', '..': 'blog', '~/blog': 'blog', contacto: 'contact' };
    var history = [];
    var historyAt = 0;
    var listed = [];
    var index = null;
    var plainText = function (value) {
      return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    };

    var print = function (content, className) {
      var line = document.createElement('p');
      if (className) line.className = className;
      if (typeof content === 'string') line.textContent = content;
      else line.appendChild(content);
      output.appendChild(line);
    };

    // El índice del blog ya trae todos los artículos: se lee de la página o se pide una sola vez.
    var loadIndex = function () {
      if (index) return index;
      var read = function (doc) {
        return Array.prototype.map.call(doc.querySelectorAll('[data-blog-card]'), function (card) {
          var link = card.querySelector('.ledger__title a');
          return { title: link.textContent, url: link.getAttribute('href'), search: card.getAttribute('data-search') };
        });
      };
      index = document.querySelector('[data-blog-card]')
        ? Promise.resolve(read(document))
        : fetch(places.blog)
            .then(function (response) {
              if (!response.ok) throw new Error(String(response.status));
              return response.text();
            })
            .then(function (html) { return read(new DOMParser().parseFromString(html, 'text/html')); });
      index.catch(function () { index = null; });
      return index;
    };

    var list = function (query) {
      return loadIndex().then(function (items) {
        var terms = plainText(query).split(/\s+/).filter(Boolean);
        var found = items.filter(function (item) {
          return terms.every(function (term) { return item.search.indexOf(term) !== -1; });
        });
        listed = found.slice(0, 10);
        if (!found.length) return print(texts.none.replace('{q}', query));
        var ol = document.createElement('ol');
        listed.forEach(function (item) {
          var li = document.createElement('li');
          var link = document.createElement('a');
          link.href = item.url;
          link.textContent = item.title;
          li.appendChild(link);
          ol.appendChild(li);
        });
        output.appendChild(ol);
        if (found.length > listed.length) print(texts.more.replace('{n}', found.length - listed.length));
      });
    };

    var commands = {
      help: function () {
        var dl = document.createElement('dl');
        texts.help.forEach(function (row) {
          var dt = document.createElement('dt');
          var dd = document.createElement('dd');
          dt.textContent = row[0];
          dd.textContent = row[1];
          dl.appendChild(dt);
          dl.appendChild(dd);
        });
        output.appendChild(dl);
      },
      ls: list,
      grep: function (arg) { return list(arg.replace(/^-i\s+/, '').replace(/^["']|["']$/g, '')); },
      open: function (arg) {
        return loadIndex().then(function (items) {
          var slug = arg.replace(/\.md$/, '');
          var item = /^\d+$/.test(arg)
            ? (listed.length ? listed : items)[Number(arg) - 1]
            : items.filter(function (entry) { return slug && entry.url.split('/').indexOf(slug) !== -1; })[0];
          if (item) window.location.href = item.url;
          else print(texts.gone.replace('{q}', arg));
        });
      },
      cd: function (arg) {
        var key = arg.toLowerCase().replace(/(.)\/$/, '$1') || 'home';
        key = placeAliases[key] || key;
        if (Object.prototype.hasOwnProperty.call(places, key)) window.location.href = places[key];
        else print(texts.dir.replace('{q}', arg).replace('{o}', Object.keys(places).join(', ')));
      },
      whoami: function () { print(texts.who); },
      clear: function () { output.textContent = ''; }
    };

    var run = function (value) {
      var typed = value.trim();
      if (!typed) return;
      history.push(typed);
      historyAt = history.length;
      print('$ ' + typed, 'console__echo');
      var echo = output.lastElementChild;
      var name = plainText(typed.split(/\s+/)[0]);
      name = Object.prototype.hasOwnProperty.call(aliases, name) ? aliases[name] : name;
      var known = Object.prototype.hasOwnProperty.call(commands, name);
      if (!known) print(texts.un.replace('{c}', typed.split(/\s+/)[0]));
      Promise.resolve(known && commands[name](typed.replace(/^\S+\s*/, '')))
        .catch(function () { print(texts.err); })
        .then(function () { if (echo.isConnected) output.scrollTop = echo.offsetTop - output.offsetTop; });
    };

    form.hidden = false;
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      run(input.value);
      input.value = '';
    });
    input.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      historyAt = Math.max(0, Math.min(history.length, historyAt + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[historyAt] || '';
    });
    Array.prototype.forEach.call(consoleEl.querySelectorAll('[data-console-run]'), function (button) {
      button.hidden = false;
      button.addEventListener('click', function () { run(button.getAttribute('data-console-run')); });
    });

    // Ctrl/⌘ K lleva a la búsqueda del índice; en un artículo, o desde la búsqueda, a la consola.
    var keyHint = consoleEl.querySelector('[data-console-key]');
    if (/Mac|iPhone|iPad/.test(navigator.platform)) keyHint.querySelector('kbd').textContent = '⌘ K';
    keyHint.hidden = false;
    var searchKey = document.querySelector('[data-blog-key]');
    if (searchKey) {
      searchKey.textContent = keyHint.querySelector('kbd').textContent;
      searchKey.hidden = false;
    }
    document.addEventListener('keydown', function (event) {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      var target = blogSearch && document.activeElement !== blogSearch ? blogSearch : input;
      target.focus();
      target.scrollIntoView({ block: 'center', behavior: 'auto' });
    });
  }

  /* ── 10. Artículo: barra de estado de lectura y copiar código ──────────── */
  var statusbar = document.querySelector('[data-statusbar]');
  var articleBody = document.querySelector('.article__content');
  if (statusbar && articleBody) {
    var minutes = Number(statusbar.getAttribute('data-minutes'));
    var barSection = statusbar.querySelector('[data-statusbar-section]');
    var barLeft = statusbar.querySelector('[data-statusbar-left]');
    var barPercent = statusbar.querySelector('[data-statusbar-percent]');
    var barDefault = barSection.textContent;
    var headings = Array.prototype.slice.call(articleBody.querySelectorAll('section > h2'));
    var ticking = false;
    var drawBar = function () {
      ticking = false;
      var box = articleBody.getBoundingClientRect();
      var ratio = Math.max(0, Math.min(1, (window.innerHeight - box.top) / box.height));
      if (box.top > window.innerHeight * 0.5) ratio = 0;
      var current = headings.filter(function (h) { return h.getBoundingClientRect().top < window.innerHeight * 0.35; }).pop();
      barSection.textContent = current ? current.textContent : barDefault;
      barPercent.textContent = Math.round(ratio * 100) + '%';
      barLeft.textContent = ratio === 1 ? '(' + texts.done + ')' : texts.left.replace('{n}', Math.max(1, Math.ceil(minutes * (1 - ratio))));
      // Terminado el artículo, la barra deja libre el pie de página.
      statusbar.hidden = box.bottom < window.innerHeight * 0.5;
    };
    var queueBar = function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(drawBar); }
    };
    document.documentElement.classList.add('has-statusbar');
    window.addEventListener('scroll', queueBar, { passive: true });
    window.addEventListener('resize', queueBar);
    drawBar();
    statusbar.addEventListener('click', function (event) {
      if (event.target.closest('a') && articleToc) articleToc.open = true;
    });
  }

  if (navigator.clipboard) {
    Array.prototype.forEach.call(document.querySelectorAll('.article__code'), function (figure) {
      var button = document.createElement('button');
      var code = figure.querySelector('code');
      var timer;
      button.type = 'button';
      button.className = 'article__copy';
      button.textContent = texts.copy;
      button.setAttribute('aria-live', 'polite');
      button.addEventListener('click', function () {
        navigator.clipboard.writeText(code.textContent).then(function () {
          button.textContent = texts.copied;
          window.clearTimeout(timer);
          timer = window.setTimeout(function () { button.textContent = texts.copy; }, 2000);
        }, function () {});
      });
      figure.insertBefore(button, figure.querySelector('pre'));
    });
  }
})();
