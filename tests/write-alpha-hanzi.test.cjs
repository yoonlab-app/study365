/* 알파벳·한자 획순 판정, 글자 비트맵 판정, 성조 부호 판정 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const W = require('../js/write-engine.js');

const ROOT = path.join(__dirname, '..');
const load = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'curriculum', f), 'utf8'));
const ALPHA = load('alpha-strokes.json');
const HANZI = load('hanzi-strokes.json');
const LETTERS = ALPHA.upper.concat(ALPHA.lower);
const CHARS = Object.assign({}, ALPHA.chars, HANZI.chars);
const MODES = ['kids', 'work'];
const SETS = [['alpha', LETTERS], ['hanzi', HANZI.list]];

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** 본보기 획을 손으로 그은 것처럼: 점 간격을 흔들고 좌표를 ±amp 만큼 흔듭니다 */
function hand(stroke, rand, amp = 0.012) {
  const dense = W.resample(stroke, 200);
  const n = Math.max(4, Math.round(W.strokeLen(stroke) / 0.03));
  const out = [];
  for (let i = 0; i <= n; i++) {
    let t = i / n;
    if (i && i < n) t += (rand() - 0.5) * 0.6 / n;
    const p = dense[Math.round(t * 199)];
    out.push([p[0] + (rand() * 2 - 1) * amp, p[1] + (rand() * 2 - 1) * amp]);
  }
  return out;
}
const share = (good, total) => `${good}/${total} (${(100 * good / total).toFixed(2)}%)`;
function atLeast(t, label, good, total, min) {
  t.diagnostic(`${label}: ${share(good, total)}`);
  assert.ok(total > 0 && good / total >= min, `${label}: ${share(good, total)}`);
}
const isDot = (s) => W.strokeLen(s) < 0.04;
/** 끝이 시작으로 돌아오는 획(o, a·d·g·q 의 동그라미, b·p 의 배) */
const isCircle = (s) => {
  const a = s[0], b = s[s.length - 1];
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05 && W.strokeLen(s) > 0.5;
};
const opt = (mode, script) => ({ mode, script });

/* ---------- 데이터 ---------- */
test('데이터: 알파벳 52자, 획·번호·이름, 좌표 0..1', () => {
  assert.equal(ALPHA.upper.join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  assert.equal(ALPHA.lower.join(''), 'abcdefghijklmnopqrstuvwxyz');
  assert.equal(Object.keys(ALPHA.chars).length, 52);
  for (const ch of LETTERS) {
    const c = ALPHA.chars[ch];
    assert.equal(c.r, ch);
    assert.ok(c.k && c.s.length >= 1 && c.n.length === c.s.length, ch);
    for (const s of c.s) {
      assert.ok(s.length >= 2, ch);
      for (const p of s) assert.ok(p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1, ch);
    }
  }
  assert.equal(ALPHA.chars.A.k, '에이');
  assert.equal(ALPHA.chars.i.s.length, 2);
});

test('데이터: 커리큘럼 한자가 모두 있고 획 수가 원본과 같음, 450KB 미만', (t) => {
  const used = new Set();
  const walk = (o) => {
    if (typeof o === 'string') (o.match(/[\u4e00-\u9fff]/g) || []).forEach((c) => used.add(c));
    else if (o && typeof o === 'object') Object.values(o).forEach(walk);
  };
  walk(load('kids-zh.json'));
  walk(load('work-zh.json'));
  const have = new Set(HANZI.list);
  const missing = [...used].filter((c) => !have.has(c));
  assert.deepEqual(missing.sort(), HANZI.missing.slice().sort());
  assert.deepEqual(missing, [], '데이터에 없는 글자');
  assert.equal(HANZI.list.length, used.size);
  assert.equal(Object.keys(HANZI.chars).length, used.size);
  let strokes = 0;
  for (const ch of HANZI.list) {
    const c = HANZI.chars[ch];
    const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'source', 'hanzi-writer-data', ch + '.json'), 'utf8'));
    assert.equal(c.s.length, src.medians.length, ch);
    assert.equal(c.n.length, c.s.length, ch);
    assert.ok(c.r && (c.src === 'kids' || c.src === 'work') && c.lv >= 1, ch);
    strokes += c.s.length;
    for (const s of c.s) {
      assert.ok(s.length >= 2, ch);
      for (const p of s) assert.ok(p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1, ch);
    }
  }
  t.diagnostic(`${used.size}자, ${strokes}획`);
  assert.equal(HANZI.chars['十'].s.length, 2);
  assert.equal(HANZI.chars['我'].s.length, 7);
  assert.equal(HANZI.chars['谢'].r, 'xiè');
  assert.ok(fs.statSync(path.join(ROOT, 'curriculum', 'hanzi-strokes.json')).size < 450 * 1024);
  assert.ok(fs.existsSync(path.join(ROOT, 'curriculum', 'ARPHIC-LICENSE.txt')));
});

