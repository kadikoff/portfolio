/* Белый «дымный» след за курсором, как на lusion.co.
   Холст в пониженном разрешении лежит под текстом и картинками (z-index 0):
   каждый кадр старый след немного растворяется и всплывает, а вдоль пути
   курсора рисуются мягкие пятна — чем быстрее мышь, тем шире след.
   На сенсорных экранах выключен. */
(function () {
  if (SR.env.touch || SR.env.reduced || SR.env.low) return;

  const SCALE = 0.35;                                   // низкое разрешение = мягкие края даром
  const cv = document.createElement('canvas');
  cv.className = 'trail';
  document.body.prepend(cv);
  const ctx = cv.getContext('2d');

  function resize() {
    cv.width = Math.ceil((cv.clientWidth || innerWidth) * SCALE);   // по размеру холста, без полосы прокрутки
    cv.height = Math.ceil((cv.clientHeight || innerHeight) * SCALE);
  }
  resize();
  window.addEventListener('resize', resize);

  let x = -1, y = -1, px = -1, py = -1, moved = false, energy = 0;
  window.addEventListener('pointermove', e => {
    x = e.clientX * SCALE; y = e.clientY * SCALE; moved = true;
  }, { passive: true });

  let lastScroll = window.scrollY;
  SR.loop.add((now, dt) => {
    if (SR.paused) return;
    // след «прилип» к странице: при прокрутке уезжает вместе с ней
    const sy = window.scrollY, ds = (sy - lastScroll) * SCALE;
    lastScroll = sy;
    if (Math.abs(ds) > 0.01 || energy > 0.001) {
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(cv, 0, -ds - 0.25);                  // + лёгкое всплытие вверх
      ctx.globalCompositeOperation = 'source-over';
    }
    // растворение
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.06 * dt * 60, 0.5)})`;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = 'source-over';

    if (moved && px >= 0) {
      const dx = x - px, dy = y - py, dist = Math.hypot(dx, dy);
      energy = Math.min(1, energy * 0.9 + dist / 40);
      const steps = Math.max(1, Math.ceil(dist / 2));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, cx = px + dx * t, cy = py + dy * t;
        const r = 6 + Math.min(dist, 60) * 0.35;
        // тонкий холодный ореол — чтобы белое читалось на светлом фоне
        let g = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.25);
        g.addColorStop(0, 'rgba(150,170,200,0.05)');
        g.addColorStop(1, 'rgba(150,170,200,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2); ctx.fill();
        // белое ядро
        g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(255,255,255,0.22)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      energy *= 0.95;
    }
    px = x; py = y; moved = false;
  });
})();
