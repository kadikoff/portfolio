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

    /* ---------- Раскладка прокрутки ----------
       Обычная прокрутка, без перехвата: всё идёт ровно за колесом или пальцем. Единица U — одна смена карточки.
       Вступление (INTRO: кнопки улетают под шар) → 8 карточек, карточка i стоит спереди при U = INTRO + i + 1 →
       финал (OUT_A: круг замыкается, «08 → 01»). Когда прокрутка остановилась, барабан доворачивается к ближайшей остановке. */
    const FI = Math.max(0, nodes.findIndex(n => n.querySelector('#nfcFilm')));   // шаг с фильмом про NFC
    // финал по длине как вступление: на телефоне переход с последней карточки на финал — зеркало перехода с заголовка на первую
    const HOLD0 = 0.12, INTRO = 1.6, OUT_A = INTRO, HOLD1 = 0.25;
    const TOTAL = INTRO + N + OUT_A + HOLD1;
    const STOPS = [0, ...nodes.map((_, i) => INTRO + i + 1), INTRO + N + OUT_A];
    const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const cl01 = t => Math.min(1, Math.max(0, t));
    SR.jrFilmAt = () => (INTRO + FI + 1) / TOTAL;   // для проверки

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
    const navB = nodes.map((n, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'jr__nav-b'; b.style.setProperty('--y', (i / (N - 1) * 100) + '%');
      b.setAttribute('aria-label', n._tag);
      b.innerHTML = `<span>${String(i + 1).padStart(2, '0')}</span><i></i>`;
      b.addEventListener('click', () => goU(STOPS[i + 1]));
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
    let stH = stickyEl.offsetHeight;   // высота «липкой» сцены (см. zone)
    // карточки — в отдельной обёртке-барабане (своя перспектива и маска сверху)
    const drumEl = document.createElement('div'); drumEl.className = 'jr__drum';
    let navOn = false;   // индикатор приклеен к последней карточке (телефон, финал — navStick)
    nodes[0].before(drumEl); nodes.forEach(n => drumEl.appendChild(n));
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
    const endEl = sec.querySelector('.jr__end');
    let flyD = null, flyE = null, flyT = -1, flyW = null, drumH = 0;
    const measureFly = () => {
      pills.forEach(el => { el.style.transform = ''; });
      endEl.style.cssText = ''; endK = -1;
      flyT = -1; flyE = null;
      if (SR.env.reduced) { flyD = null; return; }
      // легенду меряем без сдвига «ухода» заголовка, иначе при перезагрузке посреди блока старт съезжает
      const lg = legendEl.getBoundingClientRect(), b0 = pills[0].getBoundingClientRect();
      const off = 0;
      // левый край первой кнопки — под левым краем легенды (на телефоне ближе к тексту)
      flyD = { x: lg.left - b0.left, y: lg.bottom - off + (mobile() ? 28 : 36) - b0.top };
      flyD.ih = window.innerHeight;
      // телефон, финал: кнопки снизу встают под финальный текст так же, как на старте стоят под легендой
      if (mobile()) { const er = endEl.getBoundingClientRect(); flyE = { x: lg.left - b0.left, y: er.bottom + 28 - b0.top, ih: flyD.ih }; }
    };
    // t: 0 — кнопки под текстом, 1 — внизу экрана; f — куда (под легендой на старте или под финальным текстом)
    const fly = (t, f = flyD) => {
      if (!f || (f === flyW && (t === flyT || (Math.abs(t - flyT) < 0.0005 && t > 0 && t < 1)))) return;
      flyT = t; flyW = f;
      // кнопки внизу ходят вместе с адресной строкой (на сколько выросло окно — на столько ниже), а текст стоит:
      // путь до места под текстом длиннее на столько же
      const fy = f.y - (window.innerHeight - f.ih), ang = (Math.atan2(fy, f.x) * 180 / Math.PI).toFixed(2);
      pills.forEach((el, i) => {
        const u = cl01((t - i * 0.1) / 0.9);
        if (u >= 1) { el.style.transform = ''; return; }
        const e = 0.5 - 0.5 * Math.cos(Math.PI * u);      // разгон до середины пути, потом плавное торможение
        const k = Math.sin(Math.PI * u);                  // лёгкое растяжение: сильнее всего на середине пути
        el.style.transform = `translate(${(f.x * (1 - e)).toFixed(1)}px, ${(fy * (1 - e)).toFixed(1)}px) rotate(${ang}deg) scale(${(1 + 0.12 * k).toFixed(3)}, ${(1 - 0.08 * k).toFixed(3)}) rotate(${-ang}deg)`;
      });
    };
    // Заголовок раздела при прокрутке уезжает наверх, уменьшается и остаётся там, пока крутятся карточки;
    // подзаголовок и легенда растворяются (вверх, размываясь). Карточки под заголовком растворяются маской барабана
    // (прозрачность, а не заливка цветом фона — сквозь неё видны разводы от курсора)
    const titleEl = sec.querySelector('.jr__title'), fadeEls = [sec.querySelector('.jr__sub'), legendEl];
    const centerEl = sec.querySelector('.jr__center'), tagEl = nodes[0].querySelector('.jr__tag');
    let dock = null, dockK = -1;
    const measureDock = () => {
      titleEl.style.transform = ''; fadeEls.forEach(el => { el.style.cssText = ''; });
      dockK = -1;
      const tr = titleEl.getBoundingClientRect(), st = stickyEl.getBoundingClientRect(), sg = stageEl.getBoundingClientRect();
      const m = mobile(), top = m ? 80 : 96;                       // куда встаёт заголовок (от верха экрана, под шапкой)
      const sc = (m ? 21 : 30) / parseFloat(getComputedStyle(titleEl).fontSize);
      dock = { dy: top - (tr.top - st.top), sc };
      // по горизонтали: ПК — на одну вертикаль с левым краем карточек, телефон — по левому краю KADIKOFF
      dock.dx = m ? logoLeft() - tr.left : (nodes[0].offsetLeft + tagEl.offsetLeft) - (centerEl.offsetLeft + titleEl.offsetLeft);
      const bot = top + tr.height * sc - (sg.top - st.top);         // низ заголовка от верха барабана
      drumEl.style.setProperty('--va', (bot - 6).toFixed(0) + 'px');
      drumEl.style.setProperty('--vb', (bot + 64).toFixed(0) + 'px');
    };
    let endK = -1;
    const applyEnd = k => {                // k: 0 — финального текста нет, 1 — стоит на месте
      if (k === endK || (Math.abs(k - endK) < 0.001 && k > 0 && k < 1)) return;   // крайние значения — всегда точно
      endK = k;
      const o = cl01(1 - (1 - k) * 1.15);
      endEl.style.opacity = o.toFixed(3);
      endEl.style.transform = k < 1 ? `translateY(${(28 * (1 - k)).toFixed(1)}px)` : '';
      endEl.style.filter = k < 1 && o > 0 ? `blur(${((1 - k) * 8).toFixed(1)}px)` : 'none';
      endEl.style.visibility = o > 0 ? '' : 'hidden';
    };
    const applyDock = k => {
      if (!dock || k === dockK || (Math.abs(k - dockK) < 0.001 && k > 0 && k < 1)) return;
      dockK = k;
      titleEl.style.transform = k ? `translate3d(${(dock.dx * k).toFixed(1)}px, ${(dock.dy * k).toFixed(1)}px, 0) scale(${(1 - (1 - dock.sc) * k).toFixed(4)})` : '';
      const o = cl01(1 - k * 1.15);
      fadeEls.forEach(el => {
        el.style.opacity = o.toFixed(3);
        el.style.transform = k ? `translateY(${(-28 * k).toFixed(1)}px)` : '';
        el.style.filter = k > 0 && o > 0 ? `blur(${(k * 8).toFixed(1)}px)` : '';
        el.style.visibility = o > 0 ? '' : 'hidden';
      });
      const vk = cl01((k - 0.3) / 0.7);
      drumEl.style.setProperty('--vk', vk.toFixed(3));
      drumEl.classList.toggle('is-masked', vk > 0);
    };
    // Телефон: барабан встаёт так, чтобы метка карточки (синяя цифра) была на одной линии с первым кружком индикатора слева
    const logoEl = document.querySelector('.logo');
    // левый край KADIKOFF по разметке (без анимаций шапки при загрузке): сумма offsetLeft до фиксированной шапки
    const logoLeft = () => { let x = 0, el = logoEl; while (el) { x += el.offsetLeft; el = el.offsetParent; } return x; };
    const alignDrum = () => {
      drumEl.style.setProperty('--dsh', '0px');
      navEl.style.left = '';
      if (!mobile()) return;
      // индикатор: левый край кружков — по левому краю KADIKOFF
      { const i0 = navB[0].querySelector('i');                     // кружок стоит в кнопке с отступом слева (offsetLeft)
        navEl.style.left = Math.round(logoLeft() - stageEl.getBoundingClientRect().left - navTrack.offsetLeft - i0.offsetLeft) + 'px'; }
      const n = nodes[0], t = n.querySelector('.jr__tag'), sg = stageEl.getBoundingClientRect();
      navEl.style.transform = ''; navEl.style.opacity = ''; navEl.style.transition = ''; navOn = false;
      const dot = navB[0].querySelector('i').getBoundingClientRect();
      const tagC = n.offsetTop - n.offsetHeight / 2 + t.offsetTop + t.offsetHeight / 2;
      drumEl.style.setProperty('--dsh', (dot.top + dot.height / 2 - sg.top - tagC).toFixed(1) + 'px');
      // индикатор приходит с первой карточкой и уходит с последней — поворачивается вокруг той же оси (центр карточки; у всех карточек он один)
      const nr = navEl.getBoundingClientRect(), last = nodes[N - 1];
      navEl.style.transformOrigin = `0 ${(sg.top + last.offsetTop - nr.top).toFixed(1)}px`;
    };
    // высота видимой части окна (адресная строка показана — меньше): по ней кнопки внизу стоят над строкой (--ih в CSS),
    // и на неё же поправляем, куда кнопки прилетают под текст на старте — иначе они наезжают на подзаголовок
    // Высота сцены --sh: наибольшая видимая высота окна при этой ширине (строка спрятана), но не меньше 100lvh.
    // Не полагаемся только на lvh: в части браузеров он меньше реального окна со спрятанной строкой — сцена выходила
    // короче экрана, кнопки уезжали за её низ. Высота только растёт, поэтому сцена не дёргается туда-сюда
    let maxIH = 0, ihW = 0;
    const lvhProbe = document.createElement('div'); lvhProbe.style.cssText = 'position:absolute;top:0;visibility:hidden;pointer-events:none;height:100vh;height:100lvh';
    const setIH = () => {
      const w = document.documentElement.clientWidth, ih = window.innerHeight;
      if (w !== ihW) { ihW = w; maxIH = 0; }
      sec.appendChild(lvhProbe); const lvh = lvhProbe.offsetHeight; lvhProbe.remove();
      maxIH = Math.max(maxIH, ih, lvh);
      sec.style.setProperty('--sh', maxIH + 'px');
      sec.style.setProperty('--ih', ih + 'px');
      stH = stickyEl.offsetHeight; flyT = -1;
    };
    window.addEventListener('resize', setIH);
    const sizeAll = () => { setIH(); size(); uiWidth(); alignDrum(); measureDock(); measureFly(); };
    sizeAll();
    if (document.fonts) document.fonts.ready.then(sizeAll);
    let rt; window.addEventListener('sr:resize', () => { clearTimeout(rt); rt = setTimeout(sizeAll, 150); });
    if (mq.addEventListener) mq.addEventListener('change', sizeAll);
    /* ---------- Шар можно крутить мышкой — свободно, как настоящий: без стоянок и тормозов, с инерцией броска.
       Линия на шаре работает как таймлайн: где она сейчас, тот шаг и показан справа.
       Как только снова крутят колесо (или жмут клавиши, или кликают по шкале) — страница встаёт ровно туда,
       где остановили шар, и дальше всё идёт по прокрутке. ---------- */
    // длина прокрутки блока = его высота минус высота «липкой» сцены. Сцена на телефоне 100lvh — не меняется, когда
    // прячется или появляется адресная строка, поэтому и прогресс, и место, где блок отпускает экран, не скачут
    const zone = () => { const top = sec.getBoundingClientRect().top + window.scrollY; return { top, len: Math.max(sec.offsetHeight - stH, 1) }; };
    const yOf = U => { const z = zone(); return z.top + U / TOTAL * z.len; };
    const goU = U => SR.smooth.to(yOf(U));
    // доводка: своя плавная анимация — разгон до середины, затем торможение (а не резкий старт, как у обычной плавной прокрутки)
    let snapTw = null;
    const snapTo = U => {
      const y0 = window.scrollY, y1 = yOf(U), dU = Math.abs(U - (y0 - zone().top) / zone().len * TOTAL);
      snapTw = { y0, y1, t0: performance.now(), dur: SR.env.reduced ? 1 : Math.min(1300, 550 + 420 * dU) };
    };
    // доводку прервали (колесо, палец, клавиша) — следующее движение считаем от того места, где она остановилась
    const stopSnap = () => { if (!snapTw) return; snapTw = null; const z = zone(); fromU = (window.scrollY - z.top) / z.len * TOTAL; };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(ev => window.addEventListener(ev, stopSnap, { capture: true, passive: true }));
    SR.loop.add(() => {
      if (!snapTw) return;
      const k = Math.min(1, (performance.now() - snapTw.t0) / snapTw.dur), e = 0.5 - 0.5 * Math.cos(Math.PI * k);
      const y = snapTw.y0 + (snapTw.y1 - snapTw.y0) * e;
      window.scrollTo(0, y);
      if (SR.smooth.enabled) SR.smooth.y = SR.smooth.target = y;
      if (k >= 1) snapTw = null;
    });
    SR.jrGo = k => goU(STOPS[Math.max(0, Math.min(STOPS.length - 1, k))]);
    let dragOn = false, free = false, fPhi = 0, fVel = 0, curPhi = 0, lastX = 0, lastT = 0;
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
    const freeF = () => { const F = (FRONT - fPhi) / STEP; return ((F % N) + N) % N; };
    // выход из свободного режима: страница встаёт туда, где сейчас линия
    const leaveFree = () => {
      if (!free) return;
      free = false; fVel = 0; dragOn = false; sec.classList.remove('is-drag');
      const F = freeF();
      const U = F <= N - 1 ? INTRO + 1 + Math.round(F) : INTRO + N + (F - (N - 1)) * OUT_A;
      const y = yOf(U);
      window.scrollTo(0, y);
      if (SR.smooth.enabled) SR.smooth.y = SR.smooth.target = y;
    };
    window.addEventListener('wheel', leaveFree, { capture: true, passive: true });
    window.addEventListener('touchstart', e => { if (free && !e.target.closest('.jg')) leaveFree(); }, { capture: true, passive: true });
    window.addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) leaveFree(); }, true);
    navTrack.addEventListener('click', () => { free = false; fVel = 0; }, true);

    /* ---------- Доводка: прокрутка остановилась между карточками — барабан мягко встаёт на ближайшую ---------- */
    let touching = false, lastY = -1, movedAt = 0, snapped = false, fromU = 0;
    document.addEventListener('touchstart', () => { touching = true; }, { passive: true });
    document.addEventListener('touchend', () => { touching = false; movedAt = gEnd = performance.now(); }, { passive: true });
    document.addEventListener('touchcancel', () => { touching = false; }, { passive: true });
    /* ---------- Телефон: барабан как колесо выбора. Внутри блока страница едет ровно за пальцем (своя прокрутка, без
       инерции браузера); отпустили — барабан встаёт на соседнюю карточку по направлению (не дальше одной, как ни листай).
       С первой остановки вверх и с последней вниз палец листает страницу как обычно — так из блока выходят.
       Влетели в блок по инерции — страница останавливается: сверху на заголовке, снизу на финале. ---------- */
    const html = document.documentElement, LASTS = STOPS.length - 1;
    const rawU = () => { const z = zone(); return (window.scrollY - z.top) / z.len * TOTAL; };
    const nearestK = U => { let k = 0; STOPS.forEach((v, i) => { if (Math.abs(v - U) < Math.abs(STOPS[k] - U)) k = i; }); return k; };
    // погасить инерцию браузера и встать в точку (iOS: на мгновение запрещаем прокрутку)
    const halt = y => { html.style.overflow = 'hidden'; window.scrollTo(0, y); requestAnimationFrame(() => { html.style.overflow = ''; }); };
    let tg = null, bypassUntil = 0, prevRaw = NaN, gStart = NaN, gEnd = 0;   // gStart — где был жест в момент касания
    // gStart действует, пока палец на экране и ещё 3 с после (инерция) — потом это уже не тот жест
    const gS = () => (touching || performance.now() - gEnd < 3000) ? gStart : NaN;
    // кнопки и якоря («Пропустить», «Смотреть списком», меню) едут через блок — не мешаем
    document.addEventListener('click', e => { if (e.target.closest('a[href^="#"], [data-scroll-to]')) { bypassUntil = performance.now() + 2500; snapTw = null; } }, true);
    document.addEventListener('touchstart', e => {
      if (!mobile() || free) return;
      const U = rawU(); gStart = U;
      if (U < -0.01 || U > STOPS[LASTS] + 0.01) return;
      const t = e.touches[0];
      tg = { x0: t.clientX, y0: t.clientY, s0: window.scrollY, k0: nearestK(U), mode: null, ly: t.clientY, lt: performance.now(), v: 0 };
      snapTw = null;
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (!tg) return;
      const t = e.touches[0], dy = tg.y0 - t.clientY, dx = t.clientX - tg.x0;
      if (!tg.mode) {
        if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
        const U = rawU();
        if (Math.abs(dx) > Math.abs(dy)) tg.mode = 'x';
        else if ((U <= STOPS[0] + 0.02 && dy < 0) || (U >= STOPS[LASTS] - 0.02 && dy > 0)) tg.mode = 'native';   // выход из блока
        else tg.mode = 'drag';
      }
      if (tg.mode !== 'drag') return;
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      tg.v = tg.v * 0.6 + 0.4 * (tg.ly - t.clientY) / Math.max(1, now - tg.lt);
      tg.ly = t.clientY; tg.lt = now;
      window.scrollTo(0, Math.min(yOf(STOPS[LASTS]), Math.max(yOf(STOPS[0]), tg.s0 + dy)));
    }, { passive: false });
    const tgEnd = () => {
      if (!tg) return;
      const g = tg; tg = null;
      if (g.mode !== 'drag') return;
      gStart = NaN;   // жест наш, внутри блока: «начали выше блока» уже не про него
      const U = rawU(), d = U - STOPS[g.k0], dir = Math.abs(g.v) > 0.3 ? Math.sign(g.v) : Math.abs(d) > 0.12 ? Math.sign(d) : 0;
      const k = Math.max(0, Math.min(LASTS, g.k0 + dir));
      fromU = STOPS[k]; snapped = true;
      if (Math.abs(STOPS[k] - U) > 0.005) snapTo(STOPS[k]);
    };
    document.addEventListener('touchend', tgEnd, { passive: true });
    document.addEventListener('touchcancel', tgEnd, { passive: true });
    // инерция браузера внутри блока (палец отпустили вне нашего перетаскивания): гасим и встаём на остановку
    const momentum = now => {
      const U = rawU(), p = prevRaw; prevRaw = U;
      // доли пикселя после доводки (округление прокрутки) — не движение
      if (!mobile() || touching || tg || snapTw || free || now < bypassUntil || isNaN(p) || Math.abs(U - p) < 0.01) return false;
      // жест начали выше блока и влетели в него — встаём на заголовок; ниже — на финал
      const gs = gS(); gStart = NaN;
      if (gs < STOPS[0] - 0.02 && U > STOPS[0] && U < STOPS[LASTS]) { halt(window.scrollY); fromU = STOPS[0]; snapped = true; snapTo(STOPS[0]); return true; }
      if (gs > STOPS[LASTS] + 0.02 && U < STOPS[LASTS] && U > STOPS[0]) { halt(window.scrollY); fromU = STOPS[LASTS]; snapped = true; snapTo(STOPS[LASTS]); return true; }
      if (p < STOPS[0] - 0.02 && U >= STOPS[0] && U < STOPS[LASTS]) { halt(yOf(STOPS[0])); fromU = STOPS[0]; snapped = true; return true; }          // влетели сверху — на заголовок
      if (p > STOPS[LASTS] + 0.02 && U <= STOPS[LASTS] && U > STOPS[0]) { halt(yOf(STOPS[LASTS])); fromU = STOPS[LASTS]; snapped = true; return true; }   // снизу — на финал
      if (U > STOPS[0] && U < STOPS[LASTS]) {                                     // уже внутри — на соседнюю остановку по ходу
        const dir = Math.sign(U - p), k = dir > 0 ? STOPS.findIndex(v => v > U) : LASTS - [...STOPS].reverse().findIndex(v => v < U);
        halt(window.scrollY); fromU = STOPS[k]; snapped = true; snapTo(STOPS[k]); return true;
      }
      return false;
    };
    const snapCheck = (now, U) => {
      if (momentum(now)) return;
      const y = window.scrollY;
      if (y !== lastY) { lastY = y; movedAt = now; snapped = false; return; }
      if (snapTw || snapped || touching || free || dragOn || now - movedAt < 160) return;
      if (SR.smooth.enabled && Math.abs(SR.smooth.target - y) > 1) return;
      snapped = true;
      // за финалом (запас перед выходом из блока) не доводим: иначе лёгкий жест вниз тянет обратно, страница дёргается туда-сюда
      if (U <= 0 || U >= TOTAL || U > STOPS[LASTS] + 0.01) { fromU = Math.min(TOTAL, Math.max(0, U)); gStart = NaN; return; }
      // по направлению движения: сдвинули хоть на 12 % — едем к следующей остановке в ту же сторону, иначе обратно
      const dir = Math.sign(U - fromU);
      let k = 0; STOPS.forEach((v, i) => { if (Math.abs(v - U) < Math.abs(STOPS[k] - U)) k = i; });
      if (dir && Math.abs(U - fromU) > 0.12) {
        const nxt = dir > 0 ? STOPS.findIndex(v => v > fromU + 0.05) : STOPS.length - 1 - [...STOPS].reverse().findIndex(v => v < fromU - 0.05);
        if (nxt >= 0 && nxt < STOPS.length && (dir > 0 ? STOPS[nxt] >= U - 0.5 : STOPS[nxt] <= U + 0.5)) k = nxt;
      }
      // телефон: жест начали выше блока (или ниже) и остановились внутри — на заголовок (на финал)
      const gs = gS();
      if (mobile() && gs < STOPS[0] - 0.02) k = 0; else if (mobile() && gs > STOPS[LASTS] + 0.02) k = LASTS;
      gStart = NaN;
      if (Math.abs(STOPS[k] - U) > 0.01) snapTo(STOPS[k]);
      fromU = Math.abs(STOPS[k] - U) > 0.01 ? STOPS[k] : U;   // отсюда считаем следующее движение (к этой остановке уже едем)
    };

    /* ---------- Кадр: всё считается от прокрутки. D — какая карточка спереди (дробное), F — где линия на пути
       (0 = шаг 01 … 8 = круг замкнулся); шар доворачивается вместе с барабаном ---------- */
    const STEP = TAU / N;
    // Действия на карточке (сообщения, строки, баннеры с --i) идут сами, пока карточка спереди; прошлые — в законченном виде, следующие — чистые
    const items = nodes.map(n => Array.from(n.querySelectorAll('[style*="--i"]')));
    const acts = (hi, h) => items.forEach((list, i) => list.forEach((el, j) => {
      const on = i !== hi ? i < hi : h > 0.06 + j * 0.8 / list.length;
      if (el._on !== on) { el._on = on; el.classList.toggle('is-shown', on); }
    }));
    // Барабан: карточки сидят на цилиндре через угол A: текущая — спереди, соседние сверху и снизу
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
    const drum = (D, fade = 0) => { if (drumH) drumM(D, fade); };
    // Телефон: на подходе к первой карточке и на уходе последней индикатор будто приклеен к ней — та же плоскость, поворот и прозрачность
    const navStick = (D, idx) => {
      if (D == null || !drumH) {
        if (navOn) { navOn = false; navEl.style.transform = ''; navEl.style.opacity = ''; navEl.style.transition = ''; }
        return;
      }
      navOn = true;
      const R = drumH * 0.94 / (2 * Math.sin(DRUM_A / 2)), d = idx - D, ad = Math.abs(d);
      const o = ad <= 1 ? 1 - 0.84 * ad : Math.max(0, 0.16 * (1 - (ad - 1) / 0.8));
      const a = d * DRUM_A, y = R * Math.sin(a), z = R * (Math.cos(a) - 1);
      navEl.style.transition = 'none';
      navEl.style.transform = `translateY(${y.toFixed(1)}px) translateZ(${z.toFixed(1)}px) rotateX(${(-a * 180 / Math.PI).toFixed(2)}deg)`;
      navEl.style.opacity = o.toFixed(3);
    };
    // фильм NFC и действия на карточке идут по времени, пока карточка спереди
    let filmT = 0, actI = -9, actT = 0, prevT = performance.now();
    const FILM_S = 7.5, ACT_S = 1.1;
    SR.loop.add(() => {
      const r = sec.getBoundingClientRect(), vh = SR.env.vh, now = performance.now();
      const dt = Math.min(0.1, (now - prevT) / 1000); prevT = now;
      if (r.bottom < 0 || r.top > vh) return;
      if (free) {                                        // свободное вращение мышью
        if (!dragOn && Math.abs(fVel) > 1e-5) { fPhi += fVel; fVel *= 0.975; }
        const F = freeF(), a = Math.floor(F), fr = F - a;
        const sw = fr < 0.8 ? 0 : (fr - 0.8) / 0.2, D = a + sw * sw * (3 - 2 * sw);   // у следующего флажка карточка сменяется
        curPhi = fPhi;
        draw(fPhi, F * STEP);
        frame(D, 0, a, a, a === FI ? cl01(fr / 0.8) : a > FI ? 1 : 0, dt);
        if (done) { done = false; sec.classList.remove('is-done'); }
        nav(Math.min(F, N - 1), a, a === FI ? filmT : 0);
        fly(1); applyDock(1);
        return;
      }
      const U = cl01(-r.top / Math.max(sec.offsetHeight - stH, 1)) * TOTAL;   // ровно за прокруткой, без догоняния
      snapCheck(now, U);
      let D, F, spin = 0, a, fade = 0, end = false, dk = 1, ue1 = -1;
      if (U < INTRO) {                                   // вступление: заголовок, снизу силуэт первой карточки
        const t0 = cl01((U - HOLD0) / (INTRO - HOLD0)), ui = 0.5 - 0.5 * Math.cos(Math.PI * t0);   // мягкая синусоида: заголовок уходит плавно
        spin = 1.4 * (1 - ui); D = L(-2.2, -1, ui); F = 0; a = -1; dk = ui;   // на старте карточки не видно (дальше 1,8 — прозрачная), силуэт поднимается снизу по ходу вступления
      } else if (U < INTRO + N) {                        // смена карточек: у каждой остановки небольшая полка
        const s = U - INTRO, i = Math.min(N - 1, Math.floor(s)), f = s - i;
        const g = cl01((f - 0.08) / 0.84);
        D = i - 1 + g * g * (3 - 2 * g);
        F = Math.max(0, D);
        a = Math.round(D) >= 0 && Math.abs(D - Math.round(D)) < 0.5 ? Math.round(D) : -1;
      } else if (mobile()) {                             // телефон, финал — зеркало вступления: та же синусоида и та же длина;
        const t0 = cl01((U - INTRO - N) / (OUT_A - HOLD0)), ue = 0.5 - 0.5 * Math.cos(Math.PI * t0);   // у остановки финала — такая же полка
        D = L(N - 1, N + 0.8, ue); F = N - 1 + ue; ue1 = ue;    // последняя карточка уходит по барабану вверх и тает
        end = ue > 0.5; a = end ? -1 : N - 1;
      } else {                                           // финал: линия добегает до 01 и замыкает круг
        const u = cl01((U - INTRO - N) / OUT_A), e = ease(cl01(u / 0.7));
        F = L(N - 1, N, e); D = L(N - 1, N - 0.6, e); fade = e;
        end = u > 0.3; a = end ? -1 : N - 1;
      }
      const phi = FRONT - F * STEP + spin;
      curPhi = phi;
      draw(phi, F * STEP);
      frame(D, fade, a, end ? N - 1 : a, null, dt);
      if (end !== done) { done = end; sec.classList.toggle('is-done', end); navA = -2; }
      nav(Math.min(F, N - 1), a, a === FI ? filmT : (D > FI ? 1 : 0));
      navStick(ue1 >= 0 || (mobile() && D < 0) ? D : null, ue1 >= 0 ? N - 1 : 0);   // первая карточка приходит снизу с индикатором, последняя уходит с ним
      if (ue1 >= 0 && flyE) {                            // телефон, финал: кнопки снизу поднимаются под финальный текст, текст проявляется
        fly(cl01(1 - (ue1 - 0.1) / 0.9), flyE);          // как на старте, но в обратную сторону: под текстом встают ровно в конце
        applyEnd(ue1);
      } else {
        fly(cl01((U - HOLD0) / ((INTRO - HOLD0) * 0.9)));
        if (mobile()) applyEnd(0);
      }
      applyDock(dk);
    });
    // общее для кадра: барабан, флажки, действия и фильм
    function frame(D, fade, a, p, fsFree, dt) {
      drum(D, fade);
      setPlanted(p);
      setActive(a);
      const front = Math.abs(D - Math.round(D)) < 0.3 ? Math.round(D) : -9;
      // фильм: идёт, пока NFC-карточка спереди; до неё — в начале, после — в конце
      if (fsFree != null) filmT = fsFree;
      else if (front === FI) filmT = Math.min(1, filmT + dt / FILM_S);
      else if (D < FI - 0.5) filmT = 0;
      else if (D > FI + 0.5) filmT = 1;
      if (SR.env.reduced && front === FI) filmT = 1;
      film(filmT);
      // действия на карточке
      const hi = Math.max(-1, Math.round(D));
      if (hi !== actI) { actI = hi; actT = 0; }
      if (front === hi) actT = Math.min(1, actT + dt / ACT_S);
      acts(hi, SR.env.reduced ? 1 : actT);
    }
  };
})();
