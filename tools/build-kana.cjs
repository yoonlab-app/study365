/* curriculum/kana-strokes.json 빌더
 * 원본: tools/source/kanjivg/*.svg (KanjiVG, (c) Ulrich Apel, CC BY-SA 3.0, https://kanjivg.tagaini.net)
 * 실행: node tools/build-kana.cjs  (네트워크 불필요) */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(__dirname, 'source', 'kanjivg');
const OUT = path.join(ROOT, 'curriculum', 'kana-strokes.json');
const VIEW = 109;
const STEP = 2;                 // 점 간격(SVG 단위)
const MAX_BYTES = 160 * 1024;

const HIRA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'.split('');
const KATA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン'.split('');
const ROMAJI = ('a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ' +
  'ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n').split(' ');
/* 커리큘럼은 は를 조사 읽기(와)로 적어 두었습니다. 글자 쓰기에서는 글자 이름(ha, 하)을 씁니다. */
const KO_OVERRIDE = { 'は': '하' };

function koReadings() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'curriculum', 'kids-ja.json'), 'utf8'));
  const map = {};
  (function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (o.kind === 'kana' && o.text && o.koRead) map[o.text] = o.koRead;
    Object.values(o).forEach(walk);
  })(data);
  return Object.assign(map, KO_OVERRIDE);
}

/** SVG path d → 선분 목록. 지원: M m C c S s L l H h V v Z z */
function parsePath(d) {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, c2 = null;
  const segs = [];
  const num = () => {
    const v = Number(tokens[i++]);
    if (!Number.isFinite(v)) throw new Error('잘못된 path: ' + d);
    return v;
  };
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++];
    const C = cmd.toUpperCase();
    const rel = cmd !== C;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'M') {
      x = ox + num(); y = oy + num(); sx = x; sy = y; c2 = null;
      cmd = rel ? 'l' : 'L';
    } else if (C === 'C' || C === 'S') {
      let p1;
      if (C === 'C') p1 = [ox + num(), oy + num()];
      else p1 = c2 ? [2 * x - c2[0], 2 * y - c2[1]] : [x, y];
      const p2 = [ox + num(), oy + num()];
      const p3 = [ox + num(), oy + num()];
      segs.push([[x, y], p1, p2, p3]);
      c2 = p2; x = p3[0]; y = p3[1];
    } else if (C === 'L' || C === 'H' || C === 'V') {
      const nx = C === 'V' ? x : ox + num();
      const ny = C === 'H' ? y : oy + num();
      segs.push([[x, y], [nx, ny]]);
      x = nx; y = ny; c2 = null;
    } else if (C === 'Z') {
      segs.push([[x, y], [sx, sy]]);
      x = sx; y = sy; c2 = null; cmd = '';
    } else {
      throw new Error('지원하지 않는 path 명령 ' + cmd + ': ' + d);
    }
  }
  return segs;
}

function bez(s, t) {
  if (s.length === 2) return [s[0][0] + (s[1][0] - s[0][0]) * t, s[0][1] + (s[1][1] - s[0][1]) * t];
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
  return [0, 1].map((k) => a * s[0][k] + b * s[1][k] + c * s[2][k] + e * s[3][k]);
}

/** 곡선을 촘촘히 펼친 뒤 호 길이 기준으로 약 STEP 간격의 점을 뽑습니다. */
function samplePath(d) {
  const dense = [];
  for (const seg of parsePath(d)) {
    for (let k = dense.length ? 1 : 0; k <= 100; k++) dense.push(bez(seg, k / 100));
  }
  const acc = [0];
  for (let k = 1; k < dense.length; k++) {
    acc.push(acc[k - 1] + Math.hypot(dense[k][0] - dense[k - 1][0], dense[k][1] - dense[k - 1][1]));
  }
  const total = acc[acc.length - 1];
  const n = Math.max(2, Math.round(total / STEP) + 1);
  const out = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const want = (total * k) / (n - 1);
    while (j < dense.length - 1 && acc[j] < want) j++;
    const span = acc[j] - acc[j - 1];
    const t = span ? (want - acc[j - 1]) / span : 0;
    out.push([0, 1].map((a) => norm(dense[j - 1][a] + (dense[j][a] - dense[j - 1][a]) * t)));
  }
  return out;
}

function norm(v) { return Math.round((v / VIEW) * 1000) / 1000; }

function parseSvg(ch) {
  const hex = ch.codePointAt(0).toString(16).padStart(5, '0');
  const svg = fs.readFileSync(path.join(SRC, hex + '.svg'), 'utf8');
  const strokes = [];
  const pathRe = new RegExp('<path id="kvg:' + hex + '-s(\\d+)"[^>]*?\\sd="([^"]+)"', 'g');
  for (let m; (m = pathRe.exec(svg));) {
    if (Number(m[1]) !== strokes.length + 1) throw new Error(ch + ': 획 순서가 어긋납니다');
    strokes.push(samplePath(m[2]));
  }
  const nums = [];
  const textRe = /<text transform="matrix\(1 0 0 1 ([-\d.]+) ([-\d.]+)\)">(\d+)<\/text>/g;
  for (let m; (m = textRe.exec(svg));) nums[Number(m[3]) - 1] = [norm(Number(m[1])), norm(Number(m[2]))];
  if (!strokes.length || nums.length !== strokes.length) throw new Error(ch + ': 획/번호 개수 불일치');
  return { s: strokes, n: nums };
}

function build() {
  const ko = koReadings();
  const chars = {};
  [HIRA, KATA].forEach((set) => set.forEach((ch, i) => {
    const k = ko[HIRA[i]];
    if (!k) throw new Error(HIRA[i] + ': koRead 가 없습니다');
    const p = parseSvg(ch);
    chars[ch] = { r: ROMAJI[i], k, s: p.s, n: p.n };
  }));
  return {
    v: 1,
    source: 'KanjiVG (CC BY-SA 3.0) https://kanjivg.tagaini.net',
    hira: HIRA,
    kata: KATA,
    chars
  };
}

if (require.main === module) {
  const json = JSON.stringify(build()) + '\n';
  const bytes = Buffer.byteLength(json);
  if (bytes >= MAX_BYTES) throw new Error('kana-strokes.json 이 160KB 를 넘습니다: ' + bytes);
  fs.writeFileSync(OUT, json);
  console.log('wrote ' + path.relative(ROOT, OUT) + ' (' + bytes + ' bytes)');
}

module.exports = { build, parsePath, samplePath };
