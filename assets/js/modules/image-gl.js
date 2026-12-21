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

  /* Шоурил — монтаж. Каждый сайт снят «камерой»: uC = (s — прокрутка страницы, z — наезд,
     tx/ty — наклон в перспективе), uPan — сдвиг вбок для первого и второго сайта.
     uMix — ход склейки, uType — её вид: 0 шторка по диагонали, 1 наезд с размытием и вспышкой,
     2 полосы, 3 растворение (уменьшить движение). uLite — телефон: меньше выборок размытия, меньше полос. */
  const FRAG_REEL = `
    uniform sampler2D uTex1, uTex2; uniform float uImg1, uImg2;
    uniform vec4 uC1, uC2; uniform vec2 uPan;
    uniform float uMix, uType, uLite, uTint, uDark, uRadius, uVel;
    varying vec2 vUv; varying vec2 vSize;
    const float PI = 3.14159265;
    vec2 camUV(vec2 uv, vec4 C, float pan, float zk){
      vec2 c = uv - 0.5;
      c /= 1.0 + c.x * C.z + c.y * C.w;                 // перспектива: дальний край сжимается
      c /= C.y * zk;                                     // наезд
      c.x += pan;
      return c + 0.5;
    }
    vec2 cover(vec2 uv, float imgA, float s){
      float a = vSize.x / vSize.y; vec2 sc = vec2(1.0);
      if (a > imgA) sc.y = imgA / a; else sc.x = a / imgA;
      return vec2((uv.x - 0.5) * sc.x + 0.5, 1.0 - s * (1.0 - sc.y) - (1.0 - uv.y) * sc.y);
    }
    vec3 tap(sampler2D t, vec2 u, float sh){
      vec3 c = vec3(texture2D(t, u + vec2(0.0, sh)).r, texture2D(t, u).g, texture2D(t, u - vec2(0.0, sh)).b);
      vec2 o = step(vec2(0.0), u) * step(u, vec2(1.0));
      return mix(vec3(0.05), c, o.x * o.y);              // за краем страницы — почти чёрный
    }
    // кадр сайта; blur > 0 — радиальное размытие к центру (наезд)
    vec3 shot(sampler2D t, float imgA, vec4 C, float pan, vec2 uv, float zk, float blur, float sh){
      vec2 u = camUV(uv, C, pan, zk);
      if (blur < 0.002) return tap(t, cover(u, imgA, C.x), sh);
      vec3 acc = vec3(0.0); float n = 0.0;
      for (int k = 0; k < 9; k++) {
        float f = float(k) / 8.0;
        if (uLite > 0.5 && mod(float(k), 3.0) > 0.5) continue;     // на телефоне 3 выборки
        vec2 uu = 0.5 + (u - 0.5) * (1.0 - blur * f * 0.14);
        acc += tap(t, cover(uu, imgA, C.x), sh); n += 1.0;
      }
      return acc / n;
    }
    float eio(float t){ return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
    void main(){
      vec2 uv = vUv;
      float sh = clamp(uVel, -40.0, 40.0) * 0.00005;
      float t = uMix;
      vec3 col;
      if (t <= 0.0) {
        col = shot(uTex1, uImg1, uC1, uPan.x, uv, 1.0, 0.0, sh);
      } else if (uType < 0.5) {
        // шторка: диагональная кромка идёт справа налево, новый сайт въезжает следом, старый уходит с параллаксом
        float d = uv.x + (uv.y - 0.5) * 0.24;
        float e = mix(1.16, -0.16, eio(t));
        float m = smoothstep(e - 0.0025, e + 0.0025, d);
        vec3 a = shot(uTex1, uImg1, uC1, uPan.x, uv + vec2(t * 0.10, 0.0), 1.0, 0.0, sh);
        vec3 b = shot(uTex2, uImg2, uC2, uPan.y, uv - vec2((1.0 - t) * 0.24, 0.0), 1.0, 0.0, sh + 0.0012 * sin(t * PI));
        a *= 1.0 - smoothstep(e - 0.22, e, d) * 0.5;      // старый темнеет у кромки — тень от шторки
        b *= 1.0 - smoothstep(e + 0.05, e, d) * 0.25 * sin(t * PI);
        float edge = exp(-pow((d - e) / 0.0035, 2.0)) * sin(t * PI);
        col = mix(a, b, m) + edge * 0.8;
      } else if (uType < 1.5) {
        // наезд: старый сайт уходит в камеру с размытием, вспышка, новый выезжает из глубины и успокаивается
        float k = t < 0.5 ? t * 2.0 : (1.0 - t) * 2.0;
        float kk = k * k;
        float flash = exp(-pow((t - 0.5) / 0.085, 2.0));
        if (t < 0.5) col = shot(uTex1, uImg1, uC1, uPan.x, uv, 1.0 + 0.85 * kk, kk, sh + kk * 0.002);
        else col = shot(uTex2, uImg2, uC2, uPan.y, uv, 1.0 + 0.55 * kk, kk, sh + kk * 0.002);
        col = mix(col, vec3(1.0), flash * 0.9) + kk * 0.06;
      } else if (uType < 2.5) {
        // полосы: новый сайт поднимается снизу в каждой полосе с задержкой слева направо, старый уезжает вверх
        float n = uLite > 0.5 ? 4.0 : 6.0;
        float id = floor(uv.x * n);
        float lt = eio(clamp(t * 1.6 - id / (n - 1.0) * 0.6, 0.0, 1.0));
        float m = 1.0 - smoothstep(lt - 0.002, lt + 0.002, uv.y);
        vec3 a = shot(uTex1, uImg1, uC1, uPan.x, uv - vec2(0.0, lt * 0.22), 1.0, 0.0, sh);
        vec3 b = shot(uTex2, uImg2, uC2, uPan.y, uv + vec2(0.0, (1.0 - lt) * 0.32), 1.0, 0.0, sh);
        a *= 1.0 - lt * 0.45;
        float edge = exp(-pow((uv.y - lt) / 0.004, 2.0)) * step(0.001, lt) * step(lt, 0.999);
        float seam = (1.0 - smoothstep(0.0, 0.0025, abs(fract(uv.x * n + 0.5) - 0.5) / n)) * sin(t * PI);
        col = mix(a, b, m) + edge * 0.55;
        col *= 1.0 - seam * 0.6;
      } else {
        vec3 a = shot(uTex1, uImg1, uC1, uPan.x, uv, 1.0, 0.0, 0.0);
        vec3 b = shot(uTex2, uImg2, uC2, uPan.y, uv, 1.0, 0.0, 0.0);
        col = mix(a, b, smoothstep(0.0, 1.0, t));
      }
      // мягкая виньетка — кадр как в кино
      vec2 vq = (vUv - 0.5) * vec2(1.0, 0.85);
      col *= 1.0 - smoothstep(0.3, 0.85, length(vq)) * 0.28;
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 duo = 1.0 - (1.0 - vec3(g)) * (1.0 - vec3(0.17, 0.22, 1.0));
      col = mix(col, duo, uTint) * uDark;
      vec2 px = vUv * vSize;
      vec2 q = abs(px - vSize * 0.5) - (vSize * 0.5 - uRadius);
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
      float al = 1.0 - smoothstep(-0.8, 0.8, d);
      gl_FragColor = vec4(col * al, al);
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
      const src = (SR.textures && SR.textures[url.split('?')[0].replace(/\.webp$/, '.jpg')]) || url;   // в textures.js ключи без ?v и с .jpg (на сервере грузим .webp)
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

    function makePlane(el, mode, url1, url2, radius, vert, frag) {
      const t1 = tex(url1), t2 = tex(url2);
      const u = {
        uTex1: { value: t1.t }, uTex2: { value: t2.t }, uImg1: { value: 1.5 }, uImg2: { value: 1.5 },
        uSize: { value: new T.Vector2(1, 1) }, uMouse: { value: new T.Vector2(0.5, 0.5) },
        uVel: { value: 0 }, uEnter: { value: 1 }, uHover: { value: 0 }, uBend: { value: 0 }, uSide: { value: 0 },
        uMix: { value: 0 }, uTint: { value: 0 }, uDark: { value: 1 }, uRadius: { value: radius },
        uTime: { value: 0 }, uMode: { value: mode }, uS1: { value: 0 }, uS2: { value: 0 },
        uC1: { value: new T.Vector4(0, 1, 0, 0) }, uC2: { value: new T.Vector4(0, 1, 0, 0) }, uPan: { value: new T.Vector2() }, uType: { value: 0 }, uLite: { value: SR.env.touch || SR.env.vw < 900 ? 1 : 0 },
        uA: { value: new T.Vector4() }, uB: { value: new T.Vector4() }, uP: { value: 0 }, uD: { value: SR.env.touch ? 0.12 : 0.26 }, uView: { value: new T.Vector2(1, 1) }
      };
      const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: vert || VERT, fragmentShader: frag || FRAG, transparent: true, premultipliedAlpha: true, depthTest: false });   // шейдер отдаёт цвет уже умноженным на альфу — иначе на скруглённом краю тёмная кайма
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
    // длинные скриншоты сайтов шоурила (SR.data.reel — без Полюса и Вишни); индексы те же, что в sections.js.
    // Какой сайт показывать, камеру и склейку считает sections.js (SR.reelSites)
    const RL = SR.data.reel;
    const longs = RL.map(w => tex(w.long));
    const reel = makePlane(card, 1, RL[0].long, RL[Math.min(1, RL.length - 1)].long, 20, VERT_REEL, FRAG_REEL);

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
          reel.u.uTex1.value = a.t; reel.u.uImg1.value = a.a;
          reel.u.uTex2.value = b.t; reel.u.uImg2.value = b.a;
          reel.u.uC1.value.set(st.c1.s, st.c1.z, st.c1.tx, st.c1.ty);
          reel.u.uC2.value.set(st.c2.s, st.c2.z, st.c2.tx, st.c2.ty);
          reel.u.uPan.value.set(st.c1.px, st.c2.px);
          reel.u.uMix.value = st.t; reel.u.uType.value = st.cut;
        }
      }

      if (any || SR._imgGlDirty) renderer.render(scene, camera);
      SR._imgGlDirty = any;                              // один «пустой» кадр, чтобы очистить
    });
  }

  SR.imageGL = start;                                  // запускается из main.js, когда карточки уже в DOM
})();
