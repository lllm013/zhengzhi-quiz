/* 2027 江苏高考政治 28 套 · 选择题刷题 */
(function () {
  'use strict';
  const D = window.QUIZ_DATA;
  if (!D) { document.body.innerHTML = '<p style="padding:40px;text-align:center">数据加载失败：缺少 data.js</p>'; return; }

  const SETS = D.sets;
  const QS = D.questions;
  const TOTAL = QS.length;
  const BY_ID = {};
  const SET_BY_ID = {};
  const SET_QS = {};
  SETS.forEach(s => { SET_BY_ID[s.id] = s; SET_QS[s.id] = []; });
  QS.forEach(q => { BY_ID[q.id] = q; SET_QS[q.s].push(q); });
  Object.keys(SET_QS).forEach(k => SET_QS[k].sort((a, b) => a.n - b.n));
  const SET_ORDER = {};
  SETS.forEach((s, i) => { SET_ORDER[s.id] = i; });

  const STORE_KEY = 'jzx_quiz_v1';
  const DEFAULT_STATE = { res: {}, wrong: {}, last: null, excl: {}, hist: {}, notes: {}, runs: {} };
  let S = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const o = JSON.parse(raw);
      return {
        res: (o && o.res) || {},
        wrong: (o && o.wrong) || {},
        last: (o && o.last) || null,
        excl: (o && o.excl) || {},
        hist: (o && o.hist) || {},
        notes: (o && o.notes) || {},
        runs: (o && o.runs) || {}
      };
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_STATE)); }
  }
  const NOTES_BAK_KEY = 'jzx_quiz_v1_notes_bak';
  function saveState() {
    try {
      const next = JSON.stringify(S);
      const prev = localStorage.getItem(STORE_KEY);
      if (prev && prev !== next) {
        try {
          const po = JSON.parse(prev);
          const pn = (po && po.notes) || {};
          const nn = (S && S.notes) || {};
          const pCnt = Object.keys(pn).filter(k => (pn[k] || '').trim()).length;
          if (pCnt && JSON.stringify(pn) !== JSON.stringify(nn)) {
            let arr = JSON.parse(localStorage.getItem(NOTES_BAK_KEY) || '[]');
            if (!Array.isArray(arr)) arr = [];
            const last = arr[arr.length - 1];
            if (!last || JSON.stringify(last.notes) !== JSON.stringify(pn)) {
              arr.push({ ts: Date.now(), notes: pn });
              if (arr.length > 4) arr = arr.slice(-4);
              localStorage.setItem(NOTES_BAK_KEY, JSON.stringify(arr));
            }
          }
        } catch (e) {}
      }
      localStorage.setItem(STORE_KEY, next);
    } catch (e) { /* 私密模式忽略 */ }
  }
  function restoreNotesIfEmpty() {
    try {
      const cur = Object.keys(S.notes || {}).filter(k => (S.notes[k] || '').trim()).length;
      if (cur) return 0;
      const arr = JSON.parse(localStorage.getItem(NOTES_BAK_KEY) || '[]');
      if (!Array.isArray(arr) || !arr.length) return 0;
      for (let i = arr.length - 1; i >= 0; i--) {
        const n = (arr[i] && arr[i].notes) || {};
        const ids = Object.keys(n).filter(k => (n[k] || '').trim());
        if (ids.length) {
          S.notes = n;
          try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {}
          return ids.length;
        }
      }
    } catch (e) {}
    return 0;
  }

  /* ---------------- 选项标灰（长按排除） ---------------- */
  function excludedSet(q) {
    return new Set((S.excl && S.excl[q.id]) || []);
  }
  function isExcluded(q, k) {
    return excludedSet(q).has(k);
  }
  function syncExcludedUI() {
    const q = currentQ();
    if (!q) return;
    const set = excludedSet(q);
    document.querySelectorAll('#qcard .opt-row').forEach(row => {
      row.classList.toggle('excluded', set.has(row.dataset.k));
    });
    document.querySelectorAll('#abOptions .opt').forEach(b => {
      b.classList.toggle('excluded', set.has(b.dataset.k));
    });
  }
  function toggleExcludedCurrent(k) {
    const q = currentQ();
    if (!q || isAnswered(q)) return;
    const arr = excludedSet(q);
    if (arr.has(k)) {
      arr.delete(k);
      toast('已取消排除 ' + k);
    } else {
      arr.add(k);
      toast('已排除 ' + k + '（长按恢复）');
    }
    if (arr.size) S.excl[q.id] = Array.from(arr).sort();
    else delete S.excl[q.id];
    saveState();
    syncExcludedUI();
  }
  function bindLongPress(el, onLong) {
    let timer = null, sx = 0, sy = 0;
    const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
    const start = (x, y) => {
      cancel(); sx = x; sy = y;
      timer = setTimeout(() => {
        timer = null; el._lp = true;
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
        onLong();
      }, 450);
    };
    const end = () => {
      cancel();
      if (el._lp) setTimeout(() => { el._lp = false; }, 500);
    };
    el.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0]; start(t.clientX, t.clientY);
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      const t = e.touches[0];
      if (timer && (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10)) cancel();
    }, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', () => { cancel(); el._lp = false; }, { passive: true });
    el.addEventListener('mousedown', e => { if (e.button === 0) start(e.clientX, e.clientY); });
    el.addEventListener('mousemove', e => {
      if (timer && (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10)) cancel();
    });
    el.addEventListener('mouseup', end);
    el.addEventListener('mouseleave', cancel);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  /* ---------------- DOM helpers ---------------- */
  const $ = id => document.getElementById(id);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  };
  const views = { home: $('view-home'), quiz: $('view-quiz'), wrong: $('view-wrong'), notes: $('view-notes') };
  function showView(name) {
    Object.keys(views).forEach(k => { views[k].hidden = (k !== name); });
  }
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 1700);
  }
  function confirmDialog(text) {
    return new Promise(resolve => {
      const m = $('modal');
      $('modalText').textContent = text;
      m.hidden = false;
      const done = v => { m.hidden = true; $('modalOk').onclick = null; $('modalCancel').onclick = null; resolve(v); };
      $('modalOk').onclick = () => done(true);
      $('modalCancel').onclick = () => done(false);
    });
  }

  /* ---------------- 统计 ---------------- */
  function stats() {
    const ids = Object.keys(S.res);
    let ok = 0;
    ids.forEach(id => { if (S.res[id].ok) ok++; });
    return { done: ids.length, ok, acc: ids.length ? Math.round(ok * 100 / ids.length) : null, wrong: Object.keys(S.wrong).length, left: TOTAL - ids.length };
  }
  function setStats(setId) {
    const qs = SET_QS[setId];
    let done = 0, ok = 0, wrong = 0;
    qs.forEach(q => {
      if (S.res[q.id]) { done++; if (S.res[q.id].ok) ok++; }
      if (S.wrong[q.id]) wrong++;
    });
    return { done, ok, bad: done - ok, total: qs.length, wrong };
  }
  function wrongIdsSorted() {
    return Object.keys(S.wrong).sort((a, b) => {
      const A = BY_ID[a], B = BY_ID[b];
      return (SET_ORDER[A.s] - SET_ORDER[B.s]) || (A.n - B.n);
    });
  }

  /* ---------------- 转义 / 文本题渲染 ---------------- */
  function esc(t) {
    return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }
  function renderStemHTML(blocks) {
    let h = '';
    blocks.forEach(b => {
      if (b.t === 'p') h += `<p class="stem-p">${esc(b.x)}</p>`;
      else if (b.t === 'img') h += `<div class="stem-img"><img src="${b.src}" alt="题图"></div>`;
      else if (b.t === 'table') {
        h += '<div class="table-wrap"><table>';
        b.rows.forEach((row, ri) => {
          h += '<tr>';
          row.forEach(c => {
            const tag = (b.header && ri === 0) ? 'th' : 'td';
            h += `<${tag}>${esc(c)}</${tag}>`;
          });
          h += '</tr>';
        });
        h += '</table></div>';
      }
    });
    return h;
  }
  function renderTextCard(q) {
    const qcard = $('qcard');
    let h = '<div class="text-q">';
    h += renderStemHTML(q.stem || []);
    h += '<div class="opt-list">';
    ['A', 'B', 'C', 'D'].forEach(L => {
      h += `<div class="opt-row" data-k="${L}"><b>${L}.</b><span>${esc(q.opts[L])}</span></div>`;
    });
    h += '</div></div>';
    qcard.innerHTML = h;
    qcard.querySelectorAll('.opt-row').forEach(row => {
      row.onclick = () => {
        if (row._lp || isAnswered(q)) return;
        const k = row.dataset.k;
        if (isExcluded(q, k)) { toast('该选项已标灰排除，长按可恢复'); return; }
        submitAnswer(k);
      };
      bindLongPress(row, () => toggleExcludedCurrent(row.dataset.k));
    });
    qcard.querySelectorAll('.stem-img img').forEach(img => {
      img.onclick = () => openLightbox(img.getAttribute('src'));
    });
  }

  /* ---------------- 套卷卡片 ---------------- */
  function renderSetGroup(group, grid) {
    grid.innerHTML = '';
    SETS.filter(s => (s.group || 'js') === group).forEach(s => {
      const stt = setStats(s.id);
      const card = el('div', 'set-card' + (stt.done === s.count ? ' done' : ''));
      card.setAttribute('role', 'button');
      card.tabIndex = 0;
      const pct = Math.round(stt.done * 100 / s.count);
      const runs = getSetRuns(s.id);
      const acc = stt.done ? Math.round(stt.ok * 100 / stt.done) : null;
      card.innerHTML =
        `<div class="set-top"><span class="set-id">${s.id}</span><span class="set-short">${s.short}</span>${runs ? `<span class="set-run-tag">已刷${runs}次</span>` : ''}${stt.wrong ? `<span class="set-wrong-tag">错${stt.wrong}</span>` : ''}</div>` +
        `<div class="set-name">${s.name}</div>` +
        `<div class="set-bar"><i style="width:${pct}%"></i></div>` +
        `<div class="set-foot"><span>${stt.done}/${s.count}${acc !== null ? ` · 正确率 ${acc}%` : ''}</span><span>${stt.done ? `<span class="ok">对${stt.ok}</span> <span class="bad">错${stt.bad}</span>` : `${s.count} 题`}</span></div>`;
      const go = () => navTo('#set/' + s.id);
      card.onclick = go;
      card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      grid.appendChild(card);
    });
  }

  /* ---------------- 每套已刷次数 ---------------- */
  function getSetRuns(id) {
    if (S.runs && typeof S.runs[id] === 'number') return S.runs[id];
    const qs = SET_QS[id] || [];
    return qs.length && qs.every(q => !!S.res[q.id]) ? 1 : 0;
  }
  async function startRedoSet() {
    if (!session || session.mode !== 'set') return;
    const id = session.set;
    const s = SET_BY_ID[id];
    if (!(await confirmDialog('重刷本套 ' + id + '（' + s.short + '）？本套之前的作答记录会清空并重新开始，错题本和笔记保留。'))) return;
    if (!S.runs) S.runs = {};
    S.runs[id] = getSetRuns(id);
    SET_QS[id].forEach(q => {
      delete S.res[q.id];
      if (S.excl) delete S.excl[q.id];
      if (q.id in S.wrong) { /* 错题本保留 */ }
    });
    session.redo = new Set();
    session.passCounted = false;
    session.idx = 0;
    S.last = { set: id, idx: 0 };
    saveState();
    renderQuestion({ scrollTop: true });
    toast('已重置本套，开始重刷');
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    showView('home');
    $('backBtn').hidden = true;
    $('answerbar').hidden = true;
    $('topRight').textContent = '';
    const st = stats();
    $('stDone').textContent = st.done;
    $('stAcc').textContent = st.acc === null ? '—' : st.acc + '%';
    $('stWrong').textContent = st.wrong;
    $('stLeft').textContent = st.left;

    // 继续按钮：上次的套卷 → 否则第一个没做完的套卷
    let targetSet = null;
    if (S.last && SET_BY_ID[S.last.set]) targetSet = S.last.set;
    if (!targetSet) {
      const s = SETS.find(x => setStats(x.id).done < x.count);
      targetSet = s ? s.id : SETS[0].id;
    }
    const ts = SET_BY_ID[targetSet];
    $('btnContinue').textContent = st.done === TOTAL ? '再刷一遍' : `继续：${targetSet} ${ts.short}`;
    const noteCnt = Object.keys(S.notes || {}).filter(id => (S.notes[id] || '').trim()).length;
    $('btnNotesTop').textContent = noteCnt ? `笔记 (${noteCnt})` : '笔记';

    renderSetGroup('js', $('gridJS'));
    renderSetGroup('mx', $('gridMX'));
    renderSetGroup('dec', $('gridDEC'));
    const jsSets = SETS.filter(x => (x.group || 'js') === 'js');
    const mxSets = SETS.filter(x => x.group === 'mx');
    const decSets = SETS.filter(x => x.group === 'dec');
    $('cntJS').textContent = `A01–E28 · ${jsSets.reduce((a, x) => a + x.count, 0)} 题 · 原卷图像解析`;
    $('cntMX').textContent = `M01–M12 · ${mxSets.reduce((a, x) => a + x.count, 0)} 题 · 文字解析`;
    $('cntDEC').textContent = `N01–N17 · ${decSets.reduce((a, x) => a + x.count, 0)} 题 · 12月新题文字解析`;
  }

  /* ---------------- 路由 ---------------- */
  function navTo(hash) {
    const cur = location.hash || '';
    if (hash === '' || hash === '#home') {
      if (cur === '' || cur === '#home') handleRoute();
      else location.hash = '#home';
      return;
    }
    if (cur === hash) handleRoute(); else location.hash = hash;
  }
  function handleRoute() {
    const h = location.hash || '';
    if (h.indexOf('#set/') === 0) {
      const id = decodeURIComponent(h.slice(5));
      if (SET_BY_ID[id]) { beginSet(id); return; }
      navTo(''); return;
    }
    if (h === '#random') { beginRandom(20); return; }
    if (h === '#wrong') { renderWrongList(); return; }
    if (h === '#notes') { renderNotesList(); return; }
    if (h.indexOf('#note/') === 0) { openQuestionById(decodeURIComponent(h.slice(6))); return; }
    if (h === '#review') { beginWrongReview(window.__reviewStart || null); return; }
    renderHome();
  }
  window.addEventListener('hashchange', handleRoute);

  /* ---------------- 会话 ---------------- */
  let session = null;
  function currentQ() { return session ? BY_ID[session.deck[session.idx]] : null; }
  function isAnswered(q) { return !!S.res[q.id] && !session.redo.has(q.id); }

  function beginSet(setId) {
    const deck = SET_QS[setId].map(q => q.id);
    let idx = deck.findIndex(id => !S.res[id]);
    const allDone = idx < 0;
    if (idx < 0) idx = 0;
    session = { mode: 'set', set: setId, deck, idx, redo: new Set(), passCounted: allDone };
    S.last = { set: setId, idx };
    saveState();
    showQuizView();
    renderQuestion({ scrollTop: true });
  }
  function beginRandom(n) {
    const ids = QS.map(q => q.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const deck = ids.slice(0, Math.min(n, ids.length));
    session = { mode: 'random', set: null, deck: deck, idx: 0, redo: new Set(deck) };
    showQuizView();
    renderQuestion({ scrollTop: true });
  }
  function beginWrongReview(startId) {
    const ids = wrongIdsSorted();
    if (!ids.length) { toast('错题本是空的'); navTo('#wrong'); return; }
    let idx = startId ? ids.indexOf(startId) : 0;
    if (idx < 0) idx = 0;
    session = { mode: 'wrong', set: null, deck: ids, idx, redo: new Set(ids) };
    showQuizView();
    renderQuestion({ scrollTop: true });
  }
  function showQuizView() {
    showView('quiz');
    $('backBtn').hidden = false;
    $('answerbar').hidden = false;
    $('topRight').textContent = '';
  }

  /* ---------------- 渲染题目 ---------------- */
  function renderQuestion(opts) {
    opts = opts || {};
    const q = currentQ();
    if (!q) return;
    const qs = SET_BY_ID[q.s];

    // 标题与进度
    if (session.mode === 'set') $('quizTitle').textContent = `${q.s} ${qs.short} · 选择题`;
    else if (session.mode === 'random') $('quizTitle').textContent = '随机刷题';
    else if (session.mode === 'note') $('quizTitle').textContent = `${q.s} ${qs.short} · 原题`;
    else $('quizTitle').textContent = '错题重做';

    $('quizProgress').textContent = `第 ${session.idx + 1} / ${session.deck.length} 题`;
    const redoSetBtn = $('btnRedoSet');
    if (redoSetBtn) {
      const setComplete = session.mode === 'set' && SET_QS[q.s] && SET_QS[q.s].length && SET_QS[q.s].every(x => !!S.res[x.id]);
      redoSetBtn.hidden = !setComplete;
      redoSetBtn.onclick = setComplete ? startRedoSet : null;
    }
    let deckDone = 0, deckOk = 0;
    session.deck.forEach(id => { if (session.redo.has(id)) return; const r = S.res[id]; if (r) { deckDone++; if (r.ok) deckOk++; } });
    $('quizScore').textContent = `已答 ${deckDone} 题 · 对 ${deckOk} 题`;

    // 答题卡 chips（按套模式）
    const chips = $('chips');
    chips.innerHTML = '';
    if (session.mode === 'set') {
      session.deck.forEach((id, i) => {
        const r = session.redo.has(id) ? null : S.res[id];
        const c = el('button', 'chip' + (r ? (r.ok ? ' ok' : ' bad') : '') + (i === session.idx ? ' cur' : ''), String(BY_ID[id].n));
        c.type = 'button';
        c.onclick = () => { session.idx = i; renderQuestion({ scrollTop: true }); };
        chips.appendChild(c);
      });
    }

    // 题目卡片
    const qcard = $('qcard');
    qcard.innerHTML = '';
    if (q.type === 'text') {
      renderTextCard(q);
    } else {
      q.q.forEach((src, i) => {
        const wrap = el('div', 'img-wrap');
        const sk = el('div', 'img-skeleton show', '<i></i><i></i><i></i><i></i><i></i>');
        const img = el('img', 'qimg');
        img.alt = `${q.s} 第${q.n}题 题目`;
        img.decoding = 'async';
        img.onload = () => { sk.classList.remove('show'); img.style.opacity = 1; };
        img.onerror = () => { sk.classList.remove('show'); };
        img.style.opacity = 0; img.style.transition = 'opacity .2s ease';
        img.onclick = () => openLightbox(src);
        img.src = src;
        wrap.appendChild(img); wrap.appendChild(sk);
        qcard.appendChild(wrap);
      });
    }

    // 状态
    const done = isAnswered(q);
    if (done) {
      renderAnswered(q);
    } else {
      $('feedback').hidden = true;
      $('feedback').innerHTML = '';
      $('abOptions').hidden = false;
      $('abNav').hidden = true;
      const opts = document.querySelectorAll('#abOptions .opt');
      opts.forEach(b => {
        b.disabled = false;
        b.className = 'opt';
        b.onclick = () => {
          if (b._lp) return;
          const k = b.dataset.k;
          if (isExcluded(q, k)) { toast('该选项已标灰排除，长按可恢复'); return; }
          submitAnswer(k);
        };
      });
      $('btnSkip').onclick = () => submitAnswer(null);
      $('btnSkip').disabled = false;
      syncExcludedUI();
    }

    // 预加载下一题图片（仅图像题）
    if (session.idx + 1 < session.deck.length) {
      const nq = BY_ID[session.deck[session.idx + 1]];
      if (nq && nq.q) nq.q.forEach(src => { const im = new Image(); im.src = src; });
    }

    if (opts.scrollTop) window.scrollTo(0, 0);
  }

  function submitAnswer(pick) {
    const q = currentQ();
    if (!q || isAnswered(q)) return;
    // 防止连点：立刻标记
    const ok = pick === q.a;
    session.redo.delete(q.id);
    S.res[q.id] = { pick: pick, ok: ok, ts: Date.now() };
    if (!S.hist) S.hist = {};
    if (!S.hist[q.id]) S.hist[q.id] = [];
    S.hist[q.id].push({ pick: pick, ok: ok, ts: Date.now() });
    if (S.hist[q.id].length > 20) S.hist[q.id] = S.hist[q.id].slice(-20);
    if (S.excl) delete S.excl[q.id];
    if (session.mode === 'set' && !session.passCounted && SET_QS[session.set].every(x => !!S.res[x.id])) {
      if (!S.runs) S.runs = {};
      const prev = typeof S.runs[session.set] === 'number' ? S.runs[session.set] : 0;
      S.runs[session.set] = prev + 1;
      session.passCounted = true;
      toast('本套已刷完 · 累计 ' + S.runs[session.set] + ' 次');
    }
    if (!ok) {
      const w = S.wrong[q.id];
      S.wrong[q.id] = { n: (w ? w.n : 0) + 1, ts: Date.now(), pick: pick };
    }
    saveState();
    renderQuestion();
    renderAnswered(q, true);
  }

  function renderHistoryHTML(q) {
    const all = (S.hist && S.hist[q.id]) || [];
    const list = all.length ? all : (S.res[q.id] ? [{ pick: S.res[q.id].pick, ok: S.res[q.id].ok }] : []);
    if (!list.length) return '';
    const shown = list.slice(-8);
    let h = '<div class="history-box"><div class="history-title">历史选项</div><div class="history-pills">';
    shown.forEach((item, i) => {
      const no = list.length - shown.length + i + 1;
      const isLast = (list.length - shown.length + i) === list.length - 1;
      const label = isLast ? '本次' : ('第' + no + '次');
      const pick = item.pick ? ('选 ' + item.pick) : '不会';
      const cls = item.ok ? 'ok' : 'bad';
      const mark = item.ok ? '✓' : '✗';
      h += '<span class="hist-pill ' + cls + '">' + label + '：' + pick + ' ' + mark + '</span>';
    });
    h += '</div></div>';
    return h;
  }

  function renderAnswered(q, fresh) {
    const rec = S.res[q.id];
    const ok = rec.ok;
    // 底部栏：切换为翻页
    $('abOptions').hidden = true;
    $('abNav').hidden = false;
    $('btnPrev').disabled = session.idx === 0;
    const last = session.idx === session.deck.length - 1;
    $('btnNext').textContent = session.mode === 'note' ? '返回笔记' : (last ? '完成本组 ✓' : '下一题 ›');

    const fb = $('feedback');
    fb.hidden = false;
    fb.className = 'feedback ' + (ok ? 'ok' : 'bad');

    const inWrong = !!S.wrong[q.id];
    let html = '';
    html += '<div class="fb-line">';
    html += `<span class="fb-icon">${ok ? '✓' : '✕'}</span>`;
    html += `<span class="fb-title">${ok ? '回答正确' : '回答错误'}</span>`;
    if (ok) {
      html += `<span class="pill strong">你选 ${rec.pick}</span><span class="pill correct">正确答案 ${q.a}</span>`;
    } else {
      if (rec.pick) html += `<span class="pill wrongpick">你选了 ${rec.pick}</span>`;
      else html += '<span class="pill wrongpick">未作答</span>';
      html += `<span class="pill correct">正确答案 ${q.a}</span>`;
    }
    html += '</div>';

    html += '<div class="fb-note"><span>';
    if (!ok) html += '这道题已记入错题本。';
    else if (inWrong) html += '这道题还在错题本里，掌握了可以移出。';
    else html += '做得好，继续保持。';
    html += '</span><span class="spacer"></span><span class="fb-actions">';
    html += '<button class="mini-btn navy" id="btnRedo">重做本题</button>';
    if (inWrong && ok) html += '<button class="mini-btn green" id="btnMaster">已掌握，移出错题本</button>';
    html += '</span></div>';

    html += renderHistoryHTML(q);

    if (q.type === 'text') {
      if (q.exp && q.exp.length) {
        html += '<div class="analysis-head">答案与解析</div><div class="exp-text">';
        q.exp.forEach(b => { html += `<p>${esc(b.x)}</p>`; });
        html += '</div>';
      } else {
        html += '<div class="analysis-head">答案</div><div class="exp-text"><p class="muted">' + esc(q.expNote || '原卷未提供本题解析，仅给出答案。') + '</p></div>';
      }
    } else {
      html += '<div class="analysis-head">答案与解析 · 原卷</div>';
      q.e.forEach((src, i) => {
        html += `<div class="eimg"><img src="${src}" alt="${q.s} 第${q.n}题 答案与解析"></div>`;
      });
    }
    html += renderNoteBoxHTML(q);
    fb.innerHTML = html;

    if (q.type === 'text') {
      $('qcard').querySelectorAll('.opt-row').forEach(row => {
        const k = row.dataset.k;
        row.classList.toggle('correct', k === q.a);
        row.classList.toggle('wrong', !!rec.pick && k === rec.pick && rec.pick !== q.a);
      });
    }
    // 绑定解析图放大
    fb.querySelectorAll('.eimg img').forEach(img => {
      img.onclick = () => openLightbox(img.getAttribute('src'));
    });
    const redo = $('btnRedo');
    if (redo) redo.onclick = () => {
      session.redo.add(q.id);
      if (S.excl) delete S.excl[q.id];
      saveState();
      renderQuestion();
      const card = $('qcard');
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const master = $('btnMaster');
    if (master) master.onclick = () => {
      delete S.wrong[q.id];
      saveState();
      toast('已移出错题本');
      renderQuestion();
      if (fresh) { /* no-op */ }
    };

    bindNoteBox(q);

    if (fresh) {
      requestAnimationFrame(() => {
        fb.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  /* ---------------- 笔记 ---------------- */
  function renderNoteBoxHTML(q) {
    return '<div class="note-box">' +
      '<div class="note-head"><span class="note-title">我的笔记</span><span class="note-hint">记下这题相关的知识点 / 易错点，保存在本机</span></div>' +
      '<textarea id="noteInput" class="note-input" rows="3" placeholder="在这里写这题相关的知识点…"></textarea>' +
      '<div class="note-foot"><button class="mini-btn navy" id="btnSaveNote">保存笔记</button><span class="note-status" id="noteStatus"></span></div>' +
      '</div>';
  }
  function saveNoteText(qid, text) {
    if (!S.notes) S.notes = {};
    const t = String(text || '').replace(/\r\n/g, '\n').trim();
    if (t) S.notes[qid] = t; else delete S.notes[qid];
    saveState();
  }
  function bindNoteBox(q) {
    const input = $('noteInput');
    if (!input) return;
    const status = $('noteStatus');
    input.value = (S.notes && S.notes[q.id]) || '';
    let timer = null;
    const doSave = (msg) => {
      saveNoteText(q.id, input.value);
      if (status) status.textContent = msg;
    };
    input.addEventListener('input', () => {
      if (status) status.textContent = '未保存…';
      clearTimeout(timer);
      timer = setTimeout(() => doSave('已自动保存 ✓'), 700);
    });
    input.addEventListener('blur', () => {
      clearTimeout(timer);
      doSave('已保存 ✓');
    });
    const btn = $('btnSaveNote');
    if (btn) btn.onclick = () => { clearTimeout(timer); doSave('已保存 ✓'); toast('笔记已保存'); };
  }
  function openQuestionById(id) {
    const q = BY_ID[id];
    if (!q) { navTo('#notes'); return; }
    session = { mode: 'note', set: q.s, deck: [id], idx: 0, redo: new Set() };
    showQuizView();
    renderQuestion({ scrollTop: true });
  }
  function openQuestionFromNote(id) {
    navTo('#note/' + encodeURIComponent(id));
  }

  /* ---------------- 全部数据备份 ---------------- */
  function exportAllData() {
    const payload = { app: 'zhengzhi-quiz', version: 1, exportedAt: new Date().toISOString(), state: S };
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    const name = '政治刷题备份_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
    toast('已导出全部数据备份：' + name);
  }
  function importAllData(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const o = JSON.parse(String(reader.result || ''));
        const st = (o && o.state) || o;
        if (!st || typeof st !== 'object' || (!st.res && !st.notes && !st.wrong && !st.runs)) throw new Error('bad');
        const ok = await confirmDialog('导入备份会覆盖当前做题进度、错题本和笔记，确定继续？');
        if (!ok) return;
        S = JSON.parse(JSON.stringify({
          res: st.res || {}, wrong: st.wrong || {}, last: st.last || null,
          excl: st.excl || {}, hist: st.hist || {}, notes: st.notes || {}, runs: st.runs || {}
        }));
        saveState();
        navTo('#home'); renderHome();
        toast('已导入备份：笔记 ' + Object.keys(S.notes || {}).length + ' 条');
      } catch (e) { toast('文件格式不对，无法导入'); }
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------- 笔记导出 ---------------- */
  function exportableNotes() {
    const notes = S.notes || {};
    const ids = Object.keys(notes).filter(id => BY_ID[id] && (notes[id] || '').trim());
    ids.sort((a, b) => (SET_ORDER[BY_ID[a].s] - SET_ORDER[BY_ID[b].s]) || (BY_ID[a].n - BY_ID[b].n));
    return ids;
  }
  function buildNotesText() {
    const ids = exportableNotes();
    if (!ids.length) return '';
    const lines = ['【政治刷题笔记】共 ' + ids.length + ' 条', ''];
    ids.forEach(id => {
      const q = BY_ID[id], s = SET_BY_ID[q.s];
      lines.push(q.s + ' ' + (s ? s.short : '') + ' · 第 ' + q.n + ' 题');
      lines.push((S.notes[id] || '').trim());
      lines.push('');
    });
    return lines.join('\n');
  }
  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  async function copyAllNotes() {
    const text = buildNotesText();
    if (!text) { toast('还没有笔记，先写几条再导出'); return; }
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
    }
    if (!ok) ok = legacyCopy(text);
    if (ok) toast('已复制全部笔记（' + exportableNotes().length + ' 条），去粘贴即可');
    else {
      const dlg = $('exportDlg');
      $('exportText').value = text;
      dlg.hidden = false;
      $('exportText').focus();
      $('exportText').select();
    }
  }
  function downloadNotes() {
    const text = buildNotesText();
    if (!text) { toast('还没有笔记，先写几条再导出'); return; }
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    const name = '政治刷题笔记_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.txt';
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
    toast('已导出 ' + name);
  }
  function renderNotesList() {
    showView('notes');
    $('backBtn').hidden = false;
    $('answerbar').hidden = true;
    $('topRight').textContent = '';
    const notes = S.notes || {};
    const ids = Object.keys(notes).filter(id => BY_ID[id] && (notes[id] || '').trim());
    ids.sort((a, b) => (SET_ORDER[BY_ID[a].s] - SET_ORDER[BY_ID[b].s]) || (BY_ID[a].n - BY_ID[b].n));
    $('noteCount').textContent = ids.length;
    const list = $('noteList');
    list.innerHTML = '';
    if (!ids.length) {
      list.appendChild(el('div', 'empty', '<b>还没有笔记</b>做完题后，在解析下方写下这题的知识点，就会汇总到这里。'));
      return;
    }
    ids.forEach(id => {
      const q = BY_ID[id];
      const s = SET_BY_ID[q.s];
      const text = notes[id];
      const item = el('div', 'note-item');
      const main = el('div', 'note-main');
      main.innerHTML =
        '<div class="note-item-title">' + esc(q.s) + ' · 第 ' + q.n + ' 题<span>' + esc(s.short) + '</span></div>' +
        '<div class="note-item-text">' + esc(text) + '</div>';
      main.onclick = () => openQuestionFromNote(id);
      const actions = el('div', 'note-actions');
      const b1 = el('button', 'mini-btn navy', '查看原题');
      b1.onclick = () => openQuestionFromNote(id);
      const b2 = el('button', 'mini-btn', '删除');
      b2.onclick = async () => {
        if (await confirmDialog('删除这条笔记？')) {
          delete S.notes[id]; saveState(); renderNotesList(); toast('笔记已删除');
        }
      };
      actions.appendChild(b1); actions.appendChild(b2);
      item.appendChild(main); item.appendChild(actions);
      list.appendChild(item);
    });
  }

  /* ---------------- 翻页 ---------------- */
  function nextQuestion() {
    if (!session) return;
    if (session.idx < session.deck.length - 1) {
      session.idx++;
      if (session.mode === 'set') { S.last = { set: session.set, idx: session.idx }; saveState(); }
      renderQuestion({ scrollTop: true });
    } else {
      finishSession();
    }
  }
  function prevQuestion() {
    if (!session || session.idx === 0) return;
    session.idx--;
    renderQuestion({ scrollTop: true });
  }
  function finishSession() {
    if (session.mode === 'note') { navTo('#notes'); return; }
    if (session.mode === 'set') {
      const st = setStats(session.set);
      if (st.done >= st.total) toast(`${session.set} 已全部完成 · 对 ${st.ok} / ${st.total}`);
      else toast('这一遍刷完了');
      navTo('#home');
    } else if (session.mode === 'wrong') {
      toast('错题重做完了');
      navTo('#wrong');
    } else {
      toast('本组随机题做完了');
      navTo('#home');
    }
  }

  /* ---------------- 错题本 ---------------- */
  function renderWrongList() {
    showView('wrong');
    $('backBtn').hidden = false;
    $('answerbar').hidden = true;
    $('topRight').textContent = '';
    const ids = wrongIdsSorted();
    $('wrongCount').textContent = ids.length;
    $('btnReviewWrong').disabled = ids.length === 0;
    const list = $('wrongList');
    list.innerHTML = '';
    if (!ids.length) {
      list.appendChild(el('div', 'empty', '<b>错题本是空的</b>刷题时答错或点「不会」的题会自动出现在这里。'));
      return;
    }
    ids.forEach(id => {
      const q = BY_ID[id];
      const w = S.wrong[id];
      const s = SET_BY_ID[q.s];
      const item = el('div', 'wrong-item');
      const main = el('div', 'wrong-main');
      main.innerHTML =
        `<div class="wrong-title">${q.s} · 第 ${q.n} 题<span>${s.short}</span></div>` +
        `<div class="wrong-sub">错 <b>${w.n}</b> 次 · 最近一次：${w.pick ? '选了 ' + w.pick : '不会'} · 正确答案 <b style="color:var(--green)">${q.a}</b></div>`;
      main.onclick = () => { window.__reviewStart = id; startReview(id); };
      const actions = el('div', 'wrong-actions');
      const b1 = el('button', 'mini-btn navy', '重做');
      b1.onclick = () => { window.__reviewStart = id; startReview(id); };
      const b2 = el('button', 'mini-btn', '移除');
      b2.onclick = async () => {
        delete S.wrong[id]; saveState(); renderWrongList(); toast('已移出错题本');
      };
      actions.appendChild(b1); actions.appendChild(b2);
      item.appendChild(main); item.appendChild(actions);
      list.appendChild(item);
    });
  }
  function startReview(startId) {
    window.__reviewStart = startId || null;
    if ((location.hash || '') === '#review') beginWrongReview(window.__reviewStart);
    else navTo('#review');
  }

  /* ---------------- 图片放大 ---------------- */
  function openLightbox(src) {
    const lb = $('lightbox');
    const img = $('lbImg');
    img.src = src;
    img.classList.remove('zoomed');
    $('lbZoom').textContent = '放大';
    $('lbScroll').scrollTop = 0;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    $('lightbox').hidden = true;
    $('lbImg').src = '';
    document.body.style.overflow = '';
  }

  /* ---------------- 事件绑定 ---------------- */
  $('backBtn').onclick = () => {
    if (history.length > 1) history.back(); else navTo('#home');
  };
  $('btnContinue').onclick = () => {
    let target = S.last && SET_BY_ID[S.last.set] ? S.last.set : null;
    if (!target) { const s = SETS.find(x => setStats(x.id).done < x.count); target = s ? s.id : SETS[0].id; }
    navTo('#set/' + target);
  };
  $('btnRandom').onclick = () => navTo('#random');
  $('btnWrongTop').onclick = () => navTo('#wrong');
  $('btnNotesTop').onclick = () => navTo('#notes');
  $('btnExportNotes').onclick = copyAllNotes;
  $('btnDownloadNotes').onclick = downloadNotes;
  $('exportSelectAll').onclick = () => { const t = $('exportText'); t.focus(); t.select(); };
  $('exportClose').onclick = () => { $('exportDlg').hidden = true; };
  $('exportDlg').onclick = e => { if (e.target === $('exportDlg')) $('exportDlg').hidden = true; };
  $('btnReviewWrong').onclick = () => startReview(null);
  $('btnPrev').onclick = prevQuestion;
  $('btnNext').onclick = nextQuestion;
  document.querySelectorAll('#abOptions .opt').forEach(b => {
    bindLongPress(b, () => toggleExcludedCurrent(b.dataset.k));
  });
  $('btnExportAll').onclick = exportAllData;
  $('btnImportAll').onclick = () => { const f = $('importFile'); f.value = ''; f.click(); };
  $('importFile').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) importAllData(f); };
  $('btnClearWrong').onclick = async () => {
    if (!Object.keys(S.wrong).length) { toast('错题本已经是空的'); return; }
    if (await confirmDialog('清空错题本？错题记录会全部删除，做题进度保留。')) {
      S.wrong = {}; saveState(); renderHome(); toast('错题本已清空');
    }
  };
  $('btnResetAll').onclick = async () => {
    if (await confirmDialog('清空全部记录？做题进度、正确率、错题本、笔记、已刷次数都会删除，且无法恢复。')) {
      S = JSON.parse(JSON.stringify(DEFAULT_STATE)); saveState();
      navTo('#home'); renderHome(); toast('已清空全部记录');
    }
  };
  $('lbZoom').onclick = () => {
    const img = $('lbImg');
    const z = img.classList.toggle('zoomed');
    $('lbZoom').textContent = z ? '还原' : '放大';
  };
  $('lbClose').onclick = closeLightbox;
  $('lightbox').onclick = e => { if (e.target === $('lightbox')) closeLightbox(); };
  $('modal').onclick = e => { if (e.target === $('modal')) { const c = $('modalCancel'); if (c && c.onclick) c.onclick(); } };

  document.addEventListener('keydown', e => {
    if (!$('lightbox').hidden) { if (e.key === 'Escape') closeLightbox(); return; }
    if (!$('modal').hidden) return;
    if (views.quiz.hidden || !session) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    const q = currentQ();
    if (!q) return;
    if (!isAnswered(q)) {
      const map = { a: 'A', b: 'B', c: 'C', d: 'D', '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
      const pick = map[k.toLowerCase()];
      if (pick) {
        e.preventDefault();
        if (isExcluded(q, pick)) { toast('该选项已标灰排除，长按可恢复'); return; }
        submitAnswer(pick); return;
      }
      if (k === ' ' || k === 'Enter') { e.preventDefault(); submitAnswer(null); }
    } else {
      if (k === 'ArrowRight' || k === 'Enter') { e.preventDefault(); nextQuestion(); }
      else if (k === 'ArrowLeft') { e.preventDefault(); prevQuestion(); }
      else if (k.toLowerCase() === 'r') { e.preventDefault(); session.redo.add(q.id); renderQuestion(); }
    }
  });

  /* ---------------- 启动 ---------------- */
  const __restoredNotes = restoreNotesIfEmpty();
  if (__restoredNotes) setTimeout(() => toast('已从本机自动备份恢复 ' + __restoredNotes + ' 条笔记'), 500);
  handleRoute();
})();
