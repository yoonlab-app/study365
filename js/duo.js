/* Study 365 v15 · 학습 패스 · 레슨 플레이어 · 단어·오답 · 퀘스트
 *  데이터: curriculum/*.json (S365Curriculum) · 문제: S365Lesson (레슨 엔진)
 *  코스 구조: course → level(키즈 1~3, 직장인 1~5) → unit → lesson → item
 *  메인 앱과는 window.__s365core 로만 대화합니다. */
(function () {
  'use strict';

  var HEART_MS = 30 * 60 * 1000;
  var DAYS = [0, 1, 3, 7, 14, 30];
  var DAY_MS = 86400000;
  var nowFix = 0;
  var P = null;
  var AC = null;
  var inited = false;
  var pid = 0;
  var PATH = { pop: '', scrolled: false, aiBusy: false };
  var W = { q: '', f: 'all', s: 'date', del: '' };
  var SET = { reset: false };
  var PUNCT = /^[.,!?;:…。，！？、；：「」]+$/;
  var KANA_CHARS = /^[\u3041-\u3096\u30a1-\u30fa]$/;
  var DRILL_N = 5;
  var unitCache = {};
  var wordIndex = null;

  /* ---------- 기본 도우미 ---------- */
  function now() { return nowFix || Date.now(); }
  function C() { return window.__s365core || null; }
  function CUR() { return window.S365Curriculum; }
  function ENG() { return window.S365Lesson; }
  function WUI() { return window.S365WriteUI || null; }
  function $(id) { return document.getElementById(id); }
  function num(n) { n = Number(n); return isFinite(n) ? n : 0; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) {
    var c = C();
    s = (s == null) ? '' : String(s);
    if (c && c.esc) { try { return c.esc(s); } catch (e) { /* 아래 기본값 */ } }
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safe(fn) { try { return fn(); } catch (e) { if (window.console && console.error) console.error('duo error', e); } }
  function jget(k, def) {
    var c = C();
    if (!c) return def;
    try {
      var s = c.get(k, null);
      if (s == null || s === '') return def;
      var v = JSON.parse(s);
      return (v == null) ? def : v;
    } catch (e) { return def; }
  }
  function jset(k, v) { var c = C(); if (!c) return; try { c.set(k, JSON.stringify(v)); } catch (e) { /* 저장 실패는 무시 */ } }
  function mode() { var c = C(), m = null; try { m = c && c.mode && c.mode(); } catch (e) { m = null; } return m === 'kids' ? 'kids' : 'work'; }
  function lang() { var c = C(), l = null; try { l = c && c.lang && c.lang(); } catch (e) { l = null; } return (l === 'zh' || l === 'ja' || l === 'en') ? l : 'en'; }
  function today() {
    var c = C();
    try { if (c && c.today) { var t = c.today(); if (t) return String(t); } } catch (e) { /* 기본값 */ }
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function toast(msg, ms) { var c = C(); try { if (c && c.toast) c.toast(msg, ms || 2200); } catch (e) { /* 무시 */ } }
  function say(t, slow) {
    var c = C();
    try {
      // 쓰기 탭에서 앱 언어와 다른 언어를 연습하면 그 언어 목소리로 읽습니다
      if (t && P && P.lang !== lang() && c && c.speakIn) c.speakIn(t, P.lang);
      else if (c && c.speak && t) c.speak(t, slow ? 0.6 : 1);
    } catch (e) { /* 무시 */ }
  }
  function aiReady() { var c = C(); try { return !!(c && c.aiReady && c.aiReady()); } catch (e) { return false; } }
  function growth(m) { var c = C(); try { return (c && c.growth) ? c.growth(m) : null; } catch (e) { return null; } }
  function muted() { var c = C(); try { return !!(c && c.get('s365_duo_mute', '0') === '1'); } catch (e) { return false; } }
  function rubyOn() { var c = C(); try { return !c || c.get('s365_duo_ruby', '1') !== '0'; } catch (e) { return true; } }
  function attr(el, n) { return el.getAttribute(n); }
  function btn(act, label, cls, attrs) {
    return '<button type="button" class="duo-btn ' + (cls || '') + '" data-duo="' + act + '"' + (attrs || '') + '>' + label + '</button>';
  }
  function bar(pct) {
    pct = Math.max(0, Math.min(100, Math.round(num(pct))));
    return '<div class="duo-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><div class="duo-barf" style="width:' + pct + '%"></div></div>';
  }
  function cm() { return P ? P.mode : mode(); }
  function cl() { return P ? P.lang : lang(); }
  function kidsP() { return cm() === 'kids'; }

  /* ---------- 코스 접근: course → level → unit → lesson → item ---------- */
  function curLevel(m, l) {
    m = m || mode(); l = l || lang();
    var c = C(), lv = 1;
    try { lv = c && c.level ? c.level() : 1; } catch (e) { lv = 1; }
    return CUR().clampLevel(m, l, lv);
  }
  function levelObj(m, l, lv) { return CUR().level(m || mode(), l || lang(), lv == null ? curLevel(m, l) : lv); }
  function units(m, l, lv) {
    var d = levelObj(m, l, lv);
    return (d && d.units) ? d.units : [];
  }
  function normUnit(m, l, lv, ui) {
    var key = m + ':' + l + ':' + lv + ':' + ui;
    if (unitCache[key]) return unitCache[key];
    var us = units(m, l, lv), un = us[ui];
    if (!un) return null;
    var meta = { course: m, lang: l, level: lv, unit: ui };
    var lessons = (un.lessons || []).map(function (les, li) {
      var items = (les.items || []).map(function (raw) {
        var mm = { course: m, lang: l, level: lv, unit: ui, lessonId: les.id };
        return ENG().normalizeItem(raw, mm);
      });
      return { id: les.id, title: les.title, index: li, items: items };
    });
    var all = [];
    lessons.forEach(function (les) { all = all.concat(les.items); });
    var o = { unit: un, lessons: lessons, items: all };
    unitCache[key] = o;
    return o;
  }
  /** 같은 레벨의 '현재 유닛 + 이전 유닛' 풀 (오답 보기·배열 타일 후보) */
  function poolUpTo(m, l, lv, u) {
    var out = [], i, nu;
    for (i = 0; i <= u; i++) { nu = normUnit(m, l, lv, i); if (nu) out = out.concat(nu.items); }
    return out;
  }
  function poolBefore(m, l, lv, u) {
    var out = [], i, nu;
    for (i = 0; i < u; i++) { nu = normUnit(m, l, lv, i); if (nu) out = out.concat(nu.items); }
    return out;
  }
  function clearCourseCache() { unitCache = {}; }

  /* ---------- 저장소 ---------- */
  function progKey(m, l, lv) { return 's365_duo_p_' + m + '_' + l + '_L' + lv; }
  function getProg(m, l, lv) {
    m = m || mode(); l = l || lang(); lv = lv == null ? curLevel(m, l) : lv;
    var p = jget(progKey(m, l, lv), null);
    if (!p || typeof p !== 'object') p = {};
    p.u = Math.max(0, Math.floor(num(p.u)));
    if (!p.l || typeof p.l !== 'object') p.l = {};
    if (!(p.j instanceof Array)) p.j = [];
    return p;
  }
  function saveProg(m, l, lv, p) { jset(progKey(m, l, lv), p); }
  function isDone(p, u, n) { return u < p.u || !!p.l['u' + u + 'l' + n] || p.j.indexOf(u) >= 0; }
  function unitDone(p, u, un) {
    if (p.j.indexOf(u) >= 0 || u < p.u) return true;
    var k = un.lessons.length + 1, i;
    for (i = 1; i <= k; i++) if (!p.l['u' + u + 'l' + i]) return false;
    return true;
  }
  function advance(p, us) {
    while (p.u < us.length && unitDone(p, p.u, us[p.u])) p.u++;
    return p;
  }

  /* ---------- 퀘스트 · 보석 · 하트 ---------- */
  var QPOOL = [
    { k: 'lesson', goal: 2, g: 5, w: '레슨 2개 완료', kd: '레슨 2개 끝내기' },
    { k: 'call', goal: 3, g: 10, w: 'AI 통화 3분', kd: 'AI 친구와 3분 말하기' },
    { k: 'review', goal: 5, g: 5, w: '오답 5개 복습', kd: '틀린 표현 5개 다시 보기' },
    { k: 'xp', goal: 30, g: 5, w: 'XP 30 모으기', kd: 'XP 30 모으기' },
    { k: 'perfect', goal: 1, g: 10, w: '만점 레슨 1번', kd: '100점 레슨 1번' },
    { k: 'speak', goal: 5, g: 5, w: '따라 말하기 5번', kd: '따라 말하기 5번' },
    { k: 'match', goal: 1, g: 5, w: '짝 맞추기 1번', kd: '짝 맞추기 1번' },
    { k: 'write', goal: 5, g: 5, w: '손글씨 쓰기 5번', kd: '글자 5번 써 보기' },
  ];
  function genQuests(m, day) {
    var seed = 0, s = day + m, i, pool = QPOOL.slice(), out = [], d;
    for (i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) % 100003;
    while (out.length < 3 && pool.length) {
      seed = (seed * 1103 + 12345) % 100003;
      d = pool.splice(seed % pool.length, 1)[0];
      out.push({ id: d.k, n: m === 'kids' ? d.kd : d.w, k: d.k, goal: d.goal, p: 0, ok: 0, g: d.g });
    }
    return out;
  }
  function getMeta(m) {
    m = m || mode();
    var x = jget('s365_duo_m_' + m, null), n, d, td = today();
    if (!x || typeof x !== 'object') x = {};
    x.gems = Math.max(0, Math.floor(num(x.gems)));
    x.hearts = (x.hearts == null) ? 5 : Math.max(0, Math.min(5, Math.floor(num(x.hearts))));
    x.hr = num(x.hr) || now();
    x.goal = (x.goal === 20 || x.goal === 50 || x.goal === 100) ? x.goal : 50;
    x.inf = x.inf ? 1 : 0;
    x.combo = num(x.combo); x.done = num(x.done);
    if (x.hearts < 5) {
      n = Math.floor((now() - x.hr) / HEART_MS);
      if (n > 0) { x.hearts = Math.min(5, x.hearts + n); x.hr = (x.hearts >= 5) ? now() : x.hr + n * HEART_MS; }
    } else { x.hr = now(); }
    d = x.d;
    if (!d || typeof d !== 'object' || d.day !== td || !(d.q instanceof Array)) d = { day: td, xp: 0, q: genQuests(m, td), c: 0 };
    d.xp = num(d.xp);
    x.d = d;
    return x;
  }
  function saveMeta(m, x) { jset('s365_duo_m_' + m, x); }
  function srsKey(m, l) { return 's365_duo_srs_' + m + '_' + l; }
  function getSRS(m, l) { var a = jget(srsKey(m || mode(), l || lang()), []); return (a instanceof Array) ? a : []; }
  function saveSRS(m, l, a) {
    if (a.length > 300) {
      var s = a.slice().sort(function (x, y) { if (y.b !== x.b) return y.b - x.b; return x.a < y.a ? -1 : (x.a > y.a ? 1 : 0); }), drop = {}, i;
      for (i = 0; i < a.length - 300; i++) drop[s[i].id] = 1;
      a = a.filter(function (e) { return !drop[e.id]; });
    }
    jset(srsKey(m, l), a);
  }
  function addSRS(m, l, e, src, lv) {
    var a = getSRS(m, l), f = null, i;
    for (i = 0; i < a.length; i++) { if (a[i].id === e.id) { f = a[i]; break; } }
    if (f) {
      if (src !== 'saved') { f.b = 0; f.due = now(); f.w = num(f.w) + 1; }
    } else {
      a.push({
        id: e.id, t: e.t, r: e.r || '', koRead: e.koRead || '', romaji: e.romaji || '', ko: e.ko || '',
        kind: e.kind || 'sentence', k: e.k || '', src: src, u: (e.u == null ? -1 : e.u), lv: lv || e.lv || 0,
        a: today(), due: now(), b: 0, w: (src === 'saved' ? 0 : 1),
      });
    }
    saveSRS(m, l, a);
  }
  function dueList() {
    var a = getSRS(P ? P.mode : mode(), P ? P.lang : lang()), out = [], i, n = now();
    for (i = 0; i < a.length; i++) { if (num(a[i].due) <= n) out.push(a[i]); }
    return out;
  }
  function boxUp(m, l, id) {
    var a = getSRS(m, l), i;
    for (i = 0; i < a.length; i++) {
      if (a[i].id === id) { a[i].b = Math.min(5, num(a[i].b) + 1); a[i].due = now() + DAYS[a[i].b] * DAY_MS; break; }
    }
    saveSRS(m, l, a);
  }
  function loseHeart(m) {
    var x = getMeta(m);
    if (x.inf) return x.hearts;
    if (x.hearts >= 5) x.hr = now();
    x.hearts = Math.max(0, x.hearts - 1);
    saveMeta(m, x);
    return x.hearts;
  }
  function addHearts(m, n) {
    var x = getMeta(m);
    x.hearts = Math.min(5, x.hearts + n);
    if (x.hearts >= 5) x.hr = now();
    saveMeta(m, x);
  }
  function bump(kind, n, m) {
    m = m || mode();
    var x = getMeta(m), i, q, ch = false, got = 0;
    for (i = 0; i < x.d.q.length; i++) {
      q = x.d.q[i];
      if (q && q.k === kind && !q.ok) {
        q.p = Math.round((num(q.p) + n) * 10) / 10; ch = true;
        if (q.p >= q.goal) { q.p = q.goal; q.ok = 1; x.gems += num(q.g); got += num(q.g); }
      }
    }
    if (ch) saveMeta(m, x);
    if (got && m === mode()) { toast('퀘스트 완료! 💎 +' + got, 2400); sfx('quest'); }
    return got;
  }

  /* ---------- 효과음 ---------- */
  function ensureAudio() {
    if (AC) return AC;
    try { var K = window.AudioContext || window.webkitAudioContext; if (K) AC = new K(); } catch (e) { AC = null; }
    return AC;
  }
  function tone(f, t0, dur, type, vol) {
    var ac = AC, o, g;
    if (!ac) return;
    o = ac.createOscillator(); g = ac.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(vol || 0.12, ac.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t0 + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(ac.currentTime + t0); o.stop(ac.currentTime + t0 + dur + 0.03);
  }
  function sfx(k) {
    if (muted()) return;
    try {
      if (!ensureAudio()) return;
      if (AC.state === 'suspended' && AC.resume) AC.resume();
      if (k === 'ok') { tone(660, 0, 0.12); tone(880, 0.1, 0.18); }
      else if (k === 'bad') { tone(150, 0, 0.28, 'square', 0.09); }
      else if (k === 'fan') { tone(523, 0, 0.14); tone(659, 0.13, 0.14); tone(784, 0.26, 0.14); tone(1047, 0.4, 0.3); }
      else if (k === 'combo') { tone(1200, 0, 0.08, 'triangle'); }
      else if (k === 'quest') { tone(784, 0, 0.12); tone(988, 0.12, 0.2); }
      else if (k === 'tick') { tone(940, 0, 0.06, 'triangle', 0.1); }
      else if (k === 'nope') { tone(240, 0, 0.14, 'sine', 0.08); }
    } catch (e) { /* 소리 실패는 무시 */ }
  }

  /* ---------- 시트 ---------- */
  function openSheet(html, cls, nd) {
    closeSheet();
    var w = document.createElement('div');
    w.id = 'duoSheet'; w.className = 'duo-sheetw ' + (cls || '');
    if (nd) w.setAttribute('data-nd', '1');
    w.innerHTML = '<div class="duo-sbd" data-duo="closesheet"></div><div class="duo-sheet" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(w);
  }
  function closeSheet() { var w = $('duoSheet'); if (w && w.parentNode) w.parentNode.removeChild(w); }

  /* ---------- 상단 바 ---------- */
  function langInfo(l) {
    var c = C(), a = null, i;
    try { a = c && c.langs && c.langs(); } catch (e) { a = null; }
    if (a) { for (i = 0; i < a.length; i++) { if (a[i].id === l) return a[i]; } }
    return { id: l, label: l, flag: '🌐' };
  }
  function renderTop() {
    var L = $('duoTopLeft'), S = $('duoTopStats'), c = C(), m = mode(), l = lang(), x, st = 0;
    x = getMeta(m);
    try { st = num(c && c.streak && c.streak()); } catch (e) { st = 0; }
    if (L) {
      L.innerHTML = '<button type="button" class="duo-chip duo-lm" data-duo="lang" aria-label="언어와 모드 바꾸기"><span>' + esc(langInfo(l).flag) + '</span><span>' + (m === 'kids' ? '🐥' : '💼') + '</span><span class="duo-caret">▾</span></button>';
    }
    if (S) {
      S.innerHTML = '<div class="duo-stats-row"><button type="button" class="duo-stat" data-duo="streak" aria-label="연속 학습일">🔥 <b>' + st + '</b></button>' +
        '<button type="button" class="duo-stat" data-duo="gems" aria-label="보석">💎 <b>' + x.gems + '</b></button>' +
        '<button type="button" class="duo-stat" data-duo="hearts" aria-label="하트">❤️ <b>' + (x.inf ? '∞' : x.hearts) + '</b></button></div>';
    }
  }
  function openLangSheet() {
    var c = C(), a = [], i, l = lang(), m = mode(), h;
    try { a = (c && c.langs && c.langs()) || []; } catch (e) { a = []; }
    h = '<div class="duo-sh-t">배울 언어</div><div class="duo-sh-g">';
    for (i = 0; i < a.length; i++) {
      h += '<button type="button" class="duo-opt' + (a[i].id === l ? ' duo-sel' : '') + '" data-duo="setlang" data-v="' + esc(a[i].id) + '" aria-pressed="' + (a[i].id === l) + '">' + esc(a[i].flag) + ' ' + esc(a[i].label) + '</button>';
    }
    h += '</div><div class="duo-sh-t">학습 모드</div><div class="duo-sh-g">' +
      '<button type="button" class="duo-opt' + (m === 'work' ? ' duo-sel' : '') + '" data-duo="setmode" data-v="work" aria-pressed="' + (m === 'work') + '">💼 직장인</button>' +
      '<button type="button" class="duo-opt' + (m === 'kids' ? ' duo-sel' : '') + '" data-duo="setmode" data-v="kids" aria-pressed="' + (m === 'kids') + '">🐥 키즈</button></div>';
    openSheet(h, 'duo-sheet-top');
  }
  function openHearts() {
    var m = P ? P.mode : mode(), x = getMeta(m), h, i, due = dueList().length, hs = '';
    for (i = 0; i < 5; i++) hs += (x.inf || i < x.hearts) ? '❤️' : '🤍';
    h = '<div class="duo-sh-t">하트</div><div class="duo-hearts" aria-label="하트 ' + x.hearts + '개">' + hs + '</div>';
    if (x.inf) h += '<p class="duo-sh-p">하트 무제한 모드예요. 마음껏 연습해요.</p>';
    else if (x.hearts >= 5) h += '<p class="duo-sh-p">하트가 가득 찼어요.</p>';
    else h += '<p class="duo-sh-p">다음 하트까지 약 ' + Math.max(1, Math.ceil((HEART_MS - (now() - x.hr)) / 60000)) + '분 남았어요. 30분마다 1개씩 돌아와요.</p>';
    h += btn('toreview', '🧠 약점 복습으로 하트 채우기' + (due ? ' (' + due + '개)' : ''), 'duo-wide', due ? '' : ' disabled');
    h += btn('buyhearts', '💎 50 으로 하트 가득 채우기', 'duo-btn2 duo-wide', (x.gems >= 50 && x.hearts < 5) ? '' : ' disabled');
    h += '<p class="duo-sh-p">보유 💎 ' + x.gems + '</p>' + btn('closesheet', '닫기', 'duo-btn2 duo-wide');
    openSheet(h, '');
  }

  /* ---------- 학습 패스 ---------- */
  function levelChips(m, l, lv) {
    var n = CUR().levelCount(m, l), h = '<div class="duo-levels" role="group" aria-label="단계 선택">', i;
    for (i = 1; i <= n; i++) {
      h += '<button type="button" class="duo-lv' + (i === lv ? ' duo-on' : '') + '" data-duo="setlevel" data-v="' + i + '" aria-pressed="' + (i === lv) + '">' + i + '단계</button>';
    }
    return h + '</div>';
  }
  function renderPath() {
    var el = $('duoPath');
    if (!el) return;
    if (!CUR() || !CUR().isLoaded()) {
      el.innerHTML = '<div class="duo-card duo-empty"><div class="duo-empty-e">📚</div><b>커리큘럼을 불러오는 중이에요</b><p>잠시만 기다려 주세요.</p></div>';
      return;
    }
    var m = mode(), l = lang(), lv = curLevel(m, l), lo = levelObj(m, l, lv), us = units(m, l, lv), p, x, g, i, n, h, un, locked, st, prevOk, done, inner, cur, aiOn, nodeCount;
    if (!us.length) {
      el.innerHTML = '<div class="duo-card duo-empty"><div class="duo-empty-e">🛠️</div><b>아직 준비 중이에요</b><p>이 모드와 언어의 학습 코스를 곧 열어 드릴게요. 다른 언어나 모드를 골라 보세요.</p></div>';
      return;
    }
    p = advance(getProg(m, l, lv), us); x = getMeta(m); g = growth(m); aiOn = aiReady();
    cur = p.u < us.length ? us[p.u] : null;
    h = '<div class="duo-banner"><div class="duo-ban-t">' + (cur ? 'Unit ' + (p.u + 1) + ' · ' + esc(cur.title) : (m === 'kids' ? '이 단계를 다 마쳤어요 🎉' : '이 단계를 다 마쳤어요 🎉')) + '</div>';
    if (cur) h += '<div class="duo-ban-d">' + esc(cur.desc || '') + '</div>';
    h += '<div class="duo-ban-lv"><span class="duo-ban-lvn">' + esc(lo ? lo.title : (lv + '단계')) + '</span>' + levelChips(m, l, lv) + '</div>';
    if (lo && lo.subtitle) h += '<div class="duo-ban-d">' + esc(lo.subtitle) + '</div>';
    h += '<div class="duo-ban-g"><div class="duo-ban-r"><span>오늘 XP ' + x.d.xp + ' / ' + x.goal + '</span>' +
      (g ? '<span class="duo-grow"><span>' + esc(g.e) + '</span> ' + esc(g.n) + '</span>' : '') + '</div>' + bar(x.goal ? x.d.xp / x.goal * 100 : 0) + '</div></div>';
    if (l === 'ja' && WUI()) h += '<button type="button" class="duo-card wr-entry" data-duo="kanapick"><span class="wr-entry-e" aria-hidden="true">✍️</span><span><b>가나 쓰기 입문</b><small>히라가나·가타카나 92자</small></span></button>';
    for (i = 0; i < us.length; i++) {
      un = us[i]; locked = i > p.u;
      var nu = normUnit(m, l, lv, i), lessonCount = nu ? nu.lessons.length : (un.lessons || []).length;
      nodeCount = lessonCount + 1;
      h += '<section class="duo-unit' + (locked ? ' duo-ulock' : '') + '" data-u="' + i + '"><div class="duo-uh"><span class="duo-ue">' + esc(un.emoji || '📘') + '</span><div class="duo-ut"><div class="duo-un">Unit ' + (i + 1) + '</div><div class="duo-utt">' + esc(un.title) + '</div>' + (un.desc ? '<div class="duo-ud">' + esc(un.desc) + '</div>' : '') + '</div></div>';
      var uk = (l === 'ja' && m === 'kids' && WUI()) ? unitKana(nu) : [];
      if (uk.length) h += '<div class="duo-ua">' + btn('unitwrite', '✍️ 쓰기', 'duo-btn2 duo-btn-sm', ' data-u="' + i + '" aria-label="Unit ' + (i + 1) + ' 가나 쓰기"') + '</div>';
      if (locked && i >= 1) h += '<div class="duo-ua">' + btn('jump', '⏭ 점프 테스트', 'duo-btn2 duo-btn-sm', ' data-u="' + i + '"') + '</div>';
      else if (!locked && aiOn) h += '<div class="duo-ua">' + btn('ailesson', '✨ AI 추가 레슨', 'duo-btn2 duo-btn-sm', ' data-u="' + i + '"') + '</div>';
      h += '<div class="duo-nodes">';
      for (n = 1; n <= nodeCount; n++) {
        var isMission = (n === nodeCount);
        done = isDone(p, i, n);
        prevOk = (n === 1) ? (i === p.u) : isDone(p, i, n - 1);
        st = done ? 'done' : ((i === p.u && prevOk) ? 'cur' : 'lock');
        inner = st === 'done' ? '✓' : (st === 'lock' ? '🔒' : (isMission ? '📞' : String(n)));
        h += '<div class="duo-nw duo-z' + Math.min(n, 6) + (PATH.pop === i + ':' + n && st !== 'lock' ? ' duo-nw-pop' : '') + '">';
        if (st === 'cur') h += '<span class="duo-bub">시작</span>';
        h += '<button type="button" class="duo-node duo-n-' + st + (isMission ? ' duo-nm' : '') + '" data-duo="node" data-u="' + i + '" data-n="' + n + '" aria-label="' + (isMission ? 'AI 전화 미션' : '레슨 ' + n) + '">' + inner + '</button>';
        if (PATH.pop === i + ':' + n && st !== 'lock') {
          var ltitle = isMission ? '📞 AI 실전 전화 미션' : '레슨 ' + n + ' · ' + esc((un.lessons[n - 1] && un.lessons[n - 1].title) || '');
          h += '<div class="duo-pop" role="dialog"><div class="duo-pop-t">' + ltitle + '</div><div class="duo-pop-d">' +
            (isMission ? '약 3분 · ' + esc((un.mission && un.mission.desc) || '유닛 주제로 말해 봐요') : '약 3분 · +10 XP' + (m === 'kids' ? ' 🎈' : '')) + '</div>' +
            btn('startnode', st === 'done' ? '다시 하기' : (isMission ? '전화 시작' : '시작'), 'duo-btn-sm', ' data-u="' + i + '" data-n="' + n + '"') + '</div>';
        }
        h += '</div>';
      }
      h += '</div></section>';
    }
    el.innerHTML = h;
    if (!PATH.scrolled) {
      PATH.scrolled = true;
      safe(function () { var c = el.querySelector('.duo-n-cur'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'center' }); });
    }
  }

  function unitKana(nu) {
    var out = [], seen = {}, i, e;
    for (i = 0; nu && i < nu.items.length; i++) {
      e = nu.items[i];
      if (e.kind === 'kana' && KANA_CHARS.test(e.t) && !seen[e.t]) { seen[e.t] = 1; out.push(e.t); }
    }
    return out;
  }

  /** 유닛의 AI 전화 미션: 통화가 실제로 시작됐을 때(onMissionStarted)만 완료 처리 */
  function startMissionNode(u) {
    var m = mode(), l = lang(), lv = curLevel(m, l), us = units(m, l, lv), un = us[u], c = C();
    if (!un) return;
    var mi = un.mission || {}, h = mi.hint || null;
    var x = h ? { t: h.t, r: h.r || '', koRead: h.koRead || '', romaji: h.romaji || '', ko: h.ko || '', tip: h.tip || '' } : null;
    PATH.pop = '';
    try {
      if (c && c.startMission) {
        c.startMission({
          title: mi.title || un.title, desc: mi.desc || un.desc || '', topic: mi.topic || un.title,
          x: x, unitId: un.id, u: u, level: lv, lessonCount: (un.lessons || []).length,
        });
      }
    } catch (e) { /* 무시 */ }
    refreshAll();
  }

  /* ---------- 플레이어 시작과 종료 ---------- */
  function newP(kind, m, l, queue, lv) {
    return { id: ++pid, kind: kind, mode: m, lang: l, lv: lv || curLevel(m, l), u: 0, l: 1, t0: now(), queue: queue, idx: 0, combo: 0, maxCombo: 0, bonus: 0, firstN: 0, firstOk: 0, wrongN: 0, fb: null, stage: 'q', dead: false, hg: 0, okN: 0, total: queue.length, res: null, timer: null };
  }
  function canStart(m) {
    var x = getMeta(m);
    if (!x.inf && x.hearts <= 0) { openHearts(); return false; }
    return true;
  }
  function lessonItems(m, l, lv, u, lno) {
    var nu = normUnit(m, l, lv, u);
    if (!nu) return null;
    return nu.lessons[lno - 1] || null;
  }
  function startLesson(u, lno, ex) {
    var m = mode(), l = lang(), lv = curLevel(m, l), us = units(m, l, lv), q, nu, les, pool, items, un = us[u];
    if (P) return false;
    if (!un) { toast('이 유닛은 아직 준비 중이에요'); return false; }
    if (!canStart(m)) return false;
    closeSheet();
    nu = normUnit(m, l, lv, u);
    pool = poolUpTo(m, l, lv, u);
    if (ex) {
      items = ex;
      pool = pool.concat(ex);
      q = ENG().buildLesson({ items: items, pool: pool, lang: l, kids: m === 'kids', level: lv });
    } else {
      les = nu.lessons[lno - 1];
      if (!les) { toast('이 레슨은 아직 준비 중이에요'); return false; }
      items = les.items;
      var hint = un.mission && un.mission.hint ? un.mission.hint : null;
      var aiRole = (lno === nu.lessons.length && aiReady() && hint && hint.t) ? {
        e: ENG().normalizeItem({ id: 'role:' + un.id, kind: 'sentence', text: hint.t, ko: hint.ko || '', reading: hint.r || '', tokens: undefined }, { lang: l, course: m, level: lv, unit: u }),
        hint: hint.tip || hint.ko || '', u: u,
      } : null;
      if (aiRole && aiRole.e && hint.koRead) aiRole.e.koRead = hint.koRead;
      q = ENG().buildLesson({ items: items, pool: pool, lang: l, kids: m === 'kids', aiRole: aiRole, level: lv });
    }
    if (!q.length) { toast('이 레슨은 아직 준비 중이에요'); return false; }
    P = newP(ex ? 'ai' : 'lesson', m, l, q, lv);
    P.u = u; P.l = lno || 1;
    openPlayer();
    return true;
  }
  function startJump(u) {
    var m = mode(), l = lang(), lv = curLevel(m, l), q, nu, pool;
    if (P) return false;
    if (!units(m, l, lv)[u] || u < 1) { toast('점프할 유닛이 없어요'); return false; }
    closeSheet();
    pool = poolBefore(m, l, lv, u);
    nu = normUnit(m, l, lv, u - 1);
    if (nu) pool = pool.concat(nu.items);
    q = ENG().buildJump({ pool: pool, lang: l, kids: m === 'kids' });
    if (!q.length) { toast('점프 테스트를 만들 수 없어요'); return false; }
    P = newP('jump', m, l, q, lv);
    P.u = u;
    openPlayer();
    return true;
  }
  function startReview() {
    var m = P ? P.mode : mode(), l = P ? P.lang : lang(), lv = curLevel(m, l), list, q;
    if (P && P.kind !== 'review') closePlayer(true);
    if (P) return false;
    list = dueList();
    if (!list.length) { toast('지금 복습할 표현이 없어요. 레슨에서 틀린 표현이 여기에 쌓여요.', 2800); return false; }
    closeSheet();
    var pool = [];
    try { pool = poolUpTo(m, l, lv, 0); } catch (e) { pool = []; }
    q = ENG().buildReview(list, { lang: l, kids: m === 'kids', pool: pool, level: lv });
    if (!q.length) { P = null; return false; }
    P = newP('review', m, l, q, lv);
    openPlayer();
    return true;
  }
  /* ---------- 단어 쓰기 연습 ---------- */
  /** 현재 모드·언어의 모든 단계 항목 (id → expr) */
  function itemIndex(m, l) {
    var idx = {}, list = [], lv, i, us, nu, n = CUR().levelCount(m, l);
    for (lv = 1; lv <= n; lv++) {
      us = units(m, l, lv);
      for (i = 0; i < us.length; i++) {
        nu = normUnit(m, l, lv, i);
        if (nu) nu.items.forEach(function (e) { if (!idx[e.id]) { idx[e.id] = e; list.push(e); } });
      }
    }
    return { byId: idx, all: list };
  }
  /** SRS 항목 하나를 쓰기 문제로. 짧으면 전체를, 긴 문장이면 핵심어를 씁니다. */
  function writeFromSrs(s, m, l, lv, idx) {
    var eng = window.S365Write, cells = eng ? eng.cellsFor(s.t, l) : [], e = idx.byId[s.id], q = null, ctx = { kids: m === 'kids', lang: l, level: s.lv || lv };
    if (cells.length >= 1 && cells.length <= 8) {
      var w = ENG().exprFromSrs(s, l);
      w.kind = 'word';
      if (!w.koRead) w.koRead = s.koRead || '';
      q = ENG().qWrite(w, ctx);
    }
    if (!q) q = ENG().qWrite(e || ENG().exprFromSrs(s, l), ctx);
    if (q) q.e.id = s.id;
    return q;
  }
  function drillQueue(m, l, lv) {
    var idx = itemIndex(m, l), srs = getSRS(m, l), n = now(), out = [], seen = {}, i, q, pool;
    var due = srs.filter(function (s) { return num(s.due) <= n; }), later = srs.filter(function (s) { return num(s.due) > n; });
    var order = ENG().shuffle(due).concat(ENG().shuffle(later));
    for (i = 0; i < order.length && out.length < DRILL_N; i++) {
      q = writeFromSrs(order[i], m, l, lv, idx);
      if (q && !seen[q.target]) { seen[q.target] = 1; out.push(q); }
    }
    pool = ENG().shuffle(poolUpTo(m, l, lv, units(m, l, lv).length - 1));
    for (i = 0; i < pool.length && out.length < DRILL_N; i++) {
      // 영어는 낱말 연습이므로 알파벳 한 글자는 뺍니다(알파벳은 따라쓰기에서 연습)
      if (l === 'en' && pool[i].kind === 'letter') continue;
      // 같은 객체를 고쳐 쓰지 않도록 얕게 복사합니다
      q = ENG().qWrite(pool[i], { kids: m === 'kids', lang: l, level: lv });
      if (q && !seen[q.target]) { seen[q.target] = 1; out.push(q); }
    }
    return out;
  }
  /** wl: 쓰기 탭에서 고른 언어(없으면 학습 언어) */
  function startWriteDrill(entryId, wl) {
    var m = mode(), l = (wl === 'ja' || wl === 'zh' || wl === 'en') ? wl : lang(), lv, q = [], a, i;
    if (P || !WUI() || !window.S365Write) return false;
    if (!CUR() || !CUR().isLoaded()) { toast('커리큘럼을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return false; }
    if (!canStart(m)) return false;
    lv = l === lang() ? curLevel(m, l) : CUR().clampLevel(m, l, C().levelOf ? C().levelOf(l) : 1);
    if (entryId) {
      a = getSRS(m, l);
      for (i = 0; i < a.length; i++) if (a[i].id === entryId) { var one = writeFromSrs(a[i], m, l, lv, itemIndex(m, l)); if (one) q.push(one); break; }
    } else q = drillQueue(m, l, lv);
    if (!q.length) { toast('지금 써 볼 수 있는 표현이 없어요'); return false; }
    closeSheet();
    P = newP('write', m, l, q, lv);
    openPlayer();
    return true;
  }
  function openPlayer() {
    var d = document.createElement('div');
    d.id = 'duoPlayer'; d.className = 'duo-player'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    document.body.appendChild(d);
    document.documentElement.className += ' duo-noscroll';
    drawPlayer(); enterQ();
  }
  function stopTimer() { if (P && P.timer) { clearInterval(P.timer); P.timer = null; } }
  function closePlayer(quiet) {
    var d = $('duoPlayer');
    stopTimer();
    if (d && d.parentNode) d.parentNode.removeChild(d);
    document.documentElement.className = document.documentElement.className.replace(/\s*duo-noscroll/g, '');
    P = null;
    closeSheet();
    if (!quiet) refreshAll();
  }
  function cq() { return P ? P.queue[P.idx] : null; }
  function enterQ() {
    var q = cq();
    if (!q || !P) return;
    // 타이머는 문제가 '표시되는 시점'부터 (짝 맞추기 q.t0)
    ENG().onQuestionShown(q, now());
    if (q.type === 0 || q.type === 1) say(q.e.t);
    else if (q.type === 7 || q.type === 9) say(q.e.t);
    else if (q.type === 8) say(q.target);
    else if (q.type === 10) say(q.e.t);
    if (q.type === 4) startTimer();
  }
  function startTimer() {
    stopTimer();
    var q = cq();
    if (!q || q.type !== 4) return;
    P.timer = setInterval(function () {
      var el = $('duoMT'), qq = cq();
      if (!el || !qq || qq.type !== 4) { stopTimer(); return; }
      el.textContent = '⏱ ' + ((now() - qq.t0) / 1000).toFixed(1) + '초';
    }, 250);
  }

  /* ---------- 플레이어 그리기 ---------- */
  function tileSub(t) {
    if (!rubyOn()) return '';
    if (t.r && t.r !== t.s) return t.r;
    if (t.koRead && t.koRead !== t.s) return t.koRead;
    return '';
  }
  function tileHtml(t) {
    var sub = tileSub(t);
    return '<span class="duo-tin">' + (sub ? '<i class="duo-rt">' + esc(sub) + '</i>' : '') + '<b>' + esc(t.s) + '</b></span>';
  }
  function readyQ(q) {
    if (!q || P.fb) return false;
    if (q.type === 0) return true;
    if (q.type === 1 || q.type === 3 || q.type === 7) return q.sel >= 0;
    if (q.type === 2) return q.ans.length > 0;
    if (q.type === 6) return !q.busy && q.txt.replace(/\s+/g, '').length > 0;
    return false;
  }
  function optsHtml(q) {
    var h = '<div class="duo-opts">', i, cls;
    for (i = 0; i < q.opts.length; i++) {
      cls = 'duo-opt';
      if (P.fb) { if (i === q.ci) cls += ' duo-ok'; else if (i === q.sel) cls += ' duo-bad'; }
      else if (i === q.sel) cls += ' duo-sel';
      h += '<button type="button" class="' + cls + '" data-duo="opt" data-i="' + i + '">' + esc(q.opts[i]) + '</button>';
    }
    return h + '</div>';
  }
  function rubyBtn() {
    if (cl() === 'en') return '';
    return '<div class="duo-rrow"><button type="button" class="duo-chip" data-duo="ruby" aria-pressed="' + rubyOn() + '">' + (cl() === 'ja' ? '후리가나 숨기기' : '병음 숨기기') + '</button></div>';
  }
  function readLines(e) {
    // 도입 카드·말하기·상황극에서 보여 줄 읽기 줄 (중복 줄 제거)
    var out = [], c = cl(), kids = kidsP();
    if (e.kind === 'kana' || e.kind === 'letter' || e.kind === 'pinyin') {
      if (e.koRead) out.push('<div class="duo-read">' + esc(e.koRead) + (e.romaji ? ' · ' + esc(e.romaji) : '') + '</div>');
      return out.join('');
    }
    if (c === 'ja') {
      if (e.r && e.r !== e.t) out.push('<div class="duo-read">' + esc(e.r) + '</div>');
      if (kids && e.koRead) out.push('<div class="duo-read">' + esc(e.koRead) + (e.romaji ? ' · ' + esc(e.romaji) : '') + '</div>');
    } else if (c === 'zh') {
      if (e.r && rubyOn()) out.push('<div class="duo-read">' + esc(e.r) + '</div>');
      if (kids && e.koRead) out.push('<div class="duo-read">' + esc(e.koRead) + '</div>');
    } else if (kids && e.koRead) {
      out.push('<div class="duo-read">' + esc(e.koRead) + '</div>');
    }
    return out.join('');
  }
  function qHtml(q) {
    var kids = kidsP(), h = '', i, e = q.e, sr = false, c = C(), showRt = rubyOn();
    if (q.type === 0) {
      var introKo = (e.ko && e.ko !== e.koRead) ? '<div class="duo-ko">' + esc(e.ko) + '</div>' : '';
      h = '<div class="duo-qp">' + (kids ? '먼저 들어 보고 따라해 봐요 🎧' : '새 표현을 먼저 확인해요') + '</div>' +
        '<div class="duo-intro"><div class="duo-intro-t' + (e.t.length > 16 ? ' duo-intro-m' : '') + '">' + esc(e.t) + '</div>' + readLines(e) + introKo +
        '<button type="button" class="duo-big" data-duo="play" aria-label="듣기">🔊</button></div>';
    } else if (q.type === 1 && q.mode === 'glyph') {
      h = '<div class="duo-qp">' + (kids ? '소리를 듣고 알맞은 글자를 찾아요' : '들려주는 소리에 맞는 글자를 고르세요') + '</div>' +
        '<div class="duo-listen"><button type="button" class="duo-big" data-duo="play" aria-label="듣기">🔊</button><button type="button" class="duo-chip" data-duo="slow">🐢 천천히</button></div>' + optsHtml(q);
    } else if (q.type === 1) {
      h = '<div class="duo-qp">' + (kids ? '무슨 말일까요? 🐥' : '들려주는 말의 뜻을 고르세요') + '</div>' +
        '<div class="duo-listen"><button type="button" class="duo-big" data-duo="play" aria-label="듣기">🔊</button><button type="button" class="duo-chip" data-duo="slow">🐢 천천히</button></div>' + optsHtml(q);
    } else if (q.type === 7) {
      h = '<div class="duo-qp">' + (kids ? '글자를 보고 소리를 골라요' : '글자에 맞는 소리를 고르세요') + '</div>' +
        '<div class="duo-glyph">' + esc(e.t) + '</div><div class="duo-listen"><button type="button" class="duo-big" data-duo="play" aria-label="듣기">🔊</button></div>' + optsHtml(q);
    } else if (q.type === 2) {
      h = '<div class="duo-qp">' + (kids ? '말을 만들어 봐요' : '뜻에 맞게 단어를 놓아 보세요') + '</div><div class="duo-ko">' + esc(e.ko) + '</div>' + (cl() === 'ja' && kids ? '' : rubyBtn()) + '<div class="duo-ans">';
      for (i = 0; i < q.ans.length; i++) h += '<button type="button" class="duo-tile" data-duo="untile" data-i="' + q.ans[i] + '">' + tileHtml(q.tiles[q.ans[i]]) + '</button>';
      if (q.tail && q.ans.length) h += '<span class="duo-tail">' + esc(q.tail) + '</span>';
      h += '</div><div class="duo-bank">';
      for (i = 0; i < q.tiles.length; i++) {
        h += q.ans.indexOf(i) >= 0 ? '<span class="duo-tile duo-used">' + tileHtml(q.tiles[i]) + '</span>' :
          '<button type="button" class="duo-tile" data-duo="tile" data-i="' + i + '">' + tileHtml(q.tiles[i]) + '</button>';
      }
      h += '</div>';
    } else if (q.type === 3) {
      var s = '';
      for (i = 0; i < e.tokens.length; i++) {
        if (cl() === 'en' && i > 0 && !e.tokens[i].p) s += ' ';
        s += (i === q.bi) ? '<span class="duo-blank">' + (P.fb ? esc(e.tokens[i].s) : '____') + '</span>' : esc(e.tokens[i].s);
      }
      h = '<div class="duo-qp">' + (kids ? '빈칸에 뭐가 들어갈까요?' : '빈칸에 알맞은 말을 고르세요') + '</div><div class="duo-ko">' + esc(e.ko) + '</div><div class="duo-sent">' + s + '</div>' + optsHtml(q);
    } else if (q.type === 4) {
      h = '<div class="duo-qp">' + (kids ? '짝을 찾아 봐요! ⚡' : '표현과 뜻을 짝지어 보세요') + ' <span id="duoMT" class="duo-mt">⏱ ' + ((now() - q.t0) / 1000).toFixed(1) + '초</span></div>' + (cl() === 'en' ? '' : rubyBtn()) + '<div class="duo-match"><div class="duo-mcol">';
      for (i = 0; i < q.lo.length; i++) {
        var a = q.lo[i], ce = q.list[a], cls = 'duo-mc' + (q.done[a] ? ' duo-ok' : (q.sl === a ? ' duo-sel' : '')) + (q.shake && q.shake.l === a ? ' duo-shake' : '');
        var sub = (showRt && ce.r && ce.r !== ce.t) ? '<small>' + esc(ce.r) + '</small>' : '';
        h += '<button type="button" class="' + cls + '" data-duo="mcl" data-i="' + a + '"><span>' + esc(ce.t) + '</span>' + sub + '</button>';
      }
      h += '</div><div class="duo-mcol">';
      for (i = 0; i < q.ro.length; i++) {
        var b2 = q.ro[i], cls2 = 'duo-mc' + (q.done[b2] ? ' duo-ok' : (q.sr === b2 ? ' duo-sel' : '')) + (q.shake && q.shake.r === b2 ? ' duo-shake' : '');
        h += '<button type="button" class="' + cls2 + '" data-duo="mcr" data-i="' + b2 + '">' + esc(ENG().pairLabel(q.list[b2])) + '</button>';
      }
      h += '</div></div>';
      q.shake = null;
    } else if (q.type === 8 || q.type === 9 || q.type === 10) {
      h = '<div id="duoWrite"></div>';
    } else if (q.type === 5) {
      try { sr = !!(c && c.getSR && c.getSR()); } catch (er) { sr = false; }
      h = '<div class="duo-qp">' + (kids ? '따라 말해 봐요! 🎤' : '소리 내어 따라 말해 보세요') + '</div><div class="duo-sent">' + esc(e.t) + '</div>' +
        readLines(e) + (e.ko ? '<div class="duo-ko">' + esc(e.ko) + '</div>' : '') +
        '<div class="duo-listen"><button type="button" class="duo-big" data-duo="play" aria-label="듣기">🔊</button>' +
        '<button type="button" class="duo-big duo-mic' + (q.listening ? ' duo-rec' : '') + '" data-duo="mic" aria-label="말하기"' + (sr ? '' : ' disabled') + '>🎤</button></div>' +
        '<div class="duo-note">' + (sr ? esc(q.status || (q.listening ? '듣고 있어요...' : '마이크를 누르고 말해 보세요')) : '이 기기에서는 말하기 인식을 쓸 수 없어요. 아래 버튼으로 넘어가세요.') + '</div>';
    } else if (q.type === 6) {
      try { sr = !!(c && c.getSR && c.getSR()); } catch (er2) { sr = false; }
      h = '<div class="duo-qp">' + (kids ? '친구가 말을 걸어요. 대답해 볼까요?' : '상대가 말을 걸어요. 알맞게 대답해 보세요') + '</div>' +
        '<div class="duo-bubble"><div class="duo-sent">' + esc(e.t) + '</div>' + (showRt && e.r ? '<div class="duo-read">' + esc(e.r) + '</div>' : '') + (e.ko ? '<div class="duo-ko">' + esc(e.ko) + '</div>' : '') +
        '<button type="button" class="duo-chip" data-duo="play">🔊 다시 듣기</button></div>' +
        '<div class="duo-hint">힌트: ' + esc(q.hint || '자연스럽게 대답해 보세요') + '</div>' +
        '<div class="duo-inrow"><input id="duoRInp" class="duo-inp" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="여기에 답을 써요" value="' + esc(q.txt) + '"' + (P.fb || q.busy ? ' disabled' : '') + '>' +
        (sr ? '<button type="button" class="duo-big duo-mic duo-mic-s' + (q.listening ? ' duo-rec' : '') + '" data-duo="mic" aria-label="말하기">🎤</button>' : '') + '</div>' +
        (q.busy ? '<div class="duo-note">AI 선생님이 살펴보고 있어요...</div>' : (q.status ? '<div class="duo-note">' + esc(q.status) + '</div>' : ''));
    }
    return h;
  }
  var OKW = ['좋아요!', '정확해요!', '잘했어요!'];
  var OKK = ['우와, 정답이에요! 🎉', '최고예요! ⭐', '대단해요! 👏'];
  function fbHtml() {
    var f = P.fb, kids = P.mode === 'kids', t, h, i;
    t = f.ok ? (kids ? OKK : OKW)[P.idx % 3] : (kids ? '괜찮아요, 다시 해 봐요! 💪' : '아쉬워요');
    h = '<div class="duo-fb ' + (f.ok ? 'duo-fb-ok' : 'duo-fb-bad') + '" role="status"><div class="duo-fb-t">' + esc(t) + '</div>';
    if (f.ans) h += '<div class="duo-fb-b">' + (f.ok ? '' : '정답: ') + '<b>' + esc(f.ans) + '</b></div>';
    if (f.ko) h += '<div class="duo-fb-k">' + esc(f.ko) + '</div>';
    for (i = 0; f.xt && i < f.xt.length; i++) h += '<div class="duo-fb-k">' + esc(f.xt[i]) + '</div>';
    if (f.ok && P.combo >= 3) h += '<div class="duo-fb-c">🔥 ' + P.combo + ' 콤보</div>';
    return h + btn('next', '계속', 'duo-wide') + '</div>';
  }
  function footHtml(q) {
    if (q.type === 4) return '';
    if (q.type === 8) {
      if (WUI().wordState(q).reveal) return btn('wrnext', '다음으로', 'duo-wide');
      return btn('check', '확인', 'duo-wide', WUI().allInked(q) ? '' : ' disabled');
    }
    if (q.type === 9) {
      if (q.kfail) return btn('skip', '건너뛰기', 'duo-btn2 duo-wide');
      return (q.k && q.k.rejects >= 3) ? btn('wrskip', '건너뛰기', 'duo-btn2 duo-wide') : '';
    }
    if (q.type === 10) {
      if (q.kfail) return btn('skip', '건너뛰기', 'duo-btn2 duo-wide');
      return (q.tn && q.tn.rejects >= 3) ? btn('wrskip', '건너뛰기', 'duo-btn2 duo-wide') : '';
    }
    if (q.type === 5) return btn('skip', '지금은 말할 수 없어요', 'duo-btn2 duo-wide');
    if (q.type === 0) return btn('check', '확인', 'duo-wide');
    return btn('check', '확인', 'duo-wide', readyQ(q) ? '' : ' disabled');
  }
  function resultHtml() {
    var r = P.res, h;
    h = '<div class="duo-res"><div class="duo-res-e">' + esc(r.emoji) + '</div><h2 class="duo-res-t">' + esc(r.title) + '</h2>';
    if (r.sub) h += '<p class="duo-res-s">' + esc(r.sub) + '</p>';
    h += '<div class="duo-res-g"><div class="duo-rs"><b>' + r.acc + '%</b><span>정확도</span></div><div class="duo-rs"><b>' + Math.floor(r.secs / 60) + ':' + pad(r.secs % 60) + '</b><span>걸린 시간</span></div>';
    if (P.kind === 'review') h += '<div class="duo-rs"><b>+' + P.hg + '</b><span>❤️ 하트</span></div>';
    else h += '<div class="duo-rs"><b>+' + r.xp + '</b><span>XP</span></div><div class="duo-rs"><b>+' + r.gems + '</b><span>💎 젬</span></div>';
    h += '</div>';
    if (r.note) h += '<p class="duo-res-s">' + esc(r.note) + '</p>';
    return h + '</div>';
  }
  function drawPlayer() {
    var pl = $('duoPlayer');
    if (!pl || !P) return;
    var x = getMeta(P.mode), q = cq(), pct, body = '', foot = '', ae = document.activeElement, keep = false, i;
    pct = P.stage === 'result' ? 100 : Math.round(P.idx / Math.max(1, P.queue.length) * 100);
    if (P.stage === 'result') { body = resultHtml(); foot = btn('done', '계속', 'duo-wide'); }
    else if (q) { body = qHtml(q); foot = P.fb ? fbHtml() : footHtml(q); }
    pl.innerHTML = '<div class="duo-ptop"><button type="button" class="duo-x" data-duo="quit" aria-label="나가기">✕</button>' + bar(pct) +
      '<div class="duo-ph" aria-label="남은 하트">❤️ ' + (x.inf ? '∞' : x.hearts) + '</div><button type="button" class="duo-snd" data-duo="mute" aria-label="효과음 켜고 끄기">' + (muted() ? '🔇' : '🔊') + '</button></div>' +
      '<div class="duo-pbody">' + body + '</div><div class="duo-pfoot">' + foot + '</div>';
    if (q && q.type === 6 && !P.fb && !q.busy && ae && ae.id === 'duoRInp') keep = true;
    if (keep) { var inp = $('duoRInp'); if (inp) { inp.focus(); try { i = inp.value.length; inp.setSelectionRange(i, i); } catch (e) { /* 무시 */ } } }
    if (q && P.stage !== 'result') mountWrite(q);
  }
  function drawFoot(q) {
    var f = document.querySelector('#duoPlayer .duo-pfoot');
    if (f && !P.fb) f.innerHTML = footHtml(q);
  }
  /** q8·q9·q10 은 캔버스를 직접 붙입니다 (입력은 q.w / q.k / q.tn 에 남아 다시 그려도 유지) */
  function mountWrite(q) {
    var box = $('duoWrite'), token = P.id;
    if (!box || !WUI()) return;
    function alive() { return !!P && P.id === token && cq() === q && !P.fb; }
    if (q.type === 8) {
      WUI().renderWordQuestion(box, q, {
        kids: P.mode === 'kids', lang: P.lang, locked: !!P.fb,
        onChange: function (ready) {
          var b = document.querySelector('#duoPlayer [data-duo="check"]');
          if (b) b.disabled = !ready;
        },
      });
    } else if (q.type === 9) {
      WUI().renderKanaQuestion(box, q, {
        kids: P.mode === 'kids', locked: !!P.fb,
        onReject: function (n) { if (n === 3 && alive()) drawFoot(q); },
        onDone: function () { bump('write', 1, P.mode); setTimeout(function () { if (alive()) resolve(true, { ans: q.e.t }); }, 450); },
        onFail: function () { if (alive()) { q.kfail = true; drawFoot(q); } },
      });
    } else if (q.type === 10) {
      WUI().renderToneQuestion(box, q, {
        kids: P.mode === 'kids', locked: !!P.fb,
        onReject: function (n) { if (n === 3 && alive()) drawFoot(q); },
        onDone: function () { bump('write', 1, P.mode); setTimeout(function () { if (alive()) resolve(true, { ans: q.syl }); }, 700); },
        onFail: function () { if (alive()) { q.kfail = true; drawFoot(q); } },
      });
    }
  }
  function checkWrite(q) {
    var token = P.id;
    if (q.judging || WUI().wordState(q).reveal || !WUI().allInked(q)) return;
    q.judging = true;
    WUI().judgeWord(q, { kids: P.mode === 'kids', lang: P.lang }, function (res) {
      q.judging = false;
      if (!P || P.id !== token || cq() !== q || P.fb) return;
      if (!res) { toast('지금은 채점할 수 없어요. 다시 눌러 주세요.'); return; }
      if (res.ok) {
        WUI().wordState(q).hint = '';
        bump('write', 1, P.mode);
        resolve(true, { ans: q.target, ko: q.ko });
        return;
      }
      WUI().markFail(q, P.mode === 'kids');
      sfx('nope');
      drawPlayer();
      var box = $('duoWrite');
      if (box) WUI().shakeBad(box);
    });
  }

  /* ---------- 채점 흐름 ---------- */
  function resolve(ok, info) {
    var q = cq(), f, i, ws;
    if (!P || P.stage !== 'q' || P.fb || !q) return;
    info = info || {};
    stopTimer();
    var first = !q.retry, jr = (P.kind === 'jump' || P.kind === 'review');
    if (first) { P.firstN++; if (ok) P.firstOk++; else P.wrongN++; }
    f = { ok: ok, ans: info.ans != null ? info.ans : (q.type === 4 ? '' : q.e.t), ko: info.ko != null ? info.ko : (q.type === 4 || q.type === 6 ? '' : q.e.ko), xt: info.xt || [] };
    if (ok) {
      P.combo++; P.okN++;
      if (P.combo > P.maxCombo) P.maxCombo = P.combo;
      if (P.combo >= 3 && P.bonus < 5 && !jr) P.bonus++;
      if (q.type === 5) bump('speak', 1, P.mode);
      if (q.type === 4) bump('match', 1, P.mode);
      if (q.type === 8 && P.kind !== 'review') boxUp(P.mode, P.lang, q.e.id);
      if (P.kind === 'review') {
        P.hg++; addHearts(P.mode, 1); boxUp(P.mode, P.lang, q.e.id); bump('review', 1, P.mode);
      }
      sfx(P.combo >= 3 ? 'combo' : 'ok');
      if (P.combo >= 3) sfx('ok');
    } else {
      P.combo = 0;
      if (q.type === 4) { ws = q.wrongEs; for (i = 0; i < ws.length; i++) addSRS(P.mode, P.lang, ws[i], 'lesson', P.lv); if (!ws.length) addSRS(P.mode, P.lang, q.e, 'lesson', P.lv); }
      else if (q.type === 6) { if (info.better) addSRS(P.mode, P.lang, ENG().normalizeItem({ id: 'ai:' + info.better, kind: 'sentence', text: info.better, ko: info.tip || '' }, { lang: P.lang, course: P.mode, level: P.lv, unit: P.u }), 'lesson', P.lv); }
      else addSRS(P.mode, P.lang, q.e, 'lesson', P.lv);
      if (P.kind === 'write') {
        if (loseHeart(P.mode) <= 0 && !getMeta(P.mode).inf) P.dead = true;
      }
      if (P.kind === 'lesson' || P.kind === 'ai') {
        if (loseHeart(P.mode) <= 0 && !getMeta(P.mode).inf) P.dead = true;
        if (first) { var q2n = again(q); q2n.retry = true; P.queue.push(q2n); }
      }
      sfx('bad');
    }
    P.fb = f;
    drawPlayer();
  }
  /** 오답 시 같은 문제를 다시 낼 수 있게 복제 */
  function again(q) {
    var c = {};
    Object.keys(q).forEach(function (k) { c[k] = q[k]; });
    if (q.type === 1 || q.type === 3 || q.type === 7) { c.sel = -1; }
    if (q.type === 2) { c.ans = []; }
    if (q.type === 5) { c.status = ''; c.listening = false; c.heard = ''; }
    if (q.type === 6) { c.txt = ''; c.busy = false; c.status = ''; }
    if (q.type === 8) { delete c.w; c.judging = false; }
    if (q.type === 9) { delete c.k; c.kfail = false; }
    if (q.type === 10) { delete c.tn; c.kfail = false; }
    if (q.type === 4) { c.sl = -1; c.sr = -1; c.done = []; c.mist = 0; c.wrongEs = []; c.t0 = 0; }
    return c;
  }
  function advanceIntro() {
    var q = cq();
    if (!q || q.type !== 0 || !P || P.stage !== 'q') return;
    P.idx++;
    if (P.idx >= P.queue.length) { showResult(); return; }
    drawPlayer(); enterQ();
  }
  function next() {
    if (!P || P.stage !== 'q' || !P.fb) return;
    stopTimer();
    P.fb = null; P.idx++;
    if (P.dead && P.idx < P.queue.length) { P.stage = 'dead'; drawPlayer(); showDead(); return; }
    if (P.idx >= P.queue.length) { showResult(); return; }
    drawPlayer(); enterQ();
  }
  function showDead() {
    var due = dueList().length, x = getMeta(P.mode);
    openSheet('<div class="duo-sh-t">하트가 모두 떨어졌어요 💔</div><p class="duo-sh-p">약점 복습으로 하트를 채우거나, 💎 50 으로 바로 채울 수 있어요.</p>' +
      btn('toreview', due ? '🧠 약점 복습으로 채우기 (' + due + '개)' : '🧠 복습할 표현이 아직 없어요', 'duo-wide', due ? '' : ' disabled') +
      btn('buyhearts', '💎 50 으로 가득 채우기', 'duo-btn2 duo-wide', x.gems >= 50 ? '' : ' disabled') + btn('quitok', '나가기', 'duo-btn2 duo-wide'), '', true);
  }
  function showResult() {
    var secs = Math.max(0, Math.round((now() - P.t0) / 1000)), acc = P.firstN ? Math.round(100 * P.firstOk / P.firstN) : 100, kids = P.mode === 'kids', c = C(), x, p, us, k, xp = 0, gems = 0, perfect, r, pass;
    P.stage = 'result';
    try { if (c && c.addStudySeconds) c.addStudySeconds(secs); } catch (e) { /* 무시 */ }
    if (P.kind === 'lesson' || P.kind === 'ai') {
      perfect = P.wrongN === 0 && acc === 100;
      xp = 10 + P.bonus + (perfect ? 5 : 0); gems = 5 + (perfect ? 5 : 0);
      try { if (c && c.addXP) c.addXP(P.mode, xp, '레슨 완료'); } catch (e2) { /* 무시 */ }
      x = getMeta(P.mode); x.gems += gems; x.done += 1; if (P.maxCombo > x.combo) x.combo = P.maxCombo; saveMeta(P.mode, x);
      if (P.kind === 'lesson') {
        us = units(P.mode, P.lang, P.lv); p = getProg(P.mode, P.lang, P.lv); k = 'u' + P.u + 'l' + P.l;
        p.l[k] = { a: Math.max(acc, p.l[k] ? num(p.l[k].a) : 0), t: p.l[k] ? p.l[k].t : today() };
        advance(p, us); saveProg(P.mode, P.lang, P.lv, p);
      }
      bump('lesson', 1, P.mode); if (perfect) bump('perfect', 1, P.mode);
      r = { emoji: perfect ? '🏆' : '🎉', title: kids ? '우와, 레슨 완료!' : '레슨 완료!', sub: perfect ? (kids ? '하나도 안 틀렸어요! 100점!' : '만점이에요!') : (kids ? '틀린 건 다시 한 번 연습했어요.' : '틀린 표현은 오답 노트에 담았어요.'), note: P.maxCombo >= 3 ? '🔥 최고 ' + P.maxCombo + ' 콤보' : '' };
      sfx('fan');
    } else if (P.kind === 'jump') {
      pass = P.wrongN <= 3;
      if (pass) {
        xp = 10; us = units(P.mode, P.lang, P.lv); p = getProg(P.mode, P.lang, P.lv);
        for (k = p.u; k < P.u; k++) { if (p.j.indexOf(k) < 0) p.j.push(k); }
        if (P.u > p.u) p.u = P.u;
        saveProg(P.mode, P.lang, P.lv, p);
        try { if (c && c.addXP) c.addXP(P.mode, xp, '점프 테스트 통과'); } catch (e3) { /* 무시 */ }
        sfx('fan');
      } else { sfx('bad'); }
      r = { emoji: pass ? '🚀' : '💪', title: pass ? (kids ? '점프 성공!' : '점프 테스트 통과!') : '아쉬워요, 다시 도전해요', sub: pass ? 'Unit ' + (P.u + 1) + ' 까지 한 번에 열렸어요.' : '틀린 문제가 ' + P.wrongN + '개예요. 3개 이하여야 통과해요.', note: '' };
    } else if (P.kind === 'write') {
      xp = P.okN * 2;
      try { if (c && c.addXP && xp) c.addXP(P.mode, xp, '단어 쓰기 연습'); } catch (e4) { /* 무시 */ }
      r = { emoji: P.wrongN ? '✍️' : '🏆', title: kids ? '쓰기 연습 끝!' : '단어 쓰기 연습 완료', sub: P.okN + ' / ' + P.total + '개를 맞게 썼어요.', note: P.wrongN ? '틀린 표현은 오답 노트에 담았어요.' : '' };
      sfx('fan');
    } else {
      r = { emoji: '🧠', title: '약점 복습 끝!', sub: P.okN + '개 맞혔어요.', note: P.hg ? '하트가 ' + P.hg + '개 돌아왔어요 ❤️' : '' };
      sfx('fan');
    }
    r.acc = acc; r.secs = secs; r.xp = xp; r.gems = gems;
    P.res = r;
    drawPlayer();
    refreshTop();
  }
  function refreshTop() { safe(renderTop); }

  /* ---------- 음성 인식 ---------- */
  function normT(s) { return String(s || '').toLowerCase().replace(/[\s　.,!?;:'"~\-、。，！？；：“”‘’]/g, ''); }
  function similarity(a, b) {
    a = normT(a); b = normT(b);
    var n = a.length, m = b.length, i, j, prev, cur, t;
    if (!n || !m) return 0;
    prev = []; for (j = 0; j <= m; j++) prev.push(0);
    for (i = 1; i <= n; i++) {
      cur = [0];
      for (j = 1; j <= m; j++) cur.push(a.charAt(i - 1) === b.charAt(j - 1) ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]));
      prev = cur;
    }
    t = prev[m];
    return t / Math.max(n, m);
  }
  function listen(q, cb) {
    var c = C(), R = null, r, fin = false;
    try { R = c && c.getSR && c.getSR(); } catch (e) { R = null; }
    if (!R) { cb(null, 'nosr'); return; }
    function end(arr, er) { if (fin) return; fin = true; q.listening = false; cb(arr, er); }
    try { r = new R(); r.lang = c.langCode(P.lang); r.interimResults = false; r.maxAlternatives = 3; r.continuous = false; } catch (e2) { cb(null, 'err'); return; }
    r.onresult = function (ev) {
      var arr = [], i, res;
      try { res = ev.results[0]; for (i = 0; i < res.length; i++) arr.push(res[i].transcript); end(arr, null); } catch (e3) { end(null, 'err'); }
    };
    r.onerror = function (ev) { end(null, (ev && ev.error) || 'err'); };
    r.onend = function () { end(null, 'none'); };
    q.listening = true;
    try { r.start(); } catch (e4) { end(null, 'err'); }
  }
  function doMic() {
    var q = cq();
    if (!q || P.fb || q.listening) return;
    var token = P.id;
    listen(q, function (arr, er) {
      var best = -1, heard = '', i, s;
      if (!P || P.id !== token || cq() !== q || P.fb) return;
      if (!arr || !arr.length) {
        q.status = (er === 'not-allowed' || er === 'service-not-allowed') ? '마이크를 쓸 수 없어요. 아래 버튼으로 넘어가세요.' : (er === 'nosr' ? '이 기기에서는 말하기 인식을 쓸 수 없어요.' : '잘 듣지 못했어요. 다시 눌러 주세요.');
        drawPlayer(); return;
      }
      if (q.type === 6) { q.txt = arr[0]; q.status = ''; drawPlayer(); return; }
      for (i = 0; i < arr.length; i++) { s = similarity(arr[i], q.e.t); if (s > best) { best = s; heard = arr[i]; } }
      q.heard = heard;
      resolve(best >= 0.6, { xt: ['내가 말한 문장: ' + heard] });
    });
    q.status = ''; drawPlayer();
  }

  /* ---------- 상황극(6번) ---------- */
  function localRole(q, txt) {
    var l = P.lang, n = 0, m;
    if (l === 'en') { m = txt.match(/[A-Za-z']+/g); n = m ? m.length : 0; }
    else if (l === 'zh') { m = txt.match(/[一-鿿]/g); n = m ? m.length : 0; }
    else { m = txt.match(/[぀-ヿ一-鿿]/g); n = m ? m.length : 0; }
    var ok = (n >= 2);
    resolve(ok, { ans: '', ko: ok ? '좋아요! 이렇게 대답해도 좋아요: ' + (q.hint || '') : '목표 언어로 두 단어 이상 말해 보세요. 힌트: ' + (q.hint || ''), xt: [] });
  }
  function checkRole(q) {
    var txt = q.txt.replace(/^\s+|\s+$/g, ''), c = C(), pr = null, token = P.id, sys, usr;
    if (!txt) return;
    if (!aiReady()) { localRole(q, txt); return; }
    sys = '너는 외국어 학습 앱의 다정한 회화 선생님이야. JSON 객체 하나만 출력해: {"ok":true 또는 false,"better":"더 자연스러운 답(목표 언어 문장)","tip":"한국어 한 줄 조언"}. 질문에 어울리는 자연스러운 답이면 ok 는 true.';
    usr = '목표 언어: ' + langInfo(P.lang).label + ' / 학습자 수준 모드: ' + (P.mode === 'kids' ? '어린이' : '직장인') + ' / 상대의 말: ' + q.e.t + ' (' + q.e.ko + ') / 학습자의 답: ' + txt;
    q.busy = true; drawPlayer();
    try { pr = c.ai(sys, usr, 300); } catch (e) { pr = null; }
    if (!pr || !pr.then) { q.busy = false; localRole(q, txt); return; }
    pr.then(function (r) {
      if (!P || P.id !== token || cq() !== q || P.fb) return;
      q.busy = false;
      if (r && typeof r === 'object' && r.ok !== undefined) {
        var xt = [];
        if (r.better) xt.push('더 자연스러운 표현: ' + String(r.better));
        if (r.tip) xt.push(String(r.tip));
        resolve(!!r.ok, { ans: '', ko: '', xt: xt, better: r.better ? String(r.better) : '', tip: r.tip ? String(r.tip) : '' });
      } else { localRole(q, txt); }
    }, function () {
      if (!P || P.id !== token || cq() !== q || P.fb) return;
      q.busy = false; localRole(q, txt);
    });
  }
  function doCheck() {
    var q = cq(), i, ok;
    if (!q || !P || P.fb || P.stage !== 'q') return;
    if (q.type === 0) { advanceIntro(); return; }
    if (q.type === 1) {
      if (q.sel < 0) return;
      if (q.mode === 'glyph') resolve(q.sel === q.ci, { ans: q.e.t, ko: q.e.ko });
      else resolve(q.sel === q.ci, null);
    } else if (q.type === 7) {
      if (q.sel < 0) return;
      resolve(q.sel === q.ci, { ans: ENG().soundLabel(q.e), ko: q.e.ko });
    } else if (q.type === 3) {
      if (q.sel >= 0) resolve(q.sel === q.ci, { ans: q.e.t });
    } else if (q.type === 2) {
      if (!q.ans.length) return;
      ok = q.ans.length === q.exp.length;
      for (i = 0; ok && i < q.ans.length; i++) { if (q.tiles[q.ans[i]].s !== q.exp[i].s) ok = false; }
      resolve(ok);
    } else if (q.type === 6) checkRole(q);
    else if (q.type === 8) checkWrite(q);
  }
  function doSkip() {
    var q = cq();
    if (!q || !P || P.fb || P.stage !== 'q') return;
    q.skipped = true; P.fb = { skip: true };
    next();
  }
  function doMatch(side, i) {
    var q = cq(), l, r;
    if (!q || q.type !== 4 || P.fb || q.done[i]) return;
    if (side === 'l') q.sl = i; else q.sr = i;
    if (q.sl >= 0 && q.sr >= 0) {
      l = q.sl; r = q.sr; q.sl = -1; q.sr = -1;
      if (l === r) { q.done[l] = true; sfx('ok'); }
      else {
        q.mist++; q.shake = { l: l, r: r }; sfx('bad');
        var has = false, z;
        for (z = 0; z < q.wrongEs.length; z++) if (q.wrongEs[z].id === q.list[l].id) has = true;
        if (!has) q.wrongEs.push(q.list[l]);
      }
      var all = true, k;
      for (k = 0; k < q.list.length; k++) { if (!q.done[k]) all = false; }
      if (all) {
        stopTimer();
        var secs = ((now() - q.t0) / 1000).toFixed(1);
        drawPlayer();
        resolve(q.mist < 2, { ans: '', ko: '', xt: ['⏱ ' + secs + '초 · 실수 ' + q.mist + '번'] });
        return;
      }
    }
    drawPlayer();
  }

  /* ---------- 점프·AI 레슨 ---------- */
  function validItem(it, l) {
    var k, ko, toks, i, txt, np = 0;
    if (!(it instanceof Array) || it.length < 2 || typeof it[0] !== 'string' || typeof it[1] !== 'string') return null;
    k = it[0].replace(/^\s+|\s+$/g, ''); ko = it[1].replace(/^\s+|\s+$/g, '');
    if (!k || !ko || ko.length > 80 || !/[가-힣]/.test(ko) || /[가-힣]/.test(k)) return null;
    toks = k.split(/\s+/).map(function (tok) { var p = tok.split('|'); return { t: p[0], r: p[1] || '' }; });
    if (toks.length < 2 || toks.length > 16) return null;
    for (i = 0; i < toks.length; i++) { if (!toks[i].t) return null; if (!PUNCT.test(toks[i].t)) np++; }
    if (np < 2) return null;
    txt = toks.map(function (t) { return t.t; }).join('');
    if (l === 'en' && !/[A-Za-z]/.test(txt)) return null;
    if (l === 'zh' && !/[一-鿿]/.test(txt)) return null;
    if (l === 'ja' && !/[぀-ヿ一-鿿]/.test(txt)) return null;
    return { tokens: toks, ko: ko };
  }
  function aiKey(m, l) { return 's365_duo_ai_' + m + '_' + l; }
  function startAiLesson(u) {
    var c = C(), m = mode(), l = lang(), lv = curLevel(m, l), us = units(m, l, lv), un = us[u], g = growth(m), pr = null, sys, usr, cache;
    if (!un || !c || !aiReady() || PATH.aiBusy || P) return;
    PATH.aiBusy = true;
    toast('AI가 새 표현을 만들고 있어요...', 2500);
    sys = '너는 외국어 학습 앱의 교재 작가야. JSON 객체 하나만 출력해: {"items":[["토큰 문자열","한국어 뜻"], ... 6개]}. 토큰 문자열은 공백으로 나눈 토큰들이고 토큰은 "표기|읽기" 또는 "표기" 형식이야. 중국어는 모든 한자 토큰에 성조 병음을 붙이고, 일본어는 한자가 있을 때만 히라가나 읽기를 붙이고, 영어는 읽기 없이 단어별로 나눠. 문장부호는 따로 토큰으로 두고 읽기는 붙이지 마. "|" 뒤의 병음이나 후리가나 내부에는 절대 띄어쓰기를 넣지 마(예: "您好|nínhǎo", "谢谢|xièxie", "お願い|おねがい"). 문장은 3~10 토큰.';
    usr = '언어: ' + langInfo(l).label + ' / 모드: ' + (m === 'kids' ? '어린이용 쉬운 말' : '직장인 실전 비즈니스와 일상') + ' / 수준: ' + (g && g.cefr ? g.cefr : 'A2') + ' / 유닛 주제: ' + un.title + ' (' + (un.desc || '') + ') / 이 주제의 새 표현 6개';
    function fin(items) {
      var ex = [], i, cch;
      PATH.aiBusy = false;
      if (mode() !== m || lang() !== l) return;
      if (items && items.length >= 3) { cch = jget(aiKey(m, l), {}); cch[String(u)] = items.slice(0, 6); jset(aiKey(m, l), cch); }
      else { cache = jget(aiKey(m, l), {}); items = cache && cache[String(u)]; }
      if (!items || items.length < 3) { toast('AI 레슨을 만들지 못했어요. 잠시 후 다시 해 주세요.', 2800); return; }
      for (i = 0; i < items.length; i++) {
        var v = validItem(items[i], l);
        if (v) ex.push(ENG().normalizeItem({ id: 'ai:' + m + ':' + l + ':' + u + ':' + i + ':' + v.tokens.map(function (t) { return t.t; }).join(''), kind: 'sentence', tokens: v.tokens, ko: v.ko }, { course: m, lang: l, level: lv, unit: u }));
      }
      if (ex.length < 3) { toast('AI 레슨을 만들지 못했어요. 잠시 후 다시 해 주세요.', 2800); return; }
      startLesson(u, 1, ex);
    }
    try { pr = c.ai(sys, usr, 1200); } catch (e) { pr = null; }
    if (!pr || !pr.then) { fin(null); return; }
    pr.then(function (r) {
      var arr = r && (r.items || r), out = [], i, v;
      if (arr instanceof Array) { for (i = 0; i < arr.length && out.length < 6; i++) { v = validItem(arr[i], l); if (v) out.push(arr[i]); } }
      fin(out);
    }, function () { fin(null); });
  }

  /* ---------- 단어·오답 ---------- */
  function renderWords() {
    var el = $('duoWords');
    if (!el) return;
    var ae = document.activeElement;
    if (ae && ae.id === 'duoSearch') { renderWList(); return; }
    var due = dueList().length;
    el.innerHTML = '<div class="duo-wtop">' + btn('wreview', '🧠 오늘의 약점 복습 (' + due + '개)', 'duo-wide', due ? '' : ' disabled') + '</div>' +
      '<div class="duo-search"><input id="duoSearch" class="duo-inp" type="search" placeholder="표현이나 뜻을 검색해요" autocomplete="off" value="' + esc(W.q) + '"></div>' +
      '<div class="duo-chips" id="duoWChips"></div><div id="duoWList"></div>';
    renderWChips(); renderWList();
  }
  function renderWChips() {
    var el = $('duoWChips'), fs = [['all', '전체'], ['lesson', '오답'], ['call', '통화 교정'], ['saved', '저장']], ss = [['date', '날짜별'], ['unit', '유닛별']], h = '', i;
    if (!el) return;
    for (i = 0; i < fs.length; i++) h += '<button type="button" class="duo-chip' + (W.f === fs[i][0] ? ' duo-on' : '') + '" data-duo="wf" data-v="' + fs[i][0] + '" aria-pressed="' + (W.f === fs[i][0]) + '">' + fs[i][1] + '</button>';
    h += '<span class="duo-chips-sp"></span>';
    for (i = 0; i < ss.length; i++) h += '<button type="button" class="duo-chip' + (W.s === ss[i][0] ? ' duo-on' : '') + '" data-duo="ws" data-v="' + ss[i][0] + '" aria-pressed="' + (W.s === ss[i][0]) + '">' + ss[i][1] + '</button>';
    el.innerHTML = h;
  }
  function canWrite(e) {
    var eng = window.S365Write, n;
    if (!eng || !WUI() || !(e.ko || e.koRead)) return false;
    n = eng.cellsFor(e.t, lang()).length;
    if (n >= 1 && n <= 8) return true;
    return !!(wordIndex && wordIndex.byId[e.id] && ENG().pickWriteToken(wordIndex.byId[e.id], lang()));
  }
  function wordRow(e) {
    var dots = '', i, b = Math.max(0, Math.min(5, num(e.b)));
    for (i = 0; i < 5; i++) dots += '<i' + (i < b ? ' class="on"' : '') + '></i>';
    var sub = (e.r && e.r !== e.t) ? '<div class="duo-wd">' + esc(e.r) + '</div>' : '';
    var korean = (e.koRead && e.koRead !== e.t) ? '<div class="duo-wd">' + esc(e.koRead) + '</div>' : '';
    var writeBtn = canWrite(e) ? '<button type="button" class="duo-speak" data-duo="wwrite" data-id="' + esc(e.id) + '" aria-label="쓰기 연습">✍️</button>' : '';
    return '<div class="duo-wr"><div class="duo-wm"><div class="duo-wt">' + esc(e.t) + '</div>' + sub + korean + '<div class="duo-wk">' + esc(e.ko) + '</div></div>' +
      '<div class="duo-wa"><div class="duo-dots" aria-label="기억 단계 ' + b + '">' + dots + '</div><div class="duo-wb"><button type="button" class="duo-speak" data-duo="wspeak" data-id="' + esc(e.id) + '" aria-label="듣기">🔊</button>' + writeBtn +
      (W.del === e.id ? '<button type="button" class="duo-btn2 duo-btn-sm duo-danger" data-duo="wdelok" data-id="' + esc(e.id) + '">삭제</button><button type="button" class="duo-btn2 duo-btn-sm" data-duo="wdelno">취소</button>' :
        '<button type="button" class="duo-more" data-duo="wdel" data-id="' + esc(e.id) + '" aria-label="더 보기">⋯</button>') + '</div></div></div>';
  }
  function renderWList() {
    var el = $('duoWList'), a = getSRS(mode(), lang()), q = W.q.toLowerCase(), list = [], i, groups = {}, keys = [], g, h = '', us = units(), k, lbl;
    if (!el) return;
    wordIndex = (a.length && CUR() && CUR().isLoaded()) ? itemIndex(mode(), lang()) : null;
    for (i = 0; i < a.length; i++) {
      if (W.f !== 'all' && a[i].src !== W.f) continue;
      if (q && (String(a[i].t).toLowerCase().indexOf(q) < 0 && String(a[i].ko).toLowerCase().indexOf(q) < 0 && String(a[i].r || '').toLowerCase().indexOf(q) < 0)) continue;
      list.push(a[i]);
    }
    if (!list.length) {
      el.innerHTML = '<div class="duo-card duo-empty"><div class="duo-empty-e">📒</div><b>' + (a.length ? '찾는 표현이 없어요' : '아직 모은 표현이 없어요') + '</b><p>' + (a.length ? '다른 말로 검색해 보세요.' : '레슨에서 틀린 표현, AI 통화에서 고친 표현, 저장한 문장이 여기에 쌓여요.') + '</p></div>';
      return;
    }
    list.reverse();
    for (i = 0; i < list.length; i++) {
      k = W.s === 'unit' ? String(list[i].u >= 0 ? 1000 + list[i].u : 9999) : String(list[i].a);
      if (!groups[k]) { groups[k] = []; keys.push(k); }
      groups[k].push(list[i]);
    }
    keys.sort(function (x, y) { return W.s === 'unit' ? (x < y ? -1 : 1) : (x < y ? 1 : -1); });
    for (i = 0; i < keys.length; i++) {
      g = groups[keys[i]];
      if (W.s === 'unit') { var uu = num(keys[i]) - 1000; lbl = (keys[i] === '9999' || !us[uu]) ? '기타' : 'Unit ' + (uu + 1) + ' · ' + us[uu].title; }
      else lbl = keys[i];
      h += '<div class="duo-wg"><div class="duo-wgt">' + esc(lbl) + ' <span>' + g.length + '개</span></div>';
      for (k = 0; k < g.length; k++) h += wordRow(g[k]);
      h += '</div>';
    }
    el.innerHTML = h;
  }

  /* ---------- 퀘스트·기록 ---------- */
  function renderQuests() {
    var el = $('duoQuests');
    if (!el) return;
    var m = mode(), x = getMeta(m), g = growth(m), pct = x.goal ? Math.min(100, Math.round(x.d.xp / x.goal * 100)) : 0, h, i, q, gs = [[20, '가볍게 20'], [50, '보통 50'], [100, '진지하게 100']], st = 0, c = C();
    try { st = num(c && c.streak && c.streak()); } catch (e) { st = 0; }
    h = '<div class="duo-card"><div class="duo-h">🎯 오늘의 XP 목표</div><div class="duo-goalv"><b>' + x.d.xp + '</b> / ' + x.goal + ' XP</div>' + bar(pct) + '<div class="duo-seg" role="group" aria-label="일일 목표">';
    for (i = 0; i < gs.length; i++) h += '<button type="button" class="duo-segb' + (x.goal === gs[i][0] ? ' duo-on' : '') + '" data-duo="goal" data-v="' + gs[i][0] + '" aria-pressed="' + (x.goal === gs[i][0]) + '">' + gs[i][1] + '</button>';
    h += '</div></div><div class="duo-card"><div class="duo-h">📋 오늘의 퀘스트</div>';
    for (i = 0; i < x.d.q.length; i++) {
      q = x.d.q[i];
      h += '<div class="duo-quest' + (q.ok ? ' duo-qdone' : '') + '"><div class="duo-qn">' + (q.ok ? '✓ ' : '') + esc(q.n) + '</div>' + bar(q.goal ? num(q.p) / q.goal * 100 : 0) +
        '<div class="duo-qm"><span>' + (q.k === 'call' ? (Math.round(num(q.p) * 10) / 10) + ' / ' + q.goal + '분' : Math.floor(num(q.p)) + ' / ' + q.goal) + '</span><span>💎 ' + num(q.g) + '</span></div></div>';
    }
    h += '</div>';
    if (g) {
      h += '<div class="duo-card"><div class="duo-h">🌱 성장 등급</div><div class="duo-grow-r"><span class="duo-grow-e">' + esc(g.e) + '</span><div><div class="duo-grow-n">' + esc(g.n) + ' · ' + esc(g.cefr) + '</div><div class="duo-sub">' +
        (g.next ? '다음 ' + esc(g.next.n) + ' 까지 ' + num(g.next.left) + ' XP' : '가장 높은 등급이에요') + '</div></div></div>' + bar(g.pct) +
        (window.__openGrowth ? btn('growth', '내 성장 자세히', 'duo-btn2 duo-wide') : '') + '</div>';
    }
    h += '<div class="duo-card"><div class="duo-h">🏅 내 기록</div><div class="duo-rec-g"><div><b>' + st + '</b><span>🔥 연속 학습일</span></div><div><b>' + x.done + '</b><span>누적 레슨</span></div><div><b>' + x.combo + '</b><span>최고 콤보</span></div><div><b>' + x.gems + '</b><span>💎 보유</span></div><div><b>' + x.d.xp + '</b><span>오늘 XP</span></div></div>' +
      btn('rep', '학습 리포트 보기', 'duo-btn2 duo-wide') + btn('lev', '레벨·커리큘럼', 'duo-btn2 duo-wide') + '</div>';
    el.innerHTML = h;
  }

  /* ---------- 설정 ---------- */
  function sw(act, on, label, sub) {
    return '<div class="duo-sr"><div><div class="duo-srt">' + label + '</div>' + (sub ? '<div class="duo-sub">' + sub + '</div>' : '') + '</div><button type="button" class="duo-sw' + (on ? ' duo-on' : '') + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-duo="' + act + '" aria-label="' + label + '"><i></i></button></div>';
  }
  function renderSettings() {
    var el = $('duoSettings');
    if (!el) return;
    var x = getMeta(mode()), gs = [20, 50, 100], i, h;
    h = '<div class="duo-h">🎓 학습 설정</div><div class="duo-srt">일일 XP 목표</div><div class="duo-seg" role="group" aria-label="일일 목표">';
    for (i = 0; i < gs.length; i++) h += '<button type="button" class="duo-segb' + (x.goal === gs[i] ? ' duo-on' : '') + '" data-duo="sgoal" data-v="' + gs[i] + '" aria-pressed="' + (x.goal === gs[i]) + '">' + gs[i] + ' XP</button>';
    h += '</div>' + sw('sinf', !!x.inf, '❤️ 하트 무제한', '개인 학습용이에요. 켜면 하트가 줄지 않아요.') + sw('smute', !muted(), '🔊 레슨 효과음', '') + sw('sruby', rubyOn(), '병음·후리가나 기본 표시', '중국어와 일본어 문제에서 읽는 법을 보여 줘요.');
    h += SET.reset ? '<div class="duo-sub duo-pad">지금 모드와 언어의 이 단계 학습 패스 진도만 처음으로 돌아가요. 정말 할까요?</div><div class="duo-row2">' + btn('sresetok', '네, 처음부터', 'duo-btn2 duo-danger') + btn('sresetno', '취소', 'duo-btn2') + '</div>' : btn('sreset', '학습 패스 진도 처음부터', 'duo-btn2 duo-wide');
    el.innerHTML = h;
  }

  /* ---------- 전체 갱신 ---------- */
  function refreshAll() {
    safe(renderTop); safe(renderPath); safe(renderWords); safe(renderQuests); safe(renderSettings);
    safe(function () { if (WUI()) WUI().renderHome(); });
  }

  /* ---------- 클릭 처리 ---------- */
  function onClick(e) {
    var t = e.target, el = null, act, q;
    while (t && t !== document) { if (t.getAttribute && t.getAttribute('data-duo')) { el = t; break; } t = t.parentNode; }
    if (!el || el.disabled) return;
    act = attr(el, 'data-duo');
    safe(function () { ensureAudio(); handle(act, el); });
  }
  function handle(act, el) {
    var u = num(attr(el, 'data-u')), n = num(attr(el, 'data-n')), i = num(attr(el, 'data-i')), v = attr(el, 'data-v'), id = attr(el, 'data-id'), q = cq(), m = mode(), l = lang(), lv = curLevel(m, l), x, c = C(), p;
    if (act === 'closesheet') { var sh = $('duoSheet'); if (sh && sh.getAttribute('data-nd')) return; closeSheet(); }
    else if (act === 'lang') openLangSheet();
    else if (act === 'setlang') { closeSheet(); try { c.setLang(v); } catch (e1) { /* 무시 */ } clearCourseCache(); PATH.scrolled = false; duo.onChange(); }
    else if (act === 'setmode') { closeSheet(); try { c.setMode(v); } catch (e2) { /* 무시 */ } PATH.scrolled = false; duo.onChange(); }
    else if (act === 'setlevel') {
      try { if (c && c.setLevel) c.setLevel(num(v)); } catch (e3) { /* 무시 */ }
      PATH.pop = ''; PATH.scrolled = false; refreshAll();
    }
    else if (act === 'hearts') openHearts();
    else if (act === 'gems') { try { c.openTab('quests'); } catch (e4) { /* 무시 */ } }
    else if (act === 'streak') { try { toast('🔥 연속 ' + num(c.streak()) + '일째 학습 중이에요!'); } catch (e5) { /* 무시 */ } }
    else if (act === 'toreview') { closeSheet(); if (P) closePlayer(true); startReview(); }
    else if (act === 'buyhearts') {
      x = getMeta(P ? P.mode : m);
      if (x.gems < 50) { toast('젬이 부족해요'); return; }
      x.gems -= 50; x.hearts = 5; x.hr = now(); saveMeta(P ? P.mode : m, x);
      closeSheet();
      if (P && P.stage === 'dead') { P.dead = false; P.stage = 'q'; if (P.idx >= P.queue.length) showResult(); else { drawPlayer(); enterQ(); } }
      refreshTop();
    }
    else if (act === 'node') {
      p = advance(getProg(m, l, lv), units(m, l, lv));
      var key = u + ':' + n, locked = !isDone(p, u, n) && !(u === p.u && (n === 1 || isDone(p, u, n - 1)));
      if (locked) { toast(m === 'kids' ? '앞 단계를 먼저 끝내 볼까요? 🔒' : '앞 단계를 먼저 끝내 주세요'); return; }
      PATH.pop = (PATH.pop === key) ? '' : key; renderPath();
    }
    else if (act === 'startnode') {
      PATH.pop = '';
      var un = units(m, l, lv)[u];
      var lesCount = un ? (un.lessons || []).length : 0;
      if (n === lesCount + 1) startMissionNode(u); else { renderPath(); startLesson(u, n); }
    }
    else if (act === 'jump') startJump(u);
    else if (act === 'ailesson') startAiLesson(u);
    else if (act === 'wreview') startReview();
    else if (act === 'wwrite') startWriteDrill(id);
    else if (act === 'kanapick') { if (WUI()) WUI().openPicker('hira'); }
    else if (act === 'unitwrite') { var uk2 = unitKana(normUnit(m, l, lv, u)); if (WUI() && uk2.length) WUI().openTrainer({ chars: uk2, start: 0 }); }
    else if (act === 'wf') { W.f = v; renderWChips(); renderWList(); }
    else if (act === 'ws') { W.s = v; renderWChips(); renderWList(); }
    else if (act === 'wspeak') { var a = getSRS(m, l), k; for (k = 0; k < a.length; k++) { if (a[k].id === id) { say(a[k].t); break; } } }
    else if (act === 'wdel') { W.del = id; renderWList(); }
    else if (act === 'wdelno') { W.del = ''; renderWList(); }
    else if (act === 'wdelok') {
      var arr = getSRS(m, l).filter(function (s) { return s.id !== id; });
      W.del = ''; saveSRS(m, l, arr); renderWords();
    }
    else if (act === 'goal' || act === 'sgoal') { x = getMeta(m); x.goal = num(v); saveMeta(m, x); renderQuests(); renderSettings(); renderPath(); }
    else if (act === 'sinf') { x = getMeta(m); x.inf = x.inf ? 0 : 1; saveMeta(m, x); renderSettings(); renderTop(); }
    else if (act === 'smute') { try { c.set('s365_duo_mute', muted() ? '0' : '1'); } catch (e6) { /* 무시 */ } renderSettings(); }
    else if (act === 'sruby') { try { c.set('s365_duo_ruby', rubyOn() ? '0' : '1'); } catch (e7) { /* 무시 */ } renderSettings(); }
    else if (act === 'sreset') { SET.reset = true; renderSettings(); }
    else if (act === 'sresetno') { SET.reset = false; renderSettings(); }
    else if (act === 'sresetok') { SET.reset = false; saveProg(m, l, lv, { u: 0, l: {}, j: [] }); PATH.pop = ''; PATH.scrolled = false; refreshAll(); toast('학습 패스를 처음부터 시작해요'); }
    else if (act === 'growth') { try { if (window.__openGrowth) window.__openGrowth(); } catch (e8) { /* 무시 */ } }
    else if (act === 'rep') { try { c.openTab('review'); } catch (e9) { /* 무시 */ } }
    else if (act === 'lev') { try { c.openTab('levels'); } catch (e10) { /* 무시 */ } }
    /* 플레이어 */
    else if (act === 'quit') {
      if (P && P.stage === 'result') closePlayer();
      else openSheet('<div class="duo-sh-t">정말 나갈까요?</div><p class="duo-sh-p">지금까지 한 연습은 저장되지 않아요.</p>' + btn('closesheet', '계속 학습하기', 'duo-wide') + btn('quitok', '나가기', 'duo-btn2 duo-wide'), '');
    }
    else if (act === 'quitok') closePlayer();
    else if (act === 'done') closePlayer();
    else if (act === 'mute') { try { c.set('s365_duo_mute', muted() ? '0' : '1'); } catch (e11) { /* 무시 */ } drawPlayer(); renderSettings(); }
    else if (act === 'play') { if (q) say(q.type === 8 ? q.target : q.e.t); }
    else if (act === 'slow') { if (q) say(q.e.t, true); }
    else if (act === 'wrnext') { if (q && !P.fb && q.type === 8) resolve(false, { ans: q.target, ko: q.ko }); }
    else if (act === 'wrskip') { if (q && !P.fb && ((q.type === 9 && q.k && q.k.rejects >= 3) || (q.type === 10 && q.tn && q.tn.rejects >= 3))) resolve(false, { ans: q.type === 10 ? q.syl : q.e.t }); }
    else if (act === 'opt') {
      if (q && !P.fb && (q.type === 1 || q.type === 3 || q.type === 7)) {
        q.sel = i; drawPlayer();
        // 자동 채점은 하지 않고 확인 버튼을 기다립니다
      }
    }
    else if (act === 'tile') { if (q && !P.fb && q.type === 2 && q.ans.indexOf(i) < 0) { q.ans.push(i); drawPlayer(); } }
    else if (act === 'untile') { if (q && !P.fb && q.type === 2) { var at = q.ans.indexOf(i); if (at >= 0) q.ans.splice(at, 1); drawPlayer(); } }
    else if (act === 'ruby') { try { c.set('s365_duo_ruby', rubyOn() ? '0' : '1'); } catch (e12) { /* 무시 */ } drawPlayer(); renderSettings(); }
    else if (act === 'check') doCheck();
    else if (act === 'next') next();
    else if (act === 'skip') doSkip();
    else if (act === 'mic') doMic();
    else if (act === 'mcl') doMatch('l', i);
    else if (act === 'mcr') doMatch('r', i);
  }
  function onInput(e) {
    var t = e.target, q, b;
    if (!t || !t.id) return;
    if (t.id === 'duoSearch') { W.q = t.value; renderWList(); }
    else if (t.id === 'duoRInp') {
      q = cq();
      if (q && q.type === 6) { q.txt = t.value; b = document.querySelector('#duoPlayer [data-duo="check"]'); if (b) b.disabled = !readyQ(q); }
    }
  }
  function onKey(e) {
    if (e.target && e.target.id === 'duoRInp' && (e.key === 'Enter' || e.keyCode === 13)) { e.preventDefault(); doCheck(); }
  }

  /* ---------- 공개 API ---------- */
  var duo = {
    init: function () {
      if (!inited) {
        inited = true;
        document.addEventListener('click', onClick, false);
        document.addEventListener('input', onInput, false);
        document.addEventListener('keydown', onKey, false);
        document.addEventListener('touchstart', function () { ensureAudio(); }, { passive: true });
      }
      clearCourseCache();
      refreshAll();
    },
    render: function (tab) {
      safe(function () {
        if (tab === 'path') renderPath();
        else if (tab === 'words') renderWords();
        else if (tab === 'quests') renderQuests();
        else if (tab === 'write') { if (WUI()) WUI().renderHome(); }
        else refreshAll();
        renderTop();
      });
    },
    renderTop: function () { safe(renderTop); },
    sfx: function (k) { ensureAudio(); sfx(k); },
    bump: function (k, n) { safe(function () { bump(k, n, mode()); }); },
    startWriteDrill: function (id, wl) { var r = false; safe(function () { ensureAudio(); r = startWriteDrill(id, wl); }); return r; },
    renderSettings: function () { safe(renderSettings); },
    onXP: function (md, n) {
      safe(function () {
        md = md === 'kids' ? 'kids' : 'work'; n = num(n);
        if (n <= 0) return;
        var x = getMeta(md), hit = false;
        x.d.xp += n;
        if (x.d.xp >= x.goal && !x.d.c) { x.d.c = 1; hit = true; }
        saveMeta(md, x);
        bump('xp', n, md);
        if (hit && md === mode()) { toast('🎯 오늘 목표를 달성했어요!', 2600); sfx('fan'); }
        refreshAll();
      });
    },
    onCallEnd: function (info) {
      safe(function () {
        info = info || {};
        var m = info.mode === 'kids' ? 'kids' : 'work', l = (info.lang === 'zh' || info.lang === 'ja' || info.lang === 'en') ? info.lang : lang(), cs = info.corrections || [], i, f, t;
        for (i = 0; i < cs.length; i++) {
          f = cs[i] && cs[i].fixed ? String(cs[i].fixed) : '';
          if (!f) continue;
          t = f.replace(/^\s+|\s+$/g, '');
          addSRS(m, l, { id: l + ':call:' + t, t: t, r: '', koRead: '', ko: String(cs[i].reason || cs[i].original || ''), kind: 'sentence' }, 'call', 0);
        }
        if (num(info.seconds) > 0) bump('call', num(info.seconds) / 60, m);
        refreshAll();
      });
    },
    /** AI 전화 미션이 실제로 시작됐을 때 메인 앱이 알려 줍니다. 이때만 미션 완료 처리 */
    onMissionStarted: function (info) {
      safe(function () {
        info = info || {};
        var m = info.mode === 'kids' ? 'kids' : 'work';
        var l = (info.lang === 'zh' || info.lang === 'ja' || info.lang === 'en') ? info.lang : lang();
        var lv = info.level ? CUR().clampLevel(m, l, info.level) : curLevel(m, l);
        var us = units(m, l, lv), u = num(info.u), un = us[u];
        if (!un) return;
        if (info.unitId && un.id !== info.unitId) {
          for (var k = 0; k < us.length; k++) if (us[k].id === info.unitId) { u = k; un = us[k]; break; }
        }
        var p = getProg(m, l, lv);
        var nodeN = (un.lessons || []).length + 1;
        p.l['u' + u + 'l' + nodeN] = { a: 100, t: today(), m: 1 };
        advance(p, us); saveProg(m, l, lv, p);
        PATH.pop = '';
        refreshAll();
        if (m === mode() && l === lang()) toast('📞 ' + un.title + ' 전화 미션 시작!', 2400);
      });
    },
    onChange: function () {
      safe(function () { if (P) closePlayer(true); closeSheet(); PATH.pop = ''; PATH.scrolled = false; W.del = ''; clearCourseCache(); refreshAll(); });
    },
    saveWord: function (w) {
      safe(function () {
        if (!w || !w.t) return;
        var l = lang(), t = String(w.t);
        addSRS(mode(), l, { id: l + ':saved:' + t, t: t, r: w.r ? String(w.r) : '', koRead: w.koRead ? String(w.koRead) : '', ko: w.ko ? String(w.ko) : '', kind: w.kind || 'sentence' }, w.src === 'call' ? 'call' : 'saved', 0);
        renderWords();
      });
    },
  };
  duo.debug = {
    state: function () { return { mode: mode(), lang: lang(), level: curLevel(), prog: getProg(), meta: getMeta(), srs: getSRS() }; },
    startLesson: function (u, l) { return startLesson(u, l || 1); },
    startJump: function (u) { return startJump(u); },
    startReview: function () { return startReview(); },
    answerCorrect: function () { if (!P || P.stage !== 'q') return false; if (P.fb) next(); if (!P || P.stage !== 'q') return false; var q = cq(); if (q && q.type === 0) { advanceIntro(); return true; } resolve(true); return true; },
    answerWrong: function () { if (!P || P.stage !== 'q') return false; if (P.fb) next(); if (!P || P.stage !== 'q') return false; resolve(false); return true; },
    next: function () { next(); },
    intro: function () { advanceIntro(); },
    current: function () {
      var q = cq(), i, o;
      if (!P || P.stage !== 'q' || !q) return null;
      o = { type: q.type, mode: q.mode || '', ci: q.ci, t: q.e.t, ko: q.e.ko, fb: !!P.fb, idx: P.idx, len: P.queue.length, t0: q.t0 };
      if (q.type === 8) { o.target = q.target; o.cells = q.cells.slice(); o.guide = q.guide; o.context = q.context; o.tries = q.w ? q.w.tries : 0; }
      if (q.type === 10) { o.syl = q.syl; o.tone = q.tone; }
      if (q.type === 2) { o.exp = []; o.tiles = []; for (i = 0; i < q.exp.length; i++) o.exp.push(q.exp[i].s); for (i = 0; i < q.tiles.length; i++) o.tiles.push(q.tiles[i].s); }
      if (q.type === 4) { o.pairs = q.list.map(function (e) { return e.t + '=' + (e.ko || e.koRead); }); }
      return o;
    },
    queue: function () { return P ? P.queue.map(function (q) { return { type: q.type, phase: q.phase, mode: q.mode || '', t: q.e.t, ko: q.e.ko }; }) : null; },
    finish: function () {
      var g = 0;
      while (P && P.stage !== 'result' && g++ < 400) {
        if (P.stage === 'dead') break;
        if (P.fb) next();
        else if (cq() && cq().type === 0) advanceIntro();
        else if (cq() && cq().type === 4) { var q = cq(), k; for (k = 0; k < q.list.length; k++) q.done[k] = true; resolve(true); }
        else resolve(true);
      }
      return !!P && P.stage === 'result';
    },
    player: function () { return P ? { kind: P.kind, stage: P.stage, idx: P.idx, len: P.queue.length, combo: P.combo, res: P.res, hg: P.hg } : null; },
    bump: function (k, n) { return bump(k, n); },
    setInk: function (ink) { var q = cq(); if (!q || q.type !== 8) return false; WUI().wordState(q).ink = ink; drawPlayer(); return true; },
    jumpTo: function (type) {
      if (!P || P.stage !== 'q') return false;
      for (var z = 0; z < P.queue.length; z++) if (P.queue[z].type === type) { P.fb = null; P.idx = z; drawPlayer(); enterQ(); return true; }
      return false;
    },
    setNow: function (ms) { nowFix = num(ms); },
    poolInfo: function (u) { return { pool: poolUpTo(mode(), lang(), curLevel(), u).length, before: poolBefore(mode(), lang(), curLevel(), u).length }; },
  };
  window.__s365duo = duo;
})();
