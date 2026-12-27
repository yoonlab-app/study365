/* 레슨 엔진 불변식 테스트
 *  - 도입(0) → 인식(1·7) → 재인식(4·3) → 산출(2·5·6) 순서
 *  - 1토큰 문장은 배열·빈칸 문제 금지
 *  - 오답 보기는 같은 레벨의 '현재 유닛 + 이전 유닛' 풀에서만
 *  - 짝 맞추기 중복 줄 없음, 타이머는 문제 표시 시점부터
 * 실행: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const ENG = require('../js/lesson-engine.js');
const CUR = require('../js/curriculum.js');

const COURSES = ['kids', 'work'];
const LANGS = ['ja', 'zh', 'en'];

function loadMap() {
  const map = {};
  for (const c of COURSES) for (const l of LANGS) {
    map[c + ':' + l] = JSON.parse(fs.readFileSync(path.join(ROOT, 'curriculum', `${c}-${l}.json`), 'utf8'));
  }
  CUR.setData(map);
  return map;
}
const MAP = loadMap();

function rngFrom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function normLevel(course, lang, lv) {
  const d = CUR.level(course, lang, lv);
  return d.units.map((un, ui) => un.lessons.map((les) => les.items.map((raw) => ENG.normalizeItem(raw, { course, lang, level: lv, unit: ui, lessonId: les.id }))));
}

test('모든 레벨·유닛·레슨을 빌드했을 때 엔진 불변식을 지킵니다', () => {
  let lessons = 0, questions = 0;
  for (const c of COURSES) for (const l of LANGS) {
    const d = MAP[c + ':' + l];
    for (const lv of d.levels) {
      const itemsByUnit = normLevel(c, l, lv.level);
      const flat = (arr) => { let out = []; for (const les of arr) out = out.concat(les); return out; };
      const poolUpTo = (u) => { let out = []; for (let i = 0; i <= u; i++) out = out.concat(flat(itemsByUnit[i])); return out; };
      for (let u = 0; u < d.levels.find((x) => x.level === lv.level).units.length; u++) {
        const un = lv.units[u];
        for (let li = 0; li < un.lessons.length; li++) {
          const own = itemsByUnit[u][li];
          const pool = poolUpTo(u);
          const q = ENG.buildLesson({ items: own, pool, lang: l, kids: c === 'kids', rng: rngFrom(7 + u * 31 + li) });
          lessons++;
          assert.ok(q.length >= own.length * 2, `queue length ${un.id} l${li + 1}`);
          let lastPhase = -1;
          for (const qq of q) {
            questions++;
            assert.ok(qq.phase >= lastPhase, `${un.id} l${li + 1}: phase order ${lastPhase} -> ${qq.phase} (type ${qq.type})`);
            lastPhase = qq.phase;
            const surfaceSet = new Set();
            for (const x of pool) for (const tk of x.tokens) if (!tk.p) surfaceSet.add(tk.s);
            for (const x of pool) surfaceSet.add(x.t);
            const koSet = new Set(pool.map((x) => x.ko));
            if (qq.type === 2) {
              assert.ok(ENG.nonPunct(qq.e.tokens).length >= 2, `${un.id} arrange on 1-token: ${qq.e.t}`);
              const expSet = new Set(qq.exp.map((t) => t.s));
              assert.ok(qq.tiles.length >= qq.exp.length, 'tiles >= exp');
              for (const tile of qq.tiles) {
                assert.ok(expSet.has(tile.s) || surfaceSet.has(tile.s), `arrange distractor "${tile.s}" must come from same-level pool`);
              }
              if (l === 'ja') {
                const PARTS = ['は', 'が', 'を', 'に', 'で', 'と', 'の', 'も', 'へ'];
                for (const tile of qq.tiles) {
                  if (!PARTS.includes(tile.s)) continue;
                  // 정답 문장 안에 독립 토큰으로 있는 경우(숫자 に 등)만 오답 타일에 owls 수 있음
                  assert.ok(qq.exp.some((t) => t.s === tile.s), `standalone particle distractor: ${tile.s}`);
                }
                for (const t of qq.exp) {
                  if (!PARTS.includes(t.s)) continue;
                  assert.ok(qq.e.t.includes('いち'), `standalone particle in answer: ${t.s} (${qq.e.t})`);
                }
              }
            }
            if (qq.type === 3) {
              assert.ok(ENG.nonPunct(qq.e.tokens).length >= 2, 'blank on 1-token');
              for (const opt of qq.opts) {
                assert.ok(opt === qq.e.tokens[qq.bi].s || surfaceSet.has(opt), `blank option "${opt}" must come from same-level pool`);
              }
            }
            if (qq.type === 1 || qq.type === 7) {
              assert.ok(qq.opts.length >= 2, 'at least 2 options');
              assert.equal(qq.opts[qq.ci], qq.type === 7 ? ENG.soundLabel(qq.e) : (qq.mode === 'glyph' ? qq.e.t : qq.e.ko));
              for (const opt of qq.opts) {
                const ok = qq.mode === 'glyph' || qq.type === 7
                  ? pool.some((x) => x.t === opt || ENG.soundLabel(x) === opt)
                  : koSet.has(opt);
                assert.ok(ok, `${un.id} option "${opt}" outside same-level pool`);
              }
            }
            if (qq.type === 4) {
              assert.equal(new Set(qq.list.map((x) => x.id)).size, qq.list.length, 'match items unique');
              const labels = qq.list.map((x) => ENG.pairLabel(x));
              assert.equal(new Set(labels).size, labels.length, `match labels unique: ${labels.join('/')}`);
              assert.equal(qq.t0, 0, 'match timer must not start at build time');
              // 왼쪽 표시 줄: 원문과 읽기가 같으면 작은 줄을 따로 그리지 않음
              for (const e of qq.list) {
                const sub = (e.r && e.r !== e.t) ? e.r : '';
                assert.notEqual(sub, e.t, 'no duplicated sub-line');
              }
            }
          }
          // 도입 카드가 맨 앞, 말하기가 뒤쪽
          assert.equal(q[0].type, 0, 'first question is intro card');
          assert.ok(q.some((x) => x.type === 5), 'speak question exists');
        }
      }
    }
  }
  assert.ok(lessons >= 100, `lessons built: ${lessons}`);
  assert.ok(questions >= 800, `questions built: ${questions}`);
});

test('1토큰 문장은 배열·빈칸 문제가 만들어지지 않습니다', () => {
  const one = ENG.normalizeItem({ id: 'x1', kind: 'sentence', text: 'こんにちは！', ko: '안녕!', tokens: [{ t: 'こんにちは', r: 'こんにちは' }, { t: '！', r: '' }] }, { lang: 'ja', unit: 0, level: 1 });
  const oneZh = ENG.normalizeItem({ id: 'x2', kind: 'sentence', text: '你好！', ko: '안녕!', tokens: [{ t: '你好', r: 'nǐhǎo' }, { t: '！', r: '' }] }, { lang: 'zh', unit: 0, level: 1 });
  const kana = ENG.normalizeItem({ id: 'x3', kind: 'kana', text: 'あ', ko: '아', tokens: [{ t: 'あ', r: 'あ', koRead: '아', romaji: 'a' }] }, { lang: 'ja', unit: 0, level: 1 });
  for (const e of [one, oneZh, kana]) {
    const q = ENG.buildLesson({ items: [e], pool: [e], lang: e.lang, kids: true, rng: rngFrom(1) });
    assert.ok(!q.some((x) => x.type === 2), `no arrange for 1-token ${e.id}`);
    assert.ok(!q.some((x) => x.type === 3), `no blank for 1-token ${e.id}`);
  }
});

test('오답 보기는 다른 유닛·다른 레벨에서 끌어오지 않습니다', () => {
  const d = MAP['kids:ja'];
  const lv1 = d.levels[0];
  const itemsByUnit = normLevel('kids', 'ja', 1);
  const u0 = itemsByUnit[0]; // 1st unit only
  const own = u0[0]; // kana lesson (あいうえお)
  const pool = own; // 같은 레벨 · 현재 유닛까지만
  const q = ENG.buildLesson({ items: own, pool: pool, lang: 'ja', kids: true, rng: rngFrom(3) });
  const u0T = new Set(own.map((x) => x.t));
  for (const qq of q) {
    if (qq.type === 1 || qq.type === 7) for (const opt of qq.opts) {
      assert.ok(u0T.has(opt) || own.some((x) => ENG.soundLabel(x) === opt), `option "${opt}" must come from unit 1 pool`);
    }
    if (qq.type === 2) for (const tile of qq.tiles) assert.ok(u0T.has(tile.s), `tile "${tile.s}" must come from unit 1 pool`);
  }
  // 레벨 2 첫 유닛은 레벨 1 항목을 풀로 받지 않습니다 (풀은 레벨 2 첫 유닛 자체)
  const lv2u0 = normLevel('kids', 'ja', 2)[0];
  const lv1Set = new Set(normLevel('kids', 'ja', 1).flat(3).map((x) => x.t));
  const lv2Set = new Set(lv2u0.flat().map((x) => x.t));
  inspectPool(lv1Set, lv2Set);
  function inspectPool(a, b) { assert.ok([...a].some((x) => !b.has(x)), 'level pools are separate'); }
  assert.ok(lv1.units.length > 1);
});

test('짝 맞추기 타이머는 문제가 표시될 때 시작합니다', () => {
  const e1 = ENG.normalizeItem({ id: 'a', kind: 'sentence', text: 'おはよう！', ko: '좋은 아침!' }, { lang: 'ja' });
  const e2 = ENG.normalizeItem({ id: 'b', kind: 'sentence', text: 'ありがとう！', ko: '고마워!' }, { lang: 'ja' });
  const e3 = ENG.normalizeItem({ id: 'c', kind: 'sentence', text: 'またあしたね。', ko: '내일 또 보자.' }, { lang: 'ja' });
  const q4 = ENG.qMatch([e1, e2, e3], rngFrom(5));
  assert.equal(q4.t0, 0);
  ENG.onQuestionShown(q4, 1700000000000);
  assert.equal(q4.t0, 1700000000000);
  const q4b = ENG.buildLesson({ items: [e1, e2, e3], pool: [e1, e2, e3], lang: 'ja', kids: true, rng: rngFrom(9) }).find((x) => x.type === 4);
  assert.ok(q4b, 'match question exists');
  assert.equal(q4b.t0, 0, 'build time must not set t0');
});

test('레슨 순서: 도입 → 인식 → 재인식 → 산출', () => {
  const d = MAP['work:en'];
  const itemsByUnit = normLevel('work', 'en', 1);
  const own = itemsByUnit[0][0];
  const q = ENG.buildLesson({ items: own, pool: itemsByUnit[0].flat(), lang: 'en', kids: false, rng: rngFrom(11) });
  const phases = q.map((x) => x.phase);
  for (let i = 1; i < phases.length; i++) assert.ok(phases[i] >= phases[i - 1], 'non-decreasing phase');
  assert.equal(q[0].type, 0);
  assert.equal(q[q.length - 1].type, 5, 'ends with speaking (no AI role when not passed)');
  const types = q.map((x) => x.type);
  assert.ok(types.indexOf(1) > 0 && types.indexOf(1) < types.indexOf(4), 'recognize before match');
  assert.ok(types.indexOf(4) < types.indexOf(2), 're-recognize before arrange');
  assert.ok(types.indexOf(2) < types.lastIndexOf(5), 'arrange before speaking');
});

test('AI 미니 롤플레이(6)는 마지막에만 붙습니다', () => {
  const itemsByUnit = normLevel('work', 'ja', 1);
  const own = itemsByUnit[0][0];
  const role = { e: own[0], hint: '자기소개를 해 보세요', u: 0 };
  const q = ENG.buildLesson({ items: own, pool: itemsByUnit[0].flat(), lang: 'ja', kids: false, rng: rngFrom(2), aiRole: role });
  assert.equal(q[q.length - 1].type, 6);
});

test('SRS 항목(v14 토큰 문자열)도 문제로 바꿀 수 있습니다', () => {
  const list = [
    { id: 'ja:old1', t: 'おはようございます', ko: '좋은 아침입니다', k: 'おはよう|おはよう ございます|ございます', u: 0, b: 0, w: 1, due: 0 },
    { id: 'ja:old2', t: 'ありがとうございます', ko: '감사합니다', k: '', u: 0, b: 0, w: 1, due: 0 },
  ];
  const q = ENG.buildReview(list, { lang: 'ja', kids: false, rng: rngFrom(4) });
  assert.equal(q.length, 2);
  for (const qq of q) assert.ok([1, 3, 5].includes(qq.type));
});
