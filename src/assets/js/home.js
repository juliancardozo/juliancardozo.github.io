/**
 * Portada: movimiento del inicio. Se carga solo en esa página y no usa librerías.
 *   1. Flujos: líneas enredadas que se ordenan en carriles al cargar y al bajar.
 *   2. Titular: cada letra cambia de peso (fuente variable) al cargar y cerca del puntero.
 *   3. Cifras: cuentan una vez al aparecer.
 * Las animaciones ligadas al scroll están en home.css. Con prefers-reduced-motion
 * se dibuja un solo cuadro ordenado y no se mueve nada.
 */
(function () {
  'use strict';

  var hero = document.querySelector('.hero');
  var canvas = hero && hero.querySelector('[data-flow]');
  if (!canvas || !canvas.getContext) return;

  var title = hero.querySelector('.hero__title');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var pointer = { x: -9999, y: -9999, force: 0 };

  /* ── 1. Flujos ─────────────────────────────────────────────────────────── */
  var ctx = canvas.getContext('2d');
  var width = 0;
  var height = 0;
  var lanes = [];
  var packets = [];
  var STEP = 22;

  // Pseudoaleatorio con semilla: el dibujo es siempre el mismo.
  var seed = 7;
  var random = function () {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  var build = function () {
    seed = 7;
    var count = width < 700 ? 18 : 32;
    lanes = [];
    for (var i = 0; i < count; i++) {
      lanes.push({
        home: (i + 0.5) / count,
        center: 0.18 + random() * 0.5,
        a: 0.1 + random() * 0.24, fa: 1.2 + random() * 2.4, pa: random() * 6.28,
        b: 0.04 + random() * 0.1, fb: 4 + random() * 5, pb: random() * 6.28,
        drift: 0.1 + random() * 0.25,
      });
    }
    packets = [];
    for (var j = 0; j < count * 0.8; j++) {
      packets.push({ lane: Math.floor(random() * count), at: random(), speed: 0.045 + random() * 0.09, size: 0.02 + random() * 0.05, warm: random() < 0.3 });
    }
  };

  var smooth = function (value) {
    var v = Math.max(0, Math.min(1, value));
    return v * v * (3 - 2 * v);
  };

  // Altura de un carril en x (0 a 1). `order` es cuánto avanzó el orden, de derecha a izquierda.
  var laneY = function (lane, x, order, time) {
    var chaos = 1 - smooth((x - (1.05 - order * 1.75)) / 0.6);
    var y = lane.home;
    if (chaos > 0.001) {
      var wild = lane.center + lane.a * Math.sin(x * lane.fa * 3.1 + lane.pa + time * lane.drift) + lane.b * Math.sin(x * lane.fb * 2 + lane.pb - time * lane.drift * 1.4);
      y += (wild - y) * chaos;
    }
    y *= height;
    if (pointer.force > 0.01) {
      var dx = x * width - pointer.x;
      var dy = y - pointer.y;
      var near = Math.exp(-(dx * dx + dy * dy) / 26000);
      y += (dy >= 0 ? 1 : -1) * near * 46 * pointer.force;
    }
    return y;
  };

  var draw = function (order, time) {
    ctx.clearRect(0, 0, width, height);
    var fade = ctx.createLinearGradient(0, 0, width, 0);
    fade.addColorStop(0, 'rgba(111, 163, 155, 0.16)');
    fade.addColorStop(0.5, 'rgba(111, 163, 155, 0.34)');
    fade.addColorStop(1, 'rgba(143, 217, 204, 0.75)');
    ctx.lineWidth = 1;
    ctx.strokeStyle = fade;
    ctx.beginPath();
    for (var i = 0; i < lanes.length; i++) {
      for (var x = 0; x <= width + STEP; x += STEP) {
        var y = laneY(lanes[i], x / width, order, time);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    ctx.lineCap = 'round';
    for (var j = 0; j < packets.length; j++) {
      var packet = packets[j];
      var head = ((packet.at + time * packet.speed) % 1.15) - 0.05;
      ctx.lineWidth = packet.warm ? 3 : 2;
      ctx.strokeStyle = packet.warm ? '#e08a5f' : '#dfeae6';
      ctx.globalAlpha = 0.25 + 0.75 * smooth((head - 0.25) / 0.5);
      ctx.beginPath();
      for (var k = 0; k <= 6; k++) {
        var px = head - packet.size * (1 - k / 6);
        var py = laneY(lanes[packet.lane], px, order, time);
        if (k === 0) ctx.moveTo(px * width, py);
        else ctx.lineTo(px * width, py);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  var order = 0;
  var clock = 0;
  var last = 0;
  var frame = 0;
  var visible = true;
  var paused = false;

  // Al cargar se ordena un poco más de la mitad; el resto lo completa quien baja.
  var target = function () {
    return 0.62 + 0.55 * Math.min(1, window.scrollY / (hero.offsetHeight * 0.4));
  };

  var tick = function (now) {
    var delta = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    clock += delta;
    order += (target() - order) * Math.min(1, delta * 1.5);
    pointer.force *= Math.pow(0.25, delta);
    draw(order, clock);
    frame = window.requestAnimationFrame(tick);
  };

  var sync = function () {
    var run = visible && !paused && !reduce.matches && !document.hidden;
    if (run && !frame) {
      last = performance.now();
      frame = window.requestAnimationFrame(tick);
    } else if (!run && frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
    if (reduce.matches) draw(1.17, 0);
  };

  var resize = function () {
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    var narrow = width < 700;
    if (title) canvas.style.height = Math.round(title.offsetTop + title.offsetHeight + 40) + 'px';
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!lanes.length || narrow !== width < 700) build();
    draw(reduce.matches ? 1.17 : order, clock);
  };

  resize();
  if ('ResizeObserver' in window) {
    var resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    if (title) resizeObserver.observe(title);
  }
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', sync);

  // Lo que se mueve solo tiene que poder detenerse (WCAG 2.2.2).
  var toggle = hero.querySelector('[data-motion-toggle]');
  var syncToggle = function () { if (toggle) toggle.hidden = reduce.matches; };
  if (toggle) {
    toggle.addEventListener('click', function () {
      paused = !paused;
      toggle.textContent = toggle.getAttribute(paused ? 'data-play' : 'data-pause');
      sync();
    });
  }
  reduce.addEventListener('change', function () { syncToggle(); sync(); });
  syncToggle();
  sync();

  /* ── 2. Titular ────────────────────────────────────────────────────────── */
  var letters = [];
  if (title && !reduce.matches) {
    var text = title.textContent;
    var spoken = document.createElement('span');
    spoken.className = 'visually-hidden';
    spoken.textContent = text;
    var shown = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true');
    text.split(' ').forEach(function (word, w) {
      if (w) shown.appendChild(document.createTextNode(' '));
      var box = document.createElement('span');
      box.className = 'hero__word';
      Array.from(word).forEach(function (char) {
        var letter = document.createElement('span');
        letter.className = 'hero__letter';
        letter.style.setProperty('--i', letters.length);
        letter.textContent = char;
        box.appendChild(letter);
        letters.push(letter);
      });
      shown.appendChild(box);
    });
    title.textContent = '';
    title.appendChild(spoken);
    title.appendChild(shown);
  }

  if (finePointer) {
    var pending = false;
    hero.addEventListener('pointermove', function (event) {
      var box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.force = 1;
      if (pending || paused || reduce.matches) return;
      pending = true;
      window.requestAnimationFrame(function () {
        pending = false;
        // Primero se mide todo y después se escribe, para no forzar un layout por letra.
        var near = letters.map(function (letter) {
          var r = letter.getBoundingClientRect();
          var d = Math.hypot(event.clientX - r.left - r.width / 2, event.clientY - r.top - r.height / 2);
          return Math.max(0, 1 - d / 260);
        });
        letters.forEach(function (letter, i) { letter.style.fontWeight = String(Math.round(700 - 300 * near[i])); });
      });
    });
    hero.addEventListener('pointerleave', function () {
      letters.forEach(function (letter) { letter.style.fontWeight = ''; });
    });
  }

  /* ── 3. Cifras ─────────────────────────────────────────────────────────── */
  if (!reduce.matches && 'IntersectionObserver' in window) {
    var counter = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        counter.unobserve(entry.target);
        var el = entry.target.querySelector('a') || entry.target;
        var full = el.textContent;
        var number = parseInt(full, 10);
        if (!number) return;
        var start = performance.now();
        var step = function (now) {
          var p = Math.min(1, Math.max(0, (now - start) / 1100));
          el.textContent = p < 1 ? String(Math.round(number * (1 - Math.pow(1 - p, 4)))) : full;
          if (p < 1) window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
      });
    }, { threshold: 0.5 });
    hero.querySelectorAll('.facts__value').forEach(function (el) { counter.observe(el); });
  }
})();
