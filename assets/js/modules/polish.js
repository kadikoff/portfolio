/* Шлифовка: свой курсор (точка + кольцо), «магнитные» кнопки.
   Всё тонкое и дешёвое. Курсор и магнит — только мышь; на телефоне ничего. */
(function () {
  SR.polish = function () {
    const env = SR.env, root = document.documentElement;
    const lerp = SR.util.lerp, clamp = SR.util.clamp;

    if (env.touch) return;

    /* ---------- Курсор ---------- */
    const cur = document.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<span class="cursor__ring"><span class="cursor__label">Смотреть</span></span><span class="cursor__dot"></span>';
    document.body.appendChild(cur);
    const ring = cur.firstChild, dot = cur.lastChild;

    const HOVER = 'a, button, [role="button"], label, summary, .service, .jg';
    const TEXT = 'input, textarea, select, [contenteditable="true"]';
    let mx = -100, my = -100, rx = -100, ry = -100, seen = false;

    window.addEventListener('pointermove', e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!seen) { seen = true; rx = mx; ry = my; root.classList.add('has-cursor'); }
      cur.classList.remove('is-out');
    }, { passive: true });
    document.addEventListener('pointerout', e => { if (!e.relatedTarget) cur.classList.add('is-out'); });
    window.addEventListener('blur', () => cur.classList.add('is-out'));
    window.addEventListener('pointerdown', () => cur.classList.add('is-down'));
    window.addEventListener('pointerup', () => cur.classList.remove('is-down'));

    let hoverEl = null;
    document.addEventListener('pointerover', e => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const text = t.closest(TEXT);
      const work = t.closest('.work');
      const h = text ? null : t.closest(HOVER);
      cur.classList.toggle('is-text', !!text);
      cur.classList.toggle('is-view', !!work);
      cur.classList.toggle('is-hover', !!h && !work);
      cur.classList.toggle('is-drag', !!t.closest('.jg') && !work);
      hoverEl = h;
    });

    /* ---------- Магнитные кнопки ---------- */
    const MAG = '.pill, .btn, .icon-btn, .service__arrow';
    const mags = new Map();                    // el → {x, y, tx, ty}
    const magOf = t => {
      const el = t.closest && t.closest(MAG);
      if (!el || el.closest('#jrActions')) return null;   // кнопки блока «Что я делаю» двигает journey.js
      return el;
    };
    const target = (el, cx, cy) => {
      const r = el.getBoundingClientRect();
      const k = el.classList.contains('service__arrow') ? 0.28 : 0.22;
      const lim = Math.min(10, Math.max(6, r.height * 0.18));
      return {
        tx: clamp((cx - (r.left + r.width / 2)) * k, -lim, lim),
        ty: clamp((cy - (r.top + r.height / 2)) * k * 1.2, -lim, lim)
      };
    };
    const state = el => { let s = mags.get(el); if (!s) { s = { x: 0, y: 0, tx: 0, ty: 0, on: false }; mags.set(el, s); } return s; };

    if (!env.reduced) {
      let active = null;
      document.addEventListener('pointermove', e => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        let el = magOf(e.target);
        // стрелка услуги тянется за курсором, пока он над всей строкой
        if (!el) { const sv = e.target.closest && e.target.closest('.service'); if (sv) el = sv.querySelector('.service__arrow'); }
        if (active && active !== el) { const s = state(active); s.tx = s.ty = 0; s.on = false; }
        active = el;
        if (el) { const s = state(el), t = target(el, e.clientX, e.clientY); s.tx = t.tx; s.ty = t.ty; s.on = true; }
      }, { passive: true });
      document.addEventListener('pointerout', e => {
        if (!active || (e.relatedTarget && active.contains(e.relatedTarget))) return;
        const rel = e.relatedTarget, sv = active.closest('.service');
        if (rel && sv && sv.contains(rel)) return;
        if (!rel) { const s = state(active); s.tx = s.ty = 0; s.on = false; active = null; }
      });
      window.addEventListener('scroll', () => {      // при прокрутке кнопка уезжает из-под курсора — отпускаем
        if (!active) return;
        const r = active.getBoundingClientRect();
        const box = active.closest('.service') ? active.closest('.service').getBoundingClientRect() : r;
        if (mx < box.left || mx > box.right || my < box.top || my > box.bottom) { const s = state(active); s.tx = s.ty = 0; s.on = false; active = null; }
      }, { passive: true });
    }

    /* ---------- Кадр ---------- */
    SR.loop.add((now, dt) => {
      const a = 1 - Math.pow(1 - 0.2, dt * 60);      // кольцо догоняет мягко, независимо от частоты кадров
      rx = lerp(rx, mx, env.reduced ? 1 : a); ry = lerp(ry, my, env.reduced ? 1 : a);
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      ring.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;

      const m = 1 - Math.pow(1 - 0.16, dt * 60);
      mags.forEach((s, el) => {
        s.x = lerp(s.x, s.tx, m); s.y = lerp(s.y, s.ty, m);
        if (!s.on && Math.abs(s.x) < 0.05 && Math.abs(s.y) < 0.05) { el.style.translate = ''; mags.delete(el); return; }
        el.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
      });
    });
  };
})();