test('빌드 결과가 커밋된 JSON 과 같습니다(오프라인 재현)', () => {
  assert.deepEqual(require('../tools/build-alpha.cjs').build(), ALPHA);
  assert.deepEqual(require('../tools/build-hanzi.cjs').build(), HANZI);
});

/* ---------- 획순 ---------- */
for (const [script, set] of SETS) for (const mode of MODES) {
  const o = opt(mode, script);

  test(`획순(${script}/${mode}): 순서대로 따라 그으면 모두 완성`, (t) => {
    const rand = rng(11);
    let total = 0;
    const bad = [];
    for (const ch of set) {
      const session = W.createStrokeSession(CHARS[ch], o);
      for (const s of CHARS[ch].s) {
        const r = session.accept(hand(s, rand));
        total++;
        if (!r.ok) { bad.push(`${ch}#${session.idx + 1}:${r.reason}`); session.accept(s); }
      }
      assert.equal(session.idx, session.total, ch);
    }
    if (bad.length) t.diagnostic('실패 ' + bad.join(' '));
    atLeast(t, '정상 획 통과', total - bad.length, total, 1);
  });

  test(`획순(${script}/${mode}): 거꾸로 그으면 거절`, (t) => {
    const rand = rng(23);
    let good = 0, total = 0, dir = 0, loops = 0;
    for (const ch of set) {
      const session = W.createStrokeSession(CHARS[ch], o);
      for (const s of CHARS[ch].s) {
        /* 점(i, j)은 방향이 없습니다 */
        if (!isDot(s)) {
          const r = session.accept(hand(s, rand).reverse());
          const m = W.matchStroke(hand(s, rand).reverse(), s, o);
          total++;
          if (!r.ok && !m.ok) good++;
          if (isCircle(s)) { loops++; assert.equal(m.reason, 'turn', ch); }
          /* U 처럼 좌우가 같은 획은 거꾸로 그으면 '시작 위치' 로 안내해도 맞습니다 */
          if (['dir', 'turn', 'start'].includes(m.reason)) dir++;
        }
        session.accept(s);
      }
    }
    t.diagnostic(`동그라미 ${loops}개`);
    atLeast(t, '역방향 거절', good, total, 1);
    atLeast(t, "이유가 'dir'/'turn'/'start'", dir, total, 0.999);
  });

  test(`획순(${script}/${mode}): 둘째 획을 먼저 그으면 거절`, (t) => {
    const rand = rng(37);
    let good = 0, total = 0, order = 0;
    const bad = [];
    for (const ch of set) {
      if (CHARS[ch].s.length < 2) continue;
      const session = W.createStrokeSession(CHARS[ch], o);
      const r = session.accept(hand(CHARS[ch].s[1], rand));
      total++;
      if (!r.ok && session.idx === 0) good++; else bad.push(ch);
      if (r.reason === 'order') order++;
    }
    t.diagnostic(`'order' 로 안내: ${share(order, total)}`);
    if (bad.length) t.diagnostic('통과해 버림 ' + bad.join(' '));
    atLeast(t, '순서 틀림 거절', good, total, 1);
  });

  test(`획순(${script}/${mode}): 아무 직선은 95% 이상 거절`, (t) => {
    const rand = rng(41);
    let good = 0, total = 0;
    for (const ch of set) {
      for (let k = 0; k < 40; k++) {
        const line = [[rand(), rand()], [rand(), rand()]];
        total++;
        if (!W.createStrokeSession(CHARS[ch], o).accept(line).ok) good++;
      }
    }
    atLeast(t, '임의 직선 거절', good, total, 0.95);
  });
}

