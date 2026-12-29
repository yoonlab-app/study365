/* curriculum/alpha-strokes.json 빌더. 획 데이터는 Study 365 가 직접 만든 것입니다.
 * 학교에서 배우는 또박또박 쓰기(ball-and-stick) 획순: 위에서 아래, 왼쪽에서 오른쪽,
 * a c d g o q 의 동그라미는 2시 방향에서 시작해 시계 반대 방향, b p 의 배는 세로획에서 시계 방향,
 * O Q 는 위에서 시작해 시계 반대 방향.
 * 좌표: 정사각 칸 0..1. 대문자 선 0.18, 중간선 0.46, 기준선 0.78, 내림선 0.94.
 * 실행: node tools/build-alpha.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'curriculum', 'alpha-strokes.json');
const STEP = 0.02;
const CAP = 0.18, MID = 0.46, BASE = 0.78, DESC = 0.94;
const XC = 0.62, XR = 0.16;     // 소문자 몸통의 중심 높이와 반지름

/* 각도는 눈에 보이는 방향: 0 = 3시, 90 = 12시. 각이 커지면 시계 반대 방향 */
function arc(cx, cy, rx, ry, a0, a1) {
  const out = [], n = 60;
  for (let i = 0; i <= n; i++) {
    const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
    out.push([cx + rx * Math.cos(a), cy - ry * Math.sin(a)]);
  }
  return out;
}
/** 점([x,y])과 곡선(점 배열)을 이어 한 획으로 */
function S(...parts) {
  const out = [];
  for (const p of parts) {
    if (typeof p[0] === 'number') out.push(p);
    else out.push(...p);
  }
  return out;
}
const L = (x0, y0, x1, y1) => [[x0, y0], [x1, y1]];
const V = (x, y0, y1) => L(x, y0, x, y1);
const H = (y, x0, x1) => L(x0, y, x1, y);
/** 소문자 동그라미(2시에서 시계 반대 방향) */
const round = (cx) => arc(cx, XC, 0.15, XR, 30, 390);
/** b p 의 배(9시에서 시계 방향) */
const belly = (x) => arc(x + 0.15, XC, 0.15, XR, 180, -180);
const hump = (x0, x1) => S(arc((x0 + x1) / 2, 0.58, (x1 - x0) / 2, 0.12, 180, 0), [x1, BASE]);
const sShape = (cx, top, bottom, rx) => {
  const ry = (bottom - top) / 4;
  return S(arc(cx, top + ry, rx * 0.95, ry, 30, 270), arc(cx, bottom - ry, rx, ry, 90, -150));
};

const UPPER = {
  A: [L(0.5, CAP, 0.28, BASE), L(0.5, CAP, 0.72, BASE), H(0.56, 0.36, 0.64)],
  B: [V(0.32, CAP, BASE), S([0.32, CAP], arc(0.50, 0.325, 0.16, 0.145, 90, -90), [0.32, 0.47],
    arc(0.52, 0.625, 0.18, 0.155, 90, -90), [0.32, BASE])],
  C: [arc(0.52, 0.48, 0.24, 0.30, 45, 315)],
  D: [V(0.30, CAP, BASE), S([0.30, CAP], arc(0.42, 0.48, 0.29, 0.30, 90, -90), [0.30, BASE])],
  E: [V(0.32, CAP, BASE), H(CAP, 0.32, 0.70), H(0.47, 0.32, 0.64), H(BASE, 0.32, 0.70)],
  F: [V(0.32, CAP, BASE), H(CAP, 0.32, 0.70), H(0.47, 0.32, 0.64)],
  G: [arc(0.50, 0.48, 0.25, 0.30, 45, 360), H(0.48, 0.52, 0.75)],
  H: [V(0.28, CAP, BASE), V(0.72, CAP, BASE), H(0.48, 0.28, 0.72)],
  I: [V(0.5, CAP, BASE), H(CAP, 0.34, 0.66), H(BASE, 0.34, 0.66)],
  J: [S([0.64, CAP], [0.64, 0.62], arc(0.48, 0.62, 0.16, 0.16, 0, -165))],
  K: [V(0.32, CAP, BASE), L(0.70, CAP, 0.32, 0.53), L(0.45, 0.43, 0.72, BASE)],
  L: [S([0.34, CAP], [0.34, BASE], [0.72, BASE])],
  M: [V(0.24, CAP, BASE), L(0.24, CAP, 0.50, 0.60), L(0.76, CAP, 0.50, 0.60), V(0.76, CAP, BASE)],
  N: [V(0.28, CAP, BASE), L(0.28, CAP, 0.72, BASE), V(0.72, CAP, BASE)],
  O: [arc(0.5, 0.48, 0.27, 0.30, 90, 450)],
  P: [V(0.32, CAP, BASE), S([0.32, CAP], arc(0.52, 0.33, 0.17, 0.15, 90, -90), [0.32, 0.48])],
  Q: [arc(0.5, 0.48, 0.27, 0.30, 90, 450), L(0.56, 0.62, 0.80, 0.83)],
  R: [V(0.32, CAP, BASE), S([0.32, CAP], arc(0.52, 0.33, 0.17, 0.15, 90, -90), [0.32, 0.48]),
    L(0.46, 0.48, 0.72, BASE)],
  S: [sShape(0.5, CAP, BASE, 0.20)],
  T: [V(0.5, CAP, BASE), H(CAP, 0.26, 0.74)],
  U: [S([0.28, CAP], [0.28, 0.56], arc(0.50, 0.56, 0.22, 0.22, 180, 360), [0.72, CAP])],
  V: [S([0.26, CAP], [0.50, BASE], [0.74, CAP])],
  W: [S([0.18, CAP], [0.34, BASE], [0.50, 0.34], [0.66, BASE], [0.82, CAP])],
  X: [L(0.28, CAP, 0.72, BASE), L(0.72, CAP, 0.28, BASE)],
  Y: [L(0.28, CAP, 0.50, 0.47), L(0.72, CAP, 0.50, 0.47), V(0.5, 0.47, BASE)],
  Z: [S([0.28, CAP], [0.72, CAP], [0.28, BASE], [0.72, BASE])]
};

