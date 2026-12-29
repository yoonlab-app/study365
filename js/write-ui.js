/* Study 365 v15.1 · 쓰기 연습 화면 (window.S365WriteUI)
 *  - 가나 획순 따라쓰기: 글자 고르기 + 전체 화면 연습
 *  - 단어 쓰기 문제(q8) · 레슨 안 가나 쓰기 문제(q9)
 *  판정은 js/write-engine.js(S365Write), 획 데이터는 curriculum/kana-strokes.json 을 처음 쓸 때 불러옵니다.
 *  메인 앱과는 window.__s365core, 학습 모듈과는 window.__s365duo 로만 대화합니다. */
(function () {
  'use strict';

  var DATA_URL = 'curriculum/kana-strokes.json';
  var CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';
  var XP_PER_DAY = 3;
  var NEXT_MS = 900;
  var G = 48;
  var data = null;
  var loading = null;
  var masks = {};
  var view = null;   // 전체 화면 상태: { kind: 'picker'|'trainer', ... }

  /* ---------- 기본 도우미 ---------- */
  function C() { return window.__s365core || null; }
  function W() { return window.S365Write || null; }
  function duo() { return window.__s365duo || null; }
  function esc(s) {
    var c = C();
    s = (s == null) ? '' : String(s);
    if (c && c.esc) { try { return c.esc(s); } catch (e) { /* 아래 기본값 */ } }
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function mode() { var c = C(); try { return (c && c.mode && c.mode() === 'kids') ? 'kids' : 'work'; } catch (e) { return 'work'; } }
  function lang() { var c = C(), l = null; try { l = c && c.lang && c.lang(); } catch (e) { l = null; } return (l === 'zh' || l === 'ja' || l === 'en') ? l : 'en'; }
  function get(k, d) { var c = C(); try { return c ? c.get(k, d) : d; } catch (e) { return d; } }
  function set(k, v) { var c = C(); try { if (c) c.set(k, v); } catch (e) { /* 저장 실패는 무시 */ } }
  function today() { var c = C(); try { return String(c.today()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function sfx(k) { var d = duo(); try { if (d && d.sfx) d.sfx(k); } catch (e) { /* 무시 */ } }
  function sayKana(ch) {
    var c = C();
    try { if (c && c.speakIn) c.speakIn(ch, 'ja'); else if (c && c.speak) c.speak(ch); } catch (e) { /* 무시 */ }
  }
  function el(tag, cls, html) {
    var x = document.createElement(tag);
    if (cls) x.className = cls;
    if (html != null) x.innerHTML = html;
    return x;
  }
  function on(node, ev, fn, opt) { node.addEventListener(ev, fn, opt || false); }
  function raf(fn) { return (window.requestAnimationFrame || function (f) { return setTimeout(function () { f(Date.now()); }, 16); })(fn); }
  function caf(id) { (window.cancelAnimationFrame || clearTimeout)(id); }

  /* ---------- 획 데이터 ---------- */
  function loadKana() {
    if (data) return Promise.resolve(data);
    if (loading) return loading;
    loading = fetch(DATA_URL, { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (j) {
      if (!j || !j.chars) throw new Error('bad data');
      data = j;
      masks = {};
      return data;
    }).catch(function (err) {
      loading = null;
      throw err;
    });
    return loading;
  }
  function charData(ch) { return (data && data.chars && data.chars[ch]) || null; }
  function baseChars(setName) { return (data && data[setName]) || []; }

  function maskFor(ch, lg) {
    var key = lg + '|' + ch;
    if (!masks[key]) masks[key] = W().glyphMask(ch, { kana: data ? data.chars : null, lang: lg, G: G });
    return masks[key];
  }

  /* ---------- 진행 기록 ---------- */
  function progKey(m) { return 's365_write_kana_' + (m || mode()); }
  function getProg(m) {
    var o = null;
    try { o = JSON.parse(get(progKey(m), '') || 'null'); } catch (e) { o = null; }
    return (o && typeof o === 'object') ? o : {};
  }
  /** 글자 하나를 다 썼을 때: 기록을 남기고 XP 를 줄지(하루 3번까지) 알려 줍니다. */
  function record(ch, score) {
    var m = mode(), all = getProg(m), r = all[ch] || { n: 0, best: 0, t: '', c: 0 }, td = today(), give;
    if (r.t !== td) r.c = 0;
    give = (Number(r.c) || 0) < XP_PER_DAY;
    r.n = (Number(r.n) || 0) + 1;
    r.best = Math.max(Number(r.best) || 0, Math.round(score) || 0);
    r.t = td;
    r.c = (Number(r.c) || 0) + 1;
    all[ch] = r;
    set(progKey(m), JSON.stringify(all));
    return give;
  }
  function doneCount(prog, setName) {
    var lo = setName === 'kata' ? 0x30A0 : 0x3040, n = 0;
    Object.keys(prog).forEach(function (ch) {
      var cp = ch.charCodeAt(0);
      if (cp >= lo && cp < lo + 96 && prog[ch] && prog[ch].n > 0) n++;
    });
    return n;
  }
  function modelOn() { return get('s365_write_pref', '1') !== '0'; }

  /* ---------- 캔버스 ---------- */
  function setupCanvas(cv, size) {
    var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    cv.style.width = size + 'px';
    cv.style.height = size + 'px';
    var x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return x;
  }
  function colors(node) {
    var cs = window.getComputedStyle(node);
    function v(n, d) { var s = cs.getPropertyValue(n); s = s ? s.replace(/^\s+|\s+$/g, '') : ''; return s || d; }
    return {
      ink: v('--duo-text', '#0F172A'), acc: v('--duo-acc', '#075985'), line: v('--duo-line', '#E2E8F0'),
      card: v('--duo-card', '#FFFFFF'), model: v('--wr-model', '#CBD5E1'), guide: v('--wr-guide', '#94A3B8'),
      bad: v('--duo-bad-ink', '#881337'), btn: v('--duo-btn', '#38BDF8'), btnInk: v('--duo-btn-ink', '#0F172A'),
    };
  }
  function drawLine(x, pts, size, color, width, upto) {
    var n = pts.length, i, len = 0, total = 0, seg, k;
    if (!n) return;
    x.strokeStyle = color; x.fillStyle = color; x.lineWidth = width; x.lineCap = 'round'; x.lineJoin = 'round';
    if (n === 1) { x.beginPath(); x.arc(pts[0][0] * size, pts[0][1] * size, width / 2, 0, Math.PI * 2); x.fill(); return; }
    if (upto != null && upto < 1) {
      for (i = 1; i < n; i++) total += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2));
      total *= upto;
    }
    x.beginPath(); x.moveTo(pts[0][0] * size, pts[0][1] * size);
    for (i = 1; i < n; i++) {
      if (upto != null && upto < 1) {
        seg = Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2));
        if (len + seg >= total) {
          k = seg ? (total - len) / seg : 0;
          x.lineTo((pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k) * size, (pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k) * size);
          break;
        }
        len += seg;
      }
      x.lineTo(pts[i][0] * size, pts[i][1] * size);
    }
    x.stroke();
  }
  function drawGuides(x, size, color) {
    var p = 4;
    x.save();
    x.strokeStyle = color; x.lineWidth = 1; if (x.setLineDash) x.setLineDash([5, 6]);
    x.beginPath();
    x.moveTo(size / 2, p); x.lineTo(size / 2, size - p);
    x.moveTo(p, size / 2); x.lineTo(size - p, size / 2);
    x.moveTo(p, p); x.lineTo(size - p, size - p);
    x.moveTo(size - p, p); x.lineTo(p, size - p);
    x.stroke();
    x.restore();
  }

  /** 손가락·마우스로 그리는 판. 한 번에 한 획만, 두 번째 손가락은 무시합니다.
   *  hooks: { can(), start(), move(pts), end(pts) }  좌표는 0~1 */
  function attachPad(cv, group, hooks) {
    var pts = null, pid = null;
    function pos(e) {
      var r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) / (r.width || 1), (e.clientY - r.top) / (r.height || 1)];
    }
    function finish(commit) {
      var out = pts;
      pts = null; pid = null; group.active = null;
      if (out) hooks.end(commit ? out : null);
    }
    on(cv, 'pointerdown', function (e) {
      if (group.active != null || (e.button != null && e.button > 0)) return;
      if (hooks.can && !hooks.can()) return;
      e.preventDefault();
      group.active = pid = e.pointerId;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 일부 환경 */ }
      pts = [pos(e)];
      if (hooks.start) hooks.start();
      hooks.move(pts);
    });
    on(cv, 'pointermove', function (e) {
      if (pid !== e.pointerId || !pts) return;
      e.preventDefault();
      pts.push(pos(e));
      hooks.move(pts);
    });
    on(cv, 'pointerup', function (e) { if (pid === e.pointerId && pts) { e.preventDefault(); pts.push(pos(e)); finish(true); } });
    on(cv, 'pointercancel', function (e) { if (pid === e.pointerId) finish(false); });
    on(cv, 'lostpointercapture', function (e) { if (pid === e.pointerId && pts) finish(true); });
    // 아이폰 사파리: 캔버스 위에서만 화면이 끌려가거나 확대되지 않게 막습니다
    on(cv, 'touchstart', function (e) { e.preventDefault(); }, { passive: false });
    on(cv, 'touchmove', function (e) { e.preventDefault(); }, { passive: false });
    on(cv, 'contextmenu', function (e) { e.preventDefault(); });
  }

  /* ---------- 획순 판 (연습 화면과 레슨 문제가 함께 씁니다) ---------- */
  /** opts: { size, kids, model(), session, strokes(완료 기록), onAccept(res), onReject(res, pts), onDone() } */
  function strokeBoard(wrap, cd, opts) {
    var cv = el('canvas', 'wr-canvas'), group = { active: null }, size = opts.size, x, live = null, badPts = null, anim = null, prog = null, badT = null;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', '획을 따라 쓰는 칸');
    wrap.appendChild(cv);
    x = setupCanvas(cv, size);
    var S = opts.session;

    function badge(i, next) {
      var p = (cd.n && cd.n[i]) || cd.s[i][0], r = Math.max(9, size * 0.034), col = colors(wrap);
      var bx = Math.max(r + 1, Math.min(size - r - 1, p[0] * size + r * 0.2)), by = Math.max(r + 1, Math.min(size - r - 1, p[1] * size - r * 0.45));
      x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2);
      x.fillStyle = next ? col.btn : col.card; x.fill();
      x.lineWidth = 1.5; x.strokeStyle = next ? col.btn : col.ink; x.stroke();
      x.fillStyle = next ? col.btnInk : col.ink;
      x.font = '800 ' + Math.round(r * 1.25) + 'px -apple-system, BlinkMacSystemFont, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(i + 1), bx, by + 0.5);
    }
    function paint() {
      var col = colors(wrap), i, w = size * 0.065, show = opts.model();
      x.clearRect(0, 0, size, size);
      drawGuides(x, size, col.guide);
      if (show) for (i = 0; i < cd.s.length; i++) drawLine(x, cd.s[i], size, col.model, w);
      if (prog != null) {
        for (i = 0; i < cd.s.length && i <= prog; i++) drawLine(x, cd.s[i], size, col.acc, w, i === Math.floor(prog) ? prog - i : 1);
      } else {
        for (i = 0; i < S.idx; i++) drawLine(x, cd.s[i], size, col.ink, w);
      }
      if (show) for (i = S.idx; i < cd.s.length; i++) badge(i, i === S.idx && prog == null);
      if (badPts) drawLine(x, badPts, size, col.bad, size * 0.04);
      if (live) drawLine(x, live, size, col.ink, size * 0.045);
    }
    function stopPreview() {
      if (anim == null) return false;
      caf(anim); anim = null; prog = null; paint();
      if (opts.onPreview) opts.onPreview(false);
      return true;
    }
    function preview() {
      if (stopPreview()) return;
      var t0 = null, per = 650;
      prog = 0;
      if (opts.onPreview) opts.onPreview(true);
      function step(t) {
        if (t0 == null) t0 = t;
        var k = (t - t0) / per;
        var i = Math.floor(k), f = Math.min(1, (k - i) / 0.8);
        if (k >= cd.s.length + 0.6) { anim = null; prog = null; paint(); if (opts.onPreview) opts.onPreview(false); return; }
        prog = i >= cd.s.length ? cd.s.length - 0.0001 : i + Math.min(f, 0.999);
        paint();
        anim = raf(step);
      }
      anim = raf(step);
    }
    function clearBad() { if (badT) { clearTimeout(badT); badT = null; } badPts = null; wrap.classList.remove('wr-shake'); }

    attachPad(cv, group, {
      can: function () { return S.idx < S.total; },
      start: function () { stopPreview(); clearBad(); },
      move: function (p) { live = p; paint(); },
      end: function (p) {
        live = null;
        var eng = W();
        // 살짝 톡 친 것은 획으로 보지 않습니다
        if (!p || !eng || eng.strokeLen(p) < 0.012) { paint(); return; }
        var res = S.accept(p);
        if (res.ok) {
          opts.strokes.push(res);
          sfx('tick');
          paint();
          if (opts.onAccept) opts.onAccept(res);
          if (res.done && opts.onDone) opts.onDone(res);
        } else {
          badPts = p;
          paint();
          void wrap.offsetWidth;
          wrap.classList.add('wr-shake');
          badT = setTimeout(function () { badT = null; badPts = null; wrap.classList.remove('wr-shake'); paint(); }, 450);
          sfx('nope');
          if (opts.onReject) opts.onReject(res, p);
        }
      },
    });
    paint();
    return {
      canvas: cv,
      paint: paint,
      preview: preview,
      undo: function () { stopPreview(); clearBad(); if (S.idx > 0) { S.undo(); opts.strokes.pop(); paint(); return true; } return false; },
      reset: function () { stopPreview(); clearBad(); live = null; S.reset(); opts.strokes.length = 0; paint(); },
      destroy: function () { if (anim != null) { caf(anim); anim = null; } clearBad(); },
    };
  }
  function scoreOf(strokes) {
    var i, s = 0;
    if (!strokes.length) return 0;
    for (i = 0; i < strokes.length; i++) s += Number(strokes[i].score) || 0;
    return s / strokes.length;
  }
  function hint(reason, no) {
    var eng = W();
    try { return eng.hintFor(reason, no, mode() === 'kids'); } catch (e) { return '다시 써 보세요'; }
  }
  function kanaLabel(ch, cd) { return esc(ch) + ' <span class="wr-lab-r">[' + esc(cd.r) + ']</span> <span class="wr-lab-k">' + esc(cd.k) + '</span>'; }

  /* ---------- 전체 화면 ---------- */
  function overlay() {
    var o = document.getElementById('wrOverlay');
    if (!o) {
      o = el('div', 'wr-overlay');
      o.id = 'wrOverlay';
      o.setAttribute('role', 'dialog');
      o.setAttribute('aria-modal', 'true');
      o.setAttribute('aria-label', '가나 쓰기 연습');
      document.body.appendChild(o);
      if (document.documentElement.className.indexOf('duo-noscroll') < 0) document.documentElement.className += ' duo-noscroll';
    }
    return o;
  }
  function teardown() {
    if (!view) return;
    if (view.timer) clearTimeout(view.timer);
    view.timer = null;
    if (view.board) view.board.destroy();
    view.board = null;
  }
  function close() {
    teardown();
    view = null;
    var o = document.getElementById('wrOverlay');
    if (o && o.parentNode) o.parentNode.removeChild(o);
    document.documentElement.className = document.documentElement.className.replace(/\s*duo-noscroll/g, '');
    renderHome();
  }
  function withData(o, then) {
    if (data) { then(); return; }
    o.innerHTML = '<div class="wr-top"><button type="button" class="wr-b" data-wr="close">← 뒤로</button></div><div class="duo-card duo-empty" role="status"><div class="duo-empty-e">✍️</div><b>획순 자료를 불러오는 중이에요</b></div>';
    bindClose(o);
    var mine = view;
    loadKana().then(function () { if (view === mine) then(); }, function () {
      if (view !== mine) return;
      o.innerHTML = '<div class="wr-top"><button type="button" class="wr-b" data-wr="close">← 뒤로</button></div><div class="duo-card duo-empty"><div class="duo-empty-e">📡</div><b>획순 자료를 불러오지 못했어요</b><p>인터넷 연결을 확인하고 다시 시도해 주세요.</p><button type="button" class="duo-btn duo-wide" data-wr="retry">다시 시도</button></div>';
      bindClose(o);
      on(o.querySelector('[data-wr="retry"]'), 'click', function () { if (view === mine) withData(o, then); });
    });
  }
  function bindClose(o) { var b = o.querySelector('[data-wr="close"]'); if (b) on(b, 'click', close); }

  /* ---------- 글자 고르기 ---------- */
  function openPicker(setName, note) {
    teardown();
    view = { kind: 'picker', set: setName === 'kata' ? 'kata' : 'hira', note: note || '' };
    var o = overlay();
    withData(o, drawPicker);
  }
  function tableRows(list) {
    // 50음도 모양: ya 줄과 wa 줄은 빈칸을 둡니다
    var out = [], i = 0, r;
    for (r = 0; r < 7; r++) { out = out.concat(list.slice(i, i + 5)); i += 5; }
    out = out.concat([list[35], '', list[36], '', list[37]]);
    out = out.concat(list.slice(38, 43));
    out = out.concat([list[43], '', '', '', list[44]]);
    out.push(list[45]);
    return out;
  }
  function drawPicker() {
    var o = overlay(), v = view, list = baseChars(v.set), prog = getProg(), rows = tableRows(list), i, h, ch, cd, done;
    h = '<div class="wr-top"><button type="button" class="wr-b" data-wr="close">← 뒤로</button><div class="wr-lab">가나 쓰기</div><span class="wr-sp"></span></div>' +
      '<div class="duo-seg wr-seg" role="group" aria-label="글자 종류">' +
      '<button type="button" class="duo-segb' + (v.set === 'hira' ? ' duo-on' : '') + '" data-wrset="hira" aria-pressed="' + (v.set === 'hira') + '">히라가나</button>' +
      '<button type="button" class="duo-segb' + (v.set === 'kata' ? ' duo-on' : '') + '" data-wrset="kata" aria-pressed="' + (v.set === 'kata') + '">가타카나</button></div>' +
      (v.note ? '<div class="wr-note" role="status">' + esc(v.note) + '</div>' : '') +
      '<div class="wr-note">' + Number(doneCount(prog, v.set)) + ' / ' + Number(list.length) + ' 글자를 써 봤어요</div><div class="wr-grid">';
    for (i = 0; i < rows.length; i++) {
      ch = rows[i];
      if (!ch) { h += '<span></span>'; continue; }
      cd = charData(ch); done = prog[ch] && prog[ch].n > 0;
      h += '<button type="button" class="wr-cell-b' + (done ? ' wr-done' : '') + '" data-wrch="' + esc(ch) + '" aria-label="' + esc(ch + ' ' + (cd ? cd.k : '') + (done ? ' 완료' : '')) + '"><b>' + esc(ch) + '</b><small>' + esc(cd ? cd.r : '') + '</small>' + (done ? '<i aria-hidden="true">✓</i>' : '') + '</button>';
    }
    o.innerHTML = h + '</div>';
    bindClose(o);
    Array.prototype.forEach.call(o.querySelectorAll('[data-wrset]'), function (b) {
      on(b, 'click', function () { view.set = b.getAttribute('data-wrset'); view.note = ''; drawPicker(); });
    });
    Array.prototype.forEach.call(o.querySelectorAll('[data-wrch]'), function (b) {
      on(b, 'click', function () {
        var c = b.getAttribute('data-wrch');
        openTrainer({ chars: list, start: list.indexOf(c), from: view.set });
      });
    });
    o.scrollTop = 0;
  }

  /* ---------- 따라쓰기 화면 ---------- */
  /** opts: { chars: [...], start, from: 'hira'|'kata'(글자판에서 온 경우) } */
  function openTrainer(opts) {
    teardown();
    var chars = (opts && opts.chars) || [];
    view = { kind: 'trainer', chars: chars, i: Math.max(0, (opts && opts.start) || 0), from: (opts && opts.from) || '' };
    var o = overlay();
    withData(o, function () {
      view.chars = view.chars.filter(function (c) { return !!charData(c); });
      if (!view.chars.length) { close(); return; }
      view.i = Math.min(view.i, view.chars.length - 1);
      drawTrainer();
    });
  }
  function boardSize() { return Math.max(200, Math.min((window.innerWidth || 390) - 32, 420)); }
  function drawTrainer() {
    var o = overlay(), v = view, ch = v.chars[v.i], cd = charData(ch), kids = mode() === 'kids';
    if (v.board) v.board.destroy();
    v.session = W().createKanaSession(cd, { mode: mode() });
    v.strokes = [];
    v.done = false;
    o.innerHTML = '<div class="wr-top"><button type="button" class="wr-b" data-wr="back">← 뒤로</button><div class="wr-lab">' + kanaLabel(ch, cd) + '</div>' +
      '<button type="button" class="wr-b" data-wr="say" aria-label="발음 듣기">🔊</button></div>' +
      '<div class="wr-tools"><button type="button" class="wr-b" data-wr="undo">↶ 한 획 되돌리기</button><button type="button" class="wr-b" data-wr="clear">🗑 전체 지우기</button><b class="wr-pct" aria-label="진행률">0%</b></div>' +
      '<div class="wr-board"></div>' +
      '<div class="wr-hint" role="status" aria-live="polite"></div>' +
      '<div class="wr-tools wr-tools2"><button type="button" class="wr-b" data-wr="preview">▶ 획순 미리보기</button><button type="button" class="wr-b" data-wr="model" aria-pressed="' + modelOn() + '">본보기 ' + (modelOn() ? '켜짐' : '꺼짐') + '</button></div>' +
      '<div class="wr-nav"><button type="button" class="wr-b" data-wr="prev"' + (v.i > 0 ? '' : ' disabled') + '>← 이전 글자</button><span>' + Number(v.i + 1) + ' / ' + Number(v.chars.length) + '</span><button type="button" class="wr-b" data-wr="next"' + (v.i < v.chars.length - 1 ? '' : ' disabled') + '>다음 글자 →</button></div>';
    var hintEl = o.querySelector('.wr-hint'), pct = o.querySelector('.wr-pct'), pv = o.querySelector('[data-wr="preview"]');
    function update() { pct.textContent = Math.round(v.session.progress() * 100) + '%'; }
    function say0(msg) { hintEl.textContent = msg; }
    function idle() { say0((CIRCLED.charAt(v.session.idx) || '') + ' 획부터 ' + (kids ? '따라 써 봐요' : '따라 쓰세요')); }
    v.board = strokeBoard(o.querySelector('.wr-board'), cd, {
      size: boardSize(), kids: kids, session: v.session, strokes: v.strokes, model: modelOn,
      onPreview: function (running) { pv.textContent = running ? '■ 미리보기 멈춤' : '▶ 획순 미리보기'; },
      onAccept: function (res) { update(); if (!res.done) say0(kids ? '좋아요! 다음 획이에요' : '좋아요. 다음 획을 쓰세요'); },
      onReject: function (res) { say0(hint(res.reason, v.session.idx + 1)); },
      onDone: function () {
        v.done = true;
        var give = record(ch, scoreOf(v.strokes)), c = C(), d = duo();
        say0((kids ? '우와, 다 썼어요! 🎉' : '완성했습니다.') + (give ? ' +' + (kids ? 3 : 2) + ' XP' : ''));
        sfx('fan');
        if (give) { try { c.addXP(mode(), kids ? 3 : 2, '가나 쓰기'); } catch (e) { /* 무시 */ } }
        try { if (d && d.bump) d.bump('write', 1); } catch (e2) { /* 무시 */ }
        v.timer = setTimeout(function () {
          v.timer = null;
          if (view !== v) return;
          if (v.i < v.chars.length - 1) { v.i++; drawTrainer(); }
          else if (v.from) openPicker(v.from, '마지막 글자까지 다 썼어요 🎉');
          else close();
        }, NEXT_MS);
      },
    });
    function stopNext() { if (v.timer) { clearTimeout(v.timer); v.timer = null; } }
    function act(name, fn) { on(o.querySelector('[data-wr="' + name + '"]'), 'click', fn); }
    act('back', function () { stopNext(); if (v.from) openPicker(v.from); else close(); });
    act('say', function () { sayKana(ch); });
    act('undo', function () { stopNext(); if (v.board.undo()) { v.done = false; update(); idle(); } });
    act('clear', function () { stopNext(); v.board.reset(); v.done = false; update(); idle(); });
    act('preview', function () { v.board.preview(); });
    act('model', function () {
      var onNow = !modelOn();
      set('s365_write_pref', onNow ? '1' : '0');
      var b = o.querySelector('[data-wr="model"]');
      b.textContent = '본보기 ' + (onNow ? '켜짐' : '꺼짐');
      b.setAttribute('aria-pressed', String(onNow));
      v.board.paint();
    });
    act('prev', function () { stopNext(); if (v.i > 0) { v.i--; drawTrainer(); } });
    act('next', function () { stopNext(); if (v.i < v.chars.length - 1) { v.i++; drawTrainer(); } });
    idle();
    o.scrollTop = 0;
  }

  /* ---------- 단어 쓰기 문제 (q8) ---------- */
  function wordState(q) {
    if (!q.w) {
      var ink = [], i;
      for (i = 0; i < q.cells.length; i++) ink.push([]);
      q.w = { ink: ink, bad: [], tries: 0, guide: false, reveal: false, hint: '' };
    }
    return q.w;
  }
  function allInked(q) {
    var s = wordState(q), i;
    for (i = 0; i < s.ink.length; i++) if (!s.ink[i].length) return false;
    return true;
  }
  function paintGlyph(x, size, ch, lg, color) {
    var cd = charData(ch), i;
    x.save();
    x.globalAlpha = 0.9;
    if (cd) {
      for (i = 0; i < cd.s.length; i++) drawLine(x, cd.s[i], size, color, size * 0.07);
    } else {
      x.fillStyle = color;
      var f = lg === 'zh' ? '"PingFang SC","Noto Sans SC","Hiragino Sans","Noto Sans JP"' : '"Hiragino Sans","Noto Sans JP","PingFang SC","Noto Sans SC"';
      x.font = Math.round(size * 0.74) + 'px ' + f + ',"Helvetica Neue",Arial,sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(ch, size / 2, size / 2 + size * 0.03);
    }
    x.restore();
  }
  /** container 를 채웁니다. opts: { kids, lang, locked, onChange(ready) }. 상태는 q.w 에 남습니다. */
  function renderWordQuestion(container, q, opts) {
    var s = wordState(q), n = q.cells.length, cols = n > 4 ? Math.ceil(n / 2) : n, gap = 8, h, i, size, group = { active: null }, pads = [];
    var kids = !!opts.kids;
    loadKana().catch(function () { /* 가나 자료가 없으면 글꼴 모양으로 판정합니다 */ });
    h = '<div class="duo-qp">' + (q.context ? '빈칸에 들어갈 말을 써 보세요' : (kids ? '듣고 글자를 써 봐요 ✍️' : '뜻과 발음에 맞게 써 보세요')) + '</div>' +
      '<div class="wr-ko">' + esc(q.ko) + '</div>' +
      (q.context ? '<div class="wr-ctx">' + esc(q.context) + '</div>' : '') +
      '<div class="duo-listen"><button type="button" class="duo-big" data-duo="play" aria-label="듣기">🔊</button>' +
      (q.guide && !opts.locked ? '<button type="button" class="duo-chip' + (s.guide ? ' duo-on' : '') + '" data-wr="guide" aria-pressed="' + !!s.guide + '">가이드 ' + (s.guide ? '끄기' : '켜기') + '</button>' : '') + '</div>' +
      '<div class="wr-cells">';
    for (i = 0; i < n; i++) {
      h += '<div class="wr-cw' + (s.bad[i] ? ' wr-bad' : '') + '" data-i="' + i + '"><canvas class="wr-canvas" aria-label="' + (i + 1) + '번째 글자 칸' + (s.bad[i] ? ', 다시 써야 해요' : '') + '"></canvas>' +
        '<button type="button" class="wr-b wr-clr" data-wrclr="' + i + '"' + (opts.locked ? ' disabled' : '') + ' aria-label="' + (i + 1) + '번째 칸 지우기">지우기</button></div>';
    }
    h += '</div><div class="wr-hint" role="status" aria-live="polite">' + esc(s.hint) + '</div>';
    container.innerHTML = h;
    var grid = container.querySelector('.wr-cells');
    var avail = grid.clientWidth || ((window.innerWidth || 390) - 40);
    size = Math.floor(Math.min(96, (avail - gap * (cols - 1)) / cols));
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', ' + size + 'px)';

    Array.prototype.forEach.call(container.querySelectorAll('.wr-cw'), function (cell) {
      var idx = Number(cell.getAttribute('data-i')), cv = cell.querySelector('canvas'), inner = size - 4, x = setupCanvas(cv, inner), live = null;
      function paint() {
        var col = colors(cell), k;
        x.clearRect(0, 0, inner, inner);
        drawGuides(x, inner, col.guide);
        if ((s.guide && q.guide) || (s.reveal && s.bad[idx])) paintGlyph(x, inner, q.cells[idx], opts.lang, col.model);
        for (k = 0; k < s.ink[idx].length; k++) drawLine(x, s.ink[idx][k], inner, col.ink, inner * 0.06);
        if (live) drawLine(x, live, inner, col.ink, inner * 0.06);
      }
      pads.push(paint);
      attachPad(cv, group, {
        can: function () { return !opts.locked; },
        move: function (p) { live = p; paint(); },
        end: function (p) {
          live = null;
          if (p) {
            // 점 하나(i 의 점 등)도 획으로 남깁니다
            if (p.length < 2 || (p.length === 2 && p[0][0] === p[1][0] && p[0][1] === p[1][1])) p = [p[0], [p[0][0] + 0.004, p[0][1] + 0.004]];
            s.ink[idx].push(p);
            if (opts.onChange) opts.onChange(allInked(q));
          }
          paint();
        },
      });
      on(cell.querySelector('[data-wrclr]'), 'click', function () {
        if (opts.locked) return;
        s.ink[idx] = []; s.bad[idx] = false;
        cell.classList.remove('wr-bad');
        paint();
        if (opts.onChange) opts.onChange(allInked(q));
      });
      paint();
    });
    var gb = container.querySelector('[data-wr="guide"]');
    if (gb) on(gb, 'click', function () {
      s.guide = !s.guide;
      gb.textContent = '가이드 ' + (s.guide ? '끄기' : '켜기');
      gb.setAttribute('aria-pressed', String(s.guide));
      gb.classList.toggle('duo-on', s.guide);
      loadKana().then(repaint, repaint);
    });
    function repaint() { pads.forEach(function (p) { p(); }); }
    // 가나 자료가 늦게 오면 흐린 글자를 다시 그립니다
    if (!data && (s.guide || s.reveal)) loadKana().then(repaint, function () { /* 무시 */ });
  }

  /** 채점: cb(결과). 획 자료가 아직이면 받은 뒤에 채점합니다. */
  function judgeWord(q, opts, cb) {
    var s = wordState(q);
    function run() {
      var eng = W(), ms, res, i;
      try {
        ms = q.cells.map(function (ch) { return maskFor(ch, opts.lang); });
        res = eng.judgeWord(s.ink, ms, { mode: opts.kids ? 'kids' : 'work', G: G });
      } catch (e) {
        if (window.console && console.error) console.error('write judge', e);
        res = null;
      }
      if (!res) { cb(null); return; }
      s.bad = [];
      for (i = 0; i < res.cells.length; i++) s.bad.push(!res.cells[i].ok);
      cb(res);
    }
    if (data) run(); else loadKana().then(run, run);
  }
  /** 틀렸을 때 상태 갱신. 3번째부터 틀린 칸에 정답을 흐리게 보여 줍니다. */
  function markFail(q, kids) {
    var s = wordState(q);
    s.tries++;
    if (s.tries >= 3) {
      s.reveal = true;
      s.hint = kids ? '흐린 글자를 보고 눈에 담아 봐요. 그리고 「다음으로」를 눌러요' : '흐린 글자를 확인한 뒤 「다음으로」를 눌러 주세요';
    } else s.hint = '빨간 칸을 다시 써 보세요';
    return s;
  }
  function shakeBad(container) {
    Array.prototype.forEach.call(container.querySelectorAll('.wr-bad'), function (c) { c.classList.add('wr-shake'); });
  }

  /* ---------- 레슨 안 가나 쓰기 (q9) ---------- */
  /** opts: { kids, onReject(count), onDone(), onFail() }. 진행 상태는 q.k 에 남습니다. */
  function renderKanaQuestion(container, q, opts) {
    var ch = q.e.t, locked = !!opts.locked;
    container.innerHTML = '<div class="duo-qp">' + (opts.kids ? '획 순서대로 써 봐요 ✍️' : '획 순서대로 써 보세요') + '</div><div class="wr-kq" role="status">획순 자료를 불러오는 중이에요...</div>';
    var box = container.querySelector('.wr-kq');
    loadKana().then(function () {
      if (!box.parentNode || !document.documentElement.contains(box)) return;
      var cd = charData(ch);
      if (!cd) { if (opts.onFail) opts.onFail(); return; }
      if (!q.k) q.k = { session: W().createKanaSession(cd, { mode: opts.kids ? 'kids' : 'work' }), strokes: [], rejects: 0, hint: '' };
      var k = q.k, size = Math.max(180, Math.min((box.clientWidth || 300), 300));
      box.removeAttribute('role');
      box.innerHTML = '<div class="wr-kq-h"><div class="wr-lab">' + kanaLabel(ch, cd) + '</div><button type="button" class="wr-b" data-duo="play" aria-label="듣기">🔊</button></div>' +
        '<div class="wr-board"></div><div class="wr-hint" role="status" aria-live="polite">' + esc(k.hint) + '</div>' +
        '<div class="wr-tools wr-tools2"><button type="button" class="wr-b" data-wr="preview">▶ 획순 미리보기</button><button type="button" class="wr-b" data-wr="clear">🗑 전체 지우기</button></div>';
      var h = box.querySelector('.wr-hint'), pv = box.querySelector('[data-wr="preview"]');
      var board = strokeBoard(box.querySelector('.wr-board'), cd, {
        size: size, kids: opts.kids, session: k.session, strokes: k.strokes, model: function () { return true; },
        onPreview: function (running) { pv.textContent = running ? '■ 미리보기 멈춤' : '▶ 획순 미리보기'; },
        onAccept: function () { k.hint = ''; h.textContent = ''; },
        onReject: function (res) { k.rejects++; k.hint = hint(res.reason, k.session.idx + 1); h.textContent = k.hint; if (opts.onReject) opts.onReject(k.rejects); },
        onDone: function () { if (opts.onDone) opts.onDone(); },
      });
      if (locked) board.canvas.style.pointerEvents = 'none';
      on(pv, 'click', function () { board.preview(); });
      on(box.querySelector('[data-wr="clear"]'), 'click', function () { if (locked || k.session.idx >= k.session.total) return; board.reset(); k.hint = ''; h.textContent = ''; });
    }, function () {
      if (!box.parentNode) return;
      box.textContent = '획순 자료를 불러오지 못했어요. 건너뛰어도 하트는 줄지 않아요.';
      if (opts.onFail) opts.onFail();
    });
  }

  /* ---------- 쓰기 탭 ---------- */
  function renderHome() {
    var box = document.getElementById('wrHome');
    if (!box) return;
    var prog = getProg(), kids = mode() === 'kids';
    box.innerHTML = '<div class="duo-card wr-home"><div class="duo-h">✍️ 가나 획순 따라쓰기</div>' +
      '<p class="duo-sub">일본어 히라가나·가타카나 92자를 획 순서대로 따라 써요. ' + (kids ? '한 획씩 맞으면 다음으로 넘어가요.' : '한 획마다 시작점, 방향, 모양을 확인합니다.') + '</p>' +
      '<div class="wr-counts"><div><b>' + Number(doneCount(prog, 'hira')) + ' / 46</b><span>히라가나</span></div><div><b>' + Number(doneCount(prog, 'kata')) + ' / 46</b><span>가타카나</span></div></div>' +
      '<button type="button" class="duo-btn duo-wide" data-wr="kana">글자 골라서 쓰기</button></div>' +
      '<div class="duo-card wr-home"><div class="duo-h">📝 단어 쓰기 연습</div>' +
      '<p class="duo-sub">' + (kids ? '뜻을 보고 소리를 들은 다음, 칸에 글자를 써요. 단어 5개를 연습해요.' : '지금 배우는 언어의 표현 5개를 듣고 직접 씁니다. 오답 노트의 표현이 먼저 나옵니다.') + '</p>' +
      '<button type="button" class="duo-btn duo-wide" data-wr="drill">5문제 시작</button></div>';
    on(box.querySelector('[data-wr="kana"]'), 'click', function () { openPicker('hira'); });
    on(box.querySelector('[data-wr="drill"]'), 'click', function () {
      var d = duo();
      if (d && d.startWriteDrill) d.startWriteDrill();
    });
  }

  /* ---------- 테스트 도우미 (브라우저 E2E 전용) ---------- */
  var debug = {
    load: loadKana,
    view: function () { return view ? { kind: view.kind, ch: view.chars ? view.chars[view.i] : '', idx: view.session ? view.session.idx : -1, total: view.session ? view.session.total : 0, i: view.i } : null; },
    ref: function (ch) { var cd = charData(ch); return cd ? cd.s : null; },
  };

  window.S365WriteUI = {
    loadKana: loadKana,
    charData: charData,
    renderHome: renderHome,
    openPicker: openPicker,
    openTrainer: openTrainer,
    close: close,
    wordState: wordState,
    allInked: allInked,
    renderWordQuestion: renderWordQuestion,
    judgeWord: judgeWord,
    markFail: markFail,
    shakeBad: shakeBad,
    renderKanaQuestion: renderKanaQuestion,
    debug: debug,
  };
})();
