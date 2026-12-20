/* Hero-сцена на Three.js: плотная куча крупных «крестовин»-фитингов
   (серые матовые, чёрные глянцевые, синие). Физика как на lusion.co:
   тянутся к центру и медленно кружат, сталкиваются и закручивают друг друга,
   курсор — невидимый цилиндр, мгновенно выдавливает в куче дыру; клик — «взрыв». */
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
  // фон панели внутри сцены (нужен для постобработки): тёмный радиальный градиент
  (function () {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(256, 210, 10, 256, 256, 360);
    gr.addColorStop(0, '#22232b'); gr.addColorStop(0.6, '#15161b'); gr.addColorStop(1, '#0d0e11');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    scene.background = tex;
  })();
  const rim = new T.DirectionalLight(0xffffff, 0.9);
  rim.position.set(8, -4, -6);
  scene.add(rim);
  scene.add(new T.AmbientLight(0xffffff, 0.15));

  /* ---------- Геометрия: толстый «рукав» с плоским торцом и отверстием ----------
     Пропорции сняты с lusion.co: диаметр рукава ≈ 1/3 размаха крестовины,
     торец плоский с небольшой фаской, в центре — отверстие. */
  function armGeometry() {
    const R = 0.46, r = 0.13, L = 1.32, bev = 0.07, depth = 0.32;
    // профиль идёт снизу вверх по внешней стенке → по торцу внутрь → в отверстие:
    // при таком обходе все нормали смотрят наружу
    const pts = [new T.Vector2(R, 0), new T.Vector2(R, L - bev)];
    for (let i = 1; i <= 6; i++) {                     // скруглённая фаска
      const a = (i / 6) * Math.PI / 2;
      pts.push(new T.Vector2(R - bev + Math.cos(a) * bev, L - bev + Math.sin(a) * bev));
    }
    pts.push(new T.Vector2(r, L));                     // плоский торец
    pts.push(new T.Vector2(r, L - depth));             // стенка отверстия
    pts.push(new T.Vector2(0.0001, L - depth));        // дно
    return new T.LatheGeometry(pts, 48);
  }
  /* Склейка геометрий без BufferGeometryUtils */
  function merge(geos) {
    const pos = [], nor = [];
    geos.forEach(g => {
      const ng = g.index ? g.toNonIndexed() : g;
      pos.push(...ng.attributes.position.array);
      nor.push(...ng.attributes.normal.array);
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    return out;
  }
  function fitting(dirs) {
    const arm = armGeometry();
    const parts = dirs.map(d => {
      const g = arm.clone();
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...d)));
      return g;
    });
    parts.push(new T.SphereGeometry(0.5, 40, 28));    // узел в центре: чуть толще рукава — мягкий переход
    return merge(parts);
  }
  const X = [1, 0, 0], NX = [-1, 0, 0], Y = [0, 1, 0], NY = [0, -1, 0], Z = [0, 0, 1], NZ = [0, 0, -1];
  const GEO = [
    fitting([X, NX, Y, NY, Z, NZ]),                   // 6 рукавов — основная форма у Lusion
    fitting([X, NX, Y, NY, Z]),                       // 5 рукавов
    fitting([X, NX, Y, NY])                           // плоский крест
  ];

  /* Материалы: серый матовый, чёрный глянцевый, синий бархатный и синий глянцевый */
  const MAT = [
    new T.MeshPhysicalMaterial({ color: 0x76787f, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }),
    new T.MeshPhysicalMaterial({ color: 0x010101, roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.55 }),
    new T.MeshPhysicalMaterial({ color: 0x0310b8, roughness: 0.85, metalness: 0, sheen: 0.6, sheenColor: new T.Color(0x2a3cff), sheenRoughness: 0.6, envMapIntensity: 0.25 }),
    new T.MeshPhysicalMaterial({ color: 0x020cc8, roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.35 })
  ];

  /* ---------- Тела ---------- */
  const COUNT = touch ? 14 : 22;
  const RADIUS = 1.12;                                 // радиус «шара» тела для столкновений
  const bodies = [];
  for (let i = 0; i < COUNT; i++) {
    const g = i % 5 === 4 ? 2 : (i % 3 === 2 ? 1 : 0);
    const mesh = new T.Mesh(GEO[g], MAT[i % 4]);
    const dir = new T.Vector3().randomDirection();
    const b = {
      mesh,
      p: dir.clone().multiplyScalar(12 + Math.random() * 6),   // стартуют далеко → влетают
      v: new T.Vector3(),
      q: new T.Quaternion().random(),
      w: new T.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8),
      s: 0.92 + Math.random() * 0.16
    };
    mesh.scale.setScalar(b.s);
    mesh.castShadow = mesh.receiveShadow = true;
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
    composer = new T.EffectComposer(renderer);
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
          c *= 1.0 - 0.45 * dot(d, d);                        // виньетка
          c += (hash(vUv * uRes + fract(uTime) * 100.0) - 0.5) * 0.05;   // зерно плёнки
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
    camera.position.z = w / h < 1 ? 15 : 10.5;      // близко: крестовины крупные, как у Lusion
    camera.updateProjectionMatrix();
    wide = w / h > 1.2 ? 0.75 : 1;
    MOUSE_R = w / h < 1 ? 1.6 : 1.9;
  }
  resize();
  window.addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);

  SR.gl = SR.gl || { intro: 0, introTarget: 0 };
  const tmp = new T.Vector3(), rv = new T.Vector3(), dq = new T.Quaternion();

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
      const MR = mouseR + RADIUS * b.s * 0.45;
      if (md < MR && md > 0.0001) {
        tmp.multiplyScalar(1 / md);
        const push = MR - md;
        b.p.addScaledVector(tmp, push * 0.22);
        b.v.addScaledVector(tmp, push * 5);
        b.v.addScaledVector(mouseVel, 0.5 / Math.max(dt * 60, 1));
        b.w.x += (mouseVel.y * 4 + tmp.y) * 0.5; b.w.y -= (mouseVel.x * 4 + tmp.x) * 0.5;
      }
      // столкновения
      for (let j = i + 1; j < bodies.length; j++) {
        const c = bodies[j];
        tmp.subVectors(b.p, c.p);
        const d = tmp.length();
        const min = RADIUS * (b.s + c.s);
        if (d < min && d > 0.0001) {
          const push = (min - d) * 0.5;
          tmp.multiplyScalar(1 / d);
          b.p.addScaledVector(tmp, push);
          c.p.addScaledVector(tmp, -push);
          const rel = tmp.dot(rv.subVectors(b.v, c.v));
          if (rel < 0) {
            b.v.addScaledVector(tmp, -rel * 0.6);
            c.v.addScaledVector(tmp, rel * 0.6);
            // касание закручивает обе крестовины
            rv.crossVectors(tmp, b.v).multiplyScalar(0.25);
            b.w.add(rv); c.w.sub(rv);
          }
        }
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
