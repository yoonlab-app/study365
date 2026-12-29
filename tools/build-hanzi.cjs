/* curriculum/hanzi-strokes.json 빌더
 * 원본: tools/source/hanzi-writer-data/<글자>.json (npm hanzi-writer-data@2.0.1, Make Me a Hanzi 에서 파생,
 * Arphic Public License: 같은 폴더의 ARPHICPL.TXT). 커리큘럼에 나오는 글자만 복사해 두었습니다.
 * 획 외곽선은 쓰지 않고 중심선(medians)만 좌표 변환해 담습니다.
 * 실행: node tools/build-hanzi.cjs  (네트워크 불필요)
 * 커리큘럼에 새 글자가 생기면: npm pack hanzi-writer-data@2.0.1 을 풀고
 *       node tools/build-hanzi.cjs --copy <푼 폴더>/package */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(__dirname, 'source', 'hanzi-writer-data');
const OUT = path.join(ROOT, 'curriculum', 'hanzi-strokes.json');
const STEP = 0.02;              // 이 간격으로 다시 뽑은 뒤
const EPS = 0.004;              // 모양이 이만큼 안에서 같으면 점을 줄이고
const MAX_GAP = 0.08;           // 점 사이는 이보다 벌어지지 않게 합니다(파일 크기 450KB 이하)
const MAX_BYTES = 450 * 1024;
const HAN = /[\u4e00-\u9fff]/g;
/* 커리큘럼에서 병음을 뽑지 못하는 글자(병음이 비어 있거나 음절 수가 맞지 않는 문장에만 나옴) */
const PINYIN = {
  共: 'gòng', 少: 'shǎo', 汽: 'qì', 钱: 'qián', 元: 'yuán', 利: 'lì', 动: 'dòng', 只: 'zhǐ', 字: 'zì', 尔: 'ěr',
  愿: 'yuàn', 望: 'wàng', 样: 'yàng', 每: 'měi', 烤: 'kǎo', 许: 'xǔ', 门: 'mén', 顺: 'shùn', 首: 'shǒu', 鸭: 'yā'
};

function walk(o, fn) {
  if (Array.isArray(o)) return o.forEach((v) => walk(v, fn));
  if (!o || typeof o !== 'object') return;
  fn(o);
  Object.values(o).forEach((v) => walk(v, fn));
}
function strings(o, fn) {
  if (typeof o === 'string') return fn(o);
  if (o && typeof o === 'object') Object.values(o).forEach((v) => strings(v, fn));
}

