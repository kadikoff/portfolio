/* Финал: поле фигур-конфетти (canvas 2D).
   Каждая фигура держится пружиной за своё место; курсор расталкивает и крутит их,
   потом они возвращаются. На телефоне «курсор» гуляет сам, фигур меньше. */
(function () {
  const canvas = document.getElementById('ctaGl');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const sec = document.getElementById('cta');

  /* Палитра: много серо-голубых, немного тёмных, редкие яркие акценты */
  const PALETTE = [
    ['#c5d1de', 30], ['#d6dfe9', 22], ['#7d8c9c', 16], ['#25262e', 18],
    ['#ff3b3b', 3], ['#2733ff', 3], ['#b23bff', 3], ['#29f06a', 3], ['#d9ff1c', 3]
  ];
  const TOTAL = PALETTE.reduce((s, p) => s + p[1], 0);
  const pickColor = () => {
    let r = Math.random() * TOTAL;
    for (const [c, w] of PALETTE) { if ((r -= w) < 0) return c; }
    return PALETTE[0][0];
  };

  /* Фигуры рисуются в единичном размере (≈ от -1 до 1) */
  const poly = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };
  const ngon = (n, r = 1, rot = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [Math.cos(rot + i * 2 * Math.PI / n) * r, Math.sin(rot + i * 2 * Math.PI / n) * r]);
  const SHAPES = [
    () => { ctx.beginPath(); ctx.arc(0, 0, 0.9, 0, Math.PI * 2); ctx.fill(); },                                   // круг
    () => { ctx.beginPath(); ctx.arc(0, 0, 0.9, 0, Math.PI * 2); ctx.arc(0, 0, 0.45, 0, Math.PI * 2, true); ctx.fill(); }, // кольцо
    () => poly(ngon(5, 0.95)),                                                                                    // пятиугольник
    () => poly(ngon(3, 1)),                                                                                       // треугольник
    () => poly([[-1, -0.8], [0, -0.15], [1, -0.8], [1, 0.8], [0, 0.15], [-1, 0.8]]),                              // бантик
    () => poly([[-0.75, -1], [0.75, -1], [0.1, 0], [0.75, 1], [-0.75, 1], [-0.1, 0]]),                            // песочные часы
    () => { ctx.beginPath(); ctx.ellipse(0, 0, 1, 0.45, 0, 0, Math.PI * 2); ctx.fill(); },                         // овал
    () => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-1, -0.28, 2, 0.56, 0.1) : ctx.rect(-1, -0.28, 2, 0.56); ctx.fill(); }, // палочка
    () => poly([[0, -1], [0.9, -0.05], [0.35, -0.05], [0.35, 0.9], [-0.35, 0.9], [-0.35, -0.05], [-0.9, -0.05]]),  // стрелка
    () => poly([[-0.8, -0.9], [-0.25, -0.9], [-0.25, 0.35], [0.8, 0.35], [0.8, 0.9], [-0.8, 0.9]]),                // уголок
    () => poly([[-1, -0.2], [-0.2, -0.2], [-0.2, -1], [0.2, -1], [0.2, -0.2], [1, -0.2], [1, 0.2], [0.2, 0.2], [0.2, 1], [-0.2, 1], [-0.2, 0.2], [-1, 0.2]]), // плюс
    () => { ctx.beginPath(); ctx.arc(0, -0.2, 0.75, Math.PI, 0); ctx.lineTo(0.75, 0.85); ctx.lineTo(-0.75, 0.85); ctx.closePath(); ctx.fill(); } // арка
  ];

  let W = 0, H = 0, dpr = 1, items = [];
  const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, px: -9999, py: -9999, active: false };

  function build() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const mobile = W < 820;
    const size = mobile ? 15 : Math.max(16, Math.min(24, W / 75));
    const step = size * 2.6;
    items = [];
    // Поле начинается чуть выше середины и густеет книзу
    const top = H * (mobile ? 0.52 : 0.48);
    for (let y = top; y < H + step; y += step * 0.86) {
      const depth = (y - top) / (H - top);                          // 0 сверху, 1 внизу
      for (let x = -step * 0.5; x < W + step; x += step) {
        if (Math.random() > 0.35 + depth * 0.65) continue;          // сверху реже
        const hx = x + (Math.random() - 0.5) * step * 0.9;
        const hy = y + (Math.random() - 0.5) * step * 0.9;
        items.push({
          hx, hy, x: hx, y: hy + H * 0.4, vx: 0, vy: 0,              // стартуют ниже и «всплывают»
          a: Math.random() * Math.PI * 2, va: 0, ha: 0,
          s: size * (0.65 + Math.random() * 0.55),
          sx: Math.random() < 0.5 ? 1 : 1.25,
          c: pickColor(), f: SHAPES[(Math.random() * SHAPES.length) | 0],
          ph: Math.random() * Math.PI * 2
        });
        items[items.length - 1].ha = items[items.length - 1].a;
      }
    }
  }

  /* Курсор в координатах холста */
  window.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.active = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.active = false; });

  let visible = false;
  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; }), { threshold: 0.05 }).observe(sec);

  let resizeT;
  window.addEventListener('sr:resize', () => { clearTimeout(resizeT); resizeT = setTimeout(build, 150); });
  build();

  const R = () => (W < 820 ? 110 : 160);                             // радиус влияния курсора

  SR.loop.add((t, dt) => {
    if (!visible || SR.paused) return;

    // На тач-устройствах «курсор» гуляет по полю сам
    if (SR.env.touch) {
      mouse.x = W * (0.5 + 0.42 * Math.sin(t * 0.45));
      mouse.y = H * (0.75 + 0.18 * Math.sin(t * 0.8 + 1));
      mouse.active = true;
    }
    mouse.vx = mouse.px < -9000 ? 0 : mouse.x - mouse.px;
    mouse.vy = mouse.py < -9000 ? 0 : mouse.y - mouse.py;
    mouse.px = mouse.x; mouse.py = mouse.y;

    const k = Math.min(2, dt * 60);                                  // нормировка на 60 fps
    const rad = R(), rad2 = rad * rad;
    const speed = Math.min(60, Math.hypot(mouse.vx, mouse.vy));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      // Пружина к своему месту + лёгкое покачивание
      const hy = p.hy + Math.sin(t * 0.9 + p.ph) * 2.5;
      p.vx += (p.hx - p.x) * 0.012 * k;
      p.vy += (hy - p.y) * 0.012 * k;
      p.va += (p.ha - p.a) * 0.01 * k;

      // Отталкивание от курсора: сильнее, когда мышь движется быстро
      if (mouse.active) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < rad2) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / rad);
          const push = f * f * (1.6 + speed * 0.09) * k;
          p.vx += (dx / d) * push + mouse.vx * f * 0.06 * k;
          p.vy += (dy / d) * push + mouse.vy * f * 0.06 * k;
          // закручиваем по направлению движения курсора
          p.va += ((dx * mouse.vy - dy * mouse.vx) / (d * 60 + 1)) * f * 0.12 * k;
        }
      }

      const damp = Math.pow(0.9, k);
      p.vx *= damp; p.vy *= damp; p.va *= Math.pow(0.92, k);
      p.x += p.vx * k; p.y += p.vy * k; p.a += p.va * k;

      if (p.y - p.s > H || p.x + p.s < 0 || p.x - p.s > W) continue;
      // поворот и перенос в единичных координатах фигуры
      const c = Math.cos(p.a), s = Math.sin(p.a);
      ctx.setTransform(
        dpr * p.s * p.sx * c, dpr * p.s * p.sx * s,
        -dpr * p.s * s, dpr * p.s * c,
        dpr * p.x, dpr * p.y
      );
      ctx.fillStyle = p.c;
      p.f();
    }
  });
})();
