/* 커리큘럼 스키마 검증 — curriculum/*.json 6개 파일
 * 실행: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PUNCT = /^[.,!?;:…。，！？、；：「」]+$/;
const COURSES = ['kids', 'work'];
const LANGS = ['ja', 'zh', 'en'];

function load(course, lang) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'curriculum', `${course}-${lang}.json`), 'utf8'));
}
function allItems(data) {
  const out = [];
  for (const lv of data.levels) for (const u of lv.units) for (const les of u.lessons) for (const it of les.items) out.push({ lv: lv.level, u, les, it });
  return out;
}

test('여섯 커리큘럼 파일이 있고 스키마 버전 2를 씁니다', () => {
  for (const c of COURSES) for (const l of LANGS) {
    const d = load(c, l);
    assert.equal(d.v, 2, `${c}-${l} v`);
    assert.equal(d.course, c, `${c}-${l} course`);
    assert.equal(d.lang, l, `${c}-${l} lang`);
    assert.ok(Array.isArray(d.levels) && d.levels.length >= 1, `${c}-${l} levels`);
  }
});

test('코스별 레벨 수: 키즈 3단계, 직장인 5단계', () => {
  for (const l of LANGS) {
    assert.equal(load('kids', l).levels.length, 3, `kids-${l}`);
    assert.equal(load('work', l).levels.length, 5, `work-${l}`);
    assert.deepEqual(load('kids', l).levels.map((x) => x.level), [1, 2, 3]);
    assert.deepEqual(load('work', l).levels.map((x) => x.level), [1, 2, 3, 4, 5]);
  }
});

test('course → level → unit → lesson → item 구조와 필수 필드', () => {
  for (const c of COURSES) for (const l of LANGS) {
    const d = load(c, l);
    const ids = new Set();
    for (const lv of d.levels) {
      assert.ok(Array.isArray(lv.units) && lv.units.length >= (c === 'kids' ? 3 : 2), `${c}-${l} L${lv.level} units`);
      for (const u of lv.units) {
        assert.ok(u.id && u.title && u.desc, `${c}-${l} unit fields`);
        assert.ok(u.mission && u.mission.title && u.mission.desc && u.mission.topic, `${u.id} mission fields`);
        assert.ok(u.mission.hint && u.mission.hint.t && u.mission.hint.ko, `${u.id} mission hint`);
        assert.ok(Array.isArray(u.lessons) && u.lessons.length >= 1, `${u.id} lessons`);
        for (const les of u.lessons) {
          assert.ok(les.id && les.title, `${u.id} lesson fields`);
          assert.ok(Array.isArray(les.items) && les.items.length >= 2 && les.items.length <= 6, `${les.id} items count`);
          for (const it of les.items) {
            assert.ok(it.id && !ids.has(it.id), `duplicate/empty id ${it.id}`);
            ids.add(it.id);
            assert.ok(it.kind, `${it.id} kind`);
            assert.ok(typeof it.text === 'string' && it.text.length > 0, `${it.id} text`);
            assert.ok(typeof it.ko === 'string' && it.ko.length > 0, `${it.id} ko`);
            assert.ok(Array.isArray(it.tokens) && it.tokens.length >= 1, `${it.id} tokens`);
            for (const tk of it.tokens) {
              assert.ok(tk.t && typeof tk.t === 'string', `${it.id} token surface`);
              if (!PUNCT.test(tk.t)) assert.ok(typeof tk.r === 'string', `${it.id} token reading field`);
            }
          }
        }
      }
    }
  }
});

test('키즈 일본어: 모든 항목에 kana·koRead·romaji 가 비어 있지 않습니다', () => {
  const d = load('kids', 'ja');
  let n = 0;
  for (const { it } of allItems(d)) {
    n++;
    assert.ok(it.kana && it.kana.length > 0, `${it.id} kana`);
    assert.ok(it.koRead && it.koRead.length > 0, `${it.id} koRead`);
    assert.ok(it.romaji && it.romaji.length > 0, `${it.id} romaji`);
    assert.ok(/[ぁ-んァ-ヶー]/.test(it.kana), `${it.id} kana must be kana`);
    assert.ok(/[가-힣]/.test(it.koRead), `${it.id} koRead must be hangul: ${it.koRead}`);
    assert.ok(/^[a-z]/i.test(it.romaji.replace(/[^a-z]/gi, '')), `${it.id} romaji latin: ${it.romaji}`);
    for (const tk of it.tokens) {
      if (PUNCT.test(tk.t)) continue;
      assert.ok(tk.r && tk.koRead && tk.romaji, `${it.id} token readings (${tk.t})`);
    }
  }
  assert.ok(n > 120, 'kids-ja item count');
});

test('키즈 일본어 1단계 맨 앞은 히라가나 50음 입문 유닛입니다', () => {
  const d = load('kids', 'ja');
  const u1 = d.levels[0].units[0];
  assert.match(u1.title, /あ행/);
  const firstItems = u1.lessons[0].items;
  assert.ok(firstItems.length >= 4, 'first lesson has kana items');
  for (const it of firstItems) {
    assert.equal(it.kind, 'kana', 'first lesson items are kana');
    assert.ok(/^[ぁ-ん]$/.test(it.text), `single hiragana: ${it.text}`);
    assert.ok(it.romaji && it.koRead && it.kana, 'kana item readings');
  }
  // 1단계 앞쪽에 히라가나 50음 유닛이 연달아 있고, 그 안에 '짧은 단어' 레슨이 있습니다
  const titles = d.levels[0].units.slice(0, 9).map((u) => u.title);
  for (const row of ['あ행', 'か행', 'さ행', 'た행', 'な행', 'は행', 'ま행', 'や행', 'わ행']) {
    assert.ok(titles.some((t) => t.includes(row)), `hiragana row unit: ${row}`);
  }
  assert.ok(d.levels[0].units[0].lessons.some((l) => l.title === '짧은 단어'), 'short word lesson');
  assert.ok(d.levels[0].units[0].lessons[0].items.every((i) => i.kind === 'kana'), 'lesson 1 = kana recognition');
});

test('키즈 중국어: 병음 입문 유닛이 맨 앞, 모든 항목에 병음과 한글 발음', () => {
  const d = load('kids', 'zh');
  const u1 = d.levels[0].units[0];
  assert.match(u1.title, /b p m f/);
  assert.ok(u1.lessons[0].items.every((i) => i.kind === 'pinyin' && i.reading && i.koRead), 'pinyin items first');
  const titles = d.levels[0].units.map((u) => u.title).join(' | ');
  assert.match(titles, /성모/);
  assert.match(titles, /운모/);
  assert.match(titles, /성조/);
  for (const { it } of allItems(d)) {
    assert.ok(it.koRead && /[가-힣]/.test(it.koRead), `${it.id} koRead`);
    assert.ok(it.kind === 'pinyin' ? it.reading : it.tokens.some((t) => t.r || PUNCT.test(t.t)), `${it.id} pinyin/reading`);
  }
});

test('키즈 영어: 알파벳·파닉스 입문 유닛이 맨 앞, 모든 항목에 한글 발음 가이드', () => {
  const d = load('kids', 'en');
  const u1 = d.levels[0].units[0];
  assert.match(u1.title, /알파벳/);
  assert.ok(u1.lessons[0].items.every((i) => i.kind === 'letter' && i.koRead), 'letter items first');
  const titles = d.levels[0].units.map((u) => u.title).join(' | ');
  assert.match(titles, /알파벳/);
  assert.match(titles, /파닉스/);
  for (const { it } of allItems(d)) {
    assert.ok(it.koRead && /[가-힣]/.test(it.koRead), `${it.id} koRead: ${it.koRead}`);
  }
});

test('레벨마다 유닛 구성이 실제로 다릅니다 (레벨 선택이 학습 패스에 반영)', () => {
  for (const c of COURSES) for (const l of LANGS) {
    const d = load(c, l);
    const sigs = d.levels.map((lv) => lv.units.map((u) => u.id).join(','));
    assert.equal(new Set(sigs).size, d.levels.length, `${c}-${l} levels must differ`);
  }
});

test('일본어 조사는 구 단위 토큰으로 묶여 있습니다 (단독 조사 타일 없음)', () => {
  const d = load('kids', 'ja');
  const alone = new Set(['は', 'が', 'を', 'に', 'で', 'と', 'の', 'も', 'へ']);
  for (const { it } of allItems(d)) {
    if (it.kind === 'kana' || it.kind === 'pinyin' || it.kind === 'letter') continue;
    for (let i = 0; i < it.tokens.length; i++) {
      const tk = it.tokens[i];
      if (!alone.has(tk.t)) continue;
      // 앞 토큰이 글자(비문장부호)면 조사가 따로 떨어진 것 → 실패. 문장부호 뒤의 'に'(숫자 둘) 등은 통과
      const prev = it.tokens[i - 1];
      assert.ok(!prev || PUNCT.test(prev.t), `${it.id} has standalone particle token: ${tk.t}`);
    }
  }
  // 예: わたしは / ミナ / です
  const greet = d.levels[0].units.find((u) => u.title === '인사');
  const wa = greet.lessons[0].items.find((it) => it.text.startsWith('わたしは'));
  assert.ok(wa, 'sample sentence exists');
  assert.deepEqual(wa.tokens.map((t) => t.t), ['わたしは', 'ミナ', 'です', '。']);
});
