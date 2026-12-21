/* Секции: шапка, меню, трубка, шоурил, проекты, услуги, часы. */
(function () {
  const { clamp, lerp, ease, easeInOut } = SR.util;
  const D = SR.data;
  const $ = s => document.querySelector(s);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- Шапка ---------- */
  SR.header = function () {
    const h = $('#header');
    const logo = h.querySelector('.logo');
    const darks = [$('#heroPanel'), $('#ctaPanel')].filter(Boolean);
    SR.loop.add(() => {
      // логотип белеет, когда под ним тёмная панель
      const lx = logo.getBoundingClientRect().left + 20;
      const onDark = darks.some(el => { const r = el.getBoundingClientRect(); return r.top < 48 && r.bottom > 48 && r.left < lx; });
      h.classList.toggle('on-dark', onDark);
    });
  };

  /* ---------- Меню ---------- */
  SR.menu = function () {
    const btn = $('#burger');
    const toggle = open => {
      document.body.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', open);
    };
    btn.addEventListener('click', e => { e.stopPropagation(); toggle(!document.body.classList.contains('menu-open')); });
    $('#menu').addEventListener('click', e => { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
    document.addEventListener('click', e => {
      if (document.body.classList.contains('menu-open') && !e.target.closest('#menu')) toggle(false);
    });

    // кнопка-волна: пауза/запуск 3D и анимаций
    const mb = $('#motionBtn');
    mb.addEventListener('click', () => {
      SR.paused = !SR.paused;
      document.body.classList.toggle('is-paused', SR.paused);
      mb.setAttribute('aria-label', SR.paused ? 'Включить анимацию' : 'Пауза анимации');
    });
  };

  /* ---------- Синяя трубка: рисуется по скроллу ---------- */
  SR.tube = function () {
    /* Путь снят с lusion.co: трубка входит слева над заголовком, дугой проходит
       сквозь вторую строку, падает вертикально за карточку, выныривает под ней,
       обвивает карточку кольцом слева, по верху уходит вправо за кнопку,
       делает волну и стекает по правому краю в шоурил. */
    const sec = $('#about'), svg = $('#tube');
    const shade = $('#tubeShade'), body = $('#tubePath'), hi = $('#tubeHi');
    const title = sec.querySelector('.intro__title'), line2 = title.querySelectorAll('.line')[1] || title;
    const media = $('#reelAnchor'), pill = sec.querySelector('.intro__text .pill');
    let len = 1, keys = [], cur = 0;

    // Catmull-Rom → кубические Безье: плавная кривая через все точки
    function smoothPath(pts) {
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
      }
      return d;
    }

    function build() {
      const S = sec.getBoundingClientRect();
      const rel = el => { const r = el.getBoundingClientRect(); return { l: r.left - S.left, t: r.top - S.top, w: r.width, h: r.height, r: r.right - S.left, b: r.bottom - S.top }; };
      const W = S.width, H = S.height, vh = SR.env.vh;
      const T = rel(title), L2 = rel(line2), M = rel(media), P = rel(pill);
      const mob = W < 820;
      const pts = mob ? [
        [-0.1 * W, T.t - 0.1 * vh],
        [M.l + 0.55 * M.w, L2.t + L2.h * 0.4],
        [M.l + 0.62 * M.w, M.t + 0.45 * M.h],
        [M.l + 0.25 * M.w, M.b + 0.08 * M.h],
        [M.l - 0.04 * W, M.t + 0.4 * M.h],
        [M.l + 0.5 * M.w, M.t - 0.1 * M.h],
        [1.06 * W, M.b + 0.6 * M.h],
        [0.92 * W, H + 0.4 * vh]
      ] : [
        [-0.06 * W, T.t + 0.05 * T.h],                // вход слева
        [M.l + 0.42 * M.w, L2.t + 0.55 * L2.h],        // сквозь вторую строку заголовка
        [M.l + 0.6 * M.w, M.t - 0.06 * M.h],           // вертикально вниз…
        [M.l + 0.55 * M.w, M.t + 0.6 * M.h],           // …за карточку
        [M.l + 0.22 * M.w, M.b + 0.06 * M.h],          // выныривает под ней
        [M.l - 0.055 * M.w, M.t + 0.45 * M.h],         // кольцо слева
        [M.l + 0.5 * M.w, M.t - 0.12 * M.h],           // по верху карточки
        [P.l + 0.45 * P.w, P.t + 0.5 * P.h],           // за кнопкой
        [0.72 * W, M.b - 0.12 * M.h],                  // впадина
        [0.85 * W, M.t + 0.62 * M.h],                  // гребень
        [0.95 * W, M.b + 0.5 * M.h],
        [1.04 * W, H + 0.55 * vh]                      // стекает в шоурил
      ];
      const ext = H + vh;
      svg.setAttribute('viewBox', `0 0 ${W} ${ext}`);
      svg.style.height = ext + 'px';
      const d = smoothPath(pts);
      const sw = clamp(W * 0.019, 14, 34);                 // толщина как у Lusion ≈ 1.9% ширины
      [shade, body, hi].forEach(p => p.setAttribute('d', d));
      shade.style.strokeWidth = sw + 'px';
      body.style.strokeWidth = (sw * 0.82) + 'px';
      hi.style.strokeWidth = (sw * 0.2) + 'px';
      hi.style.transform = `translate(${-sw * 0.16}px, ${-sw * 0.2}px)`;
      $('#tubeGrad').setAttribute('x2', W); $('#tubeGrad').setAttribute('y2', ext);
      len = body.getTotalLength();
      [shade, body, hi].forEach(p => (p.style.strokeDasharray = `${len} ${len + 10}`));
      // «ключ скролла» для каждой точки пути: растёт вместе с y, а там где трубка
      // идёт вверх (кольцо), продолжает медленно расти по длине — так кольцо
      // рисуется постепенно, а не одним рывком
      keys = [];
      let k = -1e9, prev = 0;
      for (let l = 0; l <= len; l += 8) {
        const pt = body.getPointAtLength(l);
        k = Math.max(k + (l - prev) * 0.35, pt.y);
        prev = l;
        keys.push([k, l]);
      }
    }
    build();
    window.addEventListener('sr:resize', () => setTimeout(build, 50));
    window.addEventListener('load', build);
    if (document.fonts) document.fonts.ready.then(build);

    SR.loop.add(() => {
      const r = sec.getBoundingClientRect(), vh = SR.env.vh;
      if (r.bottom < -vh * 1.2 || r.top > vh * 1.5) return;
      // голова трубки держится примерно на 62% высоты экрана
      const target = vh * 0.62 - r.top;
      let L = 0;
      for (let i = 0; i < keys.length; i++) { if (keys[i][0] <= target) L = keys[i][1]; else break; }
      cur = lerp(cur, L, 0.12);
      const off = Math.max(len - cur, 0);
      shade.style.strokeDashoffset = off; body.style.strokeDashoffset = off; hi.style.strokeDashoffset = off;
      svg.style.visibility = cur < 2 ? 'hidden' : 'visible';
    });
  };

  /* ---------- Шоурил: карточка летит из манифеста в огромную рамку, внутри — монтаж сайтов ---------- */
  SR.reel = function () {
    const card = $('#reelCard'), slidesBox = $('#reelSlides'), tint = $('#reelTint');
    const anchor = $('#reelAnchor'), frame = $('#reelFrame'), sec = $('#reel');
    const R = D.reel, N = R.length;                       // только сайты без reel: false (content.js)
    const env = SR.env, lite = env.touch || env.vw < 900, red = env.reduced;

    /* Монтаж. Прогресс шоурила f = 0…N, на каждый сайт отрезок 1.
       Сайт «живёт» от начала входящей склейки до конца исходящей: u = 0…1.
       Камера сайта: страница проезжает сверху вниз (s), камера медленно наезжает (z)
       и чуть меняет ракурс (tx, ty — наклон в перспективе), px — сдвиг вбок.
       У каждого сайта свой ход камеры, склейки чередуются: шторка, наезд со вспышкой, полосы. */
    const TW = 0.28;                                      // длина склейки в долях отрезка
    const CAMS = [
      { z: [1.04, 1.12], tx: [0.00, 0.04], ty: [-0.14, 0.06], px: [-0.006, 0.006] },
      { z: [1.13, 1.05], tx: [0.12, -0.06], ty: [0.03, -0.02], px: [0.008, -0.004] },
      { z: [1.05, 1.14], tx: [-0.10, 0.06], ty: [0.08, -0.06], px: [-0.002, 0.008] },
      { z: [1.05, 1.12], tx: [0.06, -0.03], ty: [-0.10, 0.07], px: [-0.008, 0.002] }
    ];
    const CUTS = [0, 1, 2];                               // 0 — шторка по диагонали, 1 — наезд с размытием и вспышкой, 2 — полосы
    const cutOf = i => (red ? 3 : CUTS[i % CUTS.length]); // 3 — простое растворение (уменьшить движение)
    const kz = lite ? 0.7 : 1, kt = lite ? 0.5 : 1;       // на телефоне камера спокойнее
    const cam = (k, u, now) => {
      const c = CAMS[k % CAMS.length], e = easeInOut(u);
      const s = 0.015 + 0.8 * (u * 0.6 + smooth(0, 1, u) * 0.4);       // страница едет почти ровно, с мягким стартом
      if (red) return { s, z: 1, tx: 0, ty: 0, px: 0 };
      const br = lite ? 0 : Math.sin(now * 0.00045 + k * 1.7);       // едва заметное «дыхание» камеры (от прокрутки не зависит)
      return {
        s,
        z: 1 + (lerp(c.z[0], c.z[1], e) - 1) * kz,
        tx: (lerp(c.tx[0], c.tx[1], e) + br * 0.006) * kt,
        ty: (lerp(c.ty[0], c.ty[1], e) + br * 0.004) * kt,
        px: lerp(c.px[0], c.px[1], e) * kz
      };
    };

    // без WebGL — те же сайты обычными слоями
    slidesBox.innerHTML = R.map(w =>
      `<div class="reel-card__slide" style="background-image:url('${w.long}')"></div>`).join('');
    const slides = Array.from(slidesBox.children);

    /* Подпись: тип проекта и название. Название разбито на буквы под маской —
       при смене старое уезжает вверх, новое поднимается снизу волной букв. */
    const label = $('#reelLabel'), cap = $('#reelCap'), capTxt = $('#reelCapTxt');
    const capTitle = $('#reelCapTitle'), capTags = $('#reelCapTags'), capN = $('#reelCapN'), bar = $('#reelBar');
    bar.innerHTML = R.map(() => '<i><b></b></i>').join('');
    const bars = Array.from(bar.querySelectorAll('b'));
    let capI = -1, swapT = 0;
    const pad = n => String(n).padStart(2, '0');
    const fill = i => {
      capTitle.innerHTML = Array.from(R[i].title).map((ch, k) =>
        `<span class="reel__ch" style="--d:${k}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
      capTags.textContent = R[i].kind;
      capN.textContent = pad(i + 1) + ' / ' + pad(N);
      if (SR.optical.run) SR.optical.run();
    };
    const setCap = i => {
      if (i === capI) return;
      const first = capI < 0; capI = i;
      clearTimeout(swapT);
      if (first) { fill(i); return; }
      cap.classList.remove('is-pre');
      cap.classList.add('is-out');                       // старое уходит вверх под маску
      swapT = setTimeout(() => {
        fill(capI);
        cap.classList.add('is-pre');                      // новое мгновенно встаёт под маску снизу…
        cap.classList.remove('is-out');
        void cap.offsetWidth;
        cap.classList.remove('is-pre');                   // …и поднимается
      }, red ? 120 : 380);
    };
    setCap(0);

    const go = () => SR.smooth.to($('#works'));
    card.addEventListener('click', go);
    card.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });

    // запасной вариант без WebGL: камера — CSS-трансформом, склейки — clip-path
    const camCss = c => `perspective(1500px) rotateX(${(-c.ty * 38).toFixed(2)}deg) rotateY(${(c.tx * 38).toFixed(2)}deg) translateX(${(-c.px * 100).toFixed(2)}%) scale(${c.z.toFixed(4)})`;
    let shownSl = [];
    const cssSlides = (st, c1, c2) => {
      const on = st.t > 0 ? [st.i, st.j] : [st.i];
      shownSl.forEach(k => { if (!on.includes(k)) { const s = slides[k].style; s.opacity = 0; s.clipPath = ''; s.filter = ''; } });
      shownSl = on;
      const A = slides[st.i].style, t = st.t;
      A.opacity = 1; A.zIndex = 1; A.clipPath = ''; A.filter = '';
      A.backgroundPositionY = (c1.s * 100).toFixed(2) + '%';
      let tA = camCss(c1);
      if (t > 0) {
        const B = slides[st.j].style;
        B.zIndex = 2; B.opacity = 1; B.filter = ''; B.clipPath = '';
        B.backgroundPositionY = (c2.s * 100).toFixed(2) + '%';
        let tB = camCss(c2);
        if (st.cut === 0) {
          const x = lerp(116, -16, t);
          B.clipPath = `polygon(${x + 11}% 0, 100% 0, 100% 100%, ${x - 11}% 100%)`;
          tA = `translateX(${(-t * 8).toFixed(2)}%) ` + tA; tB = `translateX(${((1 - t) * 18).toFixed(2)}%) ` + tB;
        } else if (st.cut === 1) {
          const k = t < 0.5 ? t * 2 : (1 - t) * 2, f = Math.exp(-Math.pow((t - 0.5) / 0.1, 2));
          if (t < 0.5) { B.opacity = 0; tA = tA + ` scale(${(1 + 0.5 * k * k).toFixed(3)})`; A.filter = `brightness(${(1 + f * 2).toFixed(2)})`; }
          else { tB = tB + ` scale(${(1 + 0.35 * k * k).toFixed(3)})`; B.filter = `brightness(${(1 + f * 2).toFixed(2)})`; }
        } else if (st.cut === 2) {
          B.clipPath = `inset(${((1 - t) * 100).toFixed(2)}% 0 0 0)`;
          tA = `translateY(${(-t * 12).toFixed(2)}%) ` + tA; tB = `translateY(${((1 - t) * 16).toFixed(2)}%) ` + tB;
        } else B.opacity = smooth(0, 1, t).toFixed(3);
        B.transform = tB;
      }
      A.transform = tA;
    };

    let p = 0, q = 0, shown = true;
    SR.loop.add(now => {
      const vh = env.vh;
      const rs = sec.getBoundingClientRect();
      const target = clamp(1 - rs.top / vh, 0, 1);
      p = lerp(p, target, 0.14);
      // после того как карточка встала в рамку — монтаж по прогрессу q (тоже от прокрутки, поэтому назад идёт так же)
      q = lerp(q, clamp(-rs.top / Math.max(sec.offsetHeight - vh, 1), 0, 1), 0.14);
      const f = q * N, i = Math.min(N - 1, Math.floor(f)), loc = f - i;
      const cutting = i < N - 1 && loc > 1 - TW;
      const t = cutting ? smooth(0, 1, (loc - (1 - TW)) / TW) : 0;
      const j = Math.min(N - 1, i + 1);
      const uOf = k => clamp((f - k + TW) / (1 + TW), 0, 1);
      const c1 = cam(i, uOf(i), now), c2 = cam(j, uOf(j), now);
      const st = SR.reelSites = { i, j, t, cut: cutOf(i), c1, c2 };
      setCap(t > 0.5 ? j : i);
      const cur = t > 0.5 ? j : i;
      bars.forEach((b, k) => { const v = k < cur ? 1 : k > cur ? 0 : (cur === i ? clamp(loc / (1 - TW), 0, 1) : 0); b.style.transform = `scaleX(${v.toFixed(3)})`; });

      const lab = 1 - smooth(0, 0.035, q);                 // «Смотреть работы» уходит, появляется подпись сайта
      label.style.opacity = lab; slidesBox.style.setProperty('--vig', lab.toFixed(3));
      cap.style.opacity = (1 - lab) * smooth(0.9, 1, p);
      cap.classList.toggle('is-on', lab < 0.5);
      const e = easeInOut(p);
      const a = anchor.getBoundingClientRect(), b = frame.getBoundingClientRect();
      const x = lerp(a.left, b.left, e), y = lerp(a.top, b.top, e);
      const w = lerp(a.width, b.width, e), h = lerp(a.height, b.height, e);

      frame.style.setProperty('--w', b.width + 'px');

      const vis = y < vh && y + h > 0;
      if (vis !== shown) { card.style.visibility = vis ? 'visible' : 'hidden'; shown = vis; }
      if (!vis) return;

      const bend = Math.sin(e * Math.PI);
      const tintV = 1 - smooth(0.35, 0.95, p);
      // для WebGL: прямоугольники «откуда» и «куда» + прогресс; углы плоскости
      // летят с задержкой (первым правый верхний), поэтому края изгибаются
      SR.reelFx = { bend, tint: tintV, p, a, b, dark: 0.8 + 0.2 * Math.max(tintV, 1 - lab) };
      const s0 = card.style;
      s0.left = x + 'px'; s0.top = y + 'px'; s0.width = w + 'px'; s0.height = h + 'px';
      s0.setProperty('--w', w + 'px');
      if (card.classList.contains('is-gl')) { s0.transform = ''; s0.borderRadius = ''; return; }   // гнёт и монтирует WebGL
      // без WebGL — CSS-изгиб и тот же монтаж слоями
      cssSlides(st, c1, c2);
      const rad = 20;
      s0.transform = `perspective(1600px) rotateY(${(-bend * 6).toFixed(2)}deg) rotateX(${(bend * 3).toFixed(2)}deg)`;
      s0.borderRadius = `${rad}px ${rad + bend * 70}px ${rad}px ${rad}px / ${rad}px ${rad + bend * 160}px ${rad}px ${rad}px`;
      tint.style.opacity = tintV;
      slidesBox.style.filter = `grayscale(${tintV.toFixed(3)})`;
    });
  };

  /* ---------- Проекты ---------- */
  SR.works = function () {
    const grid = $('#worksGrid');
    grid.innerHTML = D.works.map(w => `
      <a class="work" href="${w.url}" target="_blank" rel="noopener">
        <div class="work__media" style="--tone:${w.tone}">
          <div class="work__img" style="background-image:url('${w.cover}')"></div>
        </div>
        <p class="work__tags caps">${[w.kind].concat(w.tags).join(' • ')}</p>
        <h3 class="work__title"><span class="work__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 12h21M13.5 3.5 22 12l-8.5 8.5"/></svg></span><span data-roll>${w.title}</span></h3>
      </a>`).join('');

    // Название — «барабаны», замерено на lusion.co: каждая буква прокручивается вниз
    // через свои копии и плавно тормозит; средние буквы встают первыми, крайние — позже.
    // В букве две одинаковые копии друг под другом, поэтому сдвиг на дробную часть даёт бесшовную прокрутку.
    SR.roll(grid);
    const easeIO = t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
    const spin = (title, turns, dur) => {
      const chars = Array.from(title.querySelectorAll('.roll__c'));
      const spans = chars.map(c => Array.from(c.children));
      const mid = (chars.length - 1) / 2 || 1;
      const id = (title._spin = (title._spin || 0) + 1);
      const t0 = performance.now();
      const frame = now => {
        if (title._spin !== id) return;
        let busy = false;
        chars.forEach((c, i) => {
          const delay = (Math.abs(i - mid) / mid) * 90;               // от центра к краям
          const p = clamp((now - t0 - delay) / dur, 0, 1);
          if (p < 1) busy = true;
          const v = turns * (1 - easeIO(p));                           // сколько «копий» ещё прокрутить
          const y = -(v % 1) * 100;
          spans[i].forEach(s => (s.style.transform = y ? `translateY(${y.toFixed(2)}%)` : ''));
        });
        if (busy) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    };
    grid.querySelectorAll('.work').forEach(card => {
      const title = card.querySelector('.work__title [data-roll]');
      const cs = Array.from(title.querySelectorAll('.roll__c'));         // наведение — сдвиг вправо (CSS), правые буквы раньше
      cs.forEach((c, i) => c.style.setProperty('--dx', (((cs.length - 1 - i) / Math.max(cs.length - 1, 1)) * 0.04).toFixed(3) + 's'));
      card._spinIn = () => spin(title, 16, 1000);                           // появление — длинный, как у lusion
    });
    // Теги: перебор случайных символов, настоящий текст проявляется слева направо
    const tags = Array.from(grid.querySelectorAll('.work__tags'));
    tags.forEach(t => { t.dataset.text = t.textContent; t.textContent = ''; });
    const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ0123456789#$%&@*^_/[]';
    // каждая буква появляется слева направо и сначала несколько раз перебирает случайные символы, потом встаёт на место
    const scramble = el => {
      const fin = el.dataset.text, n = fin.length, t0 = performance.now();
      const STAG = 22, HOLD = 420, TICK = 55;                            // шаг между буквами, сколько буква перебирает, смена символа (мс)
      const id = (el._scr = (el._scr || 0) + 1);
      const rnd = Array.from(fin, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]);
      let lastTick = -1;
      const step = now => {
        if (el._scr !== id) return;
        const t = now - t0, tick = Math.floor(t / TICK);
        if (tick !== lastTick) {                                          // новые случайные символы — не каждый кадр, чтобы перебор было видно
          lastTick = tick;
          for (let i = 0; i < n; i++) rnd[i] = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        let out = '';
        for (let i = 0; i < n; i++) {
          const ti = t - i * STAG;
          if (ti < 0) break;                                              // ещё не появилась
          out += ti >= HOLD || /[\s•]/.test(fin[i]) ? fin[i] : rnd[i];
        }
        el.textContent = out;
        if (t < (n - 1) * STAG + HOLD) requestAnimationFrame(step); else el.textContent = fin;
      };
      requestAnimationFrame(step);
    };
    const hide = el => { el._scr = (el._scr || 0) + 1; el.textContent = ''; };

    const cards = Array.from(grid.querySelectorAll('.work'));
    const items = cards.map(c => c.querySelector('.work__media'));
    const state = items.map(() => ({ r: 0, a: 0, shown: false, on: false }));
    SR.loop.add((t, dt) => {
      const vh = SR.env.vh;
      const vel = clamp(SR.smooth.velocity, -60, 60);
      items.forEach((m, i) => {
        const r = m.getBoundingClientRect();
        const st = state[i];
        // подпись появляется, когда карточка въехала на четверть; снова прячется, когда ушла вниз за экран
        if (!st.on && r.top < vh * 0.85) { st.on = true; cards[i].classList.add('is-in'); scramble(tags[i]); cards[i]._spinIn(); }
        else if (st.on && r.top > vh) { st.on = false; cards[i].classList.remove('is-in'); hide(tags[i]); }
        if (r.bottom < -100 || r.top > vh + 100) return;
        if (m.classList.contains('is-gl')) { if (m.style.transform) m.style.transform = ''; return; }   // гнёт WebGL
        // запасной вариант без WebGL: то же появление по времени, изгиб — наклоном
        if (r.top > vh + 40) { st.shown = false; st.a = 0; } else if (r.top < vh) st.shown = true;
        if (st.shown) st.a += (1 - st.a) * (1 - Math.pow(1 - 0.055, Math.min(3, dt * 60)));
        st.r = SR.env.touch ? 0 : lerp(st.r, -vel * 0.08, 0.12);   // на телефоне без покачивания — картинка идёт ровно с пальцем
        m.style.transform = `perspective(1400px) rotateX(${st.r.toFixed(2)}deg) scale(${(0.79 + 0.21 * st.a).toFixed(4)})`;
      });
    });
  };

  /* ---------- Услуги + плавающее превью + этапы ---------- */
  SR.services = function () {
    const list = $('#servicesList');
    list.innerHTML = D.services.map((s, i) => `
      <li class="service" data-i="${i}" data-reveal>
        <span class="service__n caps">${String(i + 1).padStart(2, '0')}</span>
        <h3 class="service__title"><span data-roll>${s.title}</span></h3>
        <p class="service__text">${s.text}</p>
        <span class="service__stack caps">${s.stack}</span>
        <span class="service__arrow"><svg class="arr arr--r" viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12h21M13.5 3.5 22 12l-8.5 8.5"/></svg></span>
      </li>`).join('');

    $('#processGrid').innerHTML = D.process.map(p => `
      <div class="step" data-reveal>
        <span class="step__n caps">${p.n}</span>
        <h3 class="step__title">${p.title}</h3>
        <p class="step__text">${p.text}</p>
      </div>`).join('');

  };

  /* ---------- Часы ---------- */
  SR.clock = function () {
    const c = $('#clock');
    $('#year').textContent = new Date().getFullYear();
    const tick = () => (c.textContent = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }));
    tick();
    setInterval(tick, 10000);
  };
})();
