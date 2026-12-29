/* 쓰기 판정 엔진: 가나 92자 획순 판정 + 글자 비트맵 판정 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const W = require('../js/write-engine.js');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'curriculum', 'kana-strokes.json');
const DATA = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const ALL = DATA.hira.concat(DATA.kata);
const MODES = ['kids', 'work'];

/* 결정적 난수 */
function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** 본보기 획을 손으로 그은 것처럼: 점 간격을 흔들고(속도) 좌표를 ±amp 만큼 흔듭니다 */
function hand(stroke, rand, amp = 0.015) {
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
function share(good, total) { return `${good}/${total} (${(100 * good / total).toFixed(2)}%)`; }
function atLeast(t, label, good, total, min) {
  t.diagnostic(`${label}: ${share(good, total)}`);
  assert.ok(good / total >= min, `${label}: ${share(good, total)}`);
}

test('데이터: 히라가나·가타카나 92자, 획·번호·읽기, 160KB 미만', () => {
  assert.equal(DATA.hira.length, 46);
  assert.equal(DATA.kata.length, 46);
  assert.equal(Object.keys(DATA.chars).length, 92);
  assert.ok(fs.statSync(FILE).size < 160 * 1024);
  for (const ch of ALL) {
    const c = DATA.chars[ch];
    assert.ok(c.r && c.k && c.s.length >= 1 && c.n.length === c.s.length, ch);
    for (const s of c.s) for (const p of s) assert.ok(p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1, ch);
  }
  assert.equal(DATA.chars['あ'].s.length, 3);
  assert.equal(DATA.chars['ふ'].s.length, 4);
  assert.equal(DATA.chars['は'].k, '하');
});

test('빌드 결과가 커밋된 JSON 과 같습니다(오프라인 재현)', () => {
  const { build } = require('../tools/build-kana.cjs');
  assert.deepEqual(build(), DATA);
});

test('resample · strokeLen 은 배열과 {x,y} 를 모두 받습니다', () => {
  const r = W.resample([{ x: 0, y: 0 }, { x: 1, y: 0 }], 5);
  assert.deepEqual(r.map((p) => p[0]), [0, 0.25, 0.5, 0.75, 1]);
  assert.equal(W.strokeLen([[0, 0], [0.3, 0.4]]), 0.5);
});

for (const mode of MODES) {
  test(`획순(${mode}): 순서대로 따라 그으면 92자 모두 완성`, (t) => {
    const rand = rng(11);
    let good = 0, total = 0;
    for (const ch of ALL) {
      const session = W.createKanaSession(DATA.chars[ch], { mode });
      for (const s of DATA.chars[ch].s) {
        const r = session.accept(hand(s, rand));
        total++;
        if (r.ok) good++;
        assert.ok(r.ok, `${ch} 획 ${session.idx + 1}: ${r.reason}`);
      }
      assert.equal(session.idx, session.total);
      assert.equal(session.progress(), 1);
    }
    atLeast(t, '정상 획 통과', good, total, 1);
  });

  test(`획순(${mode}): 거꾸로 그으면 'dir' 로 거절하고 넘어가지 않음`, (t) => {
    const rand = rng(23);
    let good = 0, total = 0;
    for (const ch of ALL) {
      const session = W.createKanaSession(DATA.chars[ch], { mode });
      for (const s of DATA.chars[ch].s) {
        const rev = hand(s, rand).reverse();
        const m = W.matchStroke(rev, s, { mode });
        total++;
        if (!m.ok && m.reason === 'dir') good++;
        const before = session.idx;
        assert.equal(session.accept(rev).ok, false, ch);
        assert.equal(session.idx, before);
        session.accept(s);
      }
    }
    atLeast(t, '역방향 거절(dir)', good, total, 1);
  });

  test(`획순(${mode}): 둘째 획을 먼저 그으면 거절`, (t) => {
    const rand = rng(37);
    let good = 0, total = 0, order = 0;
    for (const ch of ALL) {
      if (DATA.chars[ch].s.length < 2) continue;
      const session = W.createKanaSession(DATA.chars[ch], { mode });
      const r = session.accept(hand(DATA.chars[ch].s[1], rand));
      total++;
      if (!r.ok && session.idx === 0) good++;
      if (r.reason === 'order') { order++; assert.ok(r.wrongOrder >= 1); }
    }
    t.diagnostic(`'order' 로 안내: ${share(order, total)}`);
    atLeast(t, '순서 틀림 거절', good, total, 1);
  });

  test(`획순(${mode}): 아무 직선은 거절, 수직 방향 직선은 전부 거절`, (t) => {
    const rand = rng(41);
    let good = 0, total = 0, perp = 0, perpTotal = 0;
    for (const ch of ALL) {
      const first = DATA.chars[ch].s[0];
      for (let k = 0; k < 40; k++) {
        const line = [[rand(), rand()], [rand(), rand()]];
        total++;
        if (!W.matchStroke(line, first, { mode }).ok) good++;
      }
      for (const s of DATA.chars[ch].s) {
        const a = s[0], b = s[Math.min(4, s.length - 1)];
        const m = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const dx = (b[0] - a[0]) / m, dy = (b[1] - a[1]) / m;
        const len = Math.max(0.2, W.strokeLen(s));
        const lines = [
          [[a[0] + dy * len / 2, a[1] - dx * len / 2], [a[0] - dy * len / 2, a[1] + dx * len / 2]],
          [a, [a[0] - dy * len, a[1] + dx * len]],
          [a, [a[0] + dy * len, a[1] - dx * len]]
        ];
        lines.push(lines[0].slice().reverse());
        /* 4) 의 100% 조건은 첫 획 기준, 나머지 획은 참고 수치 */
        if (s !== first) continue;
        for (const l of lines) { perpTotal++; if (!W.matchStroke(l, s, { mode }).ok) perp++; }
      }
    }
    atLeast(t, '임의 직선 거절', good, total, 0.95);
    atLeast(t, '수직 직선 거절', perp, perpTotal, 1);
  });

  test(`획순(${mode}): 낙서(지그재그)는 거절`, (t) => {
    let good = 0, total = 0;
    for (const ch of ALL) {
      for (const s of DATA.chars[ch].s) {
        const zig = W.resample(s, 14).map((p, i, a) =>
          (i === 0 || i === a.length - 1 ? p : [p[0] + (i % 2 ? 0.12 : -0.12), p[1] + (i % 2 ? -0.12 : 0.12)]));
        total++;
        if (!W.matchStroke(zig, s, { mode }).ok) good++;
      }
    }
    atLeast(t, '지그재그 거절', good, total, 0.95);
  });
}

test('획순: 0.17 어긋난 획은 키즈는 통과, 직장인은 거절', (t) => {
  const rand = rng(53);
  const d = 0.17 / Math.SQRT2;
  let kids = 0, work = 0, total = 0;
  for (const ch of ALL) {
    for (const s of DATA.chars[ch].s) {
      for (const [dx, dy] of [[d, d], [-d, d], [d, -d], [-d, -d]]) {
        const q = hand(s, rand, 0.005).map((p) => [p[0] + dx, p[1] + dy]);
        total++;
        if (W.matchStroke(q, s, { mode: 'kids' }).ok) kids++;
        if (!W.matchStroke(q, s, { mode: 'work' }).ok) work++;
      }
    }
  }
  atLeast(t, '키즈 통과', kids, total, 0.8);
  atLeast(t, '직장인 거절', work, total, 0.8);
});

test('세션: undo · reset · 짧은 획 · 완료 뒤 입력', () => {
  const c = DATA.chars['い'];
  const session = W.createKanaSession(c, { mode: 'work' });
  assert.equal(session.accept([[0.5, 0.5], [0.501, 0.5]]).reason, 'short');
  session.accept(c.s[0]);
  assert.equal(session.undo(), 0);
  c.s.forEach((s) => session.accept(s));
  assert.equal(session.accept(c.s[0]).ok, false);
  assert.equal(session.idx, 2);
  session.reset();
  assert.equal(session.progress(), 0);
});

test('안내 문구', () => {
  assert.equal(W.hintFor('order', 2, false), '② 획을 먼저 써요');
  for (const r of ['order', 'dir', 'start', 'end', 'shape', 'short']) {
    for (const kids of [false, true]) {
      const h = W.hintFor(r, 1, kids);
      assert.ok(h && !h.includes('{n}') && !h.includes('\u2014'), r);
    }
  }
});

/* ---------- 비트맵 ---------- */
const MASKS = {};
for (const ch of ALL) MASKS[ch] = W.glyphMask(ch, { kana: DATA.chars, G: 48 });
const LINE = [[[0.15, 0.5], [0.85, 0.5]]];
const ZIGZAGS = [
  [Array.from({ length: 12 }, (_, i) => [0.1 + i * 0.07, i % 2 ? 0.15 : 0.85])],
  [Array.from({ length: 30 }, (_, i) => [i % 2 ? 0.15 : 0.85, 0.1 + i * 0.027])]
];
/** 손글씨 흉내: 0.85배 + 0.05 이동 + 점 흔들림, off 는 획마다의 어긋남 */
function written(strokes, rand, off = 0) {
  return strokes.map((s) => {
    const ox = (rand() * 2 - 1) * off, oy = (rand() * 2 - 1) * off;
    return hand(s, rand).map((p) => [(p[0] - 0.5) * 0.85 + 0.55 + ox, (p[1] - 0.5) * 0.85 + 0.55 + oy]);
  });
}

for (const mode of MODES) {
  test(`글자(${mode}): 직접 쓴 92자는 통과`, (t) => {
    const rand = rng(61);
    for (const [off, min] of [[0, 0.95], [0.035, 0.95]]) {
      const bad = [];
      for (const ch of ALL) {
        const r = W.scoreGlyph(written(DATA.chars[ch].s, rand, off), MASKS[ch], { mode });
        if (!r.ok) bad.push(ch + ':' + r.reason);
      }
      if (bad.length) t.diagnostic('실패 ' + bad.join(' '));
      atLeast(t, `획 어긋남 ${off}`, ALL.length - bad.length, ALL.length, min);
    }
  });

  test(`글자(${mode}): 빈 칸·가로선·지그재그는 거절`, (t) => {
    let line = 0, zig = 0;
    for (const ch of ALL) {
      assert.equal(W.scoreGlyph([], MASKS[ch], { mode }).reason, 'empty');
      if (!W.scoreGlyph(LINE, MASKS[ch], { mode }).ok) line++;
      for (const z of ZIGZAGS) if (!W.scoreGlyph(z, MASKS[ch], { mode }).ok) zig++;
    }
    atLeast(t, '가로선 거절', line, ALL.length, 0.95);
    atLeast(t, '지그재그 거절', zig, ALL.length * ZIGZAGS.length, 1);
  });

  test(`글자(${mode}): 다른 글자는 거절`, (t) => {
    const named = [['あ', 'い'], ['く', 'ま'], ['し', 'ほ'], ['ア', 'ネ'], ['ノ', 'ム']];
    for (const [a, b] of named) {
      assert.equal(W.scoreGlyph(DATA.chars[a].s, MASKS[b], { mode }).ok, false, a + b);
      assert.equal(W.scoreGlyph(DATA.chars[b].s, MASKS[a], { mode }).ok, false, b + a);
    }
    let good = 0, total = 0;
    for (const a of ALL) for (const b of ALL) {
      if (a === b) continue;
      total++;
      if (!W.scoreGlyph(DATA.chars[a].s, MASKS[b], { mode }).ok) good++;
    }
    /* 전체 조합에는 へ/ヘ, り/リ 처럼 모양이 사실상 같은 쌍도 들어 있습니다 */
    atLeast(t, '전체 8372쌍 거절', good, total, mode === 'work' ? 0.98 : 0.93);
  });

  test(`글자(${mode}): 마지막 획을 빠뜨리면 대부분 거절`, (t) => {
    let good = 0, total = 0;
    for (const ch of ALL) {
      const s = DATA.chars[ch].s;
      if (s.length < 2) continue;
      total++;
      if (!W.scoreGlyph(s.slice(0, -1), MASKS[ch], { mode }).ok) good++;
    }
    atLeast(t, '빠진 획 거절', good, total, mode === 'work' ? 0.95 : 0.85);
  });
}

/* 로마자·한자 골격 */
const circle = Array.from({ length: 25 }, (_, i) => {
  const a = -Math.PI / 2 - (i / 24) * 2 * Math.PI;
  return [0.5 + 0.32 * Math.cos(a), 0.5 + 0.36 * Math.sin(a)];
});
const SHAPES = {
  L: [[[0.3, 0.15], [0.3, 0.85], [0.75, 0.85]]],
  T: [[[0.2, 0.18], [0.8, 0.18]], [[0.5, 0.18], [0.5, 0.85]]],
  O: [circle],
  十: [[[0.15, 0.5], [0.85, 0.5]], [[0.5, 0.12], [0.5, 0.88]]],
  口: [[[0.22, 0.22], [0.22, 0.8]], [[0.22, 0.22], [0.78, 0.22], [0.78, 0.8]], [[0.22, 0.8], [0.78, 0.8]]],
  人: [[[0.52, 0.15], [0.45, 0.45], [0.15, 0.85]], [[0.48, 0.4], [0.65, 0.65], [0.87, 0.85]]]
};

/** 굵은 글꼴처럼 그린 96px 그림을 normalizeWidth 로 마스크화(브라우저 glyphMask 와 같은 경로) */
function fontMask(strokes, width) {
  return W.normalizeWidth(W.rasterize(strokes, 96, width), 96, 48);
}

test('글자: 로마자·한자 골격은 같은 글자만 통과', (t) => {
  const rand = rng(71);
  for (const mode of MODES) {
    for (const width of [5, 9, 13]) {
      for (const a of Object.keys(SHAPES)) {
        const ink = written(SHAPES[a], rand);
        for (const b of Object.keys(SHAPES)) {
          const r = W.scoreGlyph(ink, fontMask(SHAPES[b], width), { mode });
          assert.equal(r.ok, a === b, `${mode} w${width} ${a}→${b} ${JSON.stringify(r)}`);
        }
      }
    }
  }
  t.diagnostic('6자 × 6자 × 굵기 3종 × 2모드 모두 기대대로');
});

test('normalizeWidth: 작은 점(i, j)은 사라지지 않습니다', () => {
  const src = new Uint8Array(96 * 96);
  for (const [x, y] of [[40, 10], [41, 10], [40, 11], [41, 11]]) src[y * 96 + x] = 1;
  assert.ok(W.normalizeWidth(src, 96, 48).some((v) => v));
});

test('cellsFor: 공백·문장 부호는 빼고 대소문자 유지', () => {
  assert.deepEqual(W.cellsFor('コーヒー、ください。', 'ja'), ['コ', 'ー', 'ヒ', 'ー', 'く', 'だ', 'さ', 'い']);
  assert.deepEqual(W.cellsFor("Don't go!", 'en'), ['D', 'o', 'n', 't', 'g', 'o']);
  assert.deepEqual(W.cellsFor('你好！时々?', 'zh'), ['你', '好', '时', '々']);
  assert.deepEqual(W.cellsFor(' . ', 'en'), []);
});

test('judgeWord: 4칸 단어를 100ms 안에 판정하고 틀린 칸을 알려 줍니다', (t) => {
  const word = ['さ', 'く', 'ら', 'ん'];
  const masks = word.map((c) => MASKS[c]);
  const rand = rng(83);
  const inks = word.map((c) => written(DATA.chars[c].s, rand));
  const good = W.judgeWord(inks, masks, { mode: 'work' });
  t.diagnostic(`4칸 판정 ${good.ms.toFixed(1)}ms`);
  assert.ok(good.ok, JSON.stringify(good.cells));
  assert.ok(good.ms < 100);
  const wrong = inks.slice();
  wrong[2] = written(DATA.chars['ホ'].s, rand);
  const bad = W.judgeWord(wrong, masks, { mode: 'work' });
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.cells.map((c) => c.ok), [true, true, false, true]);
  assert.equal(W.judgeWord([], masks, {}).ok, false);
  assert.equal(W.judgeWord([], [], {}).ok, false);
});
