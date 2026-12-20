/* Hero-сцена на чистом WebGL: глянцевые «жидкие» сферы (raymarching + smooth union).
   Одна сфера тянется за курсором, остальные дрейфуют и сливаются друг с другом. */
(function () {
  const canvas = document.getElementById('heroGl');
  if (!canvas || SR.hero3d) return;               // Three.js-сцена уже работает
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) { canvas.classList.add('is-fallback'); return; }

  const vert = `
    attribute vec2 p;
    void main(){ gl_Position = vec4(p, 0.0, 1.0); }
  `;

  const frag = `
    precision highp float;
    uniform vec2  uRes;
    uniform float uTime;
    uniform vec3  uMouse;     // xy — позиция в мире, z — сила
    uniform float uScroll;    // 0..1 прогресс ухода hero
    uniform float uIntro;     // 0..1 появление
    uniform vec2  uShift;     // смещение сцены (десктоп — вправо, телефон — вверх)
    uniform float uFocal;     // фокус камеры
    uniform float uSpread;    // размах орбит (меньше на узких экранах)

    const int   N = 7;
    const vec3  INK   = vec3(0.035, 0.035, 0.05);
    const vec3  BLUE  = vec3(0.10, 0.17, 1.00);
    const vec3  SILV  = vec3(0.78, 0.80, 0.86);

    vec3 ballPos(int i, float t){
      float fi = float(i);
      float a = t * (0.18 + 0.04 * fi) + fi * 1.7;
      vec3 p = vec3(
        sin(a * 1.1 + fi) * (0.95 + 0.1 * fi) * uSpread,
        cos(a * 0.9 + fi * 2.1) * 0.75,
        sin(a * 0.7 + fi * 0.5) * 0.6
      );
      p.xy += uShift;
      p.y += uScroll * (1.4 + 0.3 * fi);           // при скролле шары уплывают вверх    // при скролле шары уплывают вверх
      return p;
    }
    float ballR(int i){ return 0.34 + 0.07 * mod(float(i) * 1.618, 3.0); }
    vec3  ballC(int i){
      if (i == 0) return BLUE;
      if (i == 3 || i == 5) return SILV;
      if (i == 2) return BLUE;
      return INK;
    }

    // d + цвет через smooth-min с блендом
    vec4 scene(vec3 p){
      float k = 0.55;
      // шар у курсора
      vec3 mp = vec3(uMouse.xy, 0.4);
      float d = length(p - mp) - (0.42 * uMouse.z + 0.001);
      vec3  c = BLUE;
      for (int i = 0; i < N; i++){
        float di = length(p - ballPos(i, uTime)) - ballR(i) * uIntro;
        float h = clamp(0.5 + 0.5 * (di - d) / k, 0.0, 1.0);
        d = mix(di, d, h) - k * h * (1.0 - h);
        c = mix(ballC(i), c, h);
      }
      return vec4(d, c);
    }
    float sdf(vec3 p){ return scene(p).x; }

    vec3 normal(vec3 p){
      vec2 e = vec2(0.0015, 0.0);
      return normalize(vec3(
        sdf(p + e.xyy) - sdf(p - e.xyy),
        sdf(p + e.yxy) - sdf(p - e.yxy),
        sdf(p + e.yyx) - sdf(p - e.yyx)));
    }

    // Студийное окружение: мягкие боксы-софтбоксы + градиент
    vec3 env(vec3 r){
      vec3 c = mix(vec3(0.05,0.05,0.07), vec3(0.92,0.93,0.96), smoothstep(-0.4, 0.9, r.y));
      float box1 = smoothstep(0.86, 0.9, dot(r, normalize(vec3(-0.6, 0.7, 0.4))));
      float box2 = smoothstep(0.93, 0.95, dot(r, normalize(vec3(0.8, 0.2, 0.6))));
      float strip = smoothstep(0.03, 0.0, abs(r.x + 0.15)) * step(0.0, r.y);
      return c + box1 * 1.6 + box2 * vec3(0.7, 0.8, 1.4) + strip * 0.8;
    }

    void main(){
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(0.0, 0.0, 5.0);
      vec3 rd = normalize(vec3(uv, -uFocal));
      float pix = 2.0 / uRes.y / uFocal;            // размер пикселя на единицу дистанции

      float t = 0.0;
      vec4 hit = vec4(0.0);
      bool found = false;
      float minD = 1e5, tMin = 0.0;                  // для сглаживания краёв
      for (int i = 0; i < 80; i++){
        vec3 p = ro + rd * t;
        hit = scene(p);
        float pr = hit.x / (pix * t);
        if (pr < minD) { minD = pr; tMin = t; }
        if (hit.x < 0.001) { found = true; break; }
        t += hit.x * 0.9;
        if (t > 9.0) break;
      }

      float alpha = 1.0;
      if (!found){
        alpha = 1.0 - smoothstep(0.0, 1.5, minD);
        if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }
        t = tMin;
        hit = scene(ro + rd * t);
      }

      vec3 p = ro + rd * t;
      vec3 n = normal(p);
      vec3 v = -rd;
      vec3 r = reflect(rd, n);
      vec3 base = hit.yzw;

      float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 L = normalize(vec3(-0.5, 0.8, 0.6));
      float dif = max(dot(n, L), 0.0);
      float spec = pow(max(dot(r, L), 0.0), 60.0);

      float metal = smoothstep(0.5, 0.75, base.r);      // серебро — почти зеркало
      float isBlue = smoothstep(0.5, 0.9, base.b - base.r);

      vec3 refl = env(r);
      vec3 col = base * (0.18 + 0.82 * dif);
      col = mix(col, refl * base * 1.1, metal);
      col += refl * mix(0.10, 0.25, isBlue) * (1.0 - metal);
      col += fres * mix(vec3(0.35, 0.42, 1.0), vec3(1.0), metal) * 0.9;
      col += spec * 1.4;
      // подповерхностный «синий» тон у синих шаров
      col += isBlue * vec3(0.05, 0.08, 0.35) * (1.0 - dif);

      col = col / (1.0 + col * 0.35);              // мягкий тонмаппинг
      col = pow(col, vec3(0.92));
      gl_FragColor = vec4(col * alpha, alpha);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  const vs = compile(gl.VERTEX_SHADER, vert);
  const fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) { canvas.classList.add('is-fallback'); return; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  ['uRes', 'uTime', 'uMouse', 'uScroll', 'uIntro', 'uShift', 'uFocal', 'uSpread'].forEach(n => (U[n] = gl.getUniformLocation(prog, n)));

  /* Разрешение рендера: шейдер тяжёлый, поэтому рендерим ниже DPR и растягиваем */
  let quality = Math.min(window.devicePixelRatio || 1, 1.5) * (SR.env.touch ? 0.5 : 0.75);
  const layout = { focal: 2.2 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const aspect = w / h;
    // десктоп: сцена справа от заголовка; телефон: сверху, камера шире
    if (aspect > 1.1) { layout.focal = 2.2; gl.uniform2f(U.uShift, Math.min(1.1, aspect * 0.55), 0.35); gl.uniform1f(U.uSpread, 1.0); }
    else { layout.focal = 1.55; gl.uniform2f(U.uShift, 0.0, 0.95); gl.uniform1f(U.uSpread, 0.55); }
    gl.uniform1f(U.uFocal, layout.focal);
    canvas.width = Math.max(1, Math.round(w * quality));
    canvas.height = Math.max(1, Math.round(h * quality));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
  }
  resize();
  window.addEventListener('resize', resize);

  /* Курсор → мировые координаты на плоскости z≈0.4 */
  const mouse = { x: 1.2, y: 0.2, tx: 1.2, ty: 0.2, s: 0, ts: 0 };
  window.addEventListener('pointermove', e => {
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -((e.clientY / window.innerHeight) * 2 - 1);
    const k = 4.6 / layout.focal;              // (z камеры − z плоскости) / фокус
    mouse.tx = nx * aspect * k;
    mouse.ty = ny * k;
    mouse.ts = 1;
  });
  document.addEventListener('pointerleave', () => (mouse.ts = 0));
  if (SR.env.touch) mouse.ts = 0.8;

  const hero = document.getElementById('hero');
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);

  SR.gl = { intro: 0, introTarget: 0 };
  let time = 0, slowFrames = 0, degraded = false;

  SR.loop.add((now, dt) => {
    if (!visible || SR.paused) return;
    time += SR.env.reduced ? dt * 0.2 : dt;

    // на таче шар «гуляет» сам
    if (SR.env.touch) {
      mouse.tx = Math.sin(time * 0.6) * 0.7;
      mouse.ty = 0.9 + Math.cos(time * 0.45) * 0.7;
    }
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;
    mouse.s += (mouse.ts - mouse.s) * 0.05;
    SR.gl.intro += (SR.gl.introTarget - SR.gl.intro) * 0.04;

    const scroll = SR.util.clamp(window.scrollY / window.innerHeight, 0, 1);
    gl.uniform1f(U.uTime, time);
    gl.uniform3f(U.uMouse, mouse.x, mouse.y, mouse.s * SR.gl.intro);
    gl.uniform1f(U.uScroll, scroll);
    gl.uniform1f(U.uIntro, SR.gl.intro);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // если кадры тяжёлые — снижаем разрешение (один раз)
    if (dt > 0.03) slowFrames++;
    if (slowFrames > 30 && !degraded) { quality *= 0.65; degraded = true; resize(); }
  });
})();
