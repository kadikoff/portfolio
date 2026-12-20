/* Прелоадер: чёрный экран, полоска по центру, внизу слева крупный счётчик,
   цифры которого прокручиваются как барабаны одометра. */
(function () {
  SR.preloader = function (onDone) {
    const box = document.getElementById('preloader');
    const count = document.getElementById('preloaderCount');
    const bar = document.getElementById('preloaderBar');

    // три барабана 0–9
    const reels = [0, 1, 2].map(() => {
      const r = document.createElement('span');
      r.className = 'odo';
      r.innerHTML = '<span class="odo__strip">' + '01234567890'.split('').map(d => `<span>${d}</span>`).join('') + '</span>';
      count.appendChild(r);
      return r.firstChild;
    });

    const t0 = performance.now();
    const minDur = SR.env.reduced ? 300 : 2000;
    let loaded = document.readyState === 'complete';
    window.addEventListener('load', () => (loaded = true));
    setTimeout(() => (loaded = true), 5000);              // страховка на медленный CDN

    let shown = 0;
    const step = now => {
      const time = SR.util.clamp((now - t0) / minDur, 0, 1);
      const target = (loaded ? 1 : 0.85) * SR.util.easeInOut(time);
      shown += (target - shown) * 0.12;
      if (loaded && time >= 1 && shown > 0.996) shown = 1;
      const v = shown * 100;
      // барабаны крутятся непрерывно (лишний «0» в конце ленты — для перехода 9→0)
      const u = v % 10;
      const carry = u > 9 ? u - 9 : 0;                 // доля переката на следующий разряд
      const tens = Math.floor(v / 10) % 10 + carry;
      const hund = v > 99 ? Math.min(v - 99, 1) : 0;
      [hund, tens, u].forEach((val, i) => (reels[i].style.transform = `translateY(${(-val * 100 / 11).toFixed(3)}%)`));
      bar.style.transform = `scaleX(${shown})`;
      if (shown < 1) return requestAnimationFrame(step);

      reels.forEach((r, i) => (r.style.transform = `translateY(${i === 0 ? (-100 / 11).toFixed(3) : 0}%)`));
      setTimeout(() => {
        box.classList.add('is-done');
        document.body.classList.remove('is-loading');
        onDone();
        setTimeout(() => box.remove(), 1300);
      }, 250);
    };
    requestAnimationFrame(step);
  };
})();
