/* Плавный скролл колесом (инерция), как у Lenis, но без зависимостей.
   Нативный скролл остаётся: sticky, клавиатура и скроллбар работают. */
(function () {
  const { clamp, lerp } = SR.util;

  const S = (SR.smooth = {
    y: window.scrollY,
    target: window.scrollY,
    velocity: 0,
    locked: false,
    enabled: !SR.env.touch && !SR.env.reduced
  });

  let lastSet = S.y;
  const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

  if (S.enabled) {
    document.documentElement.classList.add('has-smooth');
    window.addEventListener('wheel', e => {
      if (e.ctrlKey) return;                      // зум жестом — не трогаем
      e.preventDefault();
      if (S.locked) return;
      const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      if (S.gate && S.gate(e.deltaY * k)) return;   // блок с шаром листает по шагам сам (journey.js)
      S.target = clamp(S.target + e.deltaY * k, 0, maxScroll());
    }, { passive: false });
  }

  /* Плавно доехать до элемента или координаты */
  S.to = function (dest, offset = 0) {
    let y = typeof dest === 'number' ? dest : dest.getBoundingClientRect().top + window.scrollY;
    y = clamp(y + offset, 0, maxScroll());
    if (S.enabled) S.target = y;
    else window.scrollTo({ top: y, behavior: SR.env.reduced ? 'auto' : 'smooth' });
  };

  SR.loop.add(() => {
    const prev = S.y;
    if (S.enabled) {
      // Скролл пришёл не от нас (клавиши, скроллбар, якорь) — синхронизируемся
      if (Math.abs(window.scrollY - Math.round(lastSet)) > 1) {
        S.y = S.target = window.scrollY;
      } else {
        S.y = lerp(S.y, S.target, 0.1);
        if (Math.abs(S.target - S.y) < 0.1) S.y = S.target;
        window.scrollTo(0, S.y);
      }
      lastSet = S.y;
    } else {
      S.y = window.scrollY;
    }
    S.velocity = S.y - prev;
  });

  /* Ссылки-якоря */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-scroll-to]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (!id || !id.startsWith('#')) return;
    e.preventDefault();
    if (id === '#top') return S.to(0);
    const el = document.querySelector(id);
    if (el) S.to(el);
  });
})();