const dot = (x) => V(x, 0.32, 0.34);
const LOWER = {
  a: [round(0.49), V(0.64, MID, BASE)],
  b: [V(0.35, CAP, BASE), belly(0.35)],
  c: [arc(0.52, XC, 0.17, XR, 60, 300)],
  d: [round(0.49), V(0.64, CAP, BASE)],
  e: [S([0.34, XC], arc(0.50, XC, 0.16, XR, 0, 320))],
  f: [S(arc(0.55, 0.28, 0.09, 0.10, 20, 180), [0.46, BASE]), H(MID, 0.33, 0.62)],
  g: [round(0.49), S([0.64, MID], [0.64, 0.85], arc(0.52, 0.85, 0.12, 0.09, 0, -155))],
  h: [V(0.36, CAP, BASE), hump(0.36, 0.64)],
  i: [V(0.5, MID, BASE), dot(0.5)],
  j: [S([0.56, MID], [0.56, 0.85], arc(0.44, 0.85, 0.12, 0.09, 0, -155)), dot(0.56)],
  k: [V(0.36, CAP, BASE), L(0.62, MID, 0.36, 0.65), L(0.45, 0.59, 0.65, BASE)],
  l: [V(0.5, CAP, BASE)],
  m: [V(0.22, MID, BASE), hump(0.22, 0.50), hump(0.50, 0.78)],
  n: [V(0.36, MID, BASE), hump(0.36, 0.64)],
  o: [arc(0.5, XC, 0.17, XR, 30, 390)],
  p: [V(0.35, MID, DESC), belly(0.35)],
  q: [round(0.49), V(0.64, MID, DESC)],
  r: [V(0.40, MID, BASE), arc(0.53, 0.62, 0.13, 0.15, 165, 45)],
  s: [sShape(0.5, MID, BASE, 0.13)],
  t: [V(0.5, 0.24, BASE), H(MID, 0.36, 0.64)],
  u: [S([0.36, MID], [0.36, 0.65], arc(0.50, 0.65, 0.14, 0.13, 180, 360), [0.64, MID]), V(0.64, MID, BASE)],
  v: [S([0.34, MID], [0.50, BASE], [0.66, MID])],
  w: [S([0.24, MID], [0.37, BASE], [0.50, 0.52], [0.63, BASE], [0.76, MID])],
  x: [L(0.34, MID, 0.66, BASE), L(0.66, MID, 0.34, BASE)],
  y: [L(0.34, MID, 0.50, BASE), L(0.66, MID, 0.42, DESC)],
  z: [S([0.34, MID], [0.66, MID], [0.34, BASE], [0.66, BASE])]
};

/* kids-en.json 의 letter koRead 와 같은 이름. 단 Z 는 G(지)와 겹치지 않게 '제트'로 씁니다 */
const KO = ('에이 비 씨 디 이 에프 지 에이치 아이 제이 케이 엘 엠 엔 오 피 큐 알 에스 티 유 브이 더블유 엑스 와이 제트').split(' ');

const r3 = (v) => Math.round(v * 1000) / 1000;
/** 호 길이 기준 약 STEP 간격. 꺾이는 점은 그대로 남깁니다(뾰족한 모서리 보존) */
function sample(pts) {
  const corners = [0];
  for (let i = 1; i < pts.length - 1; i++) {
    const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1];
    const bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1];
    const m = Math.hypot(ax, ay) * Math.hypot(bx, by);
    if (m > 1e-12 && (ax * bx + ay * by) / m < 0.8) corners.push(i);
  }
  corners.push(pts.length - 1);
  const out = [pts[0]];
  for (let c = 1; c < corners.length; c++) {
    const seg = pts.slice(corners[c - 1], corners[c] + 1);
    const acc = [0];
    for (let i = 1; i < seg.length; i++) acc.push(acc[i - 1] + Math.hypot(seg[i][0] - seg[i - 1][0], seg[i][1] - seg[i - 1][1]));
    const total = acc[acc.length - 1];
    const n = Math.max(1, Math.round(total / STEP));
    let j = 1;
    for (let k = 1; k <= n; k++) {
      const want = total * k / n;
      while (j < seg.length - 1 && acc[j] < want) j++;
      const span = acc[j] - acc[j - 1], t = span ? (want - acc[j - 1]) / span : 0;
      out.push([0, 1].map((a) => seg[j - 1][a] + (seg[j][a] - seg[j - 1][a]) * t));
    }
  }
  return out.map((p) => p.map(r3));
}

function build() {
  const upper = Object.keys(UPPER), lower = Object.keys(LOWER), chars = {};
  [UPPER, LOWER].forEach((set) => Object.keys(set).forEach((ch, i) => {
    const s = set[ch].map(sample);
    chars[ch] = { r: ch, k: KO[i], s, n: s.map((st) => st[0]) };
  }));
  return { v: 1, source: 'Study 365 (own data)', upper, lower, chars };
}

if (require.main === module) {
  const json = JSON.stringify(build()) + '\n';
  fs.writeFileSync(OUT, json);
  console.log('wrote ' + path.relative(ROOT, OUT) + ' (' + Buffer.byteLength(json) + ' bytes)');
}

module.exports = { build };
