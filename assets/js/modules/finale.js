/* Финал и подвал.
   1) Контакты: ссылки с data-contact берут адрес из SR.data.contacts (content.js). Пустой адрес — ссылка-заглушка.
   2) Подвал: список проектов из SR.data.works.
   3) Финал (#cta): «жидкий свет» на тёмной панели. Фрагментный шейдер в пониженном разрешении:
      мягкое синее свечение, искажённое шумом, плывёт за курсором с инерцией. На телефоне свет гуляет сам
      и тянется к пальцу. «Уменьшить движение» — один статичный кадр. Без WebGL — CSS-пятно (.cta__glow). */
(function () {
  const D = SR.data, env = SR.env;

  /* ---------- 1. Контакты ---------- */
  const C = D.contacts || {};
  document.querySelectorAll('[data-contact]').forEach(a => {
    const v = C[a.dataset.contact];
    if (v) a.href = a.dataset.contact === 'email' && !/^mailto:/.test(v) ? 'mailto:' + v : v;
    else if (a.getAttribute('href') === '#') { a.removeAttribute('target'); a.removeAttribute('rel'); }
  });

  /* ---------- 2. Проекты в подвале ---------- */
  const fw = document.getElementById('footerWorks');
  if (fw) fw.innerHTML = D.works.map(w => `
    <a href="${w.url}" target="_blank" rel="noopener" class="footer__a footer__work">
      <span data-roll>${w.title}</span><small>${w.kind}</small>
    </a>`).join('');

  /* Крупное имя в подвале поднимается один раз, когда доезжает до экрана */
  const mark = document.querySelector('.footer__mark');
  if (mark) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { mark.classList.add('is-in'); io.disconnect(); }
    }), { threshold: 0.25 });
    io.observe(mark);
  }

  /* Имя подгоняется точно под ширину колонки (шрифт грузится позже — пересчёт после fonts.ready) */
  const word = document.querySelector('.footer__word');
  const fit = () => {
    if (!word) return;
    word.style.fontSize = '100px';
    const w = word.scrollWidth, box = word.parentElement.clientWidth;
    if (w && box) word.style.fontSize = (100 * box / w).toFixed(2) + 'px';
  };
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener('sr:resize', fit);

  /* ---------- 3. Жидкий свет ---------- */
  const panel = document.getElementById('ctaPanel');
  const canvas = document.getElementById('ctaGl');
  if (!panel || !canvas) return;

  const low = env.touch || env.low;
  const SCALE = env.low ? 0.32 : env.touch ? 0.42 : 0.5;          // свет мягкий — полное разрешение не нужно

  const NR = 6;                                                  // сколько кругов от мыши живут одновременно
  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 uRes; uniform float uTime; uniform vec2 uM; uniform float uE; uniform float uIn;
    uniform vec2 uP; uniform float uPA;                        // точная позиция курсора и её яркость
    uniform vec4 uR[${NR}];                                    // круги от мыши: x, y, время старта, сила
    // хэш без больших чисел: на mediump sin(127*x + 311*y) переполнялся — отсюда была диагональная полоса
    float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
      for (int i = 0; i < ${low ? 3 : 4}; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
      return v;
    }
    void main(){
      vec2 uv = gl_FragCoord.xy / uRes;
      float asp = uRes.x / uRes.y;
      vec2 k = vec2(asp, 1.0) / min(asp, 1.0);                 // на узком экране свет не заливает всю панель
      vec2 p = (uv - 0.5) * k;
      vec2 m = (uM - 0.5) * k;
      float t = uTime * 0.05;
      // искажённое шумом поле — «жидкость», в которой плавает свет
      vec2 q = vec2(fbm(p * 1.3 + t), fbm(p * 1.3 - t + 3.1));
      vec2 r = vec2(fbm(p * 1.5 + q * 1.8 + vec2(1.7, 9.2) + t * 1.3), fbm(p * 1.5 + q * 1.8 + vec2(8.3, 2.8) - t));
      float f = fbm(p * 1.1 + r * 1.6);
      // свет у курсора, края текут
      vec2 d = (p - m) + (r - 0.5) * 0.42;
      float L = exp(-dot(d, d) * (4.2 - uE * 1.4));
      // второй, спокойный свет снизу
      vec2 b = (p - vec2(sin(t * 1.7) * 0.45 * asp, -0.78)) * vec2(0.62, 1.25);
      float A = exp(-dot(b, b) * 2.2);
      vec3 base = vec3(0.071, 0.071, 0.082);
      vec3 blue = vec3(0.153, 0.2, 1.0);
      vec3 peri = vec3(0.47, 0.56, 1.0);
      vec3 vio  = vec3(0.52, 0.32, 1.0);
      vec3 col = base;
      col += blue * L * (0.26 + 0.8 * f) * (0.8 + uE * 0.3);
      col += peri * pow(L * f, 2.2) * 0.8;
      col += mix(blue, vio, 0.55) * A * f * 0.34;
      // тонкие светлые «прожилки» по изолиниям жидкости
      float vein = pow(1.0 - abs(fract(f * 4.0) - 0.5) * 2.0, 22.0);
      col += vec3(0.75, 0.8, 1.0) * vein * (L * 0.09 + A * 0.03);
      // мини-эффект от мыши: расходящиеся световые круги + маленький блик точно под курсором
      for (int i = 0; i < ${NR}; i++) {
        vec4 R = uR[i];
        float age = uTime - R.z;
        if (R.w > 0.0 && age > 0.0 && age < 1.6) {
          vec2 rp = (p - (R.xy - 0.5) * k) + (r - 0.5) * 0.05;
          float rad = age * (0.22 + 0.16 * R.w);
          float ring = exp(-pow((length(rp) - rad) * 38.0, 2.0));
          float fade = (1.0 - age / 1.6); fade *= fade;
          col += mix(peri, vec3(0.85, 0.88, 1.0), 0.35) * ring * fade * R.w * 0.34;
        }
      }
      vec2 dp = p - (uP - 0.5) * k;
      col += peri * exp(-dot(dp, dp) * 160.0) * 0.22 * uPA;
      col += blue * exp(-dot(dp, dp) * 26.0) * 0.12 * uPA;
      // виньетка
      col = mix(base, col, smoothstep(1.35, 0.25, length(p * vec2(0.75, 1.0))) * 0.35 + 0.65);
      col = mix(base, col, uIn);
      col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;   // дизеринг против полос
      gl_FragColor = vec4(col, 1.0);
    }`;

  let gl = null, prog = null, U = {};
  try {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  } catch (e) { gl = null; }
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (vs && fs) {
      prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
    }
    if (prog) {
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // один треугольник на весь экран
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ['uRes', 'uTime', 'uM', 'uE', 'uIn', 'uP', 'uPA', 'uR'].forEach(n => (U[n] = gl.getUniformLocation(prog, n)));
      panel.classList.add('is-gl');
    } else gl = null;
  }

  let W = 1, H = 1;
  function resize() {
    const r = panel.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    if (gl) {
      canvas.width = Math.max(2, Math.round(W * SCALE));
      canvas.height = Math.max(2, Math.round(H * SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    dirty = true;
  }

  /* Цель света: курсор над панелью; иначе (и на телефоне) — медленная восьмёрка */
  const tgt = { x: 0.62, y: 0.42 }, cur = { x: 0.62, y: 0.42 };
  let pointerAt = -10, energy = 0, intro = 0, visible = false, dirty = true, lastT = 0;
  /* Круги от мыши: новый — когда курсор прошёл заметное расстояние; по клику/касанию — сильнее */
  const rings = new Float32Array(NR * 4); let ri = 0, lastRx = -1, lastRy = -1;
  const ptr = { x: 0.5, y: 0.5, a: 0, on: false };
  const ring = (x, y, w) => {
    const o = (ri++ % NR) * 4;
    rings[o] = x; rings[o + 1] = y; rings[o + 2] = performance.now() / 1000; rings[o + 3] = w;
    lastRx = x; lastRy = y;
  };
  const setFrom = (cx, cy) => {
    const r = panel.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) { ptr.on = false; return false; }
    tgt.x = (cx - r.left) / r.width; tgt.y = 1 - (cy - r.top) / r.height;
    ptr.x = tgt.x; ptr.y = tgt.y; ptr.on = true;
    pointerAt = performance.now() / 1000;
    if (Math.hypot((ptr.x - lastRx) * r.width, (ptr.y - lastRy) * r.height) > 140) ring(ptr.x, ptr.y, 0.55);
    return true;
  };
  window.addEventListener('pointermove', e => { if (visible) setFrom(e.clientX, e.clientY); }, { passive: true });
  panel.addEventListener('pointerdown', e => { if (setFrom(e.clientX, e.clientY)) ring(ptr.x, ptr.y, 1); }, { passive: true });
  panel.addEventListener('pointerleave', () => { ptr.on = false; }, { passive: true });
  panel.addEventListener('touchend', () => { ptr.on = false; }, { passive: true });
  panel.addEventListener('touchstart', e => { const t = e.touches[0]; if (t) setFrom(t.clientX, t.clientY); }, { passive: true });
  panel.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) setFrom(t.clientX, t.clientY); }, { passive: true });

  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; dirty = true; }), { threshold: 0.01 }).observe(panel);
  let rt; window.addEventListener('sr:resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  resize();

  function draw(t) {
    if (gl) {
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uTime, t);
      gl.uniform2f(U.uM, cur.x, cur.y);
      gl.uniform1f(U.uE, energy);
      gl.uniform1f(U.uIn, intro);
      gl.uniform2f(U.uP, ptr.x, ptr.y);
      gl.uniform1f(U.uPA, ptr.a);
      gl.uniform4fv(U.uR, rings);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      panel.style.setProperty('--mx', (cur.x * 100).toFixed(2) + '%');
      panel.style.setProperty('--my', ((1 - cur.y) * 100).toFixed(2) + '%');
    }
  }

  if (env.reduced) {                     // статичный кадр: свет справа вверху, без движения
    intro = 1; cur.x = 0.66; cur.y = 0.6;
    SR.loop.add(() => { if (visible && dirty) { draw(12); dirty = false; } });
    return;
  }

  SR.loop.add((now, dt) => {
    if (!visible || SR.paused) return;
    intro = Math.min(1, intro + dt / 1.4);
    ptr.a += ((ptr.on ? 1 : 0) - ptr.a) * (1 - Math.pow(0.88, dt * 60));   // блик под курсором плавно гаснет
    // без курсора 2.5 с — свет плывёт сам (на телефоне всегда, палец только подтягивает)
    if (now - pointerAt > 2.5) {
      tgt.x = 0.5 + 0.3 * Math.sin(now * 0.23);
      tgt.y = 0.5 + 0.2 * Math.sin(now * 0.37 + 1.2);
    }
    const a = 1 - Math.pow(1 - (env.touch ? 0.03 : 0.06), dt * 60);      // инерция: свет «доплывает»
    const px = cur.x, py = cur.y;
    cur.x += (tgt.x - cur.x) * a; cur.y += (tgt.y - cur.y) * a;
    const sp = Math.hypot(cur.x - px, cur.y - py) / Math.max(dt, 1 / 120);
    energy += (Math.min(1, sp * 0.9) - energy) * (1 - Math.pow(0.9, dt * 60));
    if (env.low && (now - lastT) < 1 / 31) return;                       // слабые телефоны — до 30 кадров
    lastT = now;
    draw(now);
  });
})();
