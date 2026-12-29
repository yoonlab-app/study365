/* 쓰기 연습 화면·연결 정적 검사와 레슨 엔진의 쓰기 문제
 * 실행: node --test tests/  (브라우저 검사는 node tests/e2e/write.e2e.cjs) */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const ENG = require('../js/lesson-engine.js');
require('../js/write-engine.js');

const DASH = String.fromCharCode(0x2014);
const item = (raw, lang) => ENG.normalizeItem(raw, { lang, level: 1 });

test('쓰기 탭·스크립트·사이드바가 연결되어 있습니다', () => {
  const html = read('index.html');
  for (const id of ['view-write', 'wrHome', 'nav-write', 'tabbtn-write']) assert.ok(html.includes(`id="${id}"`), id);
  const core = read('js/app-core.js');
  assert.match(core, /NAV_IDS = \{[^}]*write: "nav-write"/);
  assert.match(core, /TABBAR_IDS = \{[^}]*write: "tabbtn-write"/);
  assert.match(core, /APP_VERSION = "v15\.2\.\d+"/);
  assert.match(core, /version: "v15\.2\.0"/);
});

test('캔버스에만 touch-action: none 이 걸리고 새 저장 키는 s365_ 로 시작합니다', () => {
  const css = read('css/app.css');
  const block = css.slice(css.indexOf('/* v15.1 쓰기 연습 */'));
  const rules = [...block.matchAll(/([^{}]+)\{[^{}]*touch-action:\s*none[^{}]*\}/g)].map((m) => m[1].trim().split('\n').pop().trim());
  assert.deepEqual(rules, ['.wr-canvas']);
  const ui = read('js/write-ui.js');
  for (const m of ui.matchAll(/'((?:s365|steady)_[a-z_]+)'/g)) assert.ok(m[1].startsWith('s365_'), m[1]);
});

test('화면 코드는 ES5 이고 긴 줄표를 쓰지 않으며 자가 판정 버튼이 없습니다', () => {
  const ui = read('js/write-ui.js');
  assert.ok(!/=>|`|\b(let|const|class)\s+[A-Za-z_]/.test(ui), 'ES5 only');
  for (const f of ['js/write-ui.js', 'js/write-engine.js']) assert.ok(!read(f).includes(DASH), f);
  assert.ok(!/맞았어요|정답 처리하기/.test(ui));
});

test('단어 항목은 전체를, 문장은 핵심어 하나를 씁니다', () => {
  const w = ENG.qWrite(item({ id: 'a', kind: 'word', text: 'あめ', ko: '비' }, 'ja'), { kids: true, lang: 'ja', level: 1 });
  assert.equal(w.type, 8);
  assert.deepEqual(w.cells, ['あ', 'め']);
  assert.equal(w.guide, true);
  const s = ENG.qWrite(item({ id: 'b', kind: 'sentence', text: 'ご確認をお願いします。', ko: '확인 부탁드립니다.', tokens: [{ t: 'ご' }, { t: '確認を' }, { t: '。' }] }, 'ja'), { kids: false, lang: 'ja', level: 3 });
  assert.equal(s.target, '確認');
  assert.equal(s.context, 'ご＿＿をお願いします。');
  assert.equal(s.guide, false, '직장인 2단계 이상은 블라인드 쓰기');
  assert.equal(ENG.qWrite(item({ id: 'c', kind: 'word', text: 'internationalization', ko: '국제화' }, 'en'), { lang: 'en' }), null, '9칸 이상은 만들지 않음');
  const letter = ENG.qWrite(item({ id: 'd', kind: 'letter', text: 'A', ko: '알파벳 A', koRead: '에이' }, 'en'), { kids: true, lang: 'en' });
  assert.ok(!letter.ko.includes('A'), '문제 문구에 정답 글자가 보이지 않음');
});

test('레슨에는 단어 쓰기 최대 2개, 키즈 가나·알파벳 레슨에는 획순 1개, 키즈 병음 레슨에는 성조 1개가 들어갑니다', () => {
  for (const c of ['kids', 'work']) for (const l of ['ja', 'zh', 'en']) {
    const data = JSON.parse(read(`curriculum/${c}-${l}.json`));
    for (const lv of data.levels) for (const u of lv.units) for (const les of u.lessons) {
      const items = les.items.map((r) => ENG.normalizeItem(r, { lang: l, course: c, level: lv.level }));
      const q = ENG.buildLesson({ items, pool: items, lang: l, kids: c === 'kids', level: lv.level });
      assert.ok(q.filter((x) => x.type === 8).length <= 2, les.id);
      const k = q.filter((x) => x.type === 9).length;
      const want = c === 'kids' && ((l === 'ja' && items.some((e) => ENG.qKana(e))) || (l === 'en' && items.some((e) => ENG.qLetter(e))));
      assert.equal(k, want ? 1 : 0, les.id);
      assert.equal(q.filter((x) => x.type === 10).length, c === 'kids' && l === 'zh' && items.some((e) => ENG.qTone(e)) ? 1 : 0, les.id);
      const firstSpeak = q.findIndex((x) => x.type === 5);
      q.forEach((x, i) => { if (x.type >= 8) assert.ok(i < firstSpeak, 'before speak ' + les.id); });
    }
  }
});

test('약점 복습은 네 번째마다 쓰기 문제를 넣습니다', () => {
  const list = [0, 1, 2, 3].map((i) => ({ id: 'ja:' + i, t: 'ねこ' + i, ko: '고양이' + i, kind: 'word' }));
  const q = ENG.buildReview(list, { lang: 'ja', kids: true });
  assert.equal(q[3].type, 8);
});

test('성조 번호·음절 나누기·성조 문제 재료', () => {
  assert.deepEqual(['bā', 'má', 'mǎ', 'mà', 'ma', 'lǜ'].map(ENG.toneOf), [1, 2, 3, 4, 0, 4]);
  assert.equal(ENG.stripTone('lǜ'), 'lü');
  assert.deepEqual(ENG.splitSyllables('dàngāo'), ['dàn', 'gāo']);
  assert.deepEqual(ENG.splitSyllables('rènshi'), ['rèn', 'shi']);
  const data = JSON.parse(read('curriculum/kids-zh.json'));
  const items = ENG.toneItems(data.levels);
  for (const t of [1, 2, 3, 4]) assert.ok(items.filter((x) => x.tone === t).length >= 10, 'tone ' + t);
  for (const x of items) {
    assert.equal(ENG.toneOf(x.syl), x.tone);
    assert.equal(ENG.toneOf(x.base), 0);
    assert.ok(x.say, x.syl);
    if (x.word) assert.ok(x.at < x.word.length);
  }
});

test('v15.2 화면 코드: 언어 선택과 ES5, 긴 줄표 없음', () => {
  const ui = read('js/write-ui.js');
  assert.match(ui, /data-wrlang=/);
  assert.match(ui, /alpha-strokes\.json/);
  assert.match(ui, /hanzi-strokes\.json/);
  for (const f of ['js/write-ui.js', 'js/duo.js', 'js/lesson-engine.js', 'css/app.css']) assert.ok(!read(f).includes(DASH), f);
});
