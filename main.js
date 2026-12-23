(() => {
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // TODO(content): your IANA time zone, e.g. 'Asia/Kolkata', 'Asia/Dubai', 'America/New_York'
  const TIME_ZONE = 'Asia/Kolkata';

  /* ───────────── Split hero name into letters ───────────── */
  let i = 0;
  $$('.hero__chars').forEach((el) => {
    const parts = el.textContent.trim().split(' ');
    el.textContent = '';
    parts.forEach((word, k) => {
      const w = document.createElement('span');
      w.className = 'word';
      for (const c of word) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.style.setProperty('--i', i++);
        s.textContent = c;
        w.appendChild(s);
      }
      el.appendChild(w);
      if (k < parts.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });

  /* ───────────── Fit the name to the full width ───────────── */
  const heroName = $('.hero__name');
  const firstLine = $('.hero__chars', heroName);
  const fitName = () => {
    heroName.style.fontSize = '';
    // On phones the name stacks one word per line, so fit the widest word instead of the whole line
    const stacked = innerWidth <= 760;
    const avail = heroName.clientWidth;
    const w = stacked
      ? Math.max(...$$('.word', heroName).map((x) => x.getBoundingClientRect().width))
      : firstLine.getBoundingClientRect().width;
    if (!w) return;
    const fs = parseFloat(getComputedStyle(heroName).fontSize) * (avail / w) * (stacked ? 0.98 : 1);
    const hero = $('.hero');
    const maxByHeight = (hero.clientHeight - $('.hero__meta').offsetHeight - 170) / (stacked ? 2.5 : 1.7);
    heroName.style.fontSize = `${Math.min(fs, maxByHeight).toFixed(1)}px`;
  };
  fitName();
  addEventListener('resize', fitName);
  if (document.fonts) document.fonts.ready.then(fitName);

  /* ───────────── Loader ───────────── */
  const countEl = $('[data-loader-count]');
  const loader = $('.loader');
  const ready = () => root.classList.add('is-ready');
  if (reduceMotion) {
    ready();
  } else {
    const start = performance.now();
    const minDur = 1400;
    let fontsDone = false;
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fontsDone = true; });
    setTimeout(() => { fontsDone = true; }, 2500);
    const tick = (now) => {
      let p = clamp((now - start) / minDur);
      if (!fontsDone) p = Math.min(p, 0.92);
      const eased = 1 - Math.pow(1 - p, 3);
      countEl.textContent = String(Math.round(eased * 100)).padStart(3, '0');
      loader.style.setProperty('--p', eased);
      if (p < 1) requestAnimationFrame(tick);
      else setTimeout(ready, 180);
    };
    requestAnimationFrame(tick);
  }

  /* ───────────── Liquid chrome shader ───────────── */
  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = `
    precision highp float;
    uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uOrb; uniform float uPress;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), u.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
      for (int k = 0; k < 5; k++){ v += a * noise(p); p = m * p; a *= 0.5; }
      return v;
    }
    void main(){
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
      float t = uTime * 0.06;
      vec2 p = uv * 1.35;
      vec2 m = (uMouse - 0.5) * vec2(uRes.x / min(uRes.x, uRes.y), uRes.y / min(uRes.x, uRes.y));
      float pull = exp(-2.5 * dot(uv - m, uv - m));
      vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
      vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + 1.3 * t), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t));
      r += (m - uv) * pull * (0.35 + 0.4 * uPress);
      // Touch: rings spread out from the finger like water
      float dm = length(uv - m);
      r += (uv - m) / (dm + 1e-3) * sin(dm * 22.0 - uTime * 7.0) * exp(-dm * 5.5) * 0.11 * uPress;
      vec2 b = p + 2.4 * r;
      float e = 0.006;
      float h0 = fbm(b);
      float hx = fbm(b + vec2(e, 0.0));
      float hy = fbm(b + vec2(0.0, e));
      vec3 n = normalize(vec3((h0 - hx) / e * 0.09, (h0 - hy) / e * 0.09, 1.0));

      // Chrome ball for the Metzee section
      float mask = 1.0;
      if (uOrb > 0.5) {
        float d = length(uv * 2.0);
        vec3 sn = vec3(uv * 2.0, sqrt(max(0.0, 1.0 - d * d)));
        n = normalize(sn * 1.4 + n * 0.6);
        mask = smoothstep(1.0, 0.985, d);
      }

      vec3 v = vec3(0.0, 0.0, 1.0);
      vec3 rv = reflect(-v, n);
      float sky = smoothstep(-0.35, 0.75, rv.y + 0.25 * sin(rv.x * 3.0 + t * 4.0));
      vec3 ground = vec3(0.015, 0.02, 0.035);
      vec3 horizon = vec3(0.32, 0.36, 0.44);
      vec3 zenith = vec3(0.92, 0.95, 1.0);
      vec3 env = mix(ground, horizon, smoothstep(0.0, 0.45, sky));
      env = mix(env, zenith, smoothstep(0.55, 1.0, sky));

      vec3 l = normalize(vec3(-0.35 + m.x * 0.4, 0.55 + m.y * 0.3, 0.75));
      float spec = pow(max(dot(reflect(-l, n), v), 0.0), 60.0);
      float fres = pow(1.0 - max(n.z, 0.0), 1.6);
      vec3 film = 0.5 + 0.5 * cos(6.28318 * (h0 * 1.6 + rv.x * 0.5 + rv.y * 0.3 + vec3(0.0, 0.33, 0.67)));
      film = mix(film, vec3(0.75, 0.82, 1.0), 0.35);

      vec3 col = env * 0.85 + film * fres * 0.75 + spec * 0.9;
      col = mix(col, col * vec3(0.92, 0.95, 1.08), 0.5);
      if (uOrb < 0.5) {
        float vig = smoothstep(1.35, 0.25, length(uv * vec2(0.9, 1.1)));
        col *= 0.35 + 0.65 * vig;
      }
      col = pow(col, vec3(0.95));
      gl_FragColor = vec4(col * mask, mask);
    }`;

  function chrome(canvas, { orb = false, scale = 0.6 } = {}) {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uMouse = gl.getUniformLocation(prog, 'uMouse');
    gl.uniform1f(gl.getUniformLocation(prog, 'uOrb'), orb ? 1 : 0);

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2) * scale;
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };
    resize();
    addEventListener('resize', resize);

    const uPress = gl.getUniformLocation(prog, 'uPress');
    const mouse = { x: 0.62, y: 0.55, tx: 0.62, ty: 0.55, press: 0, pressT: 0 };
    const aim = (x, y) => {
      const r = canvas.getBoundingClientRect();
      mouse.tx = (x - r.left) / r.width;
      mouse.ty = 1 - (y - r.top) / r.height;
    };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') aim(e.clientX, e.clientY); }, { passive: true });

    // Phones: the liquid follows the finger. Touch events keep firing while the page scrolls, pointer events don't.
    const area = canvas.closest('section') || canvas;
    const touch = (e) => {
      const t = e.touches[0];
      if (!t) return;
      aim(t.clientX, t.clientY);
      if (e.type === 'touchstart') { mouse.x = mouse.tx; mouse.y = mouse.ty; }
      mouse.pressT = 1;
    };
    area.addEventListener('touchstart', touch, { passive: true });
    area.addEventListener('touchmove', touch, { passive: true });
    area.addEventListener('touchend', () => { mouse.pressT = 0; }, { passive: true });
    area.addEventListener('touchcancel', () => { mouse.pressT = 0; }, { passive: true });

    let visible = true, raf = 0;
    const t0 = performance.now() - 20000;
    const frame = (now) => {
      const follow = mouse.pressT ? 0.2 : 0.04;
      mouse.x += (mouse.tx - mouse.x) * follow;
      mouse.y += (mouse.ty - mouse.y) * follow;
      mouse.press += (mouse.pressT - mouse.press) * (mouse.pressT ? 0.12 : 0.03);
      gl.uniform1f(uPress, mouse.press);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = visible && !reduceMotion ? requestAnimationFrame(frame) : 0;
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    }).observe(canvas);
    raf = requestAnimationFrame(frame);
  }
  chrome($('.hero__canvas'), { scale: 0.55 });
  chrome($('.metzee__canvas'), { orb: true, scale: 0.75 });

  /* ───────────── Photos: show a designed placeholder until the file exists ───────────── */
  const markEmpty = (img) => img.closest('.photo')?.classList.add('is-empty');
  $$('.photo img').forEach((img, k) => {
    const fig = img.closest('.photo');
    fig.style.setProperty('--gx', `${20 + ((k * 37) % 60)}%`);
    fig.style.setProperty('--gy', `${15 + ((k * 23) % 55)}%`);
    if (img.complete && img.naturalWidth === 0) markEmpty(img);
    img.addEventListener('error', () => markEmpty(img));
    img.addEventListener('load', () => fig.classList.remove('is-empty'));
  });
  $$('[data-optional-photo]').forEach((img) => {
    const hide = () => img.classList.add('is-missing');
    if (img.complete && img.naturalWidth === 0) hide();
    img.addEventListener('error', hide);
  });

  /* ───────────── Lightbox ───────────── */
  const lb = $('.lightbox');
  const lbFig = $('.lightbox__fig', lb);
  const lbImg = $('img', lbFig);
  const shots = $$('[data-lightbox]');
  let lbIndex = 0;
  const showShot = (k) => {
    lbIndex = (k + shots.length) % shots.length;
    const src = $('.photo', shots[lbIndex]);
    const img = $('img', src);
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt;
    lbFig.dataset.photoLabel = src.dataset.photoLabel;
    lbFig.classList.toggle('is-empty', src.classList.contains('is-empty'));
    $('[data-lb-count]', lb).textContent = `${String(lbIndex + 1).padStart(2, '0')} / ${String(shots.length).padStart(2, '0')}`;
    $('[data-lb-cap]', lb).textContent = shots[lbIndex].parentElement.querySelector('.gallery__cap span:last-child')?.textContent || '';
  };
  shots.forEach((b, k) => b.addEventListener('click', () => { showShot(k); lb.showModal(); }));
  lb.addEventListener('click', (e) => {
    const act = e.target.closest('[data-lb]')?.dataset.lb;
    if (act === 'close' || e.target === lb) lb.close();
    if (act === 'prev') showShot(lbIndex - 1);
    if (act === 'next') showShot(lbIndex + 1);
  });
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showShot(lbIndex - 1);
    if (e.key === 'ArrowRight') showShot(lbIndex + 1);
  });

  /* ───────────── Gallery deck (phones): photos fly in and pile up as you scroll ───────────── */
  const gallery = $('.gallery');
  const gGrid = gallery && $('.gallery__grid', gallery);
  const gItems = gGrid ? $$('.gallery__item', gGrid) : [];
  let deckOn = false;
  let deckTick = () => {};
  if (gItems.length > 1 && !reduceMotion) {
    const phone = matchMedia('(max-width: 760px)');
    const deck = document.createElement('div');
    deck.className = 'gallery__deck';
    gGrid.before(deck);
    deck.append(gGrid);
    const hud = document.createElement('div');
    hud.className = 'gallery__hud mono';
    hud.setAttribute('aria-hidden', 'true');
    hud.innerHTML = `<span data-deck-n>01</span><i><b></b></i><span>${String(gItems.length).padStart(2, '0')}</span>`;
    gGrid.append(hud);
    const hudN = $('[data-deck-n]', hud);
    const hudBar = $('b', hud);
    // Each photo gets its own resting tilt and the side it flies in from
    const tilt = gItems.map((_, k) => (k % 2 ? 1 : -1) * (2 + (k * 7) % 4));
    deckTick = () => {
      if (!deckOn) return;
      const step = innerHeight * 0.7;
      const p = clamp(-deck.getBoundingClientRect().top / step, 0, gItems.length - 1);
      const top = Math.round(p);
      gItems.forEach((li, k) => {
        const t = p - k;
        let tr;
        if (t < 0) {
          // on its way in: from below the screen, spinning out of its own side
          const a = clamp(-t);
          const e = a * a;
          tr = `translate3d(${(tilt[k] * 9 * e).toFixed(1)}vw, ${(e * 105).toFixed(1)}svh, 0) rotate(${(tilt[k] * (1 + e * 5)).toFixed(2)}deg) scale(${(1 + e * 0.08).toFixed(3)})`;
          li.style.filter = '';
        } else {
          // landed: sinks into the pile as newer photos arrive on top
          const d = Math.min(t, 3);
          tr = `translate3d(0, ${(-d * 2.6).toFixed(2)}svh, 0) rotate(${tilt[k].toFixed(2)}deg) scale(${(1 - d * 0.06).toFixed(3)})`;
          li.style.filter = d > 0.05 ? `brightness(${(1 - d * 0.16).toFixed(3)})` : '';
        }
        li.style.transform = tr;
        li.style.zIndex = k + 1;
        li.classList.toggle('is-top', k === top);
        $('.gallery__btn', li).tabIndex = t < -0.5 ? -1 : 0;
      });
      hudN.textContent = String(top + 1).padStart(2, '0');
      hudBar.style.transform = `scaleX(${(p / (gItems.length - 1)).toFixed(4)})`;
    };
    const setDeck = () => {
      deckOn = phone.matches;
      gallery.classList.toggle('is-deck', deckOn);
      deck.style.setProperty('--n', gItems.length);
      if (!deckOn) gItems.forEach((li) => { li.style.transform = li.style.filter = li.style.zIndex = ''; li.classList.remove('is-top'); $('.gallery__btn', li).tabIndex = 0; });
      deckTick();
    };
    phone.addEventListener('change', setDeck);
    setDeck();
    addEventListener('scroll', deckTick, { passive: true });
    addEventListener('resize', deckTick);
  }

  /* ───────────── Case panel: a work card grows into its full story ───────────── */
  const caseDlg = $('.case');
  const projects = window.siteContent?.work || [];
  if (caseDlg && projects.length) {
    const stage = $('.case__stage', caseDlg);
    const art = $('.case__art', caseDlg);
    const body = $('[data-case-body]', caseDlg);
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const arr = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);
    const cards = $$('.card');
    let current = 0, busy = false;

    // Testimonials that type themselves out one by one, on a loop
    let typingRun = 0;
    const typeQuotes = (items) => {
      const run = ++typingRun;
      const texts = items.map((x) => x.text);
      const box = $('[data-typed]', body);
      if (!box || !texts.length) return;
      const out = $('[data-typed-text]', box);
      const count = $('[data-typed-count]', box);
      const who = $('[data-typed-name]', box);
      const live = () => run === typingRun;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      (async () => {
        for (let i = 0; live(); i = (i + 1) % texts.length) {
          count.textContent = String(i + 1).padStart(2, '0');
          if (who) who.textContent = items[i].name ? `— ${items[i].name}` : '';
          if (reduceMotion) { out.textContent = texts[i]; await wait(7000); continue; }
          for (let c = 1; c <= texts[i].length && live(); c++) { out.textContent = texts[i].slice(0, c); await wait(/[.,—]/.test(texts[i][c - 1]) ? 140 : 20); }
          await wait(3200);
          for (let c = texts[i].length; c >= 0 && live(); c -= 3) { out.textContent = texts[i].slice(0, c); await wait(12); }
          await wait(400);
        }
      })();
    };

    const fill = (k) => {
      current = (k + projects.length) % projects.length;
      const w = projects[current];
      const card = cards[current];
      // Same colours as the card, so the grow animation is seamless
      ['--a', '--b', '--c'].forEach((v) => stage.style.setProperty(v, card?.style.getPropertyValue(v) || ''));
      if (w.image) art.style.setProperty('--img', `url('${w.image}')`); else art.style.removeProperty('--img');
      const g = String(w.letter || w.title || '').trim();
      $('.case__glyph', art).textContent = (g.match(/^\d{1,2}/) || [g.charAt(0)])[0].toUpperCase();

      let d = 0;
      const rv = () => `class="case-rv" style="--d:${d++}"`;
      const n = (i) => String(i + 1).padStart(2, '0');
      // A live demo opens full screen above the panel; it leads the buttons when there is one
      const demoBtn = w.demo ? `<button class="pill pill--iri" type="button" data-demo-open>View demo <span aria-hidden="true">↗</span></button>` : '';
      const links = demoBtn + arr(w.links).filter((l) => l.url).map((l, i) => {
        const ext = /^https?:/i.test(l.url) ? ' target="_blank" rel="noopener"' : '';
        return `<a class="pill${i || demoBtn ? '' : ' pill--iri'}" href="${esc(l.url)}"${ext}>${esc(l.label || 'Visit')} <span aria-hidden="true">↗</span></a>`;
      }).join('');
      const stats = arr(w.stats).map((x) => `<div ${rv()}><dt>${esc(x.value)}</dt><dd>${esc(x.label)}</dd></div>`).join('');
      const total = arr(w.shots).length;
      const shots = arr(w.shots).map((x, i) => `
        <li class="case-rv" style="--d:${d++};--i:${i}">
          <figure class="photo case__shot${x.image ? '' : ' is-empty'}" data-photo-label="Screen ${n(i)} · add it in Pages CMS">
            ${x.image ? `<img src="${esc(x.image)}" alt="${esc(x.caption)}" loading="${i < 2 ? 'eager' : 'lazy'}">` : ''}
            <figcaption class="mono"><span>${n(i)} / ${String(total).padStart(2, '0')}</span>${esc(x.caption)}</figcaption>
          </figure>
        </li>`).join('');
      // Several testimonials (quotes) sit side by side; the single quote field still works
      const quotes = arr(w.quotes).filter((x) => x.text).length ? arr(w.quotes).filter((x) => x.text) : (w.quote?.text ? [w.quote] : []);
      const next = projects[(current + 1) % projects.length];
      // Website samples: a filterable wall of browser frames; each opens in the site viewer
      const sites = arr(w.sites).filter((x) => x.dir);
      const sitesTitle = esc(w.sites_title || 'Website samples').replace(/(\S+)$/, '<span class="iri">$1</span>');
      const cats = [...new Set(sites.map((x) => x.category).filter(Boolean))];
      const siteTiles = sites.map((x, i) => {
        const dir = esc(String(x.dir).replace(/\/+$/, ''));
        const first = arr(x.pages)[0]?.file || 'home';
        return `
        <li class="site" data-cat="${esc(x.category)}" style="--i:${i % 2};--s1:${esc(arr(x.colors)[1] || '#8fa0ff')};--s2:${esc(arr(x.colors)[2] || arr(x.colors)[0] || '#ff8fb1')}">
          <button class="site__btn" type="button" data-site="${i}" data-cursor="Open" aria-label="Open ${esc(x.name)}">
            <span class="site__frame">
              <span class="site__bar" aria-hidden="true"><i></i><i></i><i></i><span class="site__url mono">${esc(x.domain || x.name)}</span></span>
              <span class="site__view"><img src="${dir}/screens/cover.webp" alt="${esc(x.name)} home page" loading="lazy" decoding="async"><img class="site__long" data-src="${dir}/screens/${esc(first)}.webp" alt=""></span>
            </span>
          </button>
          <div class="site__meta">
            <span class="site__n mono">${n(i)}</span>
            <div><h4 class="site__name">${esc(x.name)}</h4><p class="site__niche">${esc(x.niche)}</p></div>
            <span class="site__sw" aria-hidden="true">${arr(x.colors).map((c) => `<i style="background:${esc(c)}"></i>`).join('')}</span>
          </div>
          <p class="site__tags mono">${[`${arr(x.pages).length} screens`, ...arr(x.tags)].map((t) => `<span>${esc(t)}</span>`).join('')}</p>
        </li>`;
      }).join('');

      body.innerHTML = `
        <header class="case__head wrap">
          <p class="case__kicker mono case-rv" style="--d:1"><span>${n(current)} / ${String(projects.length).padStart(2, '0')}</span>${w.role ? `<span>${esc(w.role)}</span>` : ''}${arr(w.tags).filter((t) => t.toLowerCase() !== String(w.role || '').toLowerCase()).map((t) => `<span>${esc(t)}</span>`).join('')}</p>
          <h2 class="case__title" id="case-title"><span>${esc(w.title)}</span></h2>
          ${w.description ? `<p class="case__desc case-rv" style="--d:3">${esc(w.description)}</p>` : ''}
        </header>
        <div class="case__sheet">
          <div class="wrap case__grid">
            <div class="case__story" ${rv()}>
              <p class="label mono"><span class="label__dot"></span>The story</p>
              <p>${esc(w.summary || w.description)}</p>
              ${links ? `<div class="case__links">${links}</div>` : ''}
            </div>
            ${stats ? `<dl class="case__stats">${stats}</dl>` : ''}
          </div>
          ${shots ? `<section class="case__section"><p class="label mono wrap"><span class="label__dot"></span>Screens</p><ol class="case__stack" role="list">${shots}</ol></section>` : ''}
          ${sites.length ? `<section class="case__section sites"><div class="wrap sites__head">
            <p class="label mono"><span class="label__dot"></span>Website samples · ${sites.length} sites</p>
            <h3 class="sites__title">${sitesTitle}</h3>
            ${cats.length > 1 ? `<div class="sites__filters" role="group" aria-label="Filter sites">${['All', ...cats].map((c, i) => `<button type="button" data-site-filter="${esc(c)}" aria-pressed="${i === 0}">${esc(c)}</button>`).join('')}</div>` : ''}
          </div><ol class="sites__grid wrap" role="list">${siteTiles}</ol></section>` : ''}
          ${quotes.length ? `<section class="case__section wrap"><p class="label mono"><span class="label__dot"></span>${esc(w.quotes_title || 'In their words')}</p>${w.quotes_style === 'typing' && quotes.length > 1 ? `
            <blockquote class="case__quote case__typed" ${rv()} data-typed>
              <ul class="sr-only">${quotes.map((x) => `<li>${esc(x.text)}${x.name ? ` — ${esc(x.name)}` : ''}</li>`).join('')}</ul>
              <div class="case__typed-box" aria-hidden="true">${quotes.map((x) => `<p class="case__typed-ghost">${esc(x.text)}</p>`).join('')}<p class="case__typed-live"><span data-typed-text></span><i class="case__caret"></i></p></div>
              <footer class="mono" aria-hidden="true"><span data-typed-count>01</span> / ${String(quotes.length).padStart(2, '0')}${quotes.some((x) => x.name) ? '<span class="case__typed-name" data-typed-name></span>' : ''}</footer>
            </blockquote>` : `<div class="case__quotes${quotes.length > 1 ? ' case__quotes--many' : ''}">${quotes.map((x) => `<blockquote class="case__quote" ${rv()}>${x.name || x.role ? `<footer class="mono">${esc([x.name, x.role].filter(Boolean).join(' · '))}</footer>` : ''}<p>${esc(x.text)}</p></blockquote>`).join('')}</div>`}</section>` : ''}
          ${projects.length > 1 ? `<div class="wrap"><button class="case__next" type="button" data-case-next><span class="mono">Next project</span><span class="case__next-title">${esc(next.title)} →</span></button></div>` : ''}
        </div>`;
      body.scrollTop = 0;
      typeQuotes(quotes);
      wireSites();
      stage.style.setProperty('--sp', 0);
    };

    const rectOf = (k) => {
      const el = cards[k] && $('.card__art', cards[k]);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const visible = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      return visible ? `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 22px)` : null;
    };
    const full = 'inset(0px 0px 0px 0px round 0px)';

    const openCase = (k) => {
      fill(k);
      const from = !reduceMotion && rectOf(current);
      stage.style.transition = 'none';
      stage.style.clipPath = from || full;
      stage.style.opacity = from || reduceMotion ? '1' : '0';
      caseDlg.showModal();
      body.scrollTop = 0; // a closed dialog has no box, so fill()'s reset doesn't stick
      root.classList.add('case-open');
      stage.getBoundingClientRect();
      stage.style.transition = '';
      requestAnimationFrame(() => {
        stage.style.clipPath = full;
        stage.style.opacity = '1';
        setTimeout(() => caseDlg.classList.add('is-in'), reduceMotion ? 0 : from ? 420 : 120);
      });
    };

    const closeCase = () => {
      if (busy || !caseDlg.open) return;
      busy = true;
      caseDlg.classList.remove('is-in');
      const to = !reduceMotion && rectOf(current);
      setTimeout(() => {
        if (to) stage.style.clipPath = to; else stage.style.opacity = '0';
        setTimeout(() => {
          caseDlg.close();
          typeQuotes([]);
          siteIO?.disconnect();
          root.classList.remove('case-open');
          busy = false;
        }, reduceMotion ? 0 : to ? 820 : 300);
      }, reduceMotion ? 0 : 260);
    };

    const goNext = () => {
      if (busy) return;
      busy = true;
      caseDlg.classList.remove('is-in');
      setTimeout(() => {
        fill(current + 1);
        requestAnimationFrame(() => { caseDlg.classList.add('is-in'); busy = false; });
      }, reduceMotion ? 0 : 420);
    };

    // Live demo: the app runs in a full-screen iframe. On a phone the frame is phone-wide,
    // so the app shows its own phone layout; on a computer it shows the web layout.
    const demoDlg = $('.demo');
    const demoFrame = demoDlg && $('[data-demo-frame]', demoDlg);
    const demoFull = demoDlg && $('[data-demo-full]', demoDlg);
    const demoTabs = demoDlg && $('[data-demo-tabs]', demoDlg);
    const demoGo = (url) => { demoFrame.src = url; demoFull.href = url; };
    const openDemo = (w) => {
      if (!demoDlg || !w?.demo) return;
      const base = String(w.demo).split('#')[0];
      const sections = arr(w.demo_sections).filter((x) => x.hash);
      $('[data-demo-title]', demoDlg).textContent = `${w.title} · live demo`;
      demoTabs.innerHTML = sections.map((x, i) => `<button type="button" data-hash="${esc(x.hash)}" aria-pressed="${i === 0}">${esc(x.label || x.hash)}</button>`).join('');
      demoGo(base + (sections[0]?.hash || ''));
      demoDlg.showModal();
      requestAnimationFrame(() => demoDlg.classList.add('is-in'));
    };
    const closeDemo = () => {
      if (!demoDlg?.open) return;
      demoDlg.classList.remove('is-in');
      setTimeout(() => { demoDlg.close(); demoFrame.src = 'about:blank'; }, reduceMotion ? 0 : 350);
    };
    if (demoDlg) {
      demoDlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDemo(); });
      demoDlg.addEventListener('click', (e) => {
        if (e.target.closest('[data-demo-close]')) closeDemo();
        const tab = e.target.closest('[data-hash]');
        if (!tab) return;
        demoGo(demoFrame.src.split('#')[0] + tab.dataset.hash);
        $$('[data-hash]', demoTabs).forEach((b) => b.setAttribute('aria-pressed', String(b === tab)));
      });
    }

    // Website samples: tiles rise in as they scroll into view, tilt toward the pointer,
    // and on hover the frame scrolls through the whole home page.
    let siteIO = null;
    function wireSites() {
      siteIO?.disconnect();
      const tiles = $$('.site', body);
      if (!tiles.length) return;
      if (reduceMotion || !('IntersectionObserver' in window)) { tiles.forEach((t) => t.classList.add('is-seen')); return; }
      siteIO = new IntersectionObserver((list) => list.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-seen');
        siteIO.unobserve(en.target);
      }), { root: body, rootMargin: '0px 0px -8% 0px' });
      tiles.forEach((t) => siteIO.observe(t));
    }
    const wakeLong = (tile) => {
      const img = tile && $('.site__long', tile);
      if (img && !img.src) { img.onload = () => tile.classList.add('has-long'); img.src = img.dataset.src; }
    };
    body.addEventListener('pointerover', (e) => wakeLong(e.target.closest?.('.site')));
    body.addEventListener('focusin', (e) => wakeLong(e.target.closest?.('.site')));
    body.addEventListener('pointermove', (e) => {
      const btn = !reduceMotion && e.pointerType === 'mouse' && e.target.closest?.('.site__btn');
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--rx', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      btn.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    }, { passive: true });
    body.addEventListener('pointerout', (e) => {
      const btn = e.target.closest?.('.site__btn');
      if (btn && !btn.contains(e.relatedTarget)) { btn.style.removeProperty('--rx'); btn.style.removeProperty('--ry'); }
    });
    const filterSites = (cat) => {
      $$('[data-site-filter]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.siteFilter === cat)));
      $$('.site', body).forEach((t) => { t.hidden = cat !== 'All' && t.dataset.cat !== cat; });
    };

    // Site viewer: every page of a sample as a full-length screen, or the live build scaled to fit
    const viewer = $('.viewer');
    const vw = viewer && {
      img: $('[data-viewer-img]', viewer), screen: $('[data-viewer-screen]', viewer), live: $('[data-viewer-live]', viewer),
      frame: $('[data-viewer-frame]', viewer), tabs: $('[data-viewer-tabs]', viewer), open: $('[data-viewer-open]', viewer),
      bar: $('[data-viewer-progress]', viewer),
    };
    let vSites = [], vSite = 0, vPage = 0, vMode = 'screens';
    const vDir = () => String(vSites[vSite].dir).replace(/\/+$/, '');
    const fitLive = () => {
      const k = Math.min(1, vw.live.clientWidth / 1440);
      vw.frame.style.transform = `scale(${k})`;
      vw.frame.style.height = `${Math.ceil(vw.live.clientHeight / k)}px`;
    };
    const showPage = (p) => {
      const site = vSites[vSite];
      const pages = arr(site.pages);
      vPage = (p + pages.length) % pages.length;
      const file = pages[vPage]?.file || 'home';
      $$('button', vw.tabs).forEach((b, i) => b.setAttribute('aria-pressed', String(i === vPage)));
      $$('button', vw.tabs)[vPage]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      vw.open.href = `${vDir()}/${file}.html`;
      $('[data-viewer-url]', viewer).textContent = `${site.domain || site.name}/${file === 'home' ? '' : file}`;
      if (vMode === 'live') {
        vw.frame.src = `${vDir()}/${file}.html`;
        fitLive();
      } else {
        vw.frame.src = 'about:blank';
        viewer.classList.add('is-loading');
        vw.img.onload = () => viewer.classList.remove('is-loading');
        vw.img.src = `${vDir()}/screens/${file}.webp`;
        vw.img.alt = `${site.name}: ${pages[vPage]?.label || file}`;
        vw.screen.scrollTop = 0;
        vw.bar.style.setProperty('--p', 0);
      }
    };
    const showSite = (k) => {
      vSite = (k + vSites.length) % vSites.length;
      const site = vSites[vSite];
      const cols = arr(site.colors);
      viewer.style.setProperty('--s1', cols[1] || '#8fa0ff');
      viewer.style.setProperty('--s2', cols[2] || cols[0] || '#ff8fb1');
      $('[data-viewer-count]', viewer).textContent = `${String(vSite + 1).padStart(2, '0')} / ${String(vSites.length).padStart(2, '0')}`;
      $('[data-viewer-name]', viewer).textContent = site.name;
      $('[data-viewer-niche]', viewer).textContent = site.niche || '';
      vw.tabs.innerHTML = arr(site.pages).map((x, i) => `<button type="button" data-viewer-page="${i}" aria-pressed="false"><span class="mono">${String(i + 1).padStart(2, '0')}</span>${esc(x.label || x.file)}</button>`).join('');
      showPage(0);
    };
    const setMode = (m) => {
      vMode = m;
      viewer.dataset.mode = m;
      $$('[data-viewer-mode]', viewer).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewerMode === m)));
      showPage(vPage);
    };
    const openViewer = (k) => {
      if (!viewer) return;
      vSites = arr(projects[current]?.sites).filter((x) => x.dir);
      if (!vSites.length) return;
      vMode = 'screens';
      viewer.dataset.mode = 'screens';
      $$('[data-viewer-mode]', viewer).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewerMode === 'screens')));
      showSite(k);
      viewer.showModal();
      requestAnimationFrame(() => viewer.classList.add('is-in'));
    };
    const closeViewer = () => {
      if (!viewer?.open) return;
      viewer.classList.remove('is-in');
      setTimeout(() => { viewer.close(); vw.frame.src = 'about:blank'; }, reduceMotion ? 0 : 350);
    };
    if (viewer) {
      viewer.addEventListener('cancel', (e) => { e.preventDefault(); closeViewer(); });
      viewer.addEventListener('click', (e) => {
        const t = e.target.closest('button, a');
        if (!t) return;
        if (t.matches('[data-viewer-close]')) closeViewer();
        else if (t.dataset.viewerPage) showPage(Number(t.dataset.viewerPage));
        else if (t.dataset.viewerMode) setMode(t.dataset.viewerMode);
        else if (t.dataset.viewerStep) showSite(vSite + Number(t.dataset.viewerStep));
      });
      viewer.addEventListener('keydown', (e) => {
        if (e.target.closest('input, textarea')) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); showSite(vSite + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); showSite(vSite - 1); }
      });
      vw.screen.addEventListener('scroll', () => {
        const max = vw.screen.scrollHeight - vw.screen.clientHeight;
        vw.bar.style.setProperty('--p', max > 0 ? (vw.screen.scrollTop / max).toFixed(3) : 0);
      }, { passive: true });
      if ('ResizeObserver' in window) new ResizeObserver(() => vMode === 'live' && fitLive()).observe(vw.live);
    }

    $$('[data-case]').forEach((a) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      openCase(Number(a.dataset.case));
    }));
    caseDlg.addEventListener('cancel', (e) => { e.preventDefault(); closeCase(); });
    caseDlg.addEventListener('click', (e) => {
      if (e.target.closest('[data-case-close]')) closeCase();
      if (e.target.closest('[data-case-next]')) goNext();
      if (e.target.closest('[data-demo-open]')) openDemo(projects[current]);
      const siteBtn = e.target.closest('[data-site]');
      if (siteBtn) openViewer(Number(siteBtn.dataset.site));
      const filter = e.target.closest('[data-site-filter]');
      if (filter) filterSites(filter.dataset.siteFilter);
    });
    // Screens stack: each one pins near the top and the next slides over it,
    // pushing the ones underneath back (scaled down, tilted and dimmed).
    let stackFrame = 0;
    const stackDepth = () => {
      stackFrame = 0;
      const items = $$('.case__stack > li', body);
      const tops = items.map((li) => li.getBoundingClientRect().top);
      items.forEach((li, i) => {
        let depth = 0;
        for (let j = i + 1; j < items.length && depth < 3; j++) {
          const stick = parseFloat(getComputedStyle(items[j]).top) || 0;
          depth += Math.min(1, Math.max(0, (innerHeight - tops[j]) / Math.max(1, innerHeight - stick)));
        }
        li.style.setProperty('--depth', depth.toFixed(3));
      });
    };
    body.addEventListener('scroll', () => {
      stage.style.setProperty('--sp', Math.min(1, body.scrollTop / innerHeight).toFixed(3));
      if (!reduceMotion && !stackFrame) stackFrame = requestAnimationFrame(stackDepth);
    }, { passive: true });
  }

  /* ───────────── Scroll-driven pieces ───────────── */
  // About: words light up as you read
  const statement = $('[data-scrub-words]');
  const words = [];
  if (statement) {
    const text = statement.textContent.trim().replace(/\s+/g, ' ');
    statement.textContent = '';
    text.split(' ').forEach((w, k) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = w;
      statement.appendChild(s);
      if (k < text.split(' ').length - 1) statement.appendChild(document.createTextNode(' '));
      words.push(s);
    });
  }

  const metzee = $('.metzee');
  const ventureWord = $('[data-venture]:not([hidden]) .venture__word');
  const mScene = metzee && $('.metzee__scene', metzee);
  const mOrb = metzee && $('.metzee__orb', metzee);
  const work = $('.work');
  const track = $('.work__track');
  const cards = $$('.card', track);
  const cur = $('[data-work-current]');
  $('[data-work-total]').textContent = cards.length;
  const desktop = matchMedia('(min-width: 761px)');

  const sizeWork = () => {
    if (!desktop.matches) { work.style.removeProperty('--work-h'); track.style.transform = ''; return; }
    const extra = track.scrollWidth - innerWidth;
    work.style.setProperty('--work-h', `${innerHeight + Math.max(0, extra)}px`);
  };
  sizeWork();
  addEventListener('resize', sizeWork);
  if (document.readyState === 'complete') requestAnimationFrame(sizeWork); else addEventListener('load', sizeWork);

  const portrait = $('.portrait');
  const nav = $('.nav');
  const heroEl = $('.hero');
  const navHasFocus = () => nav.contains(document.activeElement);
  let lastY = scrollY;
  const parallax = $$('.gallery .photo');
  const onScroll = () => {
    const vh = innerHeight;
    if (portrait && !reduceMotion) {
      const r = portrait.getBoundingClientRect();
      const span = portrait.offsetHeight - vh;
      const p = span > 0 ? clamp(-r.top / (span * 0.75)) : 1;
      portrait.style.setProperty('--pp', (p * p * (3 - 2 * p)).toFixed(4));
    }
    if (!reduceMotion && !deckOn) parallax.forEach((f) => {
      const r = f.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const c = (r.top + r.height / 2 - vh / 2) / vh;
      f.style.setProperty('--py', `${(c * -6).toFixed(2)}%`);
    });
    if (words.length) {
      const r = statement.getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
      const lit = reduceMotion ? words.length : Math.round(p * words.length);
      words.forEach((w, k) => w.classList.toggle('on', k < lit));
    }
    if (metzee) {
      // 1) the orb grows in, 2) once pinned it zooms until it covers the screen and the word flies
      // past the camera, 3) the details are already halfway up the screen as the zoom lands, so the
      // page never looks finished, and a veil settles over the chrome behind them
      const r = mScene.getBoundingClientRect();
      const p = clamp(1 - r.top / vh);
      const s = -r.top;
      const z = reduceMotion ? 0 : clamp((s - vh * 0.04) / (vh * 0.76));
      const ez = z * z * (3 - 2 * z);
      const base = 0.55 + 0.45 * p;
      const cover = Math.hypot(innerWidth, vh) / Math.max(1, mOrb.offsetWidth) * 1.04;
      metzee.style.setProperty('--orb', (base * Math.pow(Math.max(1, cover / base), ez)).toFixed(4));
      metzee.style.setProperty('--word', ((1.35 - 0.35 * p) * Math.pow(7, ez)).toFixed(4));
      metzee.style.setProperty('--word-o', (1 - clamp((z - 0.3) / 0.5)).toFixed(3));
      metzee.style.setProperty('--word-b', `${(clamp((z - 0.2) / 0.6) * 14).toFixed(1)}px`);
      metzee.style.setProperty('--veil', (0.66 * clamp((s - vh * 0.45) / (vh * 0.65))).toFixed(3));
      metzee.classList.toggle('is-zoom', z > 0.02);
    }
    if (ventureWord && !reduceMotion) {
      const r = ventureWord.getBoundingClientRect();
      ventureWord.style.setProperty('--fill', clamp((vh - r.top) / (vh * 0.8)).toFixed(3));
    }
    if (nav) {
      const y = scrollY;
      const solid = y > heroEl.offsetHeight - 80;
      nav.classList.toggle('is-solid', solid);
      nav.classList.toggle('is-hidden', solid && y > lastY + 2 && !navHasFocus());
      if (y < lastY - 2 || !solid) nav.classList.remove('is-hidden');
      lastY = y;
    }
    if (desktop.matches && work) {
      const r = work.getBoundingClientRect();
      const span = work.offsetHeight - vh;
      const p = span > 0 ? clamp(-r.top / span) : 0;
      const extra = Math.max(0, track.scrollWidth - innerWidth);
      track.style.transform = `translate3d(${(-p * extra).toFixed(1)}px,0,0)`;
      cur.textContent = Math.min(cards.length, 1 + Math.floor(p * cards.length * 0.999));
    }
  };
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  /* ───────────── Reveal on scroll ───────────── */
  const revealTargets = $$('.gallery__head, .gallery__item, .about .label, .facts__item, .metzee__body > *, .metzee__card, .venture__body > *, .work__head, .exp .label, .exp__row, .kit, .contact__body > *');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' });
  revealTargets.forEach((el, k) => {
    el.classList.add('rv');
    el.style.transitionDelay = `${(k % 3) * 80}ms`;
    io.observe(el);
  });

  /* ───────────── Work cards deal in as they come into view ───────────── */
  if (!reduceMotion && cards.length) {
    const dealIO = new IntersectionObserver((entries) => {
      let n = 0;
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--deal-d', `${n++ * 120}ms`);
        e.target.classList.add('dealt');
        dealIO.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    cards.forEach((c) => { c.classList.add('deal'); dealIO.observe(c); });
  }

  /* ───────────── Toolkit: each group's chips pop in when it scrolls into view ───────────── */
  const kitIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); kitIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -15% 0px' });
  $$('.kit__group').forEach((g) => kitIO.observe(g));

  /* ───────────── Toolkit sphere: the tools orbit in 3D, follow the cursor, spin when dragged ───────────── */
  const toolsEl = $('[data-tools]');
  const kitGroups = $$('.kit__group');
  if (toolsEl && kitGroups.length && !reduceMotion) {
    const kitBox = toolsEl.closest('.kit');
    const stage = $('.tools__stage', toolsEl);
    const globe = $('[data-tools-globe]', toolsEl);
    const legend = $('[data-tools-legend]', toolsEl);
    const tags = [];
    kitGroups.forEach((g, gi) => {
      const name = $('.kit__name', g)?.childNodes[1]?.textContent?.trim() || `Group ${gi + 1}`;
      const items = $$('.kit__list li', g).map((li) => li.textContent.trim());
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tools__btn';
      b.style.setProperty('--c', `var(--g${gi % 5})`);
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = `<i></i><span></span><span>${items.length}</span>`;
      b.children[1].textContent = name;
      b.dataset.g = gi;
      legend.append(b);
      items.forEach((t) => {
        const el = document.createElement('span');
        el.className = 'tool';
        el.textContent = t;
        el.dataset.g = gi;
        el.style.setProperty('--c', `var(--g${gi % 5})`);
        globe.append(el);
        tags.push({ el, g: gi });
      });
    });
    // Spread the tags evenly over a sphere (Fibonacci lattice), shuffled so groups mix
    const n = tags.length;
    const order = tags.map((_, k) => (k * 7) % n);
    tags.forEach((t, k) => {
      const i = order[k] + 0.5;
      const phi = Math.acos(1 - (2 * i) / n);
      const th = Math.PI * (1 + Math.sqrt(5)) * i;
      t.p = [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
    });
    $('[data-tools-total]', toolsEl).textContent = n;
    toolsEl.hidden = false;
    kitBox.classList.add('tools-on');

    let ax = -0.35, ay = 0, vx = 0, vy = 0.0035, tvx = 0, tvy = 0.0035;
    let grow = 0, live = false, raf2 = 0, drag = null, pick = -1;
    const rsize = () => stage.clientWidth * 0.39;
    let R = rsize();
    addEventListener('resize', () => { R = rsize(); });

    const draw = () => {
      if (grow < 1) grow = Math.min(1, grow + 0.018);
      const eg = 1 - Math.pow(1 - grow, 3);
      if (!drag) { vx += (tvx - vx) * 0.05; vy += (tvy - vy) * 0.05; }
      ax = Math.max(-1.1, Math.min(1.1, ax + vx)); ay += vy;
      const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
      const r = R * eg;
      for (const t of tags) {
        const [x0, y0, z0] = t.p;
        const x1 = x0 * cy + z0 * sy, z1 = -x0 * sy + z0 * cy;
        const y2 = y0 * cx - z1 * sx, z2 = y0 * sx + z1 * cx;
        const depth = (z2 + 1) / 2;                 // 0 = back, 1 = front
        const s = 0.55 + 0.6 * depth;
        t.el.style.transform = `translate(-50%, -50%) translate3d(${(x1 * r).toFixed(1)}px, ${(y2 * r).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
        t.el.style.opacity = (0.18 + 0.82 * depth * eg).toFixed(3);
        t.el.style.zIndex = Math.round(depth * 100);
        t.el.style.filter = depth < 0.35 ? `blur(${((0.35 - depth) * 6).toFixed(1)}px)` : '';
      }
      stage.style.setProperty('--tools-r', eg.toFixed(3));
      stage.style.setProperty('--tools-spin', `${(ay * 57.3).toFixed(1)}deg`);
      raf2 = live ? requestAnimationFrame(draw) : 0;
    };
    new IntersectionObserver(([e]) => {
      live = e.isIntersecting;
      if (live && !raf2) raf2 = requestAnimationFrame(draw);
    }, { threshold: 0.15 }).observe(stage);

    // The cursor steers the spin; leaving lets it drift back to a slow idle turn
    stage.addEventListener('pointermove', (e) => {
      if (drag) {
        vy = (e.clientX - drag.x) * 0.006; vx = -(e.clientY - drag.y) * 0.006;
        ay += vy; ax += vx; drag.x = e.clientX; drag.y = e.clientY;
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const b = stage.getBoundingClientRect();
      tvy = ((e.clientX - b.left) / b.width - 0.5) * 0.03;
      tvx = -((e.clientY - b.top) / b.height - 0.5) * 0.02;
    });
    stage.addEventListener('pointerleave', () => { tvx = 0; tvy = 0.0035; });
    stage.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY };
      stage.classList.add('is-drag');
    });
    const endDrag = () => {
      if (!drag) return;
      drag = null; stage.classList.remove('is-drag');
      tvx = 0; tvy = Math.sign(vy || 1) * 0.0035;     // keep the flick's momentum, then ease back
    };
    addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // Legend: light up one group's tools and dim the rest
    const setPick = (g) => {
      pick = g;
      toolsEl.classList.toggle('has-pick', g >= 0);
      tags.forEach((t) => t.el.classList.toggle('is-on', t.g === g));
      $$('.tools__btn', legend).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.g === g)));
      if (g >= 0) { vy += 0.08; }                      // a quick spin to show them off
    };
    legend.addEventListener('click', (e) => {
      const b = e.target.closest('.tools__btn');
      if (b) setPick(+b.dataset.g === pick ? -1 : +b.dataset.g);
    });
  }

  /* ───────────── Active nav link ───────────── */
  const navLinks = $$('.nav__links a');
  const navIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) navLinks.forEach((a) => a.classList.toggle('is-active', a.hash === '#' + e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach((s) => navIO.observe(s));

  /* ───────────── Cursor + magnetic buttons ───────────── */
  if (finePointer && !reduceMotion) {
    root.classList.add('has-cursor');
    const cursor = $('.cursor');
    const label = $('.cursor__label');
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
    addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    const loop = () => {
      x += (tx - x) * 0.2; y += (ty - y) * 0.2;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('a, button, [data-cursor]');
      cursor.classList.toggle('is-link', !!t);
      const text = t && t.dataset.cursor;
      cursor.classList.toggle('is-label', !!text);
      if (text) label.textContent = text;
    });
    document.addEventListener('pointerleave', () => cursor.classList.remove('is-link', 'is-label'));

    $$('[data-magnetic]').forEach((el) => {
      el.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)';
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${dx * 0.28}px, ${dy * 0.28}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ───────────── Theme ───────────── */
  const toggleTheme = () => {
    const current = root.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    const next = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  };
  $$('[data-theme-toggle]').forEach((b) => b.addEventListener('click', toggleTheme));

  /* ───────────── Copy email ───────────── */
  const copyEmail = async (btn) => {
    const value = btn.dataset.copy;
    const hint = $('.contact__email-hint', btn);
    try {
      await navigator.clipboard.writeText(value);
      if (hint) hint.textContent = 'Copied ✓';
    } catch (e) {
      const sel = getSelection();
      const range = document.createRange();
      range.selectNodeContents($('.contact__email-text', btn));
      sel.removeAllRanges(); sel.addRange(range);
      if (hint) hint.textContent = 'Selected, press ⌘C to copy';
    }
    if (hint) setTimeout(() => { hint.textContent = 'Click to copy'; }, 2400);
  };
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', () => copyEmail(btn)));

  /* ───────────── Footer year + local clock ───────────── */
  const year = $('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
  const clock = $('[data-clock]');
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE, timeZoneName: 'short' });
  const tickClock = () => { if (clock) clock.textContent = fmt.format(new Date()); };
  tickClock();
  setInterval(tickClock, 20000);

  /* ───────────── Command menu (⌘K / Ctrl+K) ───────────── */
  const palette = $('.palette');
  const input = $('.palette__input', palette);
  const list = $('.palette__list', palette);
  const go = (hash) => () => $(hash)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  const commands = [
    { label: 'About', hint: 'Section', run: go('#about') },
    { label: 'Metzee', hint: 'Section', run: go('#metzee') },
    ...($('[data-venture]:not([hidden])') ? [{ label: $('.venture__word').textContent, hint: 'Section', run: go('#fyolio') }] : []),
    { label: 'Selected work', hint: 'Section', run: go('#work') },
    { label: 'Gallery', hint: 'Section', run: go('#gallery') },
    { label: 'Experience', hint: 'Section', run: go('#experience') },
    { label: 'Contact', hint: 'Section', run: go('#contact') },
    { label: 'Visit metzee.com', hint: 'Link', run: () => { window.open($('.metzee__body .pill')?.href || 'https://metzee.com/', '_blank', 'noopener'); } },
    { label: 'Copy email address', hint: 'Action', run: () => copyEmail($('[data-copy]')) },
    { label: 'Switch light / dark', hint: 'Theme', run: toggleTheme },
    { label: 'Open LinkedIn', hint: 'Link', run: () => { const a = $('.socials a[href*="linkedin"]'); if (a) window.open(a.href, '_blank', 'noopener'); } },
  ];
  let filtered = commands, active = 0;
  const render = () => {
    list.innerHTML = '';
    filtered.forEach((c, k) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(k === active));
      const a = document.createElement('span'); a.textContent = c.label;
      const b = document.createElement('span'); b.className = 'mono'; b.textContent = c.hint;
      li.append(a, b);
      li.addEventListener('mousemove', () => { if (active !== k) { active = k; render(); } });
      li.addEventListener('click', () => run(k));
      list.appendChild(li);
    });
  };
  const run = (k) => { const c = filtered[k]; palette.close(); if (c) c.run(); };
  const open = () => {
    if (palette.open) return;
    input.value = ''; filtered = commands; active = 0; render();
    palette.showModal(); input.focus();
  };
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase().trim();
    filtered = commands.filter((c) => (c.label + ' ' + c.hint).toLowerCase().includes(q));
    active = 0; render();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(filtered.length - 1, active + 1); render(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); render(); }
    if (e.key === 'Enter') { e.preventDefault(); run(active); }
  });
  palette.addEventListener('click', (e) => { if (e.target === palette) palette.close(); });
  $$('[data-open-palette]').forEach((b) => b.addEventListener('click', open));
  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.open ? palette.close() : open(); }
  });
})();