/* ---------- 병음 음절 나누기 ---------- */
const INITIALS = ['', 'zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
const FINALS = new Set(('a o e ai ei ao ou an en ang eng ong er i ia ie iao iu ian in iang ing iong u ua uo uai ui uan un uang ueng ' +
  'ü üe üan ün ue ve').split(' '));
const plain = (s) => s.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC').toLowerCase();
/* 성모 없이 시작하는 음절. 단어 중간에서는 ' 없이 나오지 않습니다 */
const ZERO = new Set('a o e ai ei ao ou an en ang eng er'.split(' '));
function isSyllable(s) {
  return ZERO.has(s) || INITIALS.some((ini) => ini && s.startsWith(ini) && FINALS.has(s.slice(ini.length)));
}
/** 'xǐhuān' → ['xǐ','huān'] (n 음절, 儿化 'r' 는 앞 음절에). 못 나누면 null */
function split(reading, n) {
  const src = reading.normalize('NFC').toLowerCase().replace(/[^a-z\u00e0-\u01dc' ]/g, '');
  function go(s, left, first) {
    const marked = /^[' ]/.test(s);
    s = s.replace(/^[' ]+/, '');
    if (!left) return s ? null : [];
    for (let len = Math.min(6, s.length); len > 0; len--) {
      const head = s.slice(0, len), bare = plain(head);
      if (!isSyllable(bare) || (!first && !marked && ZERO.has(bare))) continue;
      const rest = go(s.slice(len), left - 1, false);
      if (rest) return [head].concat(rest);
    }
    return null;
  }
  return go(src, n, true);
}

function collect() {
  const count = new Map(), first = new Map(), single = new Map(), multi = new Map(), gloss = new Map();
  const add = (map, c, r) => {
    const m = map.get(c) || map.set(c, new Map()).get(c);
    m.set(r, (m.get(r) || 0) + 1);
  };
  for (const src of ['kids', 'work']) {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'curriculum', src + '-zh.json'), 'utf8'));
    strings(data, (s) => (s.match(HAN) || []).forEach((c) => count.set(c, (count.get(c) || 0) + 1)));
    data.levels.forEach((lv) => strings(lv, (s) => (s.match(HAN) || []).forEach((c) => {
      if (!first.has(c)) first.set(c, { lv: lv.level, src });
    })));
    /* 단계 밖(과정 설명 등)에만 있는 글자 */
    strings(data, (s) => (s.match(HAN) || []).forEach((c) => { if (!first.has(c)) first.set(c, { lv: 1, src }); }));
    walk(data, (o) => {
      /* 토큰에 병음이 없는 문장은 문장 전체의 reading 을 음절로 나눕니다 */
      if (typeof o.text === 'string' && typeof o.reading === 'string') {
        const han = o.text.match(HAN);
        const parts = han && !/[a-z0-9]/i.test(o.text) && split(o.reading, han.length);
        if (parts) han.forEach((c, i) => add(multi, c, parts[i]));
      }
      if (o.kind === 'word' && o.ko && /^[\u4e00-\u9fff]$/.test(o.text) && !gloss.has(o.text)) gloss.set(o.text, o.ko);
      if (typeof o.t !== 'string' || typeof o.r !== 'string' || !o.r) return;
      const han = o.t.match(HAN);
      if (!han || han.join('') !== o.t.replace(/[^\p{L}\p{N}]/gu, '')) return;
      if (han.length === 1) { const r = split(o.r, 1); if (r) add(single, han[0], r[0]); return; }
      const parts = split(o.r, han.length);
      if (parts) han.forEach((c, i) => add(multi, c, parts[i]));
    });
  }
  const list = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || a.codePointAt(0) - b.codePointAt(0));
  const top = (m) => m && [...m.entries()].sort((a, b) => b[1] - a[1])[0][0];
  /* 다음절 속 읽기보다 성조가 살아 있는 읽기를 고릅니다 */
  const toned = (m) => m && new Map([...m].filter(([r]) => plain(r) !== r));
  /* 단어 안에서 경성으로만 나온 글자는 한 글자로 배울 때의 본래 성조로 보여 줍니다
     (的·了·吗·么·吧·们 처럼 원래 경성인 글자는 그대로 둡니다) */
  const CITATION = { 欢: 'huān', 个: 'gè', 子: 'zǐ', 得: 'dé', 口: 'kǒu', 宜: 'yí', 亮: 'liàng', 候: 'hòu', 友: 'yǒu', 烦: 'fán', 识: 'shí' };
  const reading = (c) => CITATION[c] || top(single.get(c)) ||
    (toned(multi.get(c)) && top(toned(multi.get(c)).size ? toned(multi.get(c)) : multi.get(c))) || PINYIN[c] || '';
  return { list, first, gloss, reading };
}

/* ---------- 획 ---------- */
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v) => Math.max(0, Math.min(1, v));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function resample(p) {
  const acc = [0];
  for (let i = 1; i < p.length; i++) acc.push(acc[i - 1] + dist(p[i - 1], p[i]));
  const total = acc[acc.length - 1], n = Math.max(1, Math.round(total / STEP)), out = [];
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const want = total * k / n;
    while (j < p.length - 1 && acc[j] < want) j++;
    const span = acc[j] - acc[j - 1], t = span ? (want - acc[j - 1]) / span : 0;
    out.push([0, 1].map((a) => p[j - 1][a] + (p[j][a] - p[j - 1][a]) * t));
  }
  return out;
}
/** 남길 점 번호(Ramer-Douglas-Peucker) */
function keep(p, a, b, set) {
  let far = 0, at = -1;
  const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l2 = dx * dx + dy * dy;
  for (let i = a + 1; i < b; i++) {
    const t = l2 ? clamp(((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dy) / l2) : 0;
    const d = dist(p[i], [p[a][0] + dx * t, p[a][1] + dy * t]);
    if (d > far) { far = d; at = i; }
  }
  if (far > EPS || (b - a > 1 && Math.sqrt(l2) > MAX_GAP)) {
    if (far <= EPS) at = (a + b) >> 1;
    keep(p, a, at, set); keep(p, at, b, set);
  } else set.add(a).add(b);
}
function stroke(median) {
  /* 원본은 1024 상자, y 는 아래에서 위로 */
  const p = resample(median.map(([x, y]) => [clamp(x / 1024), clamp((900 - y) / 1024)]));
  const set = new Set();
  keep(p, 0, p.length - 1, set);
  return [...set].sort((a, b) => a - b).map((i) => p[i].map(r3));
}

const sourceFile = (dir, c) => path.join(dir, c + '.json');

function build() {
  const { list, first, gloss, reading } = collect();
  const chars = {}, order = [], missing = [];
  for (const c of list) {
    if (!fs.existsSync(sourceFile(SRC, c))) { missing.push(c); continue; }
    const d = JSON.parse(fs.readFileSync(sourceFile(SRC, c), 'utf8'));
    const s = d.medians.map(stroke);
    chars[c] = { r: reading(c), k: gloss.get(c) || '', s, n: s.map((st) => st[0]), lv: first.get(c).lv, src: first.get(c).src };
    order.push(c);
  }
  return {
    v: 1,
    source: 'Make Me a Hanzi / hanzi-writer-data 2.0.1 (Arphic Public License) https://github.com/chanind/hanzi-writer-data',
    list: order,
    missing,
    chars
  };
}

if (require.main === module) {
  const at = process.argv.indexOf('--copy');
  if (at > 0) {
    const from = process.argv[at + 1];
    fs.mkdirSync(SRC, { recursive: true });
    for (const c of collect().list) if (fs.existsSync(sourceFile(from, c))) fs.copyFileSync(sourceFile(from, c), sourceFile(SRC, c));
    fs.copyFileSync(path.join(from, 'ARPHICPL.TXT'), path.join(SRC, 'ARPHICPL.TXT'));
  }
  const data = build(), json = JSON.stringify(data) + '\n', bytes = Buffer.byteLength(json);
  if (bytes >= MAX_BYTES) throw new Error('hanzi-strokes.json 이 450KB 를 넘습니다: ' + bytes);
  fs.writeFileSync(OUT, json);
  console.log('wrote ' + path.relative(ROOT, OUT) + ' (' + bytes + ' bytes, ' + data.list.length + '자)');
  console.log('데이터에 없는 글자: ' + (data.missing.join(' ') || '없음'));
  console.log('병음이 빈 글자: ' + (data.list.filter((c) => !data.chars[c].r).join(' ') || '없음'));
}

module.exports = { build, split };
