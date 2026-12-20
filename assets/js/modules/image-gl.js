/* «Гнущиеся» картинки, как у Lusion: карточки проектов и шоурил рисуются
   в одном WebGL-слое поверх вёрстки. Каждая — 3D-плоскость 32×32 сегмента,
   которую каждый кадр ставим точно на место DOM-элемента и изгибаем шейдером:
   — при въезде снизу верхний край «отогнут» назад;
   — при быстрой прокрутке середина прогибается, цвета слегка расходятся;
   — при наведении плоскость выпячивается к курсору;
   — шоурил гнётся в полёте и проявляется из сине-монохромного.
   Если WebGL/Three.js нет — остаются обычные DOM-картинки. */
(function () {
  if (!window.THREE) return;
  const T = window.THREE;
  const { clamp, lerp, ease } = SR.util;

  /* На file:// браузер не даёт WebGL читать картинки с диска —
     подгружаем их копии в base64 (assets/js/data/textures.js). */
  function start() {
    if (location.protocol === 'file:' && !SR.textures) {
      const s = document.createElement('script');
      s.src = 'assets/js/data/textures.js?v=' + (SR.IMGV || '');
      s.onload = init;
      document.head.appendChild(s);
    } else init();
  }

  const VERT = `
    uniform vec2 uSize; uniform float uVel, uEnter, uHover, uBend, uSide; uniform vec2 uMouse;
    varying vec2 vUv; varying vec2 vSize;
    const float PI = 3.14159265;
    void main(){
      vUv = uv; vSize = uSize;
      vec3 p = position;                                  // единичная плоскость: x, y от -0.5 до 0.5
      // Появление (замерено на lusion.co): карточка показывается «в глубине»
      // и подплывает к зрителю. Камера смотрит из центра экрана, поэтому
      // сжимаются внешние края, а внутренние почти стоят. Внешний верхний угол чуть ниже.
      float k = 1.0 - uEnter;                             // 1 — только появилась, 0 — на месте
      p.z -= k * 240.0;
      p.y -= k * uSide * p.x * 0.05 * uSize.x / uSize.y;  // uSide: -1 карточка левее центра, +1 правее
      // Скорость прокрутки: отстающий край подаётся к зрителю — только по глубине.
      // Вниз (v > 0) отстаёт нижний край, вверх — верхний. ~1 px глубины на 1 px/кадр.
      float v = uVel;
      float trail = v > 0.0 ? pow(1.0 - uv.y, 1.5) : pow(uv.y, 1.5);
      p.z += abs(v) * 1.1 * trail;
      // ховер: бугор к курсору
      vec2 d = (uv - uMouse) * vec2(uSize.x / uSize.y, 1.0);
      p.z += uHover * 38.0 * exp(-dot(d, d) * 5.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`;

  /* Шоурил: плоскость сама считает, где её точки. Каждая точка летит из
     прямоугольника uA (карточка в манифесте) в uB (огромная рамка) со своей
     задержкой: первым срывается правый верхний угол, последним левый нижний.
     Из-за разницы во времени края выгибаются — ровно так, как на lusion.co. */
  const VERT_REEL = `
    uniform vec4 uA, uB; uniform float uP, uVel, uD; uniform vec2 uView;
    varying vec2 vUv; varying vec2 vSize;
    const float PI = 3.14159265;
    float eio(float t){ return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
    void main(){
      vUv = uv;
      float D = uD;                                           // разброс задержек (на телефоне меньше — узкая карточка иначе сильно перекашивается)
      float delay = ((1.0 - uv.x) * 0.6 + (1.0 - uv.y) * 0.4) * D;
      float t = clamp((uP - delay) / (1.0 - D), 0.0, 1.0);
      float e = eio(t);
      vec4 r = mix(uA, uB, e);                                // x, y, w, h в пикселях экрана
      vSize = mix(uA.zw, uB.zw, eio(uP));
      vec2 px = vec2(r.x + uv.x * r.z, r.y + (1.0 - uv.y) * r.w);
      vec3 p = vec3(px.x - uView.x * 0.5, uView.y * 0.5 - px.y, 0.0);
      p.z += sin(uv.y * PI) * uVel * 0.6 + sin(e * PI) * 12.0;   // едва заметный прогиб к зрителю в полёте
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`;

  const FRAG = `
    uniform sampler2D uTex1, uTex2; uniform float uImg1, uImg2;
    uniform vec2 uSize, uMouse; uniform float uHover, uVel, uMix, uTint, uDark, uRadius, uTime, uMode, uS1, uS2;
    varying vec2 vUv; varying vec2 vSize;
    const float PI = 3.14159265;
    // s — прокрутка длинной картинки: 0 — верх страницы, 1 — низ
    vec2 cover(vec2 uv, float imgA, float s){
      float a = vSize.x / vSize.y; vec2 sc = vec2(1.0);
      if (a > imgA) sc.y = imgA / a; else sc.x = a / imgA;
      return vec2((uv.x - 0.5) * sc.x + 0.5, 1.0 - s * (1.0 - sc.y) - (1.0 - uv.y) * sc.y);   // по верхнему краю + прокрутка
    }
    vec3 sampleRGB(sampler2D t, vec2 u, float shift){
      return vec3(texture2D(t, u + vec2(0.0, shift)).r, texture2D(t, u).g, texture2D(t, u - vec2(0.0, shift)).b);
    }
    void main(){
      // без приближения: обе картинки видны целиком (вторая — ноутбук и телефон, их нельзя резать)
      vec2 base = vUv;
      float shift = clamp(uVel, -40.0, 40.0) * 0.00006;
      float m = 0.0, band = 0.0;
      vec2 o1 = vec2(0.0), o2 = vec2(0.0);
      if (uMode > 0.5 && uMix > 0.0) {
        // шоурил: новый сайт поднимается снизу волной и выталкивает старый вверх
        float t = uMix;
        float edge = t * 1.3 - 0.15;
        float w = (sin(vUv.x * 6.0 + t * 6.0) * 0.045 + sin(vUv.x * 15.0 - t * 4.0) * 0.015) * sin(t * PI);
        m = 1.0 - smoothstep(edge - 0.05, edge + 0.05, vUv.y + w);
        band = exp(-pow((vUv.y + w - edge) / 0.09, 2.0)) * sin(t * PI);
        o1 = vec2(0.0, -t * 0.18 - band * 0.03);            // старый уезжает вверх, у кромки тянется
        o2 = vec2(0.0, (1.0 - t) * 0.22 + band * 0.03);     // новый выезжает снизу
        shift += band * 0.006;                               // у кромки — разделение цветов
      }
      vec3 c1 = sampleRGB(uTex1, cover(base + o1, uImg1, uS1), shift);
      vec3 c2 = m > 0.0 ? sampleRGB(uTex2, cover(base + o2, uImg2, uS2), shift) : c1;
      vec3 col = mix(c1, c2, m) + band * 0.05;
      // сине-монохромный фильтр (screen с синим)
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 duo = 1.0 - (1.0 - vec3(g)) * (1.0 - vec3(0.17, 0.22, 1.0));
      col = mix(col, duo, uTint) * uDark;
      // скруглённые углы
      vec2 px = vUv * vSize;
      vec2 q = abs(px - vSize * 0.5) - (vSize * 0.5 - uRadius);
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
      float a = 1.0 - smoothstep(-0.8, 0.8, d);
      gl_FragColor = vec4(col * a, a);
    }`;

  function init() {
    const canvas = document.createElement('canvas');
    canvas.className = 'img-gl';
    document.body.appendChild(canvas);
    let renderer;
    try {
      // сглаживание (MSAA) — только на обычных экранах 1×: на ретине (телефоны, Mac) оно незаметно, а памяти
      // видеокарты берёт вчетверо больше; края картинок и так сглаживает шейдер (скруглённые углы).
      // С MSAA на холсте во весь экран WebKit (Safari) падал при прокрутке до проектов.
      renderer = new T.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, alpha: true, premultipliedAlpha: true });
    } catch (e) { canvas.remove(); return; }
    SR.glImages = true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));   // до 2× — на ретине текст сайтов чёткий
    renderer.setClearColor(0x000000, 0);

    const scene = new T.Scene();
    const DIST = 900;
    const camera = new T.PerspectiveCamera(45, 1, 10, 5000);
    camera.position.z = DIST;
    // размер слоя — по самому холсту (100% окна без полосы прокрутки), а не innerWidth:
    // иначе при видимой полосе прокрутки все картинки растягиваются вправо
    let VW = 1, VH = 1;
    function resize() {
      const w = canvas.clientWidth || document.documentElement.clientWidth, h = canvas.clientHeight || innerHeight;
      VW = w; VH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = 2 * Math.atan(h / 2 / DIST) * 180 / Math.PI;   // 1 единица = 1 пиксель
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    const geo = new T.PlaneGeometry(1, 1, 32, 32);
    const loader = new T.TextureLoader();
    const cache = {};
    function tex(url) {
      if (cache[url]) return cache[url];
      const src = (SR.textures && SR.textures[url.split('?')[0]]) || url;   // в textures.js ключи без ?v
      const entry = { t: null, a: 1.5, ready: false, cbs: [] };
      cache[url] = entry;
      entry.t = loader.load(src, t => {
        entry.a = t.image.width / t.image.height;
        entry.ready = true;
        entry.cbs.forEach(cb => cb());
      });
      // Обложки карточек уменьшаются в 2–3 раза — нужны mipmaps и анизотропия, иначе «песок» и мыло.
      // Длинные скриншоты шоурила показываются ~1:1 — им mipmaps не нужны (экономим память видеокарты).
      const big = /-long/.test(url);
      entry.t.generateMipmaps = !big;
      entry.t.minFilter = big ? T.LinearFilter : T.LinearMipmapLinearFilter;
      entry.t.magFilter = T.LinearFilter;
      entry.t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return entry;
    }

    function makePlane(el, mode, url1, url2, radius, vert) {
      const t1 = tex(url1), t2 = tex(url2);
      const u = {
        uTex1: { value: t1.t }, uTex2: { value: t2.t }, uImg1: { value: 1.5 }, uImg2: { value: 1.5 },
        uSize: { value: new T.Vector2(1, 1) }, uMouse: { value: new T.Vector2(0.5, 0.5) },
        uVel: { value: 0 }, uEnter: { value: 1 }, uHover: { value: 0 }, uBend: { value: 0 }, uSide: { value: 0 },
        uMix: { value: 0 }, uTint: { value: 0 }, uDark: { value: 1 }, uRadius: { value: radius },
        uTime: { value: 0 }, uMode: { value: mode }, uS1: { value: 0 }, uS2: { value: 0 },
        uA: { value: new T.Vector4() }, uB: { value: new T.Vector4() }, uP: { value: 0 }, uD: { value: SR.env.touch ? 0.12 : 0.26 }, uView: { value: new T.Vector2(1, 1) }
      };
      const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: vert || VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthTest: false });   // шейдер отдаёт цвет уже умноженным на альфу — иначе на скруглённом краю тёмная кайма
      const mesh = new T.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      const item = { el, u, mesh, hover: 0, hoverT: 0, enter: 0, shown: false, mouse: new T.Vector2(0.5, 0.5) };
      const ready = () => {
        if (!t1.ready || !t2.ready) return;
        u.uImg1.value = t1.a; u.uImg2.value = t2.a;
        el.classList.add('is-gl');                     // прячем DOM-картинку
      };
      t1.cbs.push(ready); t2.cbs.push(ready); ready();
      return item;
    }

    /* ---------- Проекты ---------- */
    const items = [];
    // На телефоне карточки проектов остаются обычными картинками: страницу там листает сам браузер
    // в отдельном потоке, а WebGL-слой перерисовывается на кадр позже — картинки «плавали» бы относительно подписей.
    if (!SR.env.touch) document.querySelectorAll('.work').forEach((a, i) => {
      const w = SR.data.works[i];
      const media = a.querySelector('.work__media');
      const it = makePlane(media, 0, w.cover, w.cover, 14);   // одна картинка: ноутбук + телефон
      a.addEventListener('pointerenter', () => (it.hoverT = 1));
      a.addEventListener('pointerleave', () => (it.hoverT = 0));
      media.addEventListener('pointermove', e => {
        const r = media.getBoundingClientRect();
        it.mouse.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
      });
      items.push(it);
    });

    /* ---------- Шоурил ---------- */
    const card = document.getElementById('reelCard');
    // длинные скриншоты сайтов: какой показывать, где он прокручен и смену волной считает sections.js (SR.reelSites)
    const longs = SR.data.works.map(w => tex(w.long));
    const reel = makePlane(card, 1, SR.data.works[0].long, SR.data.works[1].long, 20, VERT_REEL);

    let vel = 0;
    SR.loop.add((now, dt) => {
      if (canvas.clientWidth !== VW || canvas.clientHeight !== VH) resize();
      const vw = VW, vh = VH;
      // скорость в «пикселях за кадр при 60 fps», чтобы эффект не зависел от частоты кадров
      const v60 = SR.smooth.velocity / Math.max(dt, 1 / 144) / 60;
      vel = lerp(vel, clamp(v60, -40, 40), 0.1);
      let any = false;

      const place = (it, r) => {
        it.mesh.scale.set(r.width, r.height, 1);
        it.mesh.position.set(r.left + r.width / 2 - vw / 2, vh / 2 - r.top - r.height / 2, 0);
        it.u.uSize.value.set(r.width, r.height);
        it.u.uTime.value = now;
      };

      const k60 = Math.min(3, dt * 60);
      items.forEach(it => {
        const r = it.el.getBoundingClientRect();
        // Появление по времени, а не по положению: как только край показался снизу,
        // карточка за ~1 с подплывает из глубины (затухание ≈ 5.5% за кадр, как у lusion.co).
        // Ушла вниз за экран — сбрасываем, чтобы снова появилась при возврате.
        if (r.top > vh + 40) { it.shown = false; it.enter = 0; }
        else if (r.top < vh) it.shown = true;
        if (it.shown) it.enter += (1 - it.enter) * (1 - Math.pow(1 - 0.055, k60));
        const vis = r.bottom > -200 && r.top < vh + 200;
        it.mesh.visible = vis;
        if (!vis) return;
        any = true;
        it.u.uSide.value = Math.sign(r.left + r.width / 2 - vw / 2);
        it.hover = lerp(it.hover, it.hoverT, 0.08);
        it.u.uEnter.value = it.enter;
        it.u.uHover.value = it.hover;
        it.u.uVel.value = vel;
        it.u.uMouse.value.lerp(it.mouse, 0.15);
        place(it, r);
      });

      // шоурил — по состоянию из sections.js (SR.reelFx)
      const fx = SR.reelFx;
      const rv = card.style.visibility !== 'hidden' && fx;
      reel.mesh.visible = !!rv;
      if (rv) {
        any = true;
        // точки считает сам шейдер — сетку держим в начале координат
        reel.mesh.position.set(0, 0, 0); reel.mesh.scale.set(1, 1, 1);
        reel.u.uA.value.set(fx.a.left, fx.a.top, fx.a.width, fx.a.height);
        reel.u.uB.value.set(fx.b.left, fx.b.top, fx.b.width, fx.b.height);
        reel.u.uP.value = fx.p;
        reel.u.uView.value.set(vw, vh);
        reel.u.uTime.value = now;
        reel.u.uTint.value = fx.tint;
        reel.u.uDark.value = fx.dark;                 // темнее, пока поверх надпись «Смотреть работы»
        reel.u.uVel.value = vel * 0.5;
        const st = SR.reelSites;
        if (st) {
          const a = longs[st.i], b = longs[st.j];
          reel.u.uTex1.value = a.t; reel.u.uImg1.value = a.a; reel.u.uS1.value = st.s1;
          reel.u.uTex2.value = b.t; reel.u.uImg2.value = b.a; reel.u.uS2.value = st.s2;
          reel.u.uMix.value = st.t;
        }
      }

      if (any || SR._imgGlDirty) renderer.render(scene, camera);
      SR._imgGlDirty = any;                              // один «пустой» кадр, чтобы очистить
    });
  }

  SR.imageGL = start;                                  // запускается из main.js, когда карточки уже в DOM
})();
