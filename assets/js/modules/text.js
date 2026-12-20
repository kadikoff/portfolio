/* Текстовые эффекты:
   [data-split]  — строки/слова выезжают из-под маски при появлении;
   [data-reveal] — блок всплывает при появлении;
   [data-roll]   — буквы «перекатываются» при наведении на ближайшую ссылку/кнопку. */
(function () {
  /* ---------- Разбивка заголовков на слова в масках ---------- */
  SR.split = function (root) {
    root.querySelectorAll('.line').forEach((line, li) => {
      const nodes = Array.from(line.childNodes);
      line.textContent = '';
      let i = 0;
      nodes.forEach(node => {
        if (node.nodeType === 3) {
          node.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { line.appendChild(document.createTextNode(' ')); return; }
            line.appendChild(wrap(document.createTextNode(part), li, i++));
          });
        } else if (node.classList && node.classList.contains('no-split')) {
          line.appendChild(node);
        } else {
          line.appendChild(wrap(node, li, i++));
        }
      });
    });
    function wrap(node, li, i) {
      const mask = document.createElement('span');
      mask.className = 'w';
      const inner = document.createElement('span');
      inner.className = 'w__i';
      inner.style.transitionDelay = (li * 0.09 + i * 0.035).toFixed(3) + 's';
      inner.appendChild(node);
      mask.appendChild(inner);
      return mask;
    }
  };

  /* ---------- Оптическое выравнивание ----------
     У каждой буквы слева есть «воздух» (side bearing): у кегля 150px это 8–13px.
     Из-за него крупные заголовки визуально стоят правее логотипа и мелкого текста.
     Сдвигаем каждую строку влево ровно на воздух её первой буквы, чтобы край
     чернил совпадал с сеткой (--edge). Мелкий текст (< 20px) не трогаем — там 1–2px. */
  SR.optical = function () {
    const sel = '.line, .logo, h1, h2, h3, .work__title [data-roll], .reel__cap-title, .next__title, [data-optical]';
    const cv = document.createElement('canvas').getContext('2d');
    const run = () => {
      document.querySelectorAll(sel).forEach(el => {
        if (el.querySelector(sel)) return;                     // внутри есть своя цель (строки, [data-roll]) — правим её, иначе сдвиг удвоится
        el.style.marginLeft = '';
        // строка, разбитая на слова (.w), может сама переноситься — правим первое слово каждой визуальной строки
        const words = el.querySelectorAll(':scope > .w');
        if (words.length) {
          words.forEach(w => (w.style.marginLeft = ''));
          let top = null;
          words.forEach(w => { if (w.offsetTop !== top) { top = w.offsetTop; shift(w, w); } });
          return;
        }
        shift(el, el);
      });
    };
    const shift = (el, target) => {
      {
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let n; while ((n = tw.nextNode()) && !/\S/.test(n.textContent));
        if (!n) return;
        const ch = n.textContent.trim()[0];
        const cs = getComputedStyle(n.parentElement);
        const fs = parseFloat(cs.fontSize);
        if (fs < 20) return;
        cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const bearing = -cv.measureText(ch).actualBoundingBoxLeft;  // > 0 — чернила начинаются правее
        if (bearing > 0.5) target.style.marginLeft = (-bearing).toFixed(1) + 'px';
      }
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(run);
    let t; window.addEventListener('sr:resize', () => { clearTimeout(t); t = setTimeout(run, 150); });
    SR.optical.run = run;
  };

  /* ---------- Перекат букв ---------- */
  SR.roll = function (scope = document) {
    scope.querySelectorAll('[data-roll]:not(.is-rolled)').forEach(el => {
      const text = el.textContent;
      el.textContent = '';
      el.setAttribute('aria-label', text);
      el.classList.add('is-rolled', 'roll');
      [...text].forEach((ch, i) => {
        const c = document.createElement('span');
        c.className = 'roll__c';
        c.setAttribute('aria-hidden', 'true');
        c.style.setProperty('--d', (i * 0.018).toFixed(3) + 's');
        const t = ch === ' ' ? '\u00a0' : ch;
        c.innerHTML = `<span>${t}</span><span>${t}</span>`;
        el.appendChild(c);
      });
    });
  };

  /* ---------- Появление ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  SR.reveal = function (scope = document) {
    scope.querySelectorAll('[data-split]').forEach(el => {
      if (!el.dataset.splitDone) { SR.split(el); el.dataset.splitDone = '1'; }
      if (!el.closest('.hero')) io.observe(el);
    });
    scope.querySelectorAll('[data-reveal]').forEach(el => { if (!el.closest('.hero')) io.observe(el); });
  };
})();
