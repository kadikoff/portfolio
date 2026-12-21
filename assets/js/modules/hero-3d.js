/* Hero-сцена на Three.js: плотная куча предметов ремесла — окна браузера, облачка чата,
   стрелки курсора, шестерни, буквы «K», капсулы и шары (синий, чёрный лак, белая керамика,
   стекло, хром). Тянутся к центру и медленно кружат, сталкиваются и закручивают друг друга,
   курсор — невидимый цилиндр, выдавливает в куче дыру; клик — «взрыв». */
(function () {
  const canvas = document.getElementById('heroGl');
  if (!canvas || !window.THREE) return;
  const T = window.THREE;

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, alpha: true, powerPreference: 'high-performance' });   // MSAA только на 1×, как в image-gl.js
  } catch (e) { return; }
  SR.hero3d = true;                                   // запасной шейдер не нужен

  const touch = SR.env.touch;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 1.75));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  // мягкие тени: крестовины затеняют друг друга — главный источник «объёма»
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 26);

  /* Окружение для отражений: «студия» из RoomEnvironment */
  const pmrem = new T.PMREMGenerator(renderer);
  if (T.RoomEnvironment) scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;

  const key = new T.DirectionalLight(0xffffff, 2.2);
  key.position.set(-3, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  scene.add(key);
  // фон панели: ровный нейтральный графит. Раньше здесь была растянутая радиальная текстура —
  // в широкой панели она давала видимый эллипс, а тёмные тона в 8-битном буфере — зеленоватые полосы.
  // Мягкий свет по центру теперь рисует finalPass в sRGB, круглый (с учётом пропорций) и с дизерингом.
  const BG = 0x121215;
  scene.background = new T.Color(BG).convertSRGBToLinear();
  const rim = new T.DirectionalLight(0xffffff, 0.9);
  rim.position.set(8, -4, -6);
  scene.add(rim);
  scene.add(new T.AmbientLight(0xffffff, 0.15));

  /* ---------- Геометрия: предметы ремесла владельца ----------
     окно браузера (сайты), облачко чата (боты), стрелка курсора, шестерня (CRM/автоматизация),
     буква «K», капсула и шар. Всё — выдавленные контуры с мягкой фаской. */
  const SEG = touch ? 3 : 5, CS = touch ? 10 : 16;
  // сглаженные нормали с порогом излома: фаска гладкая, грань с торцом — чёткая
  function crease(g, angle) {
    g = g.index ? g.toNonIndexed() : g;
    g.computeVertexNormals();
    const pos = g.attributes.position.array, nor = g.attributes.normal.array, n = pos.length / 3;
    const map = new Map(), key = i => Math.round(pos[i * 3] * 1e4) + '|' + Math.round(pos[i * 3 + 1] * 1e4) + '|' + Math.round(pos[i * 3 + 2] * 1e4);
    for (let i = 0; i < n; i++) { const k = key(i); (map.get(k) || map.set(k, []).get(k)).push(i); }
    const cos = Math.cos(angle), out = new Float32Array(nor.length);
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0, z = 0;
      for (const j of map.get(key(i))) {
        if (nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2] >= cos) { x += nor[j * 3]; y += nor[j * 3 + 1]; z += nor[j * 3 + 2]; }
      }
      const l = Math.hypot(x, y, z) || 1;
      out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
    }
    g.setAttribute('normal', new T.BufferAttribute(out, 3));
    return g;
  }
  function extrude(shape, depth, bev) {
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: SEG, curveSegments: CS });
    g.center();
    return crease(g, 0.7);
  }
  function rrect(w, h, r, s) {
    s = s || new T.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  }
  function poly(pts) { const s = new T.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); return s; }
  const dotGeo = new T.SphereGeometry(1, 20, 14);

  // окно браузера: корпус, утопленный «экран», три точки и пара строк вёрстки
  const G_WIN = extrude(rrect(2.3, 1.62, 0.24), 0.24, 0.08);
  const G_SCR = extrude(rrect(2.02, 1.12, 0.1), 0.02, 0.02);
  const G_BAR = extrude(rrect(1, 0.14, 0.07), 0.02, 0.02);
  // облачко чата с хвостиком
  const G_CHAT = (function () {
    const w = 2, h = 1.36, r = 0.56, x = -w / 2, y = -h / 2, s = new T.Shape();
    s.moveTo(x + 0.62, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + 0.34);
    s.quadraticCurveTo(x, y - 0.02, x - 0.16, y - 0.36);
    s.quadraticCurveTo(x + 0.3, y - 0.3, x + 0.62, y);
    return extrude(s, 0.36, 0.1);
  })();
  // стрелка курсора
  const G_ARROW = extrude(poly([[0, 0.95], [0, -0.75], [0.4, -0.38], [0.66, -0.98], [0.92, -0.87], [0.66, -0.28], [1.18, -0.28]]), 0.22, 0.07);
  // шестерня с отверстием
  const G_GEAR = (function () {
    const s = new T.Shape(), N = 9, R1 = 0.96, R0 = 0.74;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, t = Math.PI * 2 / N;
      const pts = [[R0, a], [R1, a + t * 0.16], [R1, a + t * 0.44], [R0, a + t * 0.6]];
      pts.forEach(([r, b], k) => (i || k ? s.lineTo(Math.cos(b) * r, Math.sin(b) * r) : s.moveTo(Math.cos(b) * r, Math.sin(b) * r)));
    }
    s.closePath();
    const hole = new T.Path(); hole.absarc(0, 0, 0.32, 0, Math.PI * 2, true); s.holes.push(hole);
    return extrude(s, 0.34, 0.06);
  })();
  // буква «K» — инициал
  const G_K = extrude(poly([[-0.72, -1], [-0.32, -1], [-0.32, -0.3], [0.3, -1], [0.82, -1], [0.04, -0.12], [0.78, 1], [0.27, 1], [-0.32, 0.3], [-0.32, 1], [-0.72, 1]]), 0.42, 0.07);
  const G_PILL = new T.CapsuleGeometry(0.4, 1.15, 10, 24);
  const G_BALL = new T.SphereGeometry(0.74, 48, 32);

  /* Материалы: синий глянец и синий «бархат», чёрный лак, белая керамика, стекло, хром */
  const C = h => new T.Color(h).convertSRGBToLinear();   // цвета палитры заданы в sRGB
  const glass = !touch;                                // пропускание света — лишний проход, на телефоне хром
  const M = {
    blue: new T.MeshPhysicalMaterial({ color: C(0x2b38ff), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.6 }),
    velvet: new T.MeshPhysicalMaterial({ color: C(0x1a26e0), roughness: 0.8, sheen: 0.8, sheenColor: C(0x5a6cff), sheenRoughness: 0.5, envMapIntensity: 0.35 }),
    black: new T.MeshPhysicalMaterial({ color: C(0x050506), roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.7 }),
    white: new T.MeshPhysicalMaterial({ color: C(0xe6e6ea), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.55 }),
    chrome: new T.MeshPhysicalMaterial({ color: C(0xd8dbe4), metalness: 1, roughness: 0.1, envMapIntensity: 1.1 }),
    glass: glass
      ? new T.MeshPhysicalMaterial({ color: C(0xdfe4ff), metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.9, ior: 1.5, clearcoat: 1, clearcoatRoughness: 0.02, attenuationColor: C(0x9aa6ff), attenuationDistance: 2.4, envMapIntensity: 1 })
      : null
  };
  if (!glass) M.glass = M.chrome;

  /* Сборка предмета: основная форма + мелкие детали (детали не участвуют в столкновениях) */
  function part(geo, mat, x, y, z, sx, sy, sz) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (sx) m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = !sx;                             // мелкие детали без приёма теней — без «полос»
    return m;
  }
  const KIND = {
    win(a, b, c) {
      const g = new T.Group(), f = 0.2;                 // f — лицевая плоскость корпуса
      g.add(part(G_WIN, a));
      g.add(part(G_SCR, b, 0, -0.16, f, 1, 1, 1));
      [-0.86, -0.68, -0.5].forEach(x => g.add(part(dotGeo, c, x, 0.6, f, 0.06, 0.06, 0.03)));
      g.add(part(G_BAR, c, -0.28, 0.12, f + 0.03, 1.1, 1, 1));
      g.add(part(G_BAR, a, -0.42, -0.14, f + 0.03, 0.7, 0.7, 1));
      g.add(part(G_BAR, a, -0.42, -0.36, f + 0.03, 0.5, 0.7, 1));
      return g;
    },
    chat(a, b) {
      const g = new T.Group();
      g.add(part(G_CHAT, a));
      [-0.4, 0, 0.4].forEach(x => g.add(part(dotGeo, b, x + 0.05, 0.02, 0.26, 0.13, 0.13, 0.07)));
      return g;
    },
    arrow: a => part(G_ARROW, a),
    gear: a => part(G_GEAR, a),
    k: a => part(G_K, a),
    pill: a => part(G_PILL, a),
    ball: a => part(G_BALL, a)
  };
  // радиус описанной сферы — грубая проверка «могут ли вообще коснуться»
  const RAD = { win: 1.42, chat: 1.36, arrow: 1.06, gear: 1.02, k: 1.16, pill: 1.02, ball: 0.76 };
  // точная форма для столкновений: набор шаров в координатах предмета [x, y, z, r].
  // Плоские предметы (окно, облачко, шестерня) — «плитка» из шаров, у капсулы — три шара по оси.
  // Так плоские вещи ложатся друг на друга плотно, но не проходят насквозь.
  const SPH = {
    win: [[-0.72, 0.36, 0, 0.46], [0, 0.36, 0, 0.46], [0.72, 0.36, 0, 0.46], [-0.72, -0.36, 0, 0.46], [0, -0.36, 0, 0.46], [0.72, -0.36, 0, 0.46]],
    chat: [[-0.4, 0.06, 0, 0.62], [0.4, 0.06, 0, 0.62], [-0.98, -0.48, 0, 0.24]],
    arrow: [[-0.36, 0.5, 0, 0.36], [-0.12, -0.05, 0, 0.44], [0.3, -0.38, 0, 0.36], [0.2, -0.76, 0, 0.26]],
    gear: [[0.48, 0, 0, 0.5], [-0.48, 0, 0, 0.5], [0, 0.48, 0, 0.5], [0, -0.48, 0, 0.5]],
    k: [[-0.55, 0.55, 0, 0.36], [-0.55, -0.55, 0, 0.36], [-0.05, 0, 0, 0.4], [0.4, 0.58, 0, 0.4], [0.42, -0.6, 0, 0.4]],
    pill: [[0, 0.58, 0, 0.42], [0, 0, 0, 0.42], [0, -0.58, 0, 0.42]],
    ball: [[0, 0, 0, 0.76]]
  };
  // подобранная колода: что и в каком материале, первые элементы — главные (на телефоне берём начало)
  const DECK = [
    ['win', 'white', 'black', 'blue'], ['chat', 'blue', 'white'], ['k', 'black'], ['ball', 'glass'],
    ['arrow', 'white'], ['gear', 'velvet'], ['pill', 'black'], ['win', 'black', 'blue', 'white'],
    ['k', 'blue'], ['chat', 'white', 'blue'], ['arrow', 'blue'], ['ball', 'white'],
    ['gear', 'chrome'], ['pill', 'blue'], ['k', 'white'], ['chat', 'black', 'blue'],
    ['arrow', 'black'], ['win', 'blue', 'white', 'white'], ['ball', 'blue'], ['pill', 'white'],
    ['k', 'glass'], ['gear', 'white']
  ];

  /* ---------- Тела ---------- */
  const COUNT = touch ? 13 : 20;
  const bodies = [];
  for (let i = 0; i < COUNT; i++) {
    const [kind, ...mats] = DECK[i % DECK.length];
    const mesh = KIND[kind](...mats.map(m => M[m]));
    const dir = new T.Vector3().randomDirection();
    const b = {
      mesh,
      p: dir.clone().multiplyScalar(12 + Math.random() * 6),   // стартуют далеко → влетают
      v: new T.Vector3(),
      q: new T.Quaternion().random(),
      w: new T.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8),
      s: 0.82 + Math.random() * 0.16
    };
    b.r = RAD[kind] * b.s;
    b.sph = SPH[kind].map(([x, y, z, r]) => ({ o: new T.Vector3(x, y, z).multiplyScalar(b.s), r: r * b.s, w: new T.Vector3() }));
    b.m = b.r * b.r * b.r;                              // «масса» ~ объём: мелочь отлетает от крупного
    mesh.scale.setScalar(b.s);
    bodies.push(b);
    scene.add(mesh);
  }

  /* ---------- Курсор → точка в плоскости z=0 ---------- */
  const ray = new T.Raycaster();
  const ndc = new T.Vector2(10, 10);
  const plane = new T.Plane(new T.Vector3(0, 0, 1), 0);
  const mouse = new T.Vector3(999, 999, 0), mousePrev = new T.Vector3(999, 999, 0), mouseVel = new T.Vector3();
  let mouseActive = false;
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    mouseActive = true;
  });
  canvas.addEventListener('pointerleave', () => (mouseActive = false));
  canvas.addEventListener('pointerdown', () => {                       // клик — «взрыв»
    bodies.forEach(b => {
      const d = b.p.clone().sub(mouse);
      const l = Math.max(d.length(), 0.5);
      b.v.addScaledVector(d.normalize(), 30 / l);
    });
  });

  /* ---------- Постобработка: глубина резкости, свечение, зерно ---------- */
  let composer = null, bokeh = null, finalPass = null;
  const hasPost = T.EffectComposer && T.RenderPass && T.ShaderPass && T.UnrealBloomPass;
  if (hasPost) {
    // буфер с плавающей точкой: тёмные градиенты без ступенек и цветных полос
    const rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType });
    composer = new T.EffectComposer(renderer, rt);
    composer.addPass(new T.RenderPass(scene, camera));
    if (T.BokehPass && !touch) {
      // фокус на центре облака: дальние и ближние крестовины слегка размыты
      bokeh = new T.BokehPass(scene, camera, { focus: 10.5, aperture: 0.0025, maxblur: 0.006 });
      composer.addPass(bokeh);
    }
    composer.addPass(new T.UnrealBloomPass(new T.Vector2(512, 512), 0.12, 0.4, 0.92));
    finalPass = new T.ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new T.Vector2(1, 1) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
        void main(){
          vec2 d = (vUv - 0.5);
          float ca = dot(d, d) * 0.003;                       // хроматическая аберрация к краям
          vec3 c = vec3(texture2D(tDiffuse, vUv + d * ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d * ca).b);
          c = toSRGB(max(c, 0.0));
          vec2 q = d * vec2(uRes.x / uRes.y, 1.0);            // круг, а не эллипс по пропорциям панели
          float glow = 1.0 - smoothstep(0.0, 0.95, length(q - vec2(0.0, 0.06)));
          c += vec3(0.034, 0.034, 0.038) * glow * glow;       // мягкий нейтральный свет за кучей
          c *= 1.0 - 0.32 * dot(d, d);                        // виньетка
          c += (hash(vUv * uRes + fract(uTime) * 100.0) - 0.5) * (1.5 / 255.0);   // только невидимый дизеринг против полос, не зерно
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    composer.addPass(finalPass);
    renderer.outputEncoding = T.LinearEncoding;       // в sRGB переводит finalPass
  }

  /* ---------- Размер ---------- */
  let center = new T.Vector3(), wide = 0.75, MOUSE_R = 1.9, mouseR = 0, mouseSpeed = 0;
  const lerp = SR.util.lerp;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      finalPass.uniforms.uRes.value.set(w, h);
    }
    camera.aspect = w / h;
    // узкий экран — отъезжаем, чтобы облако влезло
    camera.position.z = w / h < 1 ? 15 : 11.5;      // близко: предметы крупные, куча занимает панель
    camera.updateProjectionMatrix();
    wide = w / h > 1.2 ? 0.75 : 1;
    // куча чуть выше середины: внизу панели крупный заголовок и кнопка
    center.set(0, w / h < 1 ? 1.0 : 0.55, 0);
    MOUSE_R = w / h < 1 ? 1.6 : 1.9;
  }
  resize();
  window.addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);

  SR.gl = SR.gl || { intro: 0, introTarget: 0 };
  const tmp = new T.Vector3(), rv = new T.Vector3(), dq = new T.Quaternion();
  const nrm = new T.Vector3(), arm = new T.Vector3(), arm2 = new T.Vector3();
  const ITER = touch ? 2 : 3;

  SR.loop.add((now, dt) => {
    if (!visible || SR.paused) return;
    dt = Math.min(dt, 1 / 30);
    const pull = SR.gl.introTarget ? 1 : 0.15;           // до конца прелоадера не тянем

    // курсор
    if (mouseActive) {
      ray.setFromCamera(ndc, camera);
      ray.ray.intersectPlane(plane, tmp);
      if (tmp) { mousePrev.copy(mouse); mouse.copy(tmp); mouseVel.subVectors(mouse, mousePrev); }
    } else if (touch) {
      // на телефоне «курсор» гуляет сам
      mousePrev.copy(mouse);
      mouse.set(Math.sin(now * 0.6) * 4, Math.cos(now * 0.43) * 3, 0);
      mouseVel.subVectors(mouse, mousePrev);
    } else {
      mouse.set(999, 999, 0);
    }

    // скорость курсора (в единицах сцены за кадр) → радиус «дыры»
    if (mouseVel.length() > 0.6) mouseVel.setLength(0.6);
    mouseSpeed = lerp(mouseSpeed, mouseVel.length(), 0.25);
    mouseR = MOUSE_R * (0.35 + Math.min(mouseSpeed * 4, 1) * 0.65);

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      // к центру (по горизонтали слабее — куча вытянута по ширине панели)
      tmp.subVectors(center, b.p);
      tmp.x *= wide;
      b.v.addScaledVector(tmp, 2.4 * dt * pull);
      // медленный общий «вальс» кучи вокруг вертикальной оси
      b.v.x += -b.p.z * 0.35 * dt * pull;
      b.v.z += b.p.x * 0.35 * dt * pull;

      // курсор — невидимый цилиндр вдоль взгляда. Радиус растёт со скоростью мыши:
      // резкое движение пробивает в куче дыру, неподвижный курсор почти не мешает
      tmp.set(b.p.x - mouse.x, b.p.y - mouse.y, 0);
      const md = tmp.length();
      const MR = mouseR + b.r * 0.45;
      if (md < MR && md > 0.0001) {
        tmp.multiplyScalar(1 / md);
        const push = MR - md;
        b.p.addScaledVector(tmp, push * 0.22);
        b.v.addScaledVector(tmp, push * 5);
        b.v.addScaledVector(mouseVel, 0.5 / Math.max(dt * 60, 1));
        b.w.x += (mouseVel.y * 4 + tmp.y) * 0.5; b.w.y -= (mouseVel.x * 4 + tmp.x) * 0.5;
      }
    }

    for (const b of bodies) {
      b.v.multiplyScalar(Math.pow(0.06, dt));          // вязкая среда: быстро гасит разлёт
      b.p.addScaledVector(b.v, dt);
      b.w.multiplyScalar(Math.pow(0.45, dt));
      b.w.x += (Math.random() - 0.5) * 0.04;           // никогда не замирают полностью
      b.w.y += (Math.random() - 0.5) * 0.04;
      b.w.z += (Math.random() - 0.5) * 0.04;
      const ang = b.w.length() * dt;
      if (ang > 0) {
        dq.setFromAxisAngle(tmp.copy(b.w).normalize(), ang);
        b.q.premultiply(dq);
      }
    }

    // столкновения — после шага, чтобы на экран попадало уже разведённое положение.
    // Узкая фаза — по шарам формы с учётом поворота; несколько проходов, чтобы плотная куча
    // не «проваливалась» сама в себя (на телефоне проходов меньше — тел тоже меньше)
    for (const b of bodies) for (const s of b.sph) s.w.copy(s.o).applyQuaternion(b.q);
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
          const c = bodies[j];
          const dx = b.p.x - c.p.x, dy = b.p.y - c.p.y, dz = b.p.z - c.p.z;
          const rr = b.r + c.r;
          if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
          // самое глубокое пересечение пары шаров
          let best = 0;
          for (const sb of b.sph) for (const sc of c.sph) {
            const ex = dx + sb.w.x - sc.w.x, ey = dy + sb.w.y - sc.w.y, ez = dz + sb.w.z - sc.w.z;
            const d = Math.sqrt(ex * ex + ey * ey + ez * ez), pen = sb.r + sc.r - d;
            if (pen > best) {
              best = pen;
              if (d > 1e-4) nrm.set(ex / d, ey / d, ez / d); else nrm.set(dx, dy, dz).normalize();
              arm.copy(sb.w); arm2.copy(sc.w);
            }
          }
          if (best <= 0) continue;
          const kb = c.m / (b.m + c.m), kc = 1 - kb;     // лёгкий сдвигается сильнее
          b.p.addScaledVector(nrm, best * kb);
          c.p.addScaledVector(nrm, -best * kc);
          if (it) continue;                              // скорость и вращение — один раз за кадр
          const rel = nrm.dot(rv.subVectors(b.v, c.v));
          if (rel < 0) {
            const imp = -rel * 1.35;                    // немного упругости
            b.v.addScaledVector(nrm, imp * kb);
            c.v.addScaledVector(nrm, -imp * kc);
            // удар не по центру закручивает предмет: момент = плечо × нормаль
            rv.crossVectors(arm, nrm).multiplyScalar(imp * kb * 0.9 / b.s); b.w.add(rv);
            rv.crossVectors(arm2, nrm).multiplyScalar(-imp * kc * 0.9 / c.s); c.w.add(rv);
          }
        }
      }
    }
    for (const b of bodies) {
      if (b.w.lengthSq() > 64) b.w.setLength(8);       // без бешеного волчка после «взрыва»
      b.mesh.position.copy(b.p);
      b.mesh.quaternion.copy(b.q);
    }

    if (composer) {
      finalPass.uniforms.uTime.value = now;
      if (bokeh) bokeh.uniforms.focus.value = camera.position.distanceTo(center);
      composer.render(dt);
    } else {
      renderer.render(scene, camera);
    }
  });
})();
