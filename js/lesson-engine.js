/* Study 365 v15 · 레슨 엔진 (순수 로직)
 * 도입(0) → 인식(1·7) → 재인식(4·3) → 산출(2·8·9·5·6) 순서를 빌더가 강제합니다.
 * - 8 = 단어 쓰기(칸마다 손으로 쓰기), 9 = 가나 획순 쓰기(키즈 일본어 가나 레슨).
 * - 1토큰 문장은 단어 배열(q2)·빈칸(q3) 문제를 만들지 않습니다.
 * - 오답 보기는 같은 레벨의 '현재 유닛 + 이전 유닛' 풀에서만 가져옵니다.
 * - 일본어 토큰은 데이터 단계에서 조사까지 구 단위(わたしは)로 묶여 있습니다.
 * 브라우저에서는 window.S365Lesson, Node 테스트에서는 module.exports 로 씁니다. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.S365Lesson = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var PUNCT = /^[.,!?;:…。，！？、；：「」]+$/;
  var LATIN_ONLY = /^[A-Za-z\u00c0-\u024f\u0300-\u036f'’\-]+$/;
  var GLYPH_KINDS = { kana: 1, pinyin: 1, letter: 1 };
  var PHASE = { intro: 0, recognize: 1, reRecognize: 2, produce: 3 };

  function isPunct(s) { return PUNCT.test(String(s == null ? '' : s)); }
  function isGlyphKind(kind) { return !!GLYPH_KINDS[kind]; }
  function nonPunct(toks) {
    var out = [], i;
    for (i = 0; i < toks.length; i++) if (!toks[i].p) out.push(toks[i]);
    return out;
  }
  function shuffle(list, rng) {
    var a = list.slice(), i, j, t, r = rng || Math.random;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- 항목 정규화 ---------- */
  function fallbackTokens(text, lang) {
    var t = String(text || '').trim();
    if (!t) return [];
    if (lang === 'en') return t.split(/\s+/).map(function (w) { return { s: w, r: '', koRead: '', romaji: '', p: isPunct(w) }; });
    var out = [], i;
    for (i = 0; i < t.length; i++) {
      var ch = t.charAt(i);
      if (/\s/.test(ch)) continue;
      out.push({ s: ch, r: '', koRead: '', romaji: '', p: isPunct(ch) });
    }
    return out;
  }

  /** 커리큘럼 JSON 항목 → 엔진 표현(expr) */
  function normalizeItem(raw, meta) {
    meta = meta || {};
    var lang = meta.lang || 'ja';
    var toks = [];
    if (Array.isArray(raw.tokens) && raw.tokens.length) {
      raw.tokens.forEach(function (tk) {
        if (typeof tk === 'string') { toks.push({ s: tk, r: '', koRead: '', romaji: '', p: isPunct(tk) }); return; }
        var s = String(tk.t != null ? tk.t : (tk.s != null ? tk.s : ''));
        toks.push({ s: s, r: tk.r || '', koRead: tk.koRead || '', romaji: tk.romaji || '', p: isPunct(s) });
      });
    } else {
      toks = fallbackTokens(raw.text, lang);
    }
    return {
      id: raw.id,
      kind: raw.kind || 'sentence',
      t: raw.text != null ? String(raw.text) : toks.map(function (x) { return x.s; }).join(lang === 'en' ? ' ' : ''),
      r: raw.reading || raw.kana || '',
      kana: raw.kana || '',
      koRead: raw.koRead || '',
      romaji: raw.romaji || '',
      ko: raw.ko || '',
      tokens: toks,
      u: meta.unit != null ? meta.unit : -1,
      lv: meta.level != null ? meta.level : 0,
      course: meta.course || '',
      lang: lang,
      lessonId: meta.lessonId || '',
      raw: raw,
    };
  }

  /** v14 SRS 항목(토큰 문자열 k) 등을 expr 로 바꿉니다. */
  function exprFromSrs(s, lang) {
    lang = lang || 'ja';
    var toks = [];
    if (s.k) {
      String(s.k).trim().split(/\s+/).forEach(function (tok) {
        var i = tok.indexOf('|');
        var surface = i >= 0 ? tok.slice(0, i) : tok;
        var read = i >= 0 ? tok.slice(i + 1) : '';
        toks.push({ t: surface, r: read, koRead: '', romaji: '' });
      });
    }
    return normalizeItem({
      id: s.id, kind: s.kind || 'sentence', text: s.t, ko: s.ko || '', reading: s.r || '',
      tokens: toks.length ? toks : undefined,
    }, { lang: lang, unit: s.u != null ? s.u : -1, level: s.lv || 0 });
  }

  /* ---------- 보기·라벨 ---------- */
  function soundLabel(e) {
    if (e.kind === 'kana') return e.koRead + (e.romaji ? ' (' + e.romaji + ')' : '');
    if (e.kind === 'pinyin') return e.koRead + (e.r ? ' (' + e.r + ')' : '');
    return e.koRead || e.ko || e.t;
  }
  function pairLabel(e) {
    if (e.kind === 'kana') return e.koRead || e.t;
    if (e.kind === 'pinyin') return soundLabel(e);
    if (e.kind === 'letter') return e.koRead || e.t;
    return e.ko || e.r || e.t;
  }
  function sameFamily(a, b) { return a.kind === b.kind || (isGlyphKind(a.kind) && isGlyphKind(b.kind) && a.kind === b.kind); }

  function pickGlyphOptions(e, pool, n, rng) {
    var seen = {}, out = [e.t], i;
    seen[e.t] = 1;
    var cand = shuffle(pool.filter(function (x) { return x.id !== e.id && x.kind === e.kind && x.t && !seen[x.t]; }), rng);
    for (i = 0; i < cand.length && out.length < n; i++) {
      if (seen[cand[i].t]) continue;
      seen[cand[i].t] = 1;
      out.push(cand[i].t);
    }
    if (out.length < 2) return null;
    return shuffle(out, rng);
  }
  function pickMeaningOptions(e, pool, n, rng) {
    var seen = {}, out = [e.ko], i;
    seen[e.ko] = 1;
    if (!e.ko) return null;
    var cand = shuffle(pool.filter(function (x) { return x.id !== e.id && x.ko && !seen[x.ko]; }), rng);
    for (i = 0; i < cand.length && out.length < n; i++) {
      if (seen[cand[i].ko]) continue;
      seen[cand[i].ko] = 1;
      out.push(cand[i].ko);
    }
    if (out.length < 2) return null;
    return shuffle(out, rng);
  }
  function pickSoundOptions(e, pool, n, rng) {
    var seen = {}, out = [soundLabel(e)], i;
    seen[out[0]] = 1;
    var cand = shuffle(pool.filter(function (x) { return x.id !== e.id && x.kind === e.kind; }), rng);
    for (i = 0; i < cand.length && out.length < n; i++) {
      var lab = soundLabel(cand[i]);
      if (!lab || seen[lab]) continue;
      seen[lab] = 1;
      out.push(lab);
    }
    if (out.length < 2) return null;
    return shuffle(out, rng);
  }
  function tokenDistractors(e, pool, n, rng, lang) {
    var ex = {}, seen = {}, out = [], i, j;
    var jaPart = { 'は': 1, 'が': 1, 'を': 1, 'に': 1, 'で': 1, 'と': 1, 'の': 1, 'も': 1, 'へ': 1 };
    e.tokens.forEach(function (t) { ex[t.s] = 1; });
    // 글자(가나·병음·알파벳) 항목의 한 글자는 문장 배열의 오답 타일로 쓰지 않습니다
    var items = shuffle(pool.filter(function (x) { return x.id !== e.id && !isGlyphKind(x.kind); }), rng);
    for (i = 0; i < items.length && out.length < n; i++) {
      var ts = shuffle(nonPunct(items[i].tokens), rng);
      for (j = 0; j < ts.length && out.length < n; j++) {
        var s = ts[j].s;
        if (!s || ex[s] || seen[s]) continue;
        if ((lang === 'zh' || lang === 'ja') && LATIN_ONLY.test(s)) continue;
        if (lang === 'ja' && jaPart[s]) continue;   // 조사는 구 단위로 묶여 있어야 하므로 단독 조사 타일 금지
        seen[s] = 1;
        out.push({ s: s, r: ts[j].r || '' });
      }
    }
    return out;
  }

  /* ---------- 문제 생성 ---------- */
  function qIntro(e) { return { type: 0, phase: PHASE.intro, e: e }; }

  function qListenMeaning(e, pool, rng, ctx) {
    var opts = pickMeaningOptions(e, pool, ctx.kids ? 3 : 4, rng);
    if (!opts) return null;
    return { type: 1, phase: PHASE.recognize, mode: 'meaning', e: e, opts: opts, ci: opts.indexOf(e.ko), sel: -1 };
  }
  function qListenGlyph(e, pool, rng, ctx) {
    var opts = pickGlyphOptions(e, pool, ctx.kids ? 4 : 4, rng);
    if (!opts) return null;
    return { type: 1, phase: PHASE.recognize, mode: 'glyph', e: e, opts: opts, ci: opts.indexOf(e.t), sel: -1 };
  }
  function qGlyphSound(e, pool, rng) {
    var opts = pickSoundOptions(e, pool, 4, rng);
    if (!opts) return null;
    return { type: 7, phase: PHASE.recognize, e: e, opts: opts, ci: opts.indexOf(soundLabel(e)), sel: -1 };
  }
  function qArrange(e, pool, rng, ctx) {
    var np = nonPunct(e.tokens);
    if (np.length < 2) return null;             // 1토큰 문장은 배열 문제 금지
    var tail = '', i;
    for (i = e.tokens.length - 1; i >= 0 && e.tokens[i].p; i--) tail = e.tokens[i].s + tail;
    var dist = tokenDistractors(e, pool, ctx.kids ? 2 : 3, rng, e.lang);
    var tiles = np.map(function (t) { return { s: t.s, r: t.r || '', koRead: t.koRead || '', romaji: t.romaji || '', p: false }; }).concat(dist.map(function (d) { return { s: d.s, r: d.r || '', koRead: '', romaji: '', p: false }; }));
    return { type: 2, phase: PHASE.produce, e: e, exp: np, tiles: shuffle(tiles, rng), ans: [], tail: tail };
  }
  function qBlank(e, pool, rng, ctx) {
    var np = [], i;
    for (i = 0; i < e.tokens.length; i++) if (!e.tokens[i].p) np.push(i);
    if (np.length < 2) return null;
    var bi = np[Math.floor(rng() * np.length)];
    var correct = e.tokens[bi].s;
    var ex = {}; e.tokens.forEach(function (t) { ex[t.s] = 1; });
    var dist = tokenDistractors(e, pool, ctx.kids ? 2 : 3, rng, e.lang).filter(function (d) { return d.s !== correct; });
    if (!dist.length) return null;
    var opts = shuffle([correct].concat(dist.map(function (d) { return d.s; })), rng);
    return { type: 3, phase: PHASE.reRecognize, e: e, bi: bi, opts: opts, ci: opts.indexOf(correct), sel: -1 };
  }
  function qMatch(list, rng) {
    var idx = [], i;
    for (i = 0; i < list.length; i++) idx.push(i);
    return { type: 4, phase: PHASE.reRecognize, e: list[0], list: list, lo: shuffle(idx, rng), ro: shuffle(idx, rng), sl: -1, sr: -1, done: [], mist: 0, wrongEs: [], t0: 0, shake: null };
  }
  function qSpeak(e) { return { type: 5, phase: PHASE.produce, e: e, status: '', listening: false, heard: '' }; }
  function qRole(e, hint, u) { return { type: 6, phase: PHASE.produce, e: e, hint: hint || '', u: u == null ? -1 : u, txt: '', busy: false }; }

  /* ---------- 쓰기 문제 (q8 단어 쓰기 · q9 가나 획순) ---------- */
  var BASE_KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
  var JA_PART = { 'は': 1, 'が': 1, 'を': 1, 'に': 1, 'で': 1, 'と': 1, 'の': 1, 'も': 1, 'へ': 1 };
  var SKIP_CHARS = /[\s.,!?;:…。，！？、；：「」『』（）()'’‘"“”〜~·・\-]/g;
  var MAX_CELLS = 8;

  function splitCells(text, lang) {
    var g = (typeof window !== 'undefined' ? window : globalThis);
    if (g.S365Write && g.S365Write.cellsFor) return g.S365Write.cellsFor(text, lang);
    return String(text == null ? '' : text).replace(SKIP_CHARS, '').split('');
  }
  function cleanToken(s) { return String(s == null ? '' : s).replace(/^[\s.,!?;:…。，！？、；：「」"'“”]+|[\s.,!?;:…。，！？、；：「」"'“”]+$/g, ''); }
  /** 문장에서 직접 쓸 핵심어 하나를 고릅니다. 일·중 2~4글자, 영어 3~8글자. */
  function pickWriteToken(e, lang, rng) {
    var cand = [], i, s;
    for (i = 0; i < e.tokens.length; i++) {
      if (e.tokens[i].p) continue;
      s = cleanToken(e.tokens[i].s);
      // 목적격 조사 を 는 떼고 낱말만 씁니다 (確認を → 確認)
      if (lang === 'ja' && s.length > 2 && s.charAt(s.length - 1) === 'を') s = s.slice(0, -1);
      if (!s) continue;
      if (lang === 'en') { if (!/^[A-Za-z]{3,8}$/.test(s)) continue; }
      else {
        // 조사 단독·기호가 섞인 토큰은 건너뛰고 가나·한자 낱말만 씁니다
        if (JA_PART[s] || s.length < 2 || s.length > 4 || !/^[\u3040-\u30ff\u3400-\u9fff々]+$/.test(s) || /[・゠]/.test(s)) continue;
      }
      cand.push(s);
    }
    return cand.length ? cand[Math.floor((rng || Math.random)() * cand.length)] : '';
  }

  /** 쓰기 문제 만들기. ctx = { kids, lang, level, rng }. 만들 수 없으면 null */
  function qWrite(e, ctx) {
    ctx = ctx || {};
    var lang = ctx.lang || e.lang || 'ja', target = '', ko = e.ko || '', context = '', cells, at;
    if (e.kind === 'word' || e.kind === 'letter' || e.kind === 'kana') {
      target = e.t;
      // 알파벳 뜻에는 정답 글자가 들어 있어 읽는 법으로 바꿉니다
      if (e.kind === 'letter') ko = (e.koRead ? '알파벳 ' + e.koRead : '') + (e.t === e.t.toUpperCase() ? ' (대문자)' : ' (소문자)');
      if (!ko) ko = e.koRead || e.romaji || '';
    } else if (e.kind === 'sentence') {
      target = pickWriteToken(e, lang, ctx.rng);
      if (!target) return null;
      at = e.t.indexOf(target);
      if (at < 0) return null;
      context = e.t.slice(0, at) + '＿＿' + e.t.slice(at + target.length);
    } else return null;
    if (!target || !ko) return null;
    cells = splitCells(target, lang);
    if (!cells.length || cells.length > MAX_CELLS) return null;
    var level = ctx.level != null ? ctx.level : (e.lv || 1);
    return { type: 8, phase: PHASE.produce, e: e, target: target, cells: cells, ko: ko, context: context, guide: !!ctx.kids || level <= 1 };
  }
  function qKana(e) {
    if (!e || e.kind !== 'kana' || String(e.t).length !== 1 || BASE_KANA.indexOf(e.t) < 0) return null;
    return { type: 9, phase: PHASE.produce, e: e };
  }
  /** 알파벳 한 글자도 같은 획순 쓰기(q9)로 냅니다 */
  function qLetter(e) {
    if (!e || e.kind !== 'letter' || !/^[A-Za-z]$/.test(String(e.t))) return null;
    return { type: 9, phase: PHASE.produce, e: e };
  }

  /* ---------- 병음 성조 (q10 · 성조 쓰기 연습) ---------- */
  var TONE_MARKS = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 };
  var VOWEL = '[aāáǎàoōóǒòeēéěèiīíǐìuūúǔùüǖǘǚǜ]';
  var SYLLABLE = new RegExp('^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?' + VOWEL + '+(?:ng(?!' + VOWEL + ')|n(?!' + VOWEL + ')|r(?!' + VOWEL + '))?');
  function nfc(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFC'); }
  /** 성조 번호 1~4, 성조 부호가 없거나 둘 이상이면 0 */
  function toneOf(syl) {
    var d = nfc(syl).normalize('NFD'), i, n = 0, t = 0;
    for (i = 0; i < d.length; i++) if (TONE_MARKS[d.charAt(i)]) { n++; t = TONE_MARKS[d.charAt(i)]; }
    return n === 1 ? t : 0;
  }
  function stripTone(syl) { return nfc(syl).normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC'); }
  /** 붙여 쓴 병음을 음절로 나눕니다. 나눌 수 없으면 [] */
  function splitSyllables(reading) {
    var rest = nfc(reading).replace(/[\s'’\-]/g, ''), out = [], m;
    while (rest) {
      m = SYLLABLE.exec(rest);
      if (!m) return [];
      out.push(m[0]);
      rest = rest.slice(m[0].length);
    }
    return out;
  }
  /** 커리큘럼 레벨 목록에서 성조 문제 재료를 모읍니다: { syl, tone, base, word, at, say } */
  function toneItems(levels) {
    var pins = [], words = [], single = {}, seen = {}, out = [];
    (levels || []).forEach(function (lv) {
      (lv.units || []).forEach(function (u) {
        (u.lessons || []).forEach(function (les) {
          (les.items || []).forEach(function (it) {
            if (it.kind === 'pinyin') { pins.push(nfc(it.text)); return; }
            (it.tokens || []).forEach(function (tk) {
              var w = String(tk.t || tk.s || ''), syl, i;
              if (!/^[\u4e00-\u9fff]+$/.test(w) || !tk.r) return;
              syl = splitSyllables(tk.r);
              if (syl.length !== w.length) return;
              // 一·不 과 3성+3성은 실제 소리의 성조가 바뀌므로 문제로 내지 않습니다
              if (w.length > 1 && /[一不]/.test(w)) return;
              for (i = 1; i < syl.length; i++) if (toneOf(syl[i - 1]) === 3 && toneOf(syl[i]) === 3) return;
              if (w.length === 1 && !single[syl[0]]) single[syl[0]] = w;
              for (i = 0; i < syl.length; i++) if (toneOf(syl[i])) words.push({ syl: syl[i], word: w, at: i });
            });
          });
        });
      });
    });
    function add(syl, word, at, say) {
      if (seen[syl] || !toneOf(syl) || splitSyllables(syl).length !== 1) return;
      seen[syl] = 1;
      out.push({ syl: syl, tone: toneOf(syl), base: stripTone(syl), word: word, at: at, say: say });
    }
    pins.forEach(function (s) { add(s, '', 0, single[s] || s); });
    words.sort(function (a, b) { return a.word.length - b.word.length; });
    words.forEach(function (w) { add(w.syl, w.word, w.at, w.word); });
    return out;
  }
  function qTone(e) {
    if (!e || e.kind !== 'pinyin') return null;
    var syl = nfc(e.t);
    if (!toneOf(syl) || splitSyllables(syl).length !== 1) return null;
    return { type: 10, phase: PHASE.produce, e: e, syl: syl, tone: toneOf(syl), base: stripTone(syl) };
  }

  function pickMatchList(own, pool, rng) {
    var out = [], usedId = {}, usedLab = {}, i;
    own.forEach(function (e) {
      if (out.length >= 4) return;
      var lab = pairLabel(e);
      if (!lab || usedId[e.id] || usedLab[lab]) return;
      usedId[e.id] = 1; usedLab[lab] = 1; out.push(e);
    });
    if (out.length < 3) {
      var cand = shuffle(pool.filter(function (x) { return !usedId[x.id]; }), rng);
      for (i = 0; i < cand.length && out.length < 3; i++) {
        var lab2 = pairLabel(cand[i]);
        if (!lab2 || usedLab[lab2]) continue;
        usedId[cand[i].id] = 1; usedLab[lab2] = 1; out.push(cand[i]);
      }
    }
    return out;
  }

  /**
   * 레슨 큐 만들기
   * spec = { items, pool, lang, kids, rng, aiRole: { e, hint, u } | null }
   *  - items: 이 레슨의 항목(정규화 expr), 모두 같은 유닛
   *  - pool: 같은 레벨의 '현재 유닛 + 이전 유닛' 항목 전체
   *  - aiRole: 마지막 레슨에서만 넘깁니다(없으면 q6 생략)
   */
  function buildLesson(spec) {
    var items = spec.items || [];
    var pool = spec.pool || items;
    var rng = spec.rng || Math.random;
    var ctx = { kids: spec.kids !== false, lang: spec.lang, level: spec.level, rng: rng };
    var q = [], i, e, one;
    if (!items.length) return q;

    // 0) 도입: 카드로 먼저 보여 주기
    items.slice(0, 6).forEach(function (it) { q.push(qIntro(it)); });

    // 1) 인식: 듣기 고르기 (+ 글자 보고 소리)
    for (i = 0; i < items.length; i++) {
      e = items[i];
      if (isGlyphKind(e.kind)) {
        one = qListenGlyph(e, pool, rng, ctx);
        if (one) q.push(one);
        one = qGlyphSound(e, pool, rng);
        if (one) q.push(one);
      } else {
        one = qListenMeaning(e, pool, rng, ctx);
        if (one) q.push(one);
      }
    }

    // 2) 재인식: 짝 맞추기 + 빈칸
    var mlist = pickMatchList(items, pool, rng);
    if (mlist.length >= 2) q.push(qMatch(mlist, rng));
    var blanks = 0;
    for (i = 0; i < items.length && blanks < 2; i++) {
      one = qBlank(items[i], pool, rng, ctx);
      if (one) { q.push(one); blanks++; }
    }

    // 3) 산출: 단어 배열(2토큰 이상만) + 따라 말하기
    var arr = 0;
    for (i = 0; i < items.length && arr < 3; i++) {
      one = qArrange(items[i], pool, rng, ctx);
      if (one) { q.push(one); arr++; }
    }
    // 직접 쓰기: 단어 쓰기 최대 2개, 키즈 가나·알파벳 레슨은 획순 쓰기 1개, 키즈 병음 레슨은 성조 1개
    var order = shuffle(items, rng), writes = 0, kanaDone = null, tone = null;
    var wl = spec.lang || items[0].lang, stroke = wl === 'ja' ? qKana : (wl === 'en' ? qLetter : null);
    if (ctx.kids && stroke) {
      for (i = 0; i < order.length && !kanaDone; i++) if (stroke(order[i])) kanaDone = order[i];
    }
    if (ctx.kids && wl === 'zh') for (i = 0; i < order.length && !tone; i++) tone = qTone(order[i]);
    for (i = 0; i < order.length && writes < 2; i++) {
      if (order[i] === kanaDone) continue;
      one = qWrite(order[i], ctx);
      if (one) { q.push(one); writes++; }
    }
    if (kanaDone) q.push(stroke(kanaDone));
    if (tone) q.push(tone);
    for (i = 0; i < items.length; i++) q.push(qSpeak(items[i]));

    // 4) AI 미니 롤플레이(선택)
    if (spec.aiRole && spec.aiRole.e) q.push(qRole(spec.aiRole.e, spec.aiRole.hint || '', spec.aiRole.u));

    return q;
  }

  /** 점프 테스트: 이전 유닛 풀에서만 문제를 냅니다. */
  function buildJump(spec) {
    var pool = spec.pool || [];
    var rng = spec.rng || Math.random;
    var ctx = { kids: spec.kids !== false, lang: spec.lang };
    var q = [], i, e, one, kinds = ['listen', 'arrange', 'blank', 'listen', 'speak', 'listen', 'arrange', 'blank', 'listen', 'speak'];
    if (!pool.length) return q;
    for (i = 0; i < kinds.length; i++) {
      e = pool[Math.floor(rng() * pool.length)];
      one = null;
      if (kinds[i] === 'listen') one = isGlyphKind(e.kind) ? qListenGlyph(e, pool, rng, ctx) : qListenMeaning(e, pool, rng, ctx);
      else if (kinds[i] === 'arrange') one = qArrange(e, pool, rng, ctx);
      else if (kinds[i] === 'blank') one = qBlank(e, pool, rng, ctx);
      if (!one) one = isGlyphKind(e.kind) ? (qListenGlyph(e, pool, rng, ctx) || qGlyphSound(e, pool, rng) || qSpeak(e)) : (qListenMeaning(e, pool, rng, ctx) || qSpeak(e));
      if (one) q.push(one);
    }
    return q;
  }

  /** 약점 복습: SRS 목록 → 문제 */
  function buildReview(entries, spec) {
    spec = spec || {};
    var rng = spec.rng || Math.random;
    var list = (entries || []).slice().map(function (s) { return exprFromSrs(s, spec.lang || 'ja'); });
    var pool = spec.pool && spec.pool.length ? spec.pool.concat(list) : list;
    var ctx = { kids: spec.kids !== false, lang: spec.lang || 'ja', level: spec.level, rng: rng };
    var q = [], i, e, one, t;
    for (i = 0; i < list.length; i++) {
      e = list[i];
      t = [1, 3, 5][i % 3];
      // 네 번째마다 직접 쓰기 (쓸 수 있는 표현일 때)
      if (i % 4 === 3) { one = qWrite(e, ctx); if (one) { q.push(one); continue; } }
      one = null;
      if (t === 1) one = isGlyphKind(e.kind) ? qListenGlyph(e, pool, rng, ctx) : qListenMeaning(e, pool, rng, ctx);
      else if (t === 3) one = qBlank(e, pool, rng, ctx);
      if (!one) one = qSpeak(e);
      q.push(one);
    }
    return q;
  }

  /** 문제가 화면에 표시되는 순간 호출, 짝 맞추기 타이머는 이때부터 셉니다. */
  function onQuestionShown(q, nowMs) {
    if (!q) return q;
    q.shownAt = nowMs;
    if (q.type === 4) q.t0 = nowMs;
    return q;
  }

  return {
    PUNCT: PUNCT,
    PHASE: PHASE,
    isPunct: isPunct,
    isGlyphKind: isGlyphKind,
    nonPunct: nonPunct,
    shuffle: shuffle,
    normalizeItem: normalizeItem,
    exprFromSrs: exprFromSrs,
    soundLabel: soundLabel,
    pairLabel: pairLabel,
    pickGlyphOptions: pickGlyphOptions,
    pickMeaningOptions: pickMeaningOptions,
    pickSoundOptions: pickSoundOptions,
    tokenDistractors: tokenDistractors,
    qIntro: qIntro,
    qListenMeaning: qListenMeaning,
    qListenGlyph: qListenGlyph,
    qGlyphSound: qGlyphSound,
    qArrange: qArrange,
    qBlank: qBlank,
    qMatch: qMatch,
    qSpeak: qSpeak,
    qRole: qRole,
    qWrite: qWrite,
    qKana: qKana,
    qLetter: qLetter,
    qTone: qTone,
    toneOf: toneOf,
    stripTone: stripTone,
    splitSyllables: splitSyllables,
    toneItems: toneItems,
    pickWriteToken: pickWriteToken,
    pickMatchList: pickMatchList,
    buildLesson: buildLesson,
    buildJump: buildJump,
    buildReview: buildReview,
    onQuestionShown: onQuestionShown,
  };
});
