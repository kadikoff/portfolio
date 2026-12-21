/* Путь клиента на сфере (ПК): прокрутка крутит шар, синяя линия пути идёт по нему от шага к шагу,
   на каждом новом шаге втыкается флажок, а справа появляется карточка шага (что делаю → что получает бизнес).
   Шаг 02 — фильм про NFC-метку, на нём прокрутка задерживается. На телефоне шара нет: слева индикатор шагов, карточки по центру листаются снизу вверх. */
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
      if (mobile()) return;                                          // на телефоне шара нет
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
      b.addEventListener('click', () => SR.jrGo ? SR.jrGo(i + 1) : SR.smooth.to(sec.getBoundingClientRect().top + window.scrollY + stepQ(i) * (sec.offsetHeight - SR.env.vh)));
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
        W = nodes[0].clientWidth; H = Math.min(stickyEl.clientHeight, svh) - 72 - 74 - 30; min = 150;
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
      drumH = h;
    };
    // На вступлении кнопки стоят под заголовком (ПК — справа от шара, телефон — под шаром), при прокрутке их «засасывает» под шар —
    // летят с ускорением и вытягиваются по направлению полёта, вторая чуть отстаёт; на месте встают ровно
    const pills = Array.from(document.querySelectorAll('#jrActions .pill')), legendEl = sec.querySelector('.jr__legend');
    let flyD = null, flyT = -1, drumH = 0;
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
    // мышь — сразу берём шар; палец — только если повели вбок (вертикальный свайп листает шаги)
    let pend = null;
    const grab = e => {
      if (!free) { free = true; fPhi = curPhi; }
      dragOn = true; fVel = 0; lastX = e.clientX; lastT = performance.now();
      try { globe.setPointerCapture(e.pointerId); } catch (_) {}
      sec.classList.add('is-drag');
      const sel = window.getSelection && window.getSelection(); if (sel) sel.removeAllRanges();
    };
    globe.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') { if (e.button !== 0 || mobile()) return; grab(e); e.preventDefault(); return; }
      pend = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    globe.addEventListener('pointermove', e => {
      if (pend && e.pointerId === pend.id) {
        const dx = e.clientX - pend.x, dy = e.clientY - pend.y;
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { pend = null; grab(e); lastX = e.clientX; }
        else if (Math.abs(dy) > 10) pend = null;
        return;
      }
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
    globe.addEventListener('pointerup', () => { pend = null; release(); });
    globe.addEventListener('pointercancel', () => { pend = null; release(); });
    SR.jrDragging = () => dragOn || !!pend;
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
      if (SR.jrSnap) SR.jrSnap();
    };
    window.addEventListener('wheel', leaveFree, { capture: true, passive: true });
    window.addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) leaveFree(); }, true);
    navTrack.addEventListener('click', () => { free = false; fVel = 0; }, true);

    /* ---------- Пошаговый режим: один жест — один шаг, дальше всё идёт само ----------
       Кадр по-прежнему считается от прокрутки, но внутри блока прокручивает не человек, а скрипт: от остановки к остановке
       с заданной скоростью (переход ~0,9 с, действия на карточке ~0,75 с, фильм NFC ~8 с). Колесо, тачпад, свайп и клавиши
       внутри блока только дают команду «вперёд/назад». Защита от случайностей:
       · мёртвая зона — лёгкое касание (< 30 px колеса, < 45 px пальцем) ничего не делает;
       · инерция тачпада от того же жеста гасится — новый шаг только от нового движения;
       · пока идёт переход, команды не принимаются (блокировка ~1,2 с; фильм — первые 2 с);
       · жест во время фильма не перелистывает, а доматывает фильм до конца за 1 с.
       «Пропустить», «Смотреть списком», якоря и скроллбар выводят из режима. */
    const STOPS = (() => {
      const st = [0];
      for (let i = 0; i < N; i++) st.push(i === FI ? SR.jrFilmAt(1) * TOTAL : INTRO + W.slice(0, i).reduce((a, b) => a + b, 0) + W[i] * 0.97);
      st.push(INTRO + SUMW + OUT_A);
      return st;
    })();
    const LAST = STOPS.length - 1;
    // границы участков прокрутки и сколько секунд идёт каждый участок вперёд
    const SEGS = (() => {
      const g = [[0, HOLD0, 0.15, 0], [HOLD0, INTRO, 0.8, 1]];
      let u = INTRO;
      for (let i = 0; i < N; i++) {
        g.push([u, u + T_IN, 0.9, 1]);
        g.push([u + T_IN, u + W[i], i === FI ? 8 / 0.95 : 0.85, 0]);   // стоянка целиком: действия ~0,75 с, фильм ~8 с
        u += W[i];
      }
      g.push([u, u + OUT_A, 1.3, 1], [u + OUT_A, TOTAL, 0.25, 0]);
      return g;
    })();
    const zone = () => { const top = sec.getBoundingClientRect().top + window.scrollY; return { top, len: sec.offsetHeight - SR.env.vh }; };
    const yOf = U => { const z = zone(); return z.top + U / TOTAL * z.len; };
    const nearest = () => { const z = zone(), U = (window.scrollY - z.top) / z.len * TOTAL; let k = 0; STOPS.forEach((v, i) => { if (Math.abs(v - U) < Math.abs(STOPS[k] - U)) k = i; }); return k; };
    const RED = SR.env.reduced;
    let gAcc = 0, gLast = 0, gUsed = false, gPrev = 0;   // текущий жест колеса/тачпада
    const ST = { on: false, idx: 0, tw: null, lockUntil: 0, bypass: false, lastY: window.scrollY };
    const html = document.documentElement;
    const setTouchLock = v => { if (SR.env.touch) html.style.touchAction = v ? 'none' : ''; };
    const setY = y => {
      window.scrollTo(0, y);
      if (SR.smooth.enabled) { SR.smooth.y = SR.smooth.target = y; }
      ST.lastY = window.scrollY;
    };
    // твин по участкам: от U0 до U1; вперёд — по скоростям SEGS, назад — ровно за back секунд
    const tween = (U0, U1, opt = {}) => {
      const parts = [];
      if (U1 >= U0 && !opt.dur) {
        SEGS.forEach(([a, b, d, e]) => { const lo = Math.max(a, U0), hi = Math.min(b, U1); if (hi > lo + 1e-6) parts.push([lo, hi, d * (hi - lo) / (b - a), e]); });
      } else parts.push([U0, U1, opt.dur || 0.8, 1]);
      if (RED) parts.forEach(p => { p[2] = 0.001; });
      const total = parts.reduce((a, p) => a + p[2], 0);
      ST.tw = { parts, t0: performance.now(), total, done: opt.done, speed: 1, el: 0 };
      return total;
    };
    const stepTo = (k, opt = {}) => {
      const now = performance.now();
      const from = ST.tw ? ST.cur : STOPS[ST.idx];
      const fwd = k > ST.idx;
      const total = tween(from, STOPS[k], fwd && k === ST.idx + 1 ? {} : { dur: opt.dur || (fwd ? 1.1 : 0.8) });
      // блокировка: переход и основные действия; у фильма — первые 2 с
      let lock = fwd && k === ST.idx + 1 ? Math.min(total, (k - 1 === FI ? 0.9 + 2 : 1.2)) : total;
      if (RED) lock = 0.3;
      ST.lockUntil = now + lock * 1000;
      ST.film = fwd && k - 1 === FI && k === ST.idx + 1;
      ST.idx = k;
    };
    const engage = k => {
      ST.on = true; ST.bypass = false; setTouchLock(true); ST.grabUntil = performance.now() + (SR.env.touch ? 900 : 0); ST.lastY = window.scrollY;
      gUsed = true; gLast = performance.now();   // остаток жеста, которым въехали в блок, шаг не листает
      ST.idx = k; ST.tw = null; ST.cur = STOPS[k];
      tween((window.scrollY - zone().top) / zone().len * TOTAL, STOPS[k], { dur: 0.45 });
      ST.lockUntil = performance.now() + 450;
    };
    const stopMode = (bypass) => { ST.on = false; ST.tw = null; ST.bypass = !!bypass; setTouchLock(false); };
    // выход из блока: вниз — за конец блока, вверх — над его началом; дальше обычная прокрутка
    const leave = dir => {
      const z = zone(), y0 = window.scrollY, y1 = dir > 0 ? z.top + z.len + SR.env.vh * 0.12 : z.top - SR.env.vh * 0.3;
      stopMode(true);
      const t0 = performance.now(), D = RED ? 1 : 700;
      ST.exit = t => { const k = Math.min(1, (t - t0) / D), e = k * k * (3 - 2 * k); setY(y0 + (y1 - y0) * e); if (k >= 1) ST.exit = null; };
    };
    // команда «вперёд/назад»
    const command = dir => {
      const now = performance.now();
      if (now < ST.lockUntil) return;
      if (ST.tw && dir > 0) {                              // ещё идёт показ
        if (ST.film) { ST.tw.speed = Math.max(1, (ST.tw.total - ST.tw.el) / 1); ST.film = false; return; }   // фильм доматывается за 1 с
        ST.tw.speed = 6; ST.queued = 1; return;            // действия карточки — быстро до конца, потом дальше
      }
      if (dir > 0) { if (ST.idx >= LAST) return leave(1); stepTo(ST.idx + 1); }
      else { if (ST.idx <= 0) return leave(-1); stepTo(ST.idx - 1); }
    };
    SR.jrGo = k => { if (!ST.on) engage(nearest()); stepTo(Math.max(0, Math.min(LAST, k)), { dur: 1.1 }); };
    SR.jrSnap = () => engage(nearest());
    SR.jrST = ST;   // для проверки

    // колесо и тачпад (ПК): жест = серия событий; инерция того же жеста гасится
    SR.smooth.gate = d => {
      const now = performance.now(), z = zone(), y = SR.smooth.target;
      const inside = window.scrollY > z.top - 2 && window.scrollY < z.top + z.len + 2;
      if (ST.exit) { gLast = now; gPrev = d; return true; }      // выезжаем из блока — остаток жеста гасим
      if (!ST.on) {
        if (free) return false;
        if (ST.armed) { gLast = now; gPrev = d; return true; }   // уже едем к границе блока — остаток жеста гасим
        if (ST.bypass) {
          if (inside && Math.abs(SR.smooth.target - SR.smooth.y) < 2) { engage(nearest()); return true; }
          return false;
        }
        if (inside) { engage(nearest()); return true; }
        // подъезжаем к блоку — останавливаемся ровно на его границе
        if (d > 0 && y < z.top && y + d >= z.top) { SR.smooth.target = z.top; ST.armed = 1; return true; }
        if (d < 0 && y > z.top + z.len && y + d <= z.top + z.len) { SR.smooth.target = z.top + z.len; ST.armed = -1; return true; }
        return false;
      }
      const a = Math.abs(d);
      // новый жест: пауза > 180 мс, смена направления или резкий рост силы (новый взмах во время инерции)
      if (now - gLast > 180 || Math.sign(d) !== Math.sign(gPrev) || (a > 18 && a > Math.abs(gPrev) * 1.8)) { gAcc = 0; gUsed = false; }
      gLast = now; gPrev = d; gAcc += d;
      if (!gUsed && Math.abs(gAcc) > 30) { gUsed = true; command(Math.sign(gAcc)); }
      return true;
    };
    // кнопки и якоря («Пропустить», «Смотреть списком», меню) — выпускаем из режима до того, как они поедут
    document.addEventListener('click', e => { if (ST.on && e.target.closest('a[href^="#"], [data-scroll-to]') && !e.target.closest('.jr__nav')) stopMode(true); }, true);
    // клавиши
    window.addEventListener('keydown', e => {
      if (!ST.on || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^(ArrowDown|PageDown| )$/.test(e.key) && !e.shiftKey) { e.preventDefault(); command(1); }
      else if (/^(ArrowUp|PageUp)$/.test(e.key) || (e.key === ' ' && e.shiftKey)) { e.preventDefault(); command(-1); }
      else if (/^(Home|End)$/.test(e.key)) stopMode(true);
    });
    // телефон: свайп = шаг; пока режим включён, страница пальцем не листается (touch-action: none)
    // шаг срабатывает уже на ходу, когда палец прошёл 40 px (как на ПК: чуть сдвинул — дальше само); короткий быстрый
    // взмах (> 20 px) — по отпусканию. Одно касание — не больше одного шага
    let tY = 0, tX = 0, tT = 0, tUsed = false, tDown = false;
    const tStart = e => { tDown = true; tUsed = !ST.on; tY = e.touches[0].clientY; tX = e.touches[0].clientX; tT = performance.now(); };
    const tMove = e => {
      if (!ST.on) return;
      if (e.cancelable) e.preventDefault();
      if (tUsed || dragOn) return;
      const dy = tY - e.touches[0].clientY, dx = e.touches[0].clientX - tX;
      if (Math.abs(dx) > Math.abs(dy)) return;                        // повели вбок — это кручение шара, не шаг
      if (Math.abs(dy) >= 40) {
        tUsed = true;
        if (free) { leaveFree(); return; }                            // шар крутили пальцем — встаём на шаг, где линия
        command(Math.sign(dy));
      }
    };
    const tEnd = e => {
      tDown = false;
      if (!ST.on || tUsed || dragOn) return;
      tUsed = true;
      const dy = tY - e.changedTouches[0].clientY, dx = e.changedTouches[0].clientX - tX, v = Math.abs(dy) / Math.max(1, performance.now() - tT);
      if (Math.abs(dy) > 20 && Math.abs(dy) > Math.abs(dx) && v > 0.4) { if (free) leaveFree(); else command(Math.sign(dy)); }
    };
    // и на document, и на window: Safari надёжнее отменяет прокрутку пальцем со слушателя на document
    document.addEventListener('touchstart', tStart, { passive: true });
    document.addEventListener('touchmove', tMove, { passive: false });
    window.addEventListener('touchmove', e => { if (ST.on && e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener('touchend', tEnd, { passive: true });
    document.addEventListener('touchcancel', () => { tDown = false; }, { passive: true });

    SR.loop.add(() => {
      const now = performance.now(), z = zone(), y = window.scrollY;
      if (ST.exit) { ST.exit(now); return; }
      const inside = y > z.top - 2 && y < z.top + z.len + 2;
      if (!ST.on) {
        if (free) { ST.lastY = y; return; }
        if (ST.bypass) { if (!inside) ST.bypass = false; ST.lastY = y; return; }
        // ПК: доехали до границы блока
        if (ST.armed && Math.abs(y - (ST.armed > 0 ? z.top : z.top + z.len)) < 3) { const k = ST.armed > 0 ? 0 : LAST; ST.armed = 0; engage(k); return; }
        // телефон и прочее: прокрутка пересекла границу блока
        const p = ST.lastY;
        if (SR.env.touch && p < z.top && y >= z.top && y - z.top < SR.env.vh) { html.style.overflow = 'hidden'; setY(z.top); requestAnimationFrame(() => { html.style.overflow = ''; }); engage(0); return; }
        if (SR.env.touch && p > z.top + z.len && y <= z.top + z.len && z.top + z.len - y < SR.env.vh) { html.style.overflow = 'hidden'; setY(z.top + z.len); requestAnimationFrame(() => { html.style.overflow = ''; }); engage(LAST); return; }
        // оказались посреди блока (перезагрузка, скроллбар) — встаём на ближайший шаг, когда прокрутка успокоится
        if (inside && y > z.top + 2 && y < z.top + z.len - 2) {
          if (Math.abs(y - ST.lastY) < 0.5) { ST.still = (ST.still || 0) + 1; if (ST.still > 12) { ST.still = 0; engage(nearest()); } }
          else ST.still = 0;
        }
        ST.lastY = y;
        return;
      }
      // режим включён: прокрутку сдвинул кто-то другой (кнопка, якорь, скроллбар) — отпускаем
      if (Math.abs(y - ST.lastY) > 3 || (SR.smooth.enabled && Math.abs(SR.smooth.target - y) > 3)) {
        // телефон: палец или инерция всё-таки сдвинули страницу (браузер не дал отменить прокрутку) — режим не выключаем,
        // а возвращаем страницу на место. Выпускают из режима только кнопки и якоря (слушатель click выше)
        if (!(SR.env.touch || now < ST.grabUntil)) { stopMode(true); return; }
      }
      if (!ST.tw) { setY(yOf(STOPS[ST.idx])); return; }
      const tw = ST.tw, dt = (now - (tw.last || tw.t0)) / 1000;
      tw.last = now; tw.el = Math.min(tw.total, tw.el + dt * tw.speed);
      let t = tw.el, U = tw.parts[tw.parts.length - 1][1];
      for (const [a, b, d, e] of tw.parts) {
        if (t <= d) { let k = d > 0 ? t / d : 1; if (e) k = k * k * (3 - 2 * k); U = a + (b - a) * k; break; }
        t -= d;
      }
      ST.cur = U;
      setY(yOf(U));
      if (tw.el >= tw.total) {
        ST.tw = null; ST.film = false;
        if (ST.queued) { ST.queued = 0; ST.lockUntil = 0; command(1); }
      }
    });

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
    // Телефон: настоящий барабан. Карточки сидят на цилиндре через угол A: текущая — спереди, соседние сверху и снизу
    // загибаются назад и тают — чем дальше от передней, тем прозрачнее. Свайп вверх крутит барабан вверх
    const DRUM_A = 50 * Math.PI / 180;
    const drumM = (D, fade) => {
      const R = drumH * 0.94 / (2 * Math.sin(DRUM_A / 2));
      nodes.forEach((n, i) => {
        const d = i - D, ad = Math.abs(d);
        let o = ad <= 1 ? 1 - 0.84 * ad : 0.16 * (1 - (ad - 1) / 0.8);
        o *= 1 - fade;
        if (o <= 0.003) { if (n._vis !== false) { n.style.visibility = 'hidden'; n._vis = false; } return; }
        if (n._vis !== true) { n.style.visibility = ''; n._vis = true; }
        const a = d * DRUM_A, y = R * Math.sin(a), z = R * (Math.cos(a) - 1);
        n.style.transform = `translateY(calc(-50% + ${y.toFixed(1)}px)) translateZ(${z.toFixed(1)}px) rotateX(${(-a * 180 / Math.PI).toFixed(2)}deg)`;
        n.style.opacity = o.toFixed(3);
      });
    };
    const drum = (D, fade = 0) => {
      if (mobile() && drumH) return drumM(D, fade);
      // на телефоне наоборот, как при листании пальцем: текущая уходит вверх, следующая выезжает снизу
      const dy = SR.env.vh * (mobile() ? -0.1 : 0.3), tc = mobile() ? -TILT_C : TILT_C;
      nodes.forEach((n, i) => {
        const d = i - D;
        let y = 0, rot = 0, o = 0;
        if (d <= 0 && d > -1) {                                        // уходит вниз
          const t = easeI(cl01(-d / OUT));
          y = t * dy; rot = -t * tc; o = 1 - t;
        } else if (d > 0 && d < 1) {                                   // приходит сверху
          const t = easeO(cl01((1 - d - IN0) / (1 - IN0)));
          y = -(1 - t) * dy; rot = (1 - t) * tc; o = t;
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