test('동그라미: 시작점이 같아도 반대로 돌면 turn, 안내는 도는 방향에 맞게', () => {
  for (const mode of MODES) {
    for (const ch of ['O', 'o', 'a', 'd', 'g', 'q']) {
      const s = ALPHA.chars[ch].s[0];
      const m = W.matchStroke(s.slice().reverse(), s, opt(mode, 'alpha'));
      assert.equal(m.reason, 'turn', ch);
      assert.equal(m.turn, 'ccw', ch);
    }
    for (const ch of ['C', 'c', 'e']) {
      const s = ALPHA.chars[ch].s[0];
      assert.match(W.matchStroke(s.slice().reverse(), s, opt(mode, 'alpha')).reason, /turn|dir/, ch);
    }
    for (const ch of ['b', 'p']) {
      const s = ALPHA.chars[ch].s[1];
      const m = W.matchStroke(s.slice().reverse(), s, opt(mode, 'alpha'));
      assert.equal(m.turn, 'cw', ch);
    }
  }
  assert.match(W.hintFor('turn', 1, false), /시계 반대 방향/);
  assert.match(W.hintFor('turn', 1, true, 'cw'), /시계 방향으로 그려요/);
});

test('점: i, j 의 점은 톡 찍어도 통과, 긴 선은 거절', () => {
  for (const ch of ['i', 'j']) for (const mode of MODES) {
    const c = ALPHA.chars[ch];
    const session = W.createStrokeSession(c, opt(mode, 'alpha'));
    const p = c.s[1][0];
    assert.equal(session.accept([p]).reason, 'order', ch);
    assert.ok(session.accept(c.s[0]).ok);
    assert.equal(session.accept([[p[0] - 0.2, p[1]], [p[0] + 0.2, p[1]]]).ok, false);
    assert.equal(session.accept([[0.8, 0.8]]).ok, false);
    assert.ok(session.accept([p]).ok, ch);
  }
});

/* ---------- 글자 비트맵 ---------- */
const MASKS = {};
for (const ch of LETTERS.concat(HANZI.list)) MASKS[ch] = W.glyphMask(ch, { strokes: CHARS, G: 48 });
/** 손글씨 흉내: 0.85배 + 0.05 이동 + 점 흔들림 */
function written(ch, rand, off = 0, aspect = 1) {
  return CHARS[ch].s.map((s) => {
    const ox = (rand() * 2 - 1) * off, oy = (rand() * 2 - 1) * off;
    return hand(s, rand).map((p) => [(p[0] - 0.5) * 0.85 * aspect + 0.55 + ox, (p[1] - 0.5) * 0.85 + 0.55 + oy]);
  });
}
const rejected = (a, b, mode, rand) => !W.scoreGlyph(written(a, rand), MASKS[b], { mode }).ok;

/* [획마다 어긋남, 가로 비율, 통과해야 하는 비율] */
/* 마지막 조건(획마다 0.035 어긋나고 가로가 15% 좁음)은 빽빽한 한자에 가혹해 90% 로 봅니다 */
const HANDS = [[0, 1, 0.99], [0.02, 0.9, 0.99], [0.035, 1, 0.95], [0.035, 0.85, 0.9]];
for (const [script, set] of SETS) for (const mode of MODES) {
  test(`글자(${script}/${mode}): 직접 쓴 글자는 통과`, (t) => {
    for (const [off, aspect, min] of HANDS) {
      const rand = rng(61);
      const bad = [];
      for (const ch of set) {
        const r = W.scoreGlyph(written(ch, rand, off, aspect), MASKS[ch], { mode });
        if (!r.ok) bad.push(ch + ':' + r.reason);
      }
      if (bad.length) t.diagnostic('실패 ' + bad.join(' '));
      atLeast(t, `어긋남 ${off} 가로 ${aspect}`, set.length - bad.length, set.length, min);
    }
  });

  test(`글자(${script}/${mode}): 마지막 획을 빠뜨리거나 선을 더 그으면 거절`, (t) => {
    const rand = rng(63);
    let miss = 0, missTotal = 0, extra = 0;
    const kept = [];
    for (const ch of set) {
      const ink = written(ch, rand);
      if (ink.length > 1) {
        missTotal++;
        if (!W.scoreGlyph(ink.slice(0, -1), MASKS[ch], { mode }).ok) miss++; else kept.push(ch);
      }
      /* 글자를 가로지르는 비스듬한 선 */
      if (!W.scoreGlyph(ink.concat([[[0.2, 0.25], [0.85, 0.7]]]), MASKS[ch], { mode }).ok) extra++;
    }
    if (kept.length) t.diagnostic('획을 빼도 통과 ' + kept.join(' '));
    /* u 의 둘째 세로획처럼 빼도 모양이 그대로인 획이 있습니다 */
    atLeast(t, '빠진 획 거절', miss, missTotal, script === 'alpha' ? 0.9 : 0.95);
    /* 빽빽한 한자에서는 덧그은 선이 원래 획에 묻히는 경우가 있어 90% 로 봅니다 */
    atLeast(t, '덧그은 선 거절', extra, set.length, script === 'alpha' ? 0.95 : mode === 'work' ? 0.9 : 0.8);
  });
}

