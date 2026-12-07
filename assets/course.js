/* =====================================================================
   Course template runtime. Shared by every chapter.
   Provides: theme switch, hideable side menu, scroll-spy + progress,
   background animation, pointer spotlight + 3D tilt, scroll reveal,
   quiz engine, toasts and confetti.
   A chapter page only needs: <nav class="rail"> with .toc links to
   section ids, sections with class "chap", and quiz hosts
   <div class="quiz" data-quiz="key"> filled by Course.quiz().
   ===================================================================== */
(function (global) {
  'use strict';
  const doc = document.documentElement;
  doc.classList.add('js');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const KEY = (document.body.dataset.course || 'course') + ':';
  const listeners = { theme: [], lang: [] };

  /* ---------- language ----------
     Static text: elements carry data-i18n="key"; the chapter registers the
     French html per key with Course.addStrings({fr:{key:html}}). English is
     read from the page itself, so the page is complete without script.
     Dynamic text: Course.t({en, fr}) or Course.t('English', 'Français'). */
  const dict = { fr: {} };
  const enCache = {};
  let lang = 'en';
  function t(a, b) { if (a && typeof a === 'object') return a[lang] != null ? a[lang] : a.en; return lang === 'fr' && b != null ? b : a; }
  function addStrings(d) { Object.keys(d).forEach(l => Object.assign(dict[l] || (dict[l] = {}), d[l])); }
  function applyLang(l, silent) {
    lang = l === 'fr' ? 'fr' : 'en';
    doc.setAttribute('lang', lang);
    $$('[data-i18n]').forEach(el => {
      const k = el.dataset.i18n;
      if (!(k in enCache)) enCache[k] = el.innerHTML;
      const v = lang === 'en' ? enCache[k] : dict[lang][k];
      if (v != null) el.innerHTML = v;
    });
    $$('[data-i18n-attr]').forEach(el => {
      el.dataset.i18nAttr.split(';').forEach(pair => {
        const [attr, k] = pair.split(':'); const ck = k + '@' + attr;
        if (!(ck in enCache)) enCache[ck] = el.getAttribute(attr);
        const v = lang === 'en' ? enCache[ck] : dict[lang][k];
        if (v != null) el.setAttribute(attr, v);
      });
    });
    $$('.lang-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    store.set(KEY + 'lang', lang);
    paintProgress(); paintXP();
    if (!silent) listeners.lang.forEach(fn => fn(lang));
  }
  function initLang() {
    $$('.lang-switch button').forEach(b => b.addEventListener('click', () => { if (b.dataset.lang !== lang) applyLang(b.dataset.lang); }));
  }

  /* ---------- XP and levels ---------- */
  const LEVELS = [[0, 'Novice', 'Novice'], [60, 'Apprentice', 'Apprenti'], [160, 'Modeller', 'Modélisateur'], [300, 'Architect', 'Architecte'], [480, 'Maestro', 'Maestro']];
  let xp = 0, awarded = {};
  const levelOf = v => { let i = 0; LEVELS.forEach((L, k) => { if (v >= L[0]) i = k; }); return i; };
  function paintXP() {
    const box = $('#xp'); if (!box) return;
    const i = levelOf(xp), cur = LEVELS[i], nxt = LEVELS[i + 1];
    const p = nxt ? (xp - cur[0]) / (nxt[0] - cur[0]) : 1;
    $('.xp-lvl', box).textContent = i + 1;
    $('.xp-name', box).textContent = lang === 'fr' ? cur[2] : cur[1];
    $('.xp-pts', box).textContent = xp + ' XP';
    $('.xp-bar i', box).style.width = (p * 100).toFixed(1) + '%';
    box.title = nxt ? t((nxt[0] - xp) + ' XP to ' + nxt[1], (nxt[0] - xp) + ' XP avant ' + nxt[2]) : t('Top level reached', 'Niveau maximum atteint');
  }
  function award(id, pts, x, y) {
    if (awarded[id]) return false;
    awarded[id] = 1; const before = levelOf(xp); xp += pts;
    store.set(KEY + 'xp', { xp, awarded });
    paintXP();
    const box = $('#xp');
    if (box) { box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); }
    const after = levelOf(xp);
    if (after > before) {
      const L = LEVELS[after];
      toast(t('Level up: ' + L[1] + '!', 'Niveau supérieur : ' + L[2] + ' !'));
      const r = box ? box.getBoundingClientRect() : { left: innerWidth / 2, top: 60, width: 0 };
      confetti(r.left + r.width / 2, r.top + 20);
    } else if (x != null) floatPts('+' + pts + ' XP', x, y);
    return true;
  }
  function floatPts(txt, x, y) {
    if (reduced()) return;
    const f = document.createElement('div'); f.className = 'xp-float'; f.textContent = txt;
    f.style.left = x + 'px'; f.style.top = y + 'px'; document.body.appendChild(f);
    const a = f.animate([{ transform: 'translate(-50%,0) scale(.8)', opacity: 0 }, { transform: 'translate(-50%,-18px) scale(1.05)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-60px) scale(1)', opacity: 0 }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.2,1)' });
    a.onfinish = () => f.parentNode && f.parentNode.removeChild(f);
  }

  /* ---------- theme ---------- */
  function applyTheme(mode) {
    if (mode === 'light' || mode === 'dark') doc.setAttribute('data-theme', mode); else doc.removeAttribute('data-theme');
    $$('.theme-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    store.set(KEY + 'theme', mode);
    listeners.theme.forEach(fn => fn(isDark()));
  }
  function isDark() {
    const t = doc.getAttribute('data-theme');
    if (t) return t === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function initTheme() {
    applyTheme(store.get(KEY + 'theme', 'system'));
    $$('.theme-switch button').forEach(b => b.addEventListener('click', () => applyTheme(b.dataset.mode)));
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => listeners.theme.forEach(fn => fn(isDark())));
  }

  /* ---------- side menu ---------- */
  function initRail() {
    const btn = $('#railToggle');
    const small = () => window.innerWidth <= 1024;
    const saved = store.get(KEY + 'rail', null);
    const setOpen = (open, save) => {
      document.body.classList.toggle('rail-closed', !open);
      if (btn) { btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Hide menu' : 'Show menu'); }
      if (save && !small()) store.set(KEY + 'rail', open);
    };
    setOpen(small() ? false : (saved === null ? true : saved), false);
    if (btn) btn.addEventListener('click', () => setOpen(document.body.classList.contains('rail-closed'), true));
    const scrim = $('.scrim'); if (scrim) scrim.addEventListener('click', () => setOpen(false, false));
    $$('.toc a').forEach(a => a.addEventListener('click', () => { if (small()) setOpen(false, false); }));
    document.addEventListener('keydown', e => {
      if (e.target.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'm' || e.key === 'M') { setOpen(document.body.classList.contains('rail-closed'), true); }
      if (e.key === 'Escape' && small()) setOpen(false, false);
    });
    let wasSmall = small();
    window.addEventListener('resize', () => { const s = small(); if (s !== wasSmall) { setOpen(!s && store.get(KEY + 'rail', true), false); wasSmall = s; } });
  }

  /* ---------- progress ---------- */
  const done = new Set(store.get(KEY + 'done', []));
  function markDone(id) {
    if (!id || done.has(id)) return;
    done.add(id); store.set(KEY + 'done', Array.from(done)); paintProgress();
    if (document.querySelector('.toc li[data-sec="' + id + '"]')) award('sec:' + id, 15);
  }
  function paintProgress() {
    const items = $$('.toc li[data-sec]');
    let n = 0;
    items.forEach(li => { const d = done.has(li.dataset.sec); li.classList.toggle('done', d); if (d) n++; });
    const pct = items.length ? n / items.length : 0;
    const ring = $('.ring .val');
    if (ring) { const c = 2 * Math.PI * 21; ring.style.strokeDasharray = c; ring.style.strokeDashoffset = c * (1 - pct); }
    const t = $('.ring text'); if (t) t.textContent = Math.round(pct * 100) + '%';
    const lbl = $('#progressLabel'); if (lbl) lbl.textContent = lang === 'fr' ? n + ' sur ' + items.length + ' terminées' : n + ' of ' + items.length + ' complete';
    const pill = $('#progressPill'); if (pill) pill.textContent = n + '/' + items.length;
  }
  function initSpy() {
    const links = $$('.toc a[href^="#"]');
    const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
    const bar = $('.read-bar');
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      const y = window.scrollY + window.innerHeight * 0.3;
      let cur = secs[0];
      secs.forEach(s => { if (s.offsetTop <= y) cur = s; });
      links.forEach(a => a.classList.toggle('active', cur && a.getAttribute('href') === '#' + cur.id));
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.setProperty('--read', max > 0 ? Math.min(1, window.scrollY / max) : 0);
      // sections without a quiz count as done once read to the end
      secs.forEach(s => { if (!s.querySelector('.quiz') && s.dataset.autodone !== 'no' && window.scrollY + window.innerHeight > s.offsetTop + s.offsetHeight * 0.85) markDone(s.id); });
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    paintProgress();
  }

  /* ---------- background: drifting orbs (CSS) + reactive dot field ---------- */
  function initBackground() {
    const c = $('#bgCanvas'); if (!c) return;
    const ctx = c.getContext('2d');
    let w, h, dpr, cols, rows, dotC, hotC;
    const S = 30;
    const mouse = { x: -999, y: -999, tx: -999, ty: -999 };
    const readColors = () => { const cs = getComputedStyle(doc); dotC = cs.getPropertyValue('--dot').trim(); hotC = cs.getPropertyValue('--dot-hot').trim(); };
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / S) + 1; rows = Math.ceil(h / S) + 2;
    };
    size(); readColors();
    window.addEventListener('resize', size);
    listeners.theme.push(() => setTimeout(readColors, 30));
    window.addEventListener('pointermove', e => { mouse.tx = e.clientX; mouse.ty = e.clientY; }, { passive: true });
    let t0 = performance.now(), running = true;
    document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) requestAnimationFrame(frame); });
    function frame(now) {
      if (!running) return;
      const t = (now - t0) / 1000;
      mouse.x += (mouse.tx - mouse.x) * 0.12; mouse.y += (mouse.ty - mouse.y) * 0.12;
      ctx.clearRect(0, 0, w, h);
      const off = (window.scrollY * 0.15) % S;
      ctx.fillStyle = dotC;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          let x = i * S, y = j * S - off;
          const wave = reduced() ? 0 : Math.sin(i * 0.35 + t * 0.8) * Math.cos(j * 0.3 + t * 0.6) * 1.6;
          const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy;
          const R = 150;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1, k = 1 - d / R;
            x += dx / d * k * 18; y += dy / d * k * 18;
            ctx.fillStyle = hotC; ctx.globalAlpha = k;
            ctx.fillRect(x - 1.3, y - 1.3, 2.6, 2.6);
            ctx.globalAlpha = 1; ctx.fillStyle = dotC;
          } else {
            ctx.fillRect(x - 0.9, y - 0.9 + wave, 1.8, 1.8);
          }
        }
      }
      if (!reduced()) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    if (reduced()) window.addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
  }

  /* ---------- pointer spotlight + tilt ---------- */
  function initPointer() {
    document.addEventListener('pointermove', e => {
      const sp = e.target.closest && e.target.closest('.spot');
      if (sp) { const r = sp.getBoundingClientRect(); sp.style.setProperty('--mx', (e.clientX - r.left) + 'px'); sp.style.setProperty('--my', (e.clientY - r.top) + 'px'); }
    }, { passive: true });
    if (reduced() || !window.matchMedia('(hover: hover)').matches) return;
    $$('.tilt').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) translateZ(6px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- scroll reveal (elements already on screen never hide) ---------- */
  function initReveal() {
    if (reduced() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('pre'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.rv').forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) return;
      el.classList.add('pre'); el.style.transitionDelay = ((i % 4) * 60) + 'ms';
      io.observe(el);
    });
  }

  /* ---------- toast + confetti ---------- */
  let toastT;
  function toast(msg) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
  }
  function confetti(x, y) {
    if (reduced()) return;
    const cs = getComputedStyle(doc);
    const cols = ['--c-teal', '--c-azure', '--c-violet', '--c-magenta', '--c-coral', '--c-amber'].map(v => cs.getPropertyValue(v).trim());
    for (let i = 0; i < 36; i++) {
      const p = document.createElement('i'); p.className = 'confetti';
      p.style.background = cols[i % cols.length]; p.style.left = x + 'px'; p.style.top = y + 'px';
      document.body.appendChild(p);
      const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 220;
      p.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v - 80}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: .7 },
        { transform: `translate(${Math.cos(a) * v * 1.1}px, ${Math.sin(a) * v + 140}px) rotate(${Math.random() * 900}deg)`, opacity: 0 }
      ], { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => p.remove();
    }
  }

  /* ---------- quiz engine ----------
     questions: [{ q, opts: [string | {svg}], a: index, why, fig?: html-or-fn }] */
  const ICON_Q = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/></svg>';
  function quiz(host, cfg) {
    const id = host.dataset.quiz;
    const sec = host.closest('section');
    const qs = cfg.questions;
    host.classList.add('panel');
    const title = t(cfg.title) || t('Quick check', 'Vérification rapide');
    host.innerHTML = `<div class="quiz-head"><div class="qi">${ICON_Q}</div><div><h4>${title}</h4><small>${t(qs.length + ' questions · pick an answer to see why', qs.length + ' questions · choisissez une réponse pour voir pourquoi')}</small></div><div class="streak" aria-hidden="true"></div><div class="score" aria-live="polite">0 / ${qs.length}</div></div>`;
    let answered = 0, right = 0, streak = 0;
    qs.forEach((q, qi) => {
      const box = document.createElement('div'); box.className = 'q';
      box.innerHTML = `<div class="q-text"><span class="qn">Q${qi + 1}</span><span>${t(q.q)}</span></div>`;
      if (q.fig) { const f = document.createElement('div'); f.className = 'q-fig'; box.appendChild(f); if (typeof q.fig === 'function') q.fig(f); else f.innerHTML = q.fig; }
      const opts = document.createElement('div'); opts.className = 'opts'; opts.setAttribute('role', 'group'); opts.setAttribute('aria-label', 'Question ' + (qi + 1) + ' answers');
      const why = document.createElement('div'); why.className = 'why'; why.setAttribute('aria-live', 'polite');
      q.opts.forEach((o, oi) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'opt';
        b.innerHTML = `<span class="l">${String.fromCharCode(65 + oi)}</span><span>${o.svg ? o.svg : t(o)}</span>`;
        b.addEventListener('click', () => {
          const ok = oi === q.a;
          answered++; if (ok) { right++; streak++; const r = b.getBoundingClientRect(); award('q:' + id + ':' + qi, 10, r.left + r.width / 2, r.top); } else streak = 0;
          const sk = $('.streak', host); sk.textContent = streak >= 2 ? t(streak + ' in a row', streak + ' d’affilée') : ''; sk.classList.toggle('on', streak >= 2);
          $$('.opt', opts).forEach((x, xi) => { x.disabled = true; if (xi === q.a) x.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          why.innerHTML = (ok ? t('<b>Correct.</b> ', '<b>Exact.</b> ') : t('<b>Not quite.</b> ', '<b>Pas tout à fait.</b> ')) + t(q.why);
          why.classList.add('on');
          $('.score', host).textContent = right + ' / ' + qs.length;
          if (answered === qs.length) finish(b);
        });
        opts.appendChild(b);
      });
      box.appendChild(opts); box.appendChild(why); host.appendChild(box);
    });
    const foot = document.createElement('div'); foot.className = 'quiz-foot';
    foot.innerHTML = `<span class="msg">${t('Answer all ' + qs.length + ' to complete this section.', 'Répondez aux ' + qs.length + ' questions pour terminer cette section.')}</span><button class="ctl" type="button">${t('Reset quiz', 'Recommencer')}</button>`;
    host.appendChild(foot);
    $('button', foot).addEventListener('click', () => quiz(host, cfg));
    function finish(btn) {
      const perfect = right === qs.length;
      $('.msg', foot).innerHTML = perfect ? t('<b>All correct.</b> Section complete, on to the next one.', '<b>Sans faute.</b> Section terminée, passez à la suivante.') : t(`<b>${right} of ${qs.length}.</b> Section marked complete. Reset to try again for a clean sheet.`, `<b>${right} sur ${qs.length}.</b> Section marquée comme terminée. Recommencez pour viser le sans-faute.`);
      if (sec) markDone(sec.id);
      const best = store.get(KEY + 'quiz:' + id, 0); if (right > best) store.set(KEY + 'quiz:' + id, right);
      if (perfect) { const r = btn.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top); award('perfect:' + id, 20); toast(t('Perfect score: ', 'Sans faute : ') + title); }
    }
  }

  function init() {
    const saved = store.get(KEY + 'xp', null); if (saved) { xp = saved.xp || 0; awarded = saved.awarded || {}; }
    initTheme(); initRail(); initSpy(); initBackground(); initPointer(); initReveal(); initLang();
    applyLang(store.get(KEY + 'lang', 'en'), true);
  }
  global.Course = { init, quiz, toast, confetti, markDone, isDark, onTheme: fn => listeners.theme.push(fn), store, $, $$, reduced,
    t, addStrings, setLang: applyLang, onLang: fn => listeners.lang.push(fn), get lang() { return lang; }, award };
})(window);
