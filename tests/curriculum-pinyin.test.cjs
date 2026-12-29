/* 중국어 커리큘럼 병음 정렬 테스트
 * 한자 토큰마다 병음 음절 수가 글자 수와 같아야 합니다.
 * (병음 덩어리가 한 칸씩 밀리면 다른 단어의 발음이 붙습니다)
 * 실행: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const V = 'aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ';
const syl = (r) => (String(r || '').toLowerCase().match(new RegExp('[' + V + ']+', 'g')) || []).length;

for (const f of ['kids-zh', 'work-zh']) {
  test(`${f}: 한자 토큰의 병음 음절 수가 글자 수와 같습니다`, () => {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'curriculum', f + '.json'), 'utf8'));
    const bad = [];
    for (const lv of d.levels) for (const u of lv.units) for (const l of u.lessons) for (const it of l.items) {
      for (const t of it.tokens || []) {
        const hz = (t.t.match(/[\u4e00-\u9fff]/g) || []).length;
        if (hz && syl(t.r) !== hz) bad.push(`${it.id} ${t.t}=${t.r}`);
      }
    }
    assert.deepEqual(bad, []);
  });
}