/* 크기를 맞춰 채점하므로 o/O 처럼 크기만 다른 대소문자는 한 칸에서 가릴 수 없어 여기 넣지 않습니다 */
const LETTER_PAIRS = [['A', 'O'], ['l', 'o'], ['M', 'I'], ['x', 'o'], ['A', 'H'], ['B', 'D'], ['E', 'F'], ['T', 'L'],
  ['a', 'x'], ['b', 'd'], ['p', 'q'], ['m', 'n'], ['n', 'u'], ['h', 'n'], ['i', 'l'], ['k', 'y'], ['g', 'o'], ['r', 'v'],
  ['s', 'z'], ['e', 'c'], ['O', 'X'], ['C', 'S'], ['V', 'U'], ['N', 'Z'], ['G', 'T'], ['w', 't'],
  ['a', 'o'], ['d', 'o'], ['c', 'o'], ['b', 'o'], ['u', 'v'], ['P', 'F'], ['R', 'P'], ['Q', 'O']];
const HANZI_PAIRS = [['一', '十'], ['人', '口'], ['大', '小'], ['我', '你'], ['二', '三'], ['日', '目'], ['上', '下'], ['天', '大']]
  .filter((p) => HANZI.chars[p[0]] && HANZI.chars[p[1]]);

function pairTest(label, pairs, min) {
  test(`글자: ${label} 은 직장인 모드에서 거절`, (t) => {
    const rand = rng(67);
    const passed = [];
    let total = 0, kids = 0;
    for (const [a, b] of pairs) for (const [x, y] of [[a, b], [b, a]]) {
      total++;
      if (!rejected(x, y, 'work', rand)) passed.push(x + '→' + y);
      if (rejected(x, y, 'kids', rand)) kids++;
    }
    t.diagnostic(`키즈 거절: ${share(kids, total)}`);
    if (passed.length) t.diagnostic('통과해 버림 ' + passed.join(' '));
    atLeast(t, '직장인 거절', total - passed.length, total, min);
  });
}
pairTest('다른 알파벳', LETTER_PAIRS, 0.95);
pairTest('다른 한자', HANZI_PAIRS, 0.95);

test('글자: 획 수가 4 이상 다른 임의의 한자는 거절', (t) => {
  const rand = rng(73);
  for (const mode of MODES) {
    let good = 0, total = 0;
    for (const a of HANZI.list) {
      const others = HANZI.list.filter((b) => Math.abs(CHARS[a].s.length - CHARS[b].s.length) >= 4);
      for (let k = 0; k < 3 && others.length; k++) {
        total++;
        if (rejected(a, others[Math.floor(rand() * others.length)], mode, rand)) good++;
      }
    }
    atLeast(t, `${mode} 거절`, good, total, mode === 'work' ? 0.95 : 0.9);
  }
});

test('글자: 빈 칸·가로선·지그재그는 거절', (t) => {
  const line = [[[0.15, 0.5], [0.85, 0.5]]];
  const zig = [Array.from({ length: 30 }, (_, i) => [i % 2 ? 0.15 : 0.85, 0.1 + i * 0.027])];
  for (const mode of MODES) {
    let l = 0, z = 0, total = 0;
    for (const ch of LETTERS.concat(HANZI.list)) {
      if (ch === '一') continue;      // 가로선이 곧 정답
      total++;
      assert.equal(W.scoreGlyph([], MASKS[ch], { mode }).reason, 'empty');
      if (!W.scoreGlyph(line, MASKS[ch], { mode }).ok) l++;
      if (!W.scoreGlyph(zig, MASKS[ch], { mode }).ok) z++;
    }
    atLeast(t, `${mode} 가로선 거절`, l, total, 0.99);
    atLeast(t, `${mode} 지그재그 거절`, z, total, 0.99);
  }
});

