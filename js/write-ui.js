/* Study 365 v15.1 · 쓰기 연습 화면 (window.S365WriteUI)
 *  - 획순 따라쓰기(일본어 가나 · 중국어 간체자 · 영어 알파벳): 글자 고르기 + 전체 화면 연습
 *  - 중국어 성조 쓰기 · 단어 쓰기 문제(q8) · 레슨 안 획순(q9)·성조(q10) 문제
 *  판정은 js/write-engine.js(S365Write), 획 데이터는 curriculum/*-strokes.json 을 처음 쓸 때 불러옵니다.
 *  메인 앱과는 window.__s365core, 학습 모듈과는 window.__s365duo 로만 대화합니다. */
(function () {
  'use strict';

  var DATA_URL = { kana: 'curriculum/kana-strokes.json', alpha: 'curriculum/alpha-strokes.json', hanzi: 'curriculum/hanzi-strokes.json' };
  var XP_WHY = { kana: '가나 쓰기', alpha: '알파벳 쓰기', hanzi: '한자 쓰기', tone: '성조 쓰기' };
  var TAB_LANGS = [['ja', '🇯🇵', '일본어'], ['zh', '🇨🇳', '중국어'], ['en', '🇺🇸', '영어']];
  var TONE_NAME = ['', '1성 ˉ', '2성 ˊ', '3성 ˇ', '4성 ˋ'];
  var TONE_N = 10;
  var CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';
  var XP_PER_DAY = 3;
  var NEXT_MS = 900;
  var G = 48;
  var sets = {};
  var loading = {};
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
  function sayIn(text, lg) {
    var c = C();
    try { if (c && c.speakIn) c.speakIn(text, lg); else if (c && c.speak) c.speak(text); } catch (e) { /* 무시 */ }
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
  function scriptOf(ch) { return /^[\u3040-\u30ff]/.test(ch) ? 'kana' : (/^[A-Za-z]/.test(ch) ? 'alpha' : 'hanzi'); }
  function scriptFor(lg) { return lg === 'zh' ? 'hanzi' : (lg === 'en' ? 'alpha' : 'kana'); }
  function load(script) {
    if (sets[script]) return Promise.resolve(sets[script]);
    if (loading[script]) return loading[script];
    loading[script] = fetch(DATA_URL[script], { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (j) {
      if (!j || !j.chars) throw new Error('bad data');
      sets[script] = j;
      masks = {};
      return j;
    }).catch(function (err) {
      loading[script] = null;
      throw err;
    });
    return loading[script];
  }
  function loadKana() { return load('kana'); }
  function charData(ch, script) {
    var d = sets[script || scriptOf(ch)];
    return (d && d.chars && d.chars[ch]) || null;
  }
  function baseChars(setName) { return (sets.kana && sets.kana[setName]) || []; }

  function maskFor(ch, lg) {
    var key = lg + '|' + ch, d = sets[scriptFor(lg)], chars = d ? d.chars : null;
    if (!masks[key]) masks[key] = W().glyphMask(ch, { strokes: chars, kana: lg === 'ja' ? chars : null, lang: lg, G: G });
    return masks[key];
  }

  /* ---------- 진행 기록 ---------- */
  function progKey(script, m) { return 's365_write_' + script + '_' + (m || mode()); }
  function getProg(script, m) {
    var o = null;
    try { o = JSON.parse(get(progKey(script || 'kana', m), '') || 'null'); } catch (e) { o = null; }
    return (o && typeof o === 'object') ? o : {};
  }
  /** 글자 하나를 다 썼을 때: 기록을 남기고 XP 를 줄지(하루 3번까지) 알려 줍니다. */
  function record(script, ch, score) {
    var m = mode(), all = getProg(script, m), r = all[ch] || { n: 0, best: 0, t: '', c: 0 }, td = today(), give;
    if (r.t !== td) r.c = 0;
    give = (Number(r.c) || 0) < XP_PER_DAY;
    r.n = (Number(r.n) || 0) + 1;
    r.best = Math.max(Number(r.best) || 0, Math.round(score) || 0);
    r.t = td;
    r.c = (Number(r.c) || 0) + 1;
    all[ch] = r;
    set(progKey(script, m), JSON.stringify(all));
    return give;
  }
  /** 기록을 남기고 XP·오늘의 '손글씨' 퀘스트를 올립니다. 돌려주는 값은 안내 문구입니다. */
  function reward(script, key, score) {
    var kids = mode() === 'kids', give = record(script, key, score), c = C(), d = duo();
    if (give) { try { c.addXP(mode(), kids ? 3 : 2, XP_WHY[script]); } catch (e) { /* 무시 */ } }
    try { if (d && d.bump) d.bump('write', 1); } catch (e2) { /* 무시 */ }
    return give ? ' +' + (kids ? 3 : 2) + ' XP' : '';
  }
  function countIn(prog, list) {
    var n = 0, i;
    for (i = 0; i < list.length; i++) if (prog[list[i]] && prog[list[i]].n > 0) n++;
    return n;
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
  /** 쓰기 탭에서 고른 언어. 앱 학습 언어가 바뀌면 그 언어로 돌아갑니다. */
  function tabLang() {
    var p = String(get('s365_write_pref_lang', '')).split('|');
    if (p.length === 2 && p[1] === lang() && (p[0] === 'ja' || p[0] === 'zh' || p[0] === 'en')) return p[0];
    if (p.length === 2) set('s365_write_pref_lang', '');
    return lang();
  }
  function setTabLang(l) { set('s365_write_pref_lang', l + '|' + lang()); }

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
  /** script 가 alpha 면 영어 4선(대문자선·점선 중간선·바닥선·아래선)을 그립니다 */
  function drawGuides(x, size, color, script) {
    var p = 4;
    x.save();
    x.strokeStyle = color; x.lineWidth = 1;
    if (script === 'alpha') {
      [[0.18, false], [0.46, true], [0.78, false], [0.94, true]].forEach(function (l) {
        if (x.setLineDash) x.setLineDash(l[1] ? [5, 6] : []);
        x.lineWidth = l[0] === 0.78 ? 2 : 1;
        x.beginPath(); x.moveTo(p, l[0] * size); x.lineTo(size - p, l[0] * size); x.stroke();
      });
      x.restore();
      return;
    }
    if (x.setLineDash) x.setLineDash([5, 6]);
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
    var S = opts.session, script = opts.script || 'kana';

    function badge(i, next) {
      var p = (cd.n && cd.n[i]) || cd.s[i][0], r = Math.max(9, size * (script === 'hanzi' && cd.s.length > 8 ? 0.026 : 0.034)), col = colors(wrap);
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
      var col = colors(wrap), i, w = size * (script === 'hanzi' ? 0.05 : 0.065), show = opts.model();
      x.clearRect(0, 0, size, size);
      drawGuides(x, size, col.guide, script);
      if (show) for (i = 0; i < cd.s.length; i++) drawLine(x, cd.s[i], size, col.model, w);
      if (prog != null) {
        for (i = 0; i < cd.s.length && i <= prog; i++) drawLine(x, cd.s[i], size, col.acc, w, i === Math.floor(prog) ? prog - i : 1);
      } else {
        for (i = 0; i < S.idx; i++) drawLine(x, cd.s[i], size, col.ink, w);
      }
      // 획이 많은 한자는 번호가 겹치지 않게 다음 두 획만 표시합니다
      var last = script === 'hanzi' && cd.s.length > 8 && prog == null ? Math.min(cd.s.length, S.idx + 2) : cd.s.length;
      if (show) for (i = last - 1; i >= S.idx; i--) badge(i, i === S.idx && prog == null);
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
        if (!p || !eng) { paint(); return; }
        if (eng.strokeLen(p) < 0.012) {
          // i·j 의 점처럼 아주 짧은 획 차례에만 톡 찍기를 획으로 받습니다
          var ref = cd.s[S.idx];
          if (!ref || eng.strokeLen(ref) >= 0.04) { paint(); return; }
          p = [p[0], [p[0][0] + (ref[ref.length - 1][0] - ref[0][0]), p[0][1] + (ref[ref.length - 1][1] - ref[0][1])]];
        }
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
  function hint(reason, no, turn) {
    var eng = W();
    try { return eng.hintFor(reason, no, mode() === 'kids', turn); } catch (e) { return '다시 써 보세요'; }
  }
  function charLabel(ch, cd, script) {
    var r = script === 'alpha' ? cd.k : cd.r, k = script === 'alpha' ? '' : cd.k;
    return esc(ch) + (r ? ' <span class="wr-lab-r">[' + esc(r) + ']</span>' : '') + (k ? ' <span class="wr-lab-k">' + esc(k) + '</span>' : '');
  }

  /* ---------- 전체 화면 ---------- */
  function overlay() {
    var o = document.getElementById('wrOverlay');
    if (!o) {
      o = el('div', 'wr-overlay');
      o.id = 'wrOverlay';
      o.setAttribute('role', 'dialog');
      o.setAttribute('aria-modal', 'true');
      o.setAttribute('aria-label', '쓰기 연습');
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
  function withData(o, script, then) {
    if (sets[script]) { then(); return; }
    o.innerHTML = '<div class="wr-top"><button type="button" class="wr-b" data-wr="close">← 뒤로</button></div><div class="duo-card duo-empty" role="status"><div class="duo-empty-e">✍️</div><b>획순 자료를 불러오는 중이에요</b></div>';
    bindClose(o);
    var mine = view;
    load(script).then(function () { if (view === mine) then(); }, function () {
      if (view !== mine) return;
      o.innerHTML = '<div class="wr-top"><button type="button" class="wr-b" data-wr="close">← 뒤로</button></div><div class="duo-card duo-empty"><div class="duo-empty-e">📡</div><b>획순 자료를 불러오지 못했어요</b><p>인터넷 연결을 확인하고 다시 시도해 주세요.</p><button type="button" class="duo-btn duo-wide" data-wr="retry">다시 시도</button></div>';
      bindClose(o);
      on(o.querySelector('[data-wr="retry"]'), 'click', function () { if (view === mine) withData(o, script, then); });
    });
  }
  function bindClose(o) { var b = o.querySelector('[data-wr="close"]'); if (b) on(b, 'click', close); }

  /* ---------- 글자 고르기 ---------- */
  /** setName: hira·kata(가나) · upper·lower(알파벳) · hanzi(간체자) */
  function openPicker(setName, note) {
    teardown();
    if (setName !== 'kata' && setName !== 'upper' && setName !== 'lower' && setName !== 'hanzi') setName = 'hira';
    view = { kind: 'picker', set: setName, note: note || '' };
    var o = overlay();
    var script = setName === 'hanzi' ? 'hanzi' : (setName === 'upper' || setName === 'lower' ? 'alpha' : 'kana');
    withData(o, script, script === 'hanzi' ? drawHanziPicker : (script === 'alpha' ? drawAlphaPicker : drawPicker));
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
    var o = overlay(), v = view, list = baseChars(v.set), prog = getProg('kana'), rows = tableRows(list), i, h, ch, cd, done;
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
      h += cellButton(ch, cd ? cd.r : '', cd ? cd.k : '', done);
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
  function cellButton(ch, sub, name, done) {
    return '<button type="button" class="wr-cell-b' + (done ? ' wr-done' : '') + '" data-wrch="' + esc(ch) + '" aria-label="' + esc(ch + ' ' + name + (done ? ' 완료' : '')) + '"><b>' + esc(ch) + '</b><small>' + esc(sub) + '</small>' + (done ? '<i aria-hidden="true">✓</i>' : '') + '</button>';
  }
  function pickerHead(title, note) {
    return '<div class="wr-top"><button type="button" class="wr-b" data-wr="close">← 뒤로</button><div class="wr-lab">' + esc(title) + '</div><span class="wr-sp"></span></div>' +
      (note ? '<div class="wr-note" role="status">' + esc(note) + '</div>' : '');
  }
  function bindCells(root, list, from) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-wrch]'), function (b) {
      on(b, 'click', function () { openTrainer({ chars: list, start: list.indexOf(b.getAttribute('data-wrch')), from: from }); });
    });
  }
  function drawAlphaPicker() {
    var o = overlay(), v = view, list = (sets.alpha && sets.alpha[v.set]) || [], prog = getProg('alpha'), i, h, cd;
    h = pickerHead('알파벳 쓰기', v.note) +
      '<div class="duo-seg wr-seg" role="group" aria-label="글자 종류">' +
      '<button type="button" class="duo-segb' + (v.set === 'upper' ? ' duo-on' : '') + '" data-wrset="upper" aria-pressed="' + (v.set === 'upper') + '">대문자</button>' +
      '<button type="button" class="duo-segb' + (v.set === 'lower' ? ' duo-on' : '') + '" data-wrset="lower" aria-pressed="' + (v.set === 'lower') + '">소문자</button></div>' +
      '<div class="wr-note">' + countIn(prog, list) + ' / ' + Number(list.length) + ' 글자를 써 봤어요</div><div class="wr-grid">';
    for (i = 0; i < list.length; i++) {
      cd = charData(list[i], 'alpha');
      h += cellButton(list[i], cd ? cd.k : '', cd ? cd.k : '', prog[list[i]] && prog[list[i]].n > 0);
    }
    o.innerHTML = h + '</div>';
    bindClose(o);
    Array.prototype.forEach.call(o.querySelectorAll('[data-wrset]'), function (b) {
      on(b, 'click', function () { view.set = b.getAttribute('data-wrset'); view.note = ''; drawAlphaPicker(); });
    });
    bindCells(o, list, v.set);
    o.scrollTop = 0;
  }
  /** 키즈 1→3단계를 '기초'부터, 직장인 코스에만 나오는 글자는 마지막에 묶습니다 */
  function hanziGroups() {
    var chars = (sets.hanzi && sets.hanzi.chars) || {}, by = {}, keys = [], out = [];
    Object.keys(chars).forEach(function (ch) {
      var cd = chars[ch], lv = Number(cd.lv) || 1, k = cd.src === 'work' ? 100 + lv : lv;
      if (!by[k]) { by[k] = []; keys.push(k); }
      by[k].push(ch);
    });
    keys.sort(function (a, b) { return a - b; });
    keys.forEach(function (k) {
      var name = k > 100 ? '직장인 표현 ' + (k - 100) + '단계' : (k === 1 ? '기초 1단계' : k + '단계');
      out.push({ id: String(k), name: name, chars: by[k] });
    });
    return out;
  }
  function drawHanziPicker() {
    var o = overlay(), v = view, prog = getProg('hanzi'), groups = hanziGroups(), h = pickerHead('간체자 쓰기', v.note), i, g, cd;
    groups.forEach(function (grp) {
      h += '<section class="wr-group" data-wrgroup="' + esc(grp.id) + '"><h3 class="wr-gh"><span>' + esc(grp.name) + '</span><span>' + countIn(prog, grp.chars) + ' / ' + grp.chars.length + '</span></h3><div class="wr-grid">';
      for (i = 0; i < grp.chars.length; i++) {
        cd = charData(grp.chars[i], 'hanzi');
        h += cellButton(grp.chars[i], cd.r || '', cd.r || '', prog[grp.chars[i]] && prog[grp.chars[i]].n > 0);
      }
      h += '</div></section>';
    });
    o.innerHTML = h;
    bindClose(o);
    groups.forEach(function (grp) { g = o.querySelector('[data-wrgroup="' + grp.id + '"]'); bindCells(g, grp.chars, 'hanzi'); });
    o.scrollTop = 0;
  }

  /* ---------- 따라쓰기 화면 ---------- */
  /** opts: { chars: [...], start, from: 글자판 이름(글자판에서 온 경우) } */
  function openTrainer(opts) {
    teardown();
    var chars = (opts && opts.chars) || [];
    var script = scriptOf(chars[0] || 'あ');
    view = { kind: 'trainer', script: script, chars: chars, i: Math.max(0, (opts && opts.start) || 0), from: (opts && opts.from) || '' };
    var o = overlay();
    withData(o, script, function () {
      view.chars = view.chars.filter(function (c) { return !!charData(c, script); });
      if (!view.chars.length) { close(); return; }
      view.i = Math.min(view.i, view.chars.length - 1);
      drawTrainer();
    });
  }
  function boardSize() { return Math.max(200, Math.min((window.innerWidth || 390) - 32, 420)); }
  function drawTrainer() {
    var o = overlay(), v = view, ch = v.chars[v.i], cd = charData(ch, v.script), kids = mode() === 'kids';
    var lg = v.script === 'hanzi' ? 'zh' : (v.script === 'alpha' ? 'en' : 'ja');
    if (v.board) v.board.destroy();
    v.session = W().createStrokeSession(cd, { mode: mode(), script: v.script });
    v.strokes = [];
    v.done = false;
    o.innerHTML = '<div class="wr-top"><button type="button" class="wr-b" data-wr="back">← 뒤로</button><div class="wr-lab">' + charLabel(ch, cd, v.script) + '</div>' +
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
      size: boardSize(), kids: kids, script: v.script, session: v.session, strokes: v.strokes, model: modelOn,
      onPreview: function (running) { pv.textContent = running ? '■ 미리보기 멈춤' : '▶ 획순 미리보기'; },
      onAccept: function (res) { update(); if (!res.done) say0(kids ? '좋아요! 다음 획이에요' : '좋아요. 다음 획을 쓰세요'); },
      onReject: function (res) { say0(hint(res.reason, v.session.idx + 1, res.turn)); },
      onDone: function () {
        v.done = true;
        var got = reward(v.script, ch, scoreOf(v.strokes));
        say0((kids ? '우와, 다 썼어요! 🎉' : '완성했습니다.') + got);
        sfx('fan');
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
    act('say', function () { sayIn(v.script === 'alpha' ? ch.toLowerCase() : ch, lg); });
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
    var cd = charData(ch, scriptFor(lg)), i;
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
    var script = scriptFor(opts.lang);
    load(script).catch(function () { /* 획 자료가 없으면 글꼴 모양으로 판정합니다 */ });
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
        drawGuides(x, inner, col.guide, script);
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
      load(script).then(repaint, repaint);
    });
    function repaint() { pads.forEach(function (p) { p(); }); }
    // 획 자료가 늦게 오면 흐린 글자를 다시 그립니다
    if (!sets[script] && (s.guide || s.reveal)) load(script).then(repaint, function () { /* 무시 */ });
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
    if (sets[scriptFor(opts.lang)]) run(); else load(scriptFor(opts.lang)).then(run, run);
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

  /* ---------- 레슨 안 획순 쓰기 (q9: 가나·알파벳) ---------- */
  /** opts: { kids, onReject(count), onDone(), onFail() }. 진행 상태는 q.k 에 남습니다. */
  function renderKanaQuestion(container, q, opts) {
    var ch = q.e.t, locked = !!opts.locked, script = scriptOf(ch);
    container.innerHTML = '<div class="duo-qp">' + (opts.kids ? '획 순서대로 써 봐요 ✍️' : '획 순서대로 써 보세요') + '</div><div class="wr-kq" role="status">획순 자료를 불러오는 중이에요...</div>';
    var box = container.querySelector('.wr-kq');
    load(script).then(function () {
      if (!box.parentNode || !document.documentElement.contains(box)) return;
      var cd = charData(ch, script);
      if (!cd) { if (opts.onFail) opts.onFail(); return; }
      if (!q.k) q.k = { session: W().createStrokeSession(cd, { mode: opts.kids ? 'kids' : 'work', script: script }), strokes: [], rejects: 0, hint: '' };
      var k = q.k, size = Math.max(180, Math.min((box.clientWidth || 300), 300));
      box.removeAttribute('role');
      box.innerHTML = '<div class="wr-kq-h"><div class="wr-lab">' + charLabel(ch, cd, script) + '</div><button type="button" class="wr-b" data-duo="play" aria-label="듣기">🔊</button></div>' +
        '<div class="wr-board"></div><div class="wr-hint" role="status" aria-live="polite">' + esc(k.hint) + '</div>' +
        '<div class="wr-tools wr-tools2"><button type="button" class="wr-b" data-wr="preview">▶ 획순 미리보기</button><button type="button" class="wr-b" data-wr="clear">🗑 전체 지우기</button></div>';
      var h = box.querySelector('.wr-hint'), pv = box.querySelector('[data-wr="preview"]');
      var board = strokeBoard(box.querySelector('.wr-board'), cd, {
        size: size, kids: opts.kids, script: script, session: k.session, strokes: k.strokes, model: function () { return true; },
        onPreview: function (running) { pv.textContent = running ? '■ 미리보기 멈춤' : '▶ 획순 미리보기'; },
        onAccept: function () { k.hint = ''; h.textContent = ''; },
        onReject: function (res) { k.rejects++; k.hint = hint(res.reason, k.session.idx + 1, res.turn); h.textContent = k.hint; if (opts.onReject) opts.onReject(k.rejects); },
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

  /* ---------- 성조 쓰기 ---------- */
  function toneData() {
    var cur = window.S365Curriculum, eng = window.S365Lesson;
    if (!cur || !cur.isLoaded() || !eng) return [];
    return eng.toneItems(cur.levels('kids', 'zh'));
  }
  /** 1~4성을 고르게 섞어 n문제 */
  function pickTones(items, n) {
    var eng = window.S365Lesson, by = [[], [], [], []], out = [], i, k = 0;
    eng.shuffle(items).forEach(function (it) { by[it.tone - 1].push(it); });
    for (i = 0; out.length < n && i < n * 8; i++) {
      k = i % 4;
      if (by[k].length) out.push(by[k].pop());
    }
    return eng.shuffle(out);
  }
  /** 성조 한 문제의 화면. st: { done, rejects, hint }, opts: { kids, locked, onOk(), onReject(count) } */
  function renderTonePad(container, item, st, opts) {
    var kids = !!opts.kids, word = '', i, canDraw = !st.done && !opts.locked;
    for (i = 0; item.word && i < item.word.length; i++) word += i === item.at && item.word.length > 1 ? '<mark>' + esc(item.word.charAt(i)) + '</mark>' : esc(item.word.charAt(i));
    container.innerHTML = '<div class="wr-tone">' + (word ? '<div class="wr-tone-w" lang="zh-CN">' + word + '</div>' : '') +
      '<div class="wr-board"></div>' +
      '<div class="wr-syl" data-tone-syl>' + esc(st.done ? item.syl : item.base) + '</div>' +
      '<div class="wr-tone-k">' + TONE_NAME.slice(1).join(' · ') + '</div>' +
      '<div class="wr-hint" role="status" aria-live="polite">' + esc(st.hint || (kids ? '소리를 듣고 모자 모양(성조)을 한 번에 그려요' : '소리를 듣고 성조 부호를 한 획으로 그리세요')) + '</div></div>';
    var wrap = container.querySelector('.wr-board'), cv = el('canvas', 'wr-canvas'), size = Math.min(200, (window.innerWidth || 390) - 80), group = { active: null }, live = null, bad = null, badT = null, x;
    cv.setAttribute('aria-label', '성조 부호를 그리는 칸');
    cv.setAttribute('role', 'img');
    wrap.appendChild(cv);
    x = setupCanvas(cv, size);
    function paint() {
      var col = colors(wrap);
      x.clearRect(0, 0, size, size);
      drawGuides(x, size, col.guide);
      if (st.stroke) drawLine(x, st.stroke, size, col.ink, size * 0.06);
      if (bad) drawLine(x, bad, size, col.bad, size * 0.05);
      if (live) drawLine(x, live, size, col.ink, size * 0.06);
    }
    attachPad(cv, group, {
      can: function () { return canDraw; },
      start: function () { if (badT) { clearTimeout(badT); badT = null; } bad = null; wrap.classList.remove('wr-shake'); },
      move: function (p) { live = p; paint(); },
      end: function (p) {
        live = null;
        var eng = W(), hintEl = container.querySelector('.wr-hint'), res;
        if (!p || !eng || eng.strokeLen(p) < 0.03) { paint(); return; }
        res = eng.judgeTone(p, item.tone, { mode: kids ? 'kids' : 'work' });
        if (res.ok) {
          st.done = true; canDraw = false; st.stroke = p;
          st.hint = item.syl + ' (' + item.tone + '성)';
          container.querySelector('[data-tone-syl]').textContent = item.syl;
          hintEl.textContent = st.hint;
          paint();
          sfx('tick');
          if (opts.onOk) opts.onOk();
          return;
        }
        st.rejects++;
        st.hint = kids ? '아직 아니에요. 다시 듣고 그려 볼까요? 👂' : '성조가 다릅니다. 다시 듣고 그려 주세요';
        hintEl.textContent = st.hint;
        bad = p; paint();
        void wrap.offsetWidth;
        wrap.classList.add('wr-shake');
        badT = setTimeout(function () { badT = null; bad = null; wrap.classList.remove('wr-shake'); paint(); }, 450);
        sfx('nope');
        if (opts.onReject) opts.onReject(st.rejects);
      },
    });
    paint();
  }
  function openTone() {
    teardown();
    var items = pickTones(toneData(), TONE_N);
    view = { kind: 'tone', items: items, i: 0, first: 0, st: null };
    var o = overlay();
    if (!items.length) {
      o.innerHTML = pickerHead('성조 쓰기', '') + '<div class="duo-card duo-empty" role="status"><b>커리큘럼을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.</b></div>';
      bindClose(o);
      return;
    }
    drawTone();
  }
  function drawTone() {
    var o = overlay(), v = view, kids = mode() === 'kids', item = v.items[v.i], h;
    if (!item) {
      o.innerHTML = pickerHead('성조 쓰기', '') + '<div class="duo-card duo-empty"><div class="duo-empty-e">🎵</div><b>' + (kids ? '성조 쓰기 끝!' : '성조 쓰기를 마쳤습니다') + '</b>' +
        '<p>한 번에 맞힌 문제 ' + Number(v.first) + ' / ' + Number(v.items.length) + '</p><button type="button" class="duo-btn duo-wide" data-wr="again">다시 하기</button></div>';
      bindClose(o);
      on(o.querySelector('[data-wr="again"]'), 'click', openTone);
      return;
    }
    v.st = { done: false, rejects: 0, hint: '' };
    o.innerHTML = '<div class="wr-top"><button type="button" class="wr-b" data-wr="close">← 뒤로</button><div class="wr-lab">성조 쓰기 ' + Number(v.i + 1) + ' / ' + Number(v.items.length) + '</div>' +
      '<button type="button" class="wr-b" data-wr="say" aria-label="발음 듣기">🔊</button></div><div class="wr-tonebox"></div><div class="wr-tools wr-skip"></div>';
    bindClose(o);
    on(o.querySelector('[data-wr="say"]'), 'click', function () { sayIn(item.say, 'zh'); });
    function skipBtn() {
      var box = o.querySelector('.wr-skip');
      box.innerHTML = '<button type="button" class="wr-b" data-wr="tskip">정답 보고 넘어가기</button>';
      on(box.firstChild, 'click', function () {
        v.st.done = true;
        o.querySelector('[data-tone-syl]').textContent = item.syl;
        o.querySelector('.wr-hint').textContent = '정답은 ' + item.syl + ' (' + item.tone + '성)이에요';
        box.innerHTML = '<button type="button" class="wr-b" data-wr="tnext">다음 문제 →</button>';
        on(box.firstChild, 'click', function () { if (view === v) { v.i++; drawTone(); } });
      });
    }
    renderTonePad(o.querySelector('.wr-tonebox'), item, v.st, {
      kids: kids,
      onOk: function () {
        o.querySelector('.wr-skip').innerHTML = '';
        if (!v.st.rejects) v.first++;
        var got = reward('tone', item.syl, 100);
        if (got) o.querySelector('.wr-hint').textContent += got;
        v.timer = setTimeout(function () { v.timer = null; if (view === v) { v.i++; drawTone(); } }, NEXT_MS);
      },
      onReject: function (n) { if (n === 3) skipBtn(); },
    });
    o.scrollTop = 0;
    sayIn(item.say, 'zh');
  }

  /** 레슨 안 성조 문제(q10). opts: { kids, locked, onReject(count), onDone(), onFail() }, 상태는 q.tn */
  function renderToneQuestion(container, q, opts) {
    if (!q.tn) q.tn = { done: false, rejects: 0, hint: '' };
    var item = { syl: q.syl, tone: q.tone, base: q.base, word: '', at: 0, say: q.e.t };
    container.innerHTML = '<div class="duo-qp">' + (opts.kids ? '소리를 듣고 성조를 그려요 🎵' : '소리를 듣고 성조를 그려 주세요') + '</div>' +
      '<div class="duo-listen"><button type="button" class="duo-big" data-duo="play" aria-label="듣기">🔊</button></div><div class="wr-tonebox"></div>';
    var box = container.querySelector('.wr-tonebox');
    if (!W() || !W().judgeTone) { if (opts.onFail) opts.onFail(); return; }
    renderTonePad(box, item, q.tn, { kids: opts.kids, locked: opts.locked, onOk: opts.onDone, onReject: opts.onReject });
  }

  /* ---------- 쓰기 탭 ---------- */
  function entry(act, emoji, title, sub) {
    return '<button type="button" class="duo-card wr-entry" data-wr="' + act + '"><span class="wr-entry-e" aria-hidden="true">' + emoji + '</span><span><b>' + title + '</b><small>' + sub + '</small></span></button>';
  }
  function stat(n, label) { return '<div><b>' + n + '</b><span>' + label + '</span></div>'; }
  function renderHome() {
    var box = document.getElementById('wrHome');
    if (!box) return;
    var kids = mode() === 'kids', lg = tabLang(), seg = '', counts, cards, prog;
    TAB_LANGS.forEach(function (t) {
      seg += '<button type="button" class="duo-segb' + (lg === t[0] ? ' duo-on' : '') + '" data-wrlang="' + t[0] + '" aria-pressed="' + (lg === t[0]) + '"><span aria-hidden="true">' + t[1] + '</span> ' + t[2] + '</button>';
    });
    if (lg === 'zh') {
      prog = getProg('hanzi');
      counts = stat(Object.keys(prog).length, '써 본 간체자') + stat(Object.keys(getProg('tone')).length, '맞힌 성조 음절');
      cards = entry('hanzi', '✍️', '간체자 획순 따라쓰기', kids ? '번호 순서대로 한 획씩 그어요. 기초 글자부터 해요.' : '기초 글자부터 획 순서를 확인하며 씁니다.') +
        entry('tone', '🎵', '성조 쓰기', kids ? '소리를 듣고 성조 모자를 그려요. 10문제예요.' : '소리를 듣고 성조 부호를 그립니다. 10문제.');
    } else if (lg === 'en') {
      prog = getProg('alpha');
      var up = 0, low = 0;
      Object.keys(prog).forEach(function (ch) { if (ch === ch.toUpperCase()) up++; else low++; });
      counts = stat(up + ' <small>/ 26</small>', '대문자') + stat(low + ' <small>/ 26</small>', '소문자');
      cards = entry('alpha', '✍️', '알파벳 따라쓰기', kids ? '네 줄 공책에 대문자와 소문자를 써요.' : '대·소문자 획 순서를 4선 위에서 연습합니다.');
    } else {
      prog = getProg('kana');
      counts = stat(doneCount(prog, 'hira') + ' <small>/ 46</small>', '히라가나') + stat(doneCount(prog, 'kata') + ' <small>/ 46</small>', '가타카나');
      cards = entry('kana', '✍️', '가나 획순 따라쓰기', kids ? '번호 순서대로 한 획씩 그어요. 92글자!' : '히라가나·가타카나 92자를 획 순서대로 씁니다.');
    }
    box.innerHTML = '<div class="wr-home"><h2 class="duo-h2">' + (kids ? '✍️ 손으로 써 봐요' : '✍️ 쓰기 연습') + '</h2>' +
      '<p class="duo-sub">' + (kids ? '손가락으로 따라 쓰면 바로 알려 줘요.' : '획 순서와 글자 모양을 기기 안에서 바로 확인합니다.') + '</p>' +
      '<div class="duo-seg wr-seg wr-langseg" role="group" aria-label="쓰기 연습 언어">' + seg + '</div>' +
      '<div class="wr-counts">' + counts + '</div>' + cards +
      '<div class="duo-card"><div class="duo-card-h">📝 단어 쓰기 연습</div>' +
      '<p class="duo-sub">' + (kids ? '뜻을 보고 소리를 들은 다음, 칸에 글자를 써요. 단어 5개를 연습해요.' : TAB_LANGS.filter(function (t) { return t[0] === lg; })[0][2] + ' 표현 5개를 듣고 직접 씁니다. 오답 노트의 표현이 먼저 나옵니다.') + '</p>' +
      '<button type="button" class="duo-btn duo-wide" data-wr="drill">5문제 시작</button></div></div>';
    Array.prototype.forEach.call(box.querySelectorAll('[data-wrlang]'), function (b) {
      on(b, 'click', function () { setTabLang(b.getAttribute('data-wrlang')); renderHome(); });
    });
    function act(name, fn) { var b = box.querySelector('[data-wr="' + name + '"]'); if (b) on(b, 'click', fn); }
    act('kana', function () { openPicker('hira'); });
    act('alpha', function () { openPicker('upper'); });
    act('hanzi', function () { openPicker('hanzi'); });
    act('tone', openTone);
    act('drill', function () {
      var d = duo();
      if (d && d.startWriteDrill) d.startWriteDrill(null, lg);
    });
  }

  /* ---------- 테스트 도우미 (브라우저 E2E 전용) ---------- */
  var debug = {
    load: load,
    tone: function () { var t = view && view.kind === 'tone' ? view.items[view.i] : null; return t ? { i: view.i, syl: t.syl, tone: t.tone, say: t.say } : null; },
    view: function () { return view ? { kind: view.kind, script: view.script || '', ch: view.chars ? view.chars[view.i] : '', idx: view.session ? view.session.idx : -1, total: view.session ? view.session.total : 0, i: view.i } : null; },
    ref: function (ch) { var cd = charData(ch); return cd ? cd.s : null; },
  };

  window.S365WriteUI = {
    loadKana: loadKana,
    load: load,
    openTone: openTone,
    renderToneQuestion: renderToneQuestion,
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
