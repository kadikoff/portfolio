/* Путь клиента на сфере (ПК): прокрутка крутит шар, синяя линия пути идёт по нему от шага к шагу,
   на каждом новом шаге втыкается флажок, а справа появляется карточка шага (что делаю → что получает бизнес).
   Шаг 02 — фильм про NFC-метку, на нём прокрутка задерживается. На телефоне шар маленький сверху, карточки под ним. */
(function () {
  SR.journey = function () {
    const sec = document.getElementById('journey');
    if (!sec) return;
    const nodes = Array.from(sec.querySelectorAll('.jr__node'));
    const N = nodes.length;
    // телефонная раскладка (шар сверху) — тот же запрос, что в journey-globe.css; телефон, повёрнутый
    // боком (низкий экран), получает раскладку ПК: шар слева, карточка справа
    const mq = window.matchMedia('(max-width: 900px) and (min-height: 501px)');
    const mobile = () => mq.matches;

    // Слова в масках: «что делаю» выезжает по словам, следом «что получает бизнес» + маркер
    const words = (el, text, base) => {
      el.innerHTML = text.split(/\s+/).map((w, i) =>
        `<span class="jr__w"><span style="--wi:${(base + i * 0.045).toFixed(3)}s">${w}</span></span>`).join(' ');
    };
    nodes.forEach(n => {
      const d = n.querySelector('.jr__do'), g = n.querySelector('.jr__get');
      n._tag = n.querySelector('.jr__tag').textContent.trim();
      { const t = n.querySelector('.jr__tag'), [num, label] = n._tag.split(/\s*·\s*/);   // «03 · Смотрят» → номер, штрих, подпись
        if (label) t.innerHTML = `<b>${num}</b><i></i><span>${label}</span>`; }
      const doT = d.textContent.trim();
      words(d, doT, 0.2);
      words(g, g.textContent.trim(), 0.2 + doT.split(/\s+/).length * 0.045 + 0.3);
    });


    /* ---------- Сфера ---------- */
    const globe = document.getElementById('jrGlobe'), cvs = document.getElementById('jrDots'), ctx = cvs.getContext('2d');
    const route = document.getElementById('jrRoute'), pTrack = document.getElementById('jrTrack');
    const pBack = document.getElementById('jrBack'), pFront = document.getElementById('jrFront');
    const pTrackB = document.getElementById('jrTrackB'), pGlow = document.getElementById('jrGlow'), head = document.getElementById('jrHead');
    const flagsBox = document.getElementById('jrFlags');
    const TAU = Math.PI * 2, TILT = 0.34, cT = Math.cos(TILT), sT = Math.sin(TILT);
    const th = i => i * TAU / N;                                        // долгота шага на маршруте
    const lat = t => 0.17 * Math.sin(t * 2 + 0.6) + 0.07 * Math.sin(t * 3);   // маршрут слегка «гуляет» по широте
    let FRONT = 0.38;                                                   // активный флажок стоит чуть правее центра, к карточке (на телефоне — почти по центру)
    const phiOf = i => FRONT - th(i);
    // проекция точки шара (долгота t, широта la) при повороте phi: экранные x, y (−1…1) и глубина z (>0 — к нам)
    const proj = (t, la, phi) => {
      const cl = Math.cos(la), x = cl * Math.sin(t + phi), y0 = Math.sin(la), z0 = cl * Math.cos(t + phi);
      return [x, y0 * cT - z0 * sT, y0 * sT + z0 * cT];
    };
    // точки-«пыль» на поверхности (спираль Фибоначчи)
    const DOTS = 1500, dLat = new Float32Array(DOTS), dLon = new Float32Array(DOTS);
    for (let i = 0; i < DOTS; i++) { dLat[i] = Math.asin(1 - 2 * (i + 0.5) / DOTS); dLon[i] = i * Math.PI * (3 - Math.sqrt(5)); }
    const flags = nodes.map((n, i) => {
      const f = document.createElement('div');
      f.className = 'jf';
      f.innerHTML = `<i class="jf__dot"></i><span class="jf__pole"><span class="jf__flag">${n._tag}</span></span>`;
      flagsBox.appendChild(f);
      return f;
    });
    let R = 1, dpr = 1;
    const size = () => {
      FRONT = mobile() ? -0.12 : 0.38;
      R = globe.clientWidth / 2; dpr = Math.min(window.devicePixelRatio || 1, 2);
      cvs.width = cvs.height = Math.round(R * 2 * dpr);
      route.setAttribute('viewBox', `0 0 ${R * 2} ${R * 2}`);
      lastPhi = NaN;
    };
    let lastPhi = NaN, lastEnd = NaN;
    const P = (x, y) => `${(R + x * R).toFixed(1)},${(R - y * R).toFixed(1)}`;
    const draw = (phi, tEnd) => {
      if (Math.abs(phi - lastPhi) < 1e-4 && Math.abs(tEnd - lastEnd) < 1e-4) return;
      lastPhi = phi; lastEnd = tEnd;
      // точки
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      ctx.fillStyle = '#2a2f6b';
      const k = R * dpr, rr = Math.max(0.7, R / 260) * dpr;
      for (let i = 0; i < DOTS; i++) {
        const [x, y, z] = proj(dLon[i], dLat[i], phi);
        // обратная сторона шара видна сквозь него — мелко и бледно; лицевая — чётко, к краю гаснет
        if (z < 0) ctx.globalAlpha = 0.05 + 0.07 * -z;
        else ctx.globalAlpha = 0.1 + 0.3 * z;
        const r = z < 0 ? rr * 0.5 : rr * (0.6 + 0.55 * z);
        ctx.beginPath(); ctx.arc(k + x * k, k - y * k, r, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // маршрут: весь круг пунктиром (только видимая сторона), пройденная часть — синим, за шаром — бледно
      const seg = (t0, t1, front) => {
        let d = '', pen = false;
        for (let t = t0; t <= t1 + 1e-6; t += 0.025) {
          const tt = Math.min(t, t1), [x, y, z] = proj(tt, lat(tt), phi);
          if ((z > 0) === front) { d += (pen ? 'L' : 'M') + P(x, y); pen = true; } else pen = false;
        }
        return d;
      };
      pTrack.setAttribute('d', seg(0, TAU, true));
      pTrackB.setAttribute('d', seg(0, TAU, false));   // путь за шаром — пунктир сквозь шар
      const dF = tEnd > 0.001 ? seg(0, tEnd, true) : '';
      pFront.setAttribute('d', dF); pGlow.setAttribute('d', dF);
      // мягкое свечение на конце линии — «где мы сейчас»
      { const [hx, hy, hz] = proj(tEnd, lat(tEnd), phi);
        head.style.transform = `translate3d(${(R + hx * R).toFixed(1)}px, ${(R - hy * R).toFixed(1)}px, 0)`;
        head.style.opacity = tEnd > 0.001 && hz > 0 ? Math.min(1, hz * 3).toFixed(2) : 0; }
      pBack.setAttribute('d', tEnd > 0.001 ? seg(0, tEnd, false) : '');
      // флажки
      flags.forEach((f, i) => {
        const t = th(i), [x, y, z] = proj(t, lat(t), phi);
        const s = 0.72 + 0.28 * Math.max(z, 0);
        f.style.transform = `translate3d(${(R + x * R).toFixed(1)}px, ${(R - y * R).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
        f.style.opacity = z > 0 ? 1 : Math.max(0, 1 + z * 4.5).toFixed(3);
        f.style.zIndex = 100 + Math.round(z * 100);
        f.style.setProperty('--lean', (x * 22).toFixed(1) + 'deg');
      });
    };

    /* ---------- Фильм шага 02: всё считается от fs (0…1), только колёсиком ---------- */
    const F = document.getElementById('nfcFilm');
    const fA = F.querySelector('.film__a'), fB = F.querySelector('.film__b'), fD = F.querySelector('.film__d'), fC = F.querySelector('.film__c');
    const cam = F.querySelector('.film__cam'), hand = F.querySelector('.film__hand'), rings = F.querySelectorAll('.film__ring');
    const rv = F.querySelector('.rv'), rtEl = F.querySelector('.rt'), cam2 = F.querySelector('.film__cam2');
    const stars = Array.from(document.getElementById('filmStars').children), txt = document.getElementById('filmText');
    const send = document.getElementById('filmSend'), rate = document.getElementById('filmRate');
    const fill = document.getElementById('filmFill'), cnt = document.getElementById('filmCnt');
    const capN = document.getElementById('filmN'), cap = document.getElementById('filmCap');
    const REVIEW = 'Шикарный букет, собрали за 10 минут! Теперь только к вам';
    const ARR = '<svg class="arr arr--r" viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12h21M13.5 3.5 22 12l-8.5 8.5"/></svg>';   // та же стрелка, что везде на сайте
    const CAPS = ['Клиент прикладывает телефон к NFC-метке', 'Пять звёзд и отзыв за 10 секунд', 'Рейтинг на картах: 4,0 '+ARR+' 5,0', 'Следствие — к вам очередь'];
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const L = (a, b, t) => a + (b - a) * t;
    let lastCap = -1;
    const film = s => {
      // 1 (0–.3): метка крупно → отъезд, телефон ложится на метку, волны · склейка наездом в экран
      // 2 (.3–.6): отзыв крупно · 3 (.6–.78): рейтинг 4,0 → 5,0 · 4 (.78–1): отъезд от кассы, очередь
      const zIn = sm(0.28, 0.33, s);
      cam.style.transform = `scale(${(L(1.55, 1, sm(0, 0.2, s)) * L(1, 4.5, zIn)).toFixed(4)})`;
      cam.style.transformOrigin = `${L(50, 59, sm(0.2, 0.28, s)).toFixed(1)}% ${L(50, 62, sm(0.2, 0.28, s)).toFixed(1)}%`;
      const hp = sm(0.06, 0.21, s);
      hand.style.transform = `translate(${L(40, 0, hp).toFixed(2)}%, ${L(80, 0, hp).toFixed(2)}%) rotate(${L(20, 0, hp).toFixed(2)}deg)`;
      F.classList.toggle('is-tap', s > 0.21 && s < 0.34);
      rings.forEach((r, i) => { const t = (((s - 0.21) / 0.03 - i / 3) % 1 + 1) % 1; r.style.opacity = s > 0.21 && s < 0.29 ? (1 - t).toFixed(3) : 0; r.style.transform = `translate(-50%, -50%) scale(${(0.5 + t * 1.6).toFixed(3)})`; });
      fA.style.opacity = 1 - sm(0.3, 0.33, s);
      fB.style.opacity = sm(0.3, 0.33, s) * (1 - sm(0.58, 0.61, s));
      rv.style.transform = `scale(${L(1.15, 1, sm(0.3, 0.36, s)).toFixed(4)})`;
      const nStars = Math.floor(sm(0.34, 0.42, s) * 5 + 0.001);
      stars.forEach((st, i) => st.classList.toggle('is-on', i < nStars));
      const nCh = Math.round(sm(0.43, 0.53, s) * REVIEW.length);
      if (txt.textContent.length !== nCh) txt.textContent = REVIEW.slice(0, nCh);
      const sent = s > 0.55;
      send.classList.toggle('is-sent', sent); send.textContent = sent ? 'Спасибо за отзыв!' : 'Отправить';
      // рейтинг
      fD.style.opacity = sm(0.58, 0.61, s) * (1 - sm(0.77, 0.8, s));
      const rp = sm(0.63, 0.74, s), r = 4 + rp;
      rate.textContent = r.toFixed(1).replace('.', ',');
      fill.style.width = (r / 5 * 100).toFixed(1) + '%';
      cnt.textContent = '+' + Math.round(rp * 120) + ' отзывов';
      rtEl.style.transform = `scale(${(L(0.92, 1, sm(0.58, 0.64, s)) * L(1, 1.08, sm(0.72, 0.76, s) * (1 - sm(0.76, 0.78, s)))).toFixed(4)})`;
      // очередь
      fC.style.opacity = sm(0.77, 0.8, s);
      cam2.style.transform = `scale(${L(3.2, 1, sm(0.79, 0.97, s)).toFixed(4)})`;
      F.style.setProperty('--qp', sm(0.8, 0.98, s).toFixed(3));
      const ci = s < 0.31 ? 0 : s < 0.59 ? 1 : s < 0.78 ? 2 : 3;
      if (ci !== lastCap) { lastCap = ci; capN.textContent = (ci + 1) + ' / 4'; cap.innerHTML = CAPS[ci]; }
    };

    /* ---------- Раскладка прокрутки ---------- */
    // доли прокрутки: вступление, 8 шагов (02 с фильмом — длиннее), финал — круг замыкается
    // шаг = появление (T_IN: шар доворачивается, карточка приезжает сверху, прошлая уезжает вниз) + стоянка (HOLD: карточка
    // стоит, на ней по прокрутке выполняется действие). На шаге 02 стоянка — это фильм.
    const FI = Math.max(0, nodes.findIndex(n => n.querySelector('#nfcFilm')));   // шаг с фильмом про NFC
    const T_IN = 1.3, HOLD = nodes.map((_, i) => i === FI ? 3.4 : 0.9);
    // вступление: сначала стоянка HOLD0 — заголовок и кнопки стоят, лёгкий случайный скролл ничего не сдвигает; потом кнопки летят под шар
    const HOLD0 = 0.8, INTRO = HOLD0 + 0.6, OUT_A = 1.1, HOLD1 = 0.8, OUTRO = OUT_A + HOLD1,   // финал: замыкание круга, потом стоянка HOLD1 — «08 → 01» держится, блок не уезжает от лёгкого скролла
    W = HOLD.map(h => T_IN + h);
    const RHO = W.map(w => T_IN / w);                                   // доля шага на появление
    const TOTAL = INTRO + W.reduce((a, b) => a + b, 0) + OUTRO;
    const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const cl01 = t => Math.min(1, Math.max(0, t));
    SR.jrFilmAt = fs => (INTRO + W.slice(0, FI).reduce((a, b) => a + b, 0) + W[FI] * (RHO[FI] + fs * 0.95 * (1 - RHO[FI]))) / TOTAL;   // для проверки кадров фильма

    let active = -2, planted = -1, done = null;
    const setActive = a => {
      if (a === active) return;
      active = a;
      nodes.forEach((n, i) => { n.classList.toggle('is-on', i === a); n.classList.toggle('is-active', i === a); n.classList.toggle('is-past', i < a); });
      flags.forEach((f, i) => f.classList.toggle('is-active', i === a));
      sec.classList.toggle('is-focus', a >= 0);
    };
    const setPlanted = p => {
      if (p === planted) return;
      planted = p;
      flags.forEach((f, i) => f.classList.toggle('is-planted', i <= p));
    };

    /* ---------- Индикатор шагов справа ---------- */
    const navTrack = document.getElementById('jrNavTrack'), navFill = document.getElementById('jrNavFill'), navN = document.getElementById('jrNavN');
    // куда прокрутить, чтобы шаг i был открыт целиком (шар довернулся, карточка на месте)
    const stepQ = i => (INTRO + W.slice(0, i).reduce((a, b) => a + b, 0) + W[i] * Math.min(0.95, RHO[i] * 1.05)) / TOTAL;
    const navB = nodes.map((n, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'jr__nav-b'; b.style.setProperty('--y', (i / (N - 1) * 100) + '%');
      b.setAttribute('aria-label', n._tag);
      b.innerHTML = `<span>${String(i + 1).padStart(2, '0')}</span><i></i>`;
      b.addEventListener('click', () => SR.smooth.to(sec.getBoundingClientRect().top + window.scrollY + stepQ(i) * (sec.offsetHeight - SR.env.vh)));
      navTrack.appendChild(b);
      return b;
    });
    let navA = -2;
    const nav = (f, a, fs) => {
      navFill.style.setProperty('--f', (f / (N - 1)).toFixed(4));
      navB[FI].style.setProperty('--fs', fs.toFixed(3));
      navB[FI].classList.toggle('is-film', fs > 0 && fs < 1);
      if (a === navA) return;
      navA = a;
      const cur = a < 0 ? (done ? N - 1 : 0) : a;
      navN.textContent = String(cur + 1).padStart(2, '0');
      navB.forEach((b, i) => { b.classList.toggle('is-active', i === a); b.classList.toggle('is-done', a < 0 ? (done && true) : i < a); });
    };

    // Блок шага: метка → картинка → заголовок в одну строку → описание. Картинки у всех шагов одного размера (--uiw),
    // заголовок подбирается по длине самого длинного, чтобы все влезли в строку, а высота блоков одна — по самому высокому:
    // так верх карточки у всех шагов на одной линии
    const stageEl = document.getElementById('jrStage'), stickyEl = sec.querySelector('.jr__sticky'), ballEl = globe.querySelector('.jg__ball'), navEl = document.getElementById('jrNav');
    const dos = nodes.map(n => n.querySelector('.jr__do'));
    const setW = w => {
      stageEl.style.setProperty('--uiw', w.toFixed(0) + 'px');
      stageEl.style.setProperty('--dofs', '20px');
      const mw = Math.max(...dos.map(d => d.scrollWidth));
      const cap = mobile() ? 21 : 30;
      stageEl.style.setProperty('--dofs', Math.min(cap, 20 * w / mw * 0.97).toFixed(2) + 'px');
    };
    // ширина, при которой самый высокий блок влезает в высоту H
    const fitH = (W, H) => {
      let w = W;
      nodes.forEach(n => { const ui = n.querySelector('.ui'); w = Math.min(w, (H - (n.offsetHeight - ui.offsetHeight)) * ui.offsetWidth / ui.offsetHeight); });
      return w;
    };
    const uiWidth = () => {
      nodes.forEach(n => { n.style.removeProperty('--uiw'); n.style.height = ''; });
      let W, H, min;
      if (mobile()) {
        // телефон: место между шаром и кнопками (72 и 74 — поля под шапку и кнопки, как --top и --bot в CSS).
        // Считаем по 100svh — высоте при показанной адресной строке, в неё блок влезает всегда
        const pr = document.createElement('div'); pr.style.cssText = 'position:absolute;visibility:hidden;height:100vh;height:100svh';
        sec.appendChild(pr); const svh = pr.offsetHeight; pr.remove();
        W = stageEl.clientWidth; H = Math.min(stickyEl.clientHeight, svh) - 72 - globe.offsetWidth - 74 - 30; min = 150;
      } else {
        // ПК: справа до индикатора столько же, сколько слева от края шара до картинки; по высоте — в сцену
        const st = stageEl.getBoundingClientRect(), left = st.left + nodes[0].offsetLeft;
        const gap = left - ballEl.getBoundingClientRect().right;
        W = Math.max(240, navEl.getBoundingClientRect().left - gap - left); H = stageEl.clientHeight - 16; min = 160;
      }
      setW(W);
      for (let k = 0; k < 2; k++) { const w = fitH(W, H); if (w < W - 1) { W = Math.max(min, w); setW(W); } }
      const h = Math.max(...nodes.map(n => n.offsetHeight));
      nodes.forEach(n => { n.style.height = h + 'px'; });
    };
    // На вступлении кнопки стоят под заголовком (ПК — справа от шара, телефон — под шаром), при прокрутке их «засасывает» под шар —
    // летят с ускорением и вытягиваются по направлению полёта, вторая чуть отстаёт; на месте встают ровно
    const pills = Array.from(document.querySelectorAll('#jrActions .pill')), legendEl = sec.querySelector('.jr__legend');
    let flyD = null, flyT = -1;
    const measureFly = () => {
      pills.forEach(el => { el.style.transform = ''; });
      flyT = -1;
      if (SR.env.reduced) { flyD = null; return; }
      // легенду меряем без сдвига «ухода» заголовка, иначе при перезагрузке посреди блока старт съезжает
      const lg = legendEl.getBoundingClientRect(), b0 = pills[0].getBoundingClientRect();
      const off = sec.classList.contains('is-focus') || sec.classList.contains('is-done') ? -40 : 0;
      // левый край первой кнопки — под левым краем легенды (на телефоне ближе к тексту)
      flyD = { x: lg.left - b0.left, y: lg.bottom - off + (mobile() ? 28 : 36) - b0.top };
      flyD.a = Math.atan2(flyD.y, flyD.x);
    };
    const fly = t => {
      if (!flyD || Math.abs(t - flyT) < 0.0005) return;
      flyT = t;
      pills.forEach((el, i) => {
        const u = cl01((t - i * 0.1) / 0.9);
        if (u >= 1) { el.style.transform = ''; return; }
        const e = u * u * (1.6 - 0.6 * u);                // разгон к шару, как будто тянет
        const k = Math.sin(Math.PI * Math.pow(u, 1.3));   // растяжение: сильнее всего на середине пути
        const ang = (flyD.a * 180 / Math.PI).toFixed(2);
        el.style.transform = `translate(${(flyD.x * (1 - e)).toFixed(1)}px, ${(flyD.y * (1 - e)).toFixed(1)}px) rotate(${ang}deg) scale(${(1 + 0.24 * k).toFixed(3)}, ${(1 - 0.16 * k).toFixed(3)}) rotate(${-ang}deg)`;
      });
    };
    const sizeAll = () => { size(); uiWidth(); measureFly(); };
    sizeAll();
    if (document.fonts) document.fonts.ready.then(sizeAll);
    let rt; window.addEventListener('sr:resize', () => { clearTimeout(rt); rt = setTimeout(sizeAll, 150); });
    if (mq.addEventListener) mq.addEventListener('change', sizeAll);
    /* ---------- Шар можно крутить мышкой — свободно, как настоящий: без стоянок и тормозов, с инерцией броска.
       Линия на шаре работает как таймлайн: где она сейчас, тот шаг и показан справа.
       Как только снова крутят колесо (или жмут клавиши, или кликают по шкале) — страница встаёт ровно туда,
       где остановили шар, и дальше всё идёт по прокрутке. ---------- */
    const SUMW = W.reduce((a, b) => a + b, 0);
    let q = 0, dragOn = false, free = false, fPhi = 0, fVel = 0, curPhi = 0, lastX = 0, lastT = 0;
    globe.addEventListener('mousedown', e => e.preventDefault());   // не выделять текст и линию
    globe.addEventListener('pointerdown', e => {
      if (e.button !== 0 || mobile()) return;
      if (!free) { free = true; fPhi = curPhi; }
      dragOn = true; fVel = 0; lastX = e.clientX; lastT = performance.now();
      globe.setPointerCapture(e.pointerId); sec.classList.add('is-drag'); e.preventDefault();
      const sel = window.getSelection && window.getSelection(); if (sel) sel.removeAllRanges();
    });
    globe.addEventListener('pointermove', e => {
      if (!dragOn) return;
      const now = performance.now(), d = (e.clientX - lastX) / R;   // шар идёт ровно за мышью
      fPhi += d;
      fVel = fVel * 0.5 + 0.5 * d * 16 / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
    });
    const release = () => {
      if (!dragOn) return;
      dragOn = false; sec.classList.remove('is-drag'); sec.classList.add('was-dragged');
      if (performance.now() - lastT > 80) fVel = 0;                 // мышь остановили перед отпусканием — без броска
    };
    globe.addEventListener('pointerup', release);
    globe.addEventListener('pointercancel', release);
    // положение линии на пути по повороту шара (обратное к формуле phi ниже), 0…N по кругу
    const freeF = () => { const F = (FRONT + 0.5 * CREEP * STEP - fPhi) / STEP; return ((F % N) + N) % N; };
    // выход из свободного режима: страница встаёт туда, где сейчас линия
    const leaveFree = () => {
      if (!free) return;
      free = false; fVel = 0; dragOn = false; sec.classList.remove('is-drag');
      const F = freeF(), a = Math.floor(F), fr = F - a;
      const start = INTRO + W.slice(0, a).reduce((x, y) => x + y, 0);
      let U;
      if (fr <= CREEP) U = start + T_IN + fr / CREEP * HOLD[a];
      else { const k = (fr - CREEP) / (1 - CREEP); U = a + 1 < N ? start + W[a] + k * T_IN : INTRO + SUMW + k * 0.7 * OUT_A; }
      q = U / TOTAL;
      window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY + q * (sec.offsetHeight - SR.env.vh));
    };
    window.addEventListener('wheel', leaveFree, { capture: true, passive: true });
    window.addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) leaveFree(); }, true);
    navTrack.addEventListener('click', () => { free = false; fVel = 0; }, true);

    /* ---------- Кадр: всё считается от положения на пути F (0 = шаг 01, 1 = шаг 02 … 8 = круг замкнулся) ----------
       Линия и шкала справа не стоят на месте: пока читаем шаг, линия ползёт к следующему (CREEP шага),
       а при переходе шар доворачивается и линия добегает до флажка. */
    const CREEP = 0.35, STEP = TAU / N;
    // Действия на карточке (сообщения, строки, баннеры с --i) идут по прокрутке во время стоянки и откатываются назад
    const items = nodes.map(n => Array.from(n.querySelectorAll('[style*="--i"]')));
    const acts = (hi, h) => items.forEach((list, i) => list.forEach((el, j) => {
      const on = i !== hi ? i < hi : h > 0.06 + j * 0.8 / list.length;
      if (el._on !== on) { el._on = on; el.classList.toggle('is-shown', on); }
    }));
    // Смена карточек — лёгкий барабан без пересечений: текущая уходит вниз (чуть наклоняясь) и гаснет,
    // и только когда она почти ушла, сверху приезжает следующая. Пока карточка стоит — соседей не видно.
    const OUT = 0.55, IN0 = 0.45, TILT_C = 14;                         // доли перехода и наклон в градусах
    const easeO = t => 1 - (1 - t) * (1 - t), easeI = t => t * t;   // мягкие кривые — движение заметно на всём пути
    const drum = (D, fade = 0) => {
      const dy = SR.env.vh * (mobile() ? 0.1 : 0.3);
      nodes.forEach((n, i) => {
        const d = i - D;
        let y = 0, rot = 0, o = 0;
        if (d <= 0 && d > -1) {                                        // уходит вниз
          const t = easeI(cl01(-d / OUT));
          y = t * dy; rot = -t * TILT_C; o = 1 - t;
        } else if (d > 0 && d < 1) {                                   // приходит сверху
          const t = easeO(cl01((1 - d - IN0) / (1 - IN0)));
          y = -(1 - t) * dy; rot = (1 - t) * TILT_C; o = t;
        }
        o *= 1 - fade;
        if (o <= 0.002) { if (n._vis !== false) { n.style.visibility = 'hidden'; n._vis = false; } return; }
        if (n._vis !== true) { n.style.visibility = ''; n._vis = true; }
        n.style.transform = `translateY(calc(var(--ny, -50%) + ${y.toFixed(1)}px)) rotateX(${rot.toFixed(2)}deg)`;
        n.style.opacity = o.toFixed(3);
      });
    };
    SR.loop.add(() => {
      const r = sec.getBoundingClientRect(), vh = SR.env.vh;
      if (r.bottom < 0 || r.top > vh) return;
      if (free) {                                        // свободное вращение мышью
        if (!dragOn && Math.abs(fVel) > 1e-5) { fPhi += fVel; fVel *= 0.975; }
        const F = freeF(), a = Math.floor(F), fr = F - a;
        const sw = fr < 0.8 ? 0 : (fr - 0.8) / 0.2, D = a + sw * sw * (3 - 2 * sw);   // у следующего флажка карточка сменяется
        const fsF = a === FI ? cl01(fr / 0.8) : a > FI ? 1 : 0;
        curPhi = fPhi;
        draw(fPhi, F * STEP);
        film(fsF);
        setPlanted(a);
        setActive(a);
        drum(D, 0);
        acts(a, cl01(fr / 0.8));
        if (done) { done = false; sec.classList.remove('is-done'); }
        nav(Math.min(F, N - 1), a, a === FI ? fsF : 0);
        fly(1);
        return;
      }
      const target = cl01(-r.top / Math.max(sec.offsetHeight - vh, 1));
      q += (target - q) * 0.12;
      const U0 = q * TOTAL;
      let U = U0, F = 0, spin = 0, a = -1, p = -1, fs = 0, end = false, D = -1.3, fade = 0, hi = -1, h = 0, ahi = -1, ah = 0;
      if (U < INTRO) {                                   // вступление: заголовок, шар докручивается к первому шагу
        const ui = ease(cl01((U - HOLD0) / (INTRO - HOLD0)));
        spin = 1.4 * (1 - ui);
        D = L(-1.3, -1, ui);      // сверху уже виден силуэт первой карточки
      } else {
        U -= INTRO;
        let i = 0;
        while (i < N && U > W[i]) { U -= W[i]; i++; }
        if (i < N) {
          const u = U / W[i], k = u / RHO[i];
          h = cl01((u - RHO[i]) / (1 - RHO[i]));        // стоянка: 0…1
          if (k < 1) { F = i === 0 ? 0 : L(i - 1 + CREEP, i, ease(k)); D = L(i - 1, i, k * k * (3 - 2 * k)); }
          else { F = i + CREEP * h; D = i; hi = i; }
          // действия: уходящая карточка остаётся в законченном виде, новая начинает с чистого листа
          if (hi === i) { ahi = i; ah = h; } else { ahi = i - 1; ah = 1; }
          p = k > 0.55 ? i : i - 1;
          a = k > 0.55 ? i : i - 1;
          fs = i > FI ? 1 : i === FI ? cl01(h / 0.95) : 0;
        } else {                                         // финал: линия добегает до 01 и замыкает круг
          const u = cl01(U / OUT_A);
          const e = ease(cl01(u / 0.7));
          F = L(N - 1 + CREEP, N, e); D = L(N - 1, N - 0.6, e); fade = e;
          p = N - 1; a = u > 0.3 ? -1 : N - 1; fs = 1; end = u > 0.3; ahi = N - 1; ah = 1;
        }
      }
      // барабан карточек: D — какая карточка сейчас спереди (дробное), середина «чтения» шага — ровно спереди
      drum(D, fade);
      acts(ahi, ah);
      // активный флажок стоит у FRONT, пока линия ползёт — шар чуть доворачивается вместе с ней
      const phi = FRONT - F * STEP + CREEP * 0.5 * STEP + spin;
      curPhi = phi;
      draw(phi, F * STEP);
      film(fs);
      setPlanted(p);
      setActive(a);
      if (end !== done) { done = end; sec.classList.toggle('is-done', end); navA = -2; }
      nav(Math.min(F, N - 1), a, fs);
      fly(cl01((U0 - HOLD0) / ((INTRO - HOLD0) * 0.9)));
    });
  };
})();