/* ---------- 성조 ---------- */
function mark(tone, rand) {
  /* 위치와 크기를 바꾸고 흔듭니다 */
  const k = 0.45 + rand() * 0.5, ox = 0.1 + rand() * 0.8 * (1 - k), oy = 0.1 + rand() * 0.8 * (1 - k);
  return hand(W.TONES[tone], rand).map((p) => [ox + p[0] * k, oy + p[1] * k]);
}

test('성조: 본보기 모양은 자기 성조만 통과', (t) => {
  const rand = rng(91);
  for (const mode of MODES) {
    let good = 0, total = 0;
    for (let n = 0; n < 500; n++) for (const tone of [1, 2, 3, 4]) {
      const s = mark(tone, rand);
      for (const ask of [1, 2, 3, 4]) {
        const r = W.judgeTone(s, ask, { mode });
        total++;
        if (r.ok === (ask === tone) && r.best === tone) good++;
      }
    }
    atLeast(t, `${mode} 성조 판정`, good, total, 1);
  }
});

test('성조: 임의의 선 · 반대 방향 · 3성 자리에 내리긋기', (t) => {
  const rand = rng(97);
  for (const mode of MODES) {
    const pass = [0, 0, 0, 0, 0];
    const N = 4000;
    for (let n = 0; n < N; n++) {
      const line = [[rand(), rand()], [rand(), rand()]];
      for (const ask of [1, 2, 3, 4]) if (W.judgeTone(line, ask, { mode }).ok) pass[ask]++;
      /* 네 성조 중 하나로만 인정됩니다 */
      assert.ok([1, 2, 3, 4].filter((a) => W.judgeTone(line, a, { mode }).ok).length <= 1);
    }
    t.diagnostic(`${mode} 임의 직선이 통과하는 비율 1성 ${share(pass[1], N)} · 2성 ${share(pass[2], N)} · 3성 ${share(pass[3], N)} · 4성 ${share(pass[4], N)}`);
    assert.equal(pass[3], 0);
    /* 직선 하나가 1·2·4성 모양인 것은 정답과 같으므로 각도 범위만큼은 통과합니다 */
    assert.ok(pass[1] / N < 0.13 && pass[2] / N < 0.17 && pass[4] / N < 0.17);
    for (const tone of [1, 2, 3, 4]) {
      const r = W.judgeTone(W.TONES[tone].slice().reverse(), tone, { mode });
      assert.equal(r.ok, false, `${tone}성 반대`);
    }
    assert.equal(W.judgeTone([[0.2, 0.2], [0.8, 0.8]], 3, { mode }).ok, false);
    assert.equal(W.judgeTone([[0.2, 0.8], [0.8, 0.2]], 3, { mode }).ok, false);
    assert.equal(W.judgeTone([[0.5, 0.2], [0.5, 0.8]], 4, { mode }).ok, false);
    assert.equal(W.judgeTone([[0.5, 0.5], [0.52, 0.5]], 1, { mode }).reason, 'short');
    assert.equal(W.judgeTone([], 1, { mode }).ok, false);
    /* 둥근 3성(U 모양)도 인정, 지그재그는 거절 */
    assert.ok(W.judgeTone([[0.2, 0.35], [0.3, 0.6], [0.42, 0.7], [0.55, 0.6], [0.8, 0.3]], 3, { mode }).ok);
    const zig = [[0.1, 0.5], [0.3, 0.2], [0.45, 0.8], [0.6, 0.2], [0.75, 0.8], [0.9, 0.5]];
    for (const a of [1, 2, 3, 4]) assert.equal(W.judgeTone(zig, a, { mode }).ok, false, `지그재그 ${a}`);
  }
});

/* ---------- 성능 ---------- */
test('judgeWord: 한자 4칸을 100ms 안에 판정하고 틀린 칸을 알려 줍니다', (t) => {
  const word = HANZI.list.slice().sort((a, b) => CHARS[b].s.length - CHARS[a].s.length).slice(0, 4);
  const rand = rng(83);
  const inks = word.map((c) => written(c, rand));
  const masks = word.map((c) => MASKS[c]);
  const good = W.judgeWord(inks, masks, { mode: 'work' });
  t.diagnostic(`${word.join('')} 판정 ${good.ms.toFixed(1)}ms`);
  assert.ok(good.ok, JSON.stringify(good.cells));
  assert.ok(good.ms < 100);
  const wrong = inks.slice();
  wrong[2] = written('人', rand);
  assert.deepEqual(W.judgeWord(wrong, masks, { mode: 'work' }).cells.map((c) => c.ok), [true, true, false, true]);
});
