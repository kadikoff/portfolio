/* Ядро: общий цикл requestAnimationFrame, утилиты, флаги устройства. */
window.SR = window.SR || {};

(function () {
  const subs = [];
  let last = performance.now();

  SR.env = {
    touch: window.matchMedia('(hover: none), (pointer: coarse)').matches,
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    vw: document.documentElement.clientWidth || window.innerWidth,
    vh: window.innerHeight,
    // слабое устройство (≤ 4 ядер или ≤ 4 ГБ памяти): тяжёлые эффекты упрощаются
    low: (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4
  };

  SR.util = {
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    map: (v, a, b, c, d) => c + ((v - a) / (b - a)) * (d - c),
    ease: t => 1 - Math.pow(1 - t, 3),           // easeOutCubic
    easeInOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    /* Прогресс элемента: 0 — верх элемента у низа экрана, 1 — низ элемента у верха */
    progress(el, start = 1, end = 0) {
      const r = el.getBoundingClientRect();
      const vh = SR.env.vh;
      const from = vh * start;
      const to = vh * end - r.height;
      return SR.util.clamp((from - r.top) / (from - to), 0, 1);
    }
  };

  /* Единый цикл: модули подписываются через SR.loop.add(fn) */
  SR.loop = {
    add(fn) { subs.push(fn); },
    start() {
      const tick = now => {
        const dt = Math.min(64, now - last) / 1000;
        last = now;
        for (let i = 0; i < subs.length; i++) subs[i](now / 1000, dt);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  };

  /* Ресайз. На телефоне при прокрутке прячется/появляется адресная строка — высота окна «гуляет»
     на 50–150 px и браузер шлёт resize. Это не новая раскладка: высоту не меняем и ничего не перестраиваем,
     иначе прыгают конфетти, трубка, карточки шара. Настоящая смена (поворот, другая ширина) —
     событие 'sr:resize', на него подписаны модули, которые пересчитывают раскладку. */
  let lastW = SR.env.vw, lastH = SR.env.vh;
  window.addEventListener('resize', () => {
    const w = document.documentElement.clientWidth || window.innerWidth, h = window.innerHeight;
    SR.env.vw = w;
    if (SR.env.touch && w === lastW && Math.abs(h - lastH) < 160) return;
    SR.env.vh = h; lastW = w; lastH = h;
    window.dispatchEvent(new Event('sr:resize'));
  });
})();
