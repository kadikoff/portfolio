/* Прелоадер: на графитовом экране буквы KADIKOFF поднимаются из-под маски контуром,
   затем заливаются белым слева направо по ходу загрузки; под словом тянется тонкая линия,
   справа — проценты. В конце буквы уходят вверх, экран поднимается шторкой (clip-path)
   и открывает hero. Контракт прежний: SR.preloader(onDone) — onDone в момент начала шторки. */
(function () {
  SR.preloader = function (onDone) {
    const box = document.getElementById('preloader');
    const fill = document.getElementById('preloaderFill');
    const count = document.getElementById('preloaderCount');
    const bar = document.getElementById('preloaderBar');
    const reduced = SR.env.reduced;

    // буквы — в маски, с лесенкой задержек (и у контура, и у заливки одинаково)
    box.querySelectorAll('.preloader__word').forEach(w => {
      const text = w.textContent;
      w.textContent = '';
      [...text].forEach((ch, i) => {
        const m = document.createElement('span');
        m.className = 'pl-c';
        m.innerHTML = `<span style="--i:${i}">${ch}</span>`;
        w.appendChild(m);
      });
    });
    requestAnimationFrame(() => box.classList.add('is-ready'));

    const t0 = performance.now();
    const minDur = reduced ? 300 : 1300;
    let loaded = document.readyState === 'complete';
    window.addEventListener('load', () => (loaded = true));
    setTimeout(() => (loaded = true), 5000);              // страховка на медленный CDN

    let shown = 0, last = -1;
    const step = now => {
      const time = SR.util.clamp((now - t0) / minDur, 0, 1);
      const target = (loaded ? 1 : 0.85) * SR.util.easeInOut(time);
      shown += (target - shown) * (reduced ? 1 : 0.14);
      if (loaded && time >= 1 && shown > 0.995) shown = 1;
      const v = Math.round(shown * 100);
      if (v !== last) { count.textContent = v; last = v; }
      fill.style.clipPath = `inset(-0.2em ${(100 - shown * 100).toFixed(2)}% -0.2em 0)`;
      bar.style.transform = `scaleX(${shown})`;
      if (shown < 1) return requestAnimationFrame(step);

      // уход: буквы вверх, линия сворачивается вправо → шторка
      setTimeout(() => {
        box.classList.add('is-out');
        setTimeout(() => {
          box.classList.add('is-done');
          document.body.classList.remove('is-loading');
          onDone();
          setTimeout(() => box.remove(), 1200);
        }, reduced ? 0 : 520);
      }, reduced ? 0 : 160);
    };
    requestAnimationFrame(step);
  };
})();
