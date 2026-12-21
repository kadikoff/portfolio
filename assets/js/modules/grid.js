/* Отладка сетки: клавиша G показывает и прячет колонки (--cols, --gutter, поля --edge).
   Слой не ловит мышь и скрыт по умолчанию — посетители его не видят. */
(function () {
  SR.grid = function () {
    const el = document.createElement('div');
    el.className = 'grid-overlay';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i></i>'.repeat(12);
    document.body.appendChild(el);
    const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key !== 'g' && e.key !== 'G' && e.key !== 'п' && e.key !== 'П') return;
      const t = e.target;
      if (t && t.closest && t.closest(TYPING)) return;
      el.classList.toggle('is-on');
    });
  };
})();
