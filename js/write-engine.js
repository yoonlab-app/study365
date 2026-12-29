/* Study 365 v15.2 · 쓰기 판정 엔진 (순수 로직)
 * - 획순 따라쓰기(가나·알파벳·한자): 획 하나를 그을 때마다 시작점·방향·끝점·모양을 본보기 획과 비교합니다.
 * - 성조 부호 쓰기: 긋는 방향과 꺾임으로 1~4성을 가립니다(judgeTone).
 * - 단어 쓰기: 글자 칸의 잉크를 글자 마스크와 비트맵으로 비교합니다(커버리지·벗어남·면적).
 * 좌표는 정사각 칸을 0..1 로 정규화한 값입니다(x 오른쪽, y 아래).
 * glyphMask 만 DOM(canvas)을 씁니다. 브라우저에서는 window.S365Write, Node 테스트에서는 module.exports 로 씁니다.
 * 획순 데이터: 가나 KanjiVG (c) Ulrich Apel, CC BY-SA 3.0 · 한자 Make Me a Hanzi(hanzi-writer-data),
 * Arphic Public License · 알파벳 Study 365 자체 데이터. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.S365Write = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* ---------- 획 판정 기준 ----------
   * startR/endR: 시작·끝점 허용 반경, meanD: 모양 평균 거리, minCos: 진행 방향 평균 코사인,
   * maxLen: 본보기 대비 허용 길이 배수(낙서 차단) */
  var PRESETS = {
    kids: { startR: 0.22, endR: 0.26, meanD: 0.19, minCos: 0.65, maxLen: 1.8 },
    work: { startR: 0.15, endR: 0.18, meanD: 0.10, minCos: 0.80, maxLen: 1.5 }
  };
  /* orderGap: 뒤 획이 평균 거리로 이만큼 더 가까우면 순서 오류. ahead: 순서 검사를 할 뒤 획 수 */
  var SCRIPTS = {
    kana: { kids: PRESETS.kids, work: PRESETS.work, orderGap: 0.04, ahead: 99 },
    alpha: { kids: PRESETS.kids, work: PRESETS.work, orderGap: 0.04, ahead: 99 },
    /* 한자는 짧고 평행한 획이 촘촘해서 반경을 좁힙니다 */
    hanzi: {
      kids: { startR: 0.17, endR: 0.20, meanD: 0.13, minCos: 0.65, maxLen: 1.8 },
      work: { startR: 0.12, endR: 0.14, meanD: 0.08, minCos: 0.80, maxLen: 1.5 },
      orderGap: 0.025, ahead: 4
    }
  };
  var DOT_REF = 0.04;     // i, j 의 점: 톡 찍어도 되고 방향은 보지 않습니다
  /* 닫힌 획(동그라미): 끝이 시작으로 돌아오고 넓이가 있으면 도는 방향을 봅니다 */
  var CLOSED_GAP = 0.25, CLOSED_AREA = 0.04, TURN_AREA = 0.35;
  var SHORT_REF = 0.10;   // 이보다 짧은 획(점·삐침)은 반경만 봅니다
  var SHORT_SCALE = 1.5;
  var WOBBLE = 0.03;      // 이 정도 흔들림은 길이에서 뺍니다

  /* ---------- 글자 판정 기준 ---------- */
  /* missing: 통째로 빠진 한 덩어리(획·부분)가 마스크에서 차지해도 되는 최대 비율 */
  var GLYPH = {
    kids: { coverage: 0.70, outside: 0.30, missing: 0.12 },
    work: { coverage: 0.75, outside: 0.25, missing: 0.08 }
  };
  var GRID = 48;
  var BRUSH = 3.5;        // 획 두께(칸 단위, G=48 기준)
  var R_USER = 2;         // 커버리지: 사용자 잉크를 이만큼 넓혀 비교
  var R_MASK = 2;         // 벗어남: 마스크를 이만큼 넓혀 비교
  var AREA_MIN = 0.25, AREA_MAX = 1.8;  // 마스크 두께가 획 두께와 같으므로 1 안팎이 정상
  /* 글꼴의 삐침 때문에 상자 맞춤이 살짝 어긋날 수 있어, 조금 밀어서도 채점합니다(칸 단위) */
  var NUDGE = 2;
  var NUDGES = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
  /* 알파벳·한자는 획 데이터가 있어 선의 위치와 기울기도 함께 봅니다(한 획 차이를 가리기 위해).
   * tol: 점이 만났다고 보는 거리, ang: 기울기 차(라디안), run: 한 획에서 연달아 어긋나도 되는 길이,
   * frac: 만나야 하는 점의 비율, each: 본보기의 획 하나하나가 만나야 하는 비율. 획 순서·방향·나눠 긋기는 따지지 않습니다. */
  var TRACE = {
    kids: { tol: 0.085, ang: 0.8, run: 0.13, frac: 0.82, each: 0.6, line: 0.7 },
    work: { tol: 0.075, ang: 0.75, run: 0.12, frac: 0.85, each: 0.7, line: 0.7 }
  };
  var TRACE_CHARS = /^[A-Za-z\u4e00-\u9fff]$/;
  var TRACE_DOT = 0.1;    // 이보다 짧고 다른 선과 떨어져 있으면 점(i, j)으로 봅니다
  var SCALE_MIN = 0.6, SCALE_MAX = 1.7;

  function X(p) { return p.length === undefined ? p.x : p[0]; }
  function Y(p) { return p.length === undefined ? p.y : p[1]; }
  function toPts(stroke) {
    var out = [], i, p, x, y;
    for (i = 0; stroke && i < stroke.length; i++) {
      p = stroke[i];
      if (!p) continue;
      x = Number(X(p)); y = Number(Y(p));
      if (isFinite(x) && isFinite(y)) out.push([x, y]);
    }
    return out;
  }
  function dist(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }

  function strokeLen(pts) {
    var p = toPts(pts), s = 0, i;
    for (i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]);
    return s;
  }

  /** 호 길이 기준으로 고르게 n개의 점 */
  function resample(pts, n) {
    var p = toPts(pts), out = [], i, k, total, want, acc, seg, t;
    if (!p.length || !(n > 0)) return out;
    total = strokeLen(p);
    if (!total || p.length === 1) {
      for (i = 0; i < n; i++) out.push([p[0][0], p[0][1]]);
      return out;
    }
    k = 1; acc = 0; seg = dist(p[0], p[1]);
    for (i = 0; i < n; i++) {
      want = n === 1 ? 0 : total * i / (n - 1);
      while (k < p.length - 1 && acc + seg < want) { acc += seg; k++; seg = dist(p[k - 1], p[k]); }
      t = seg ? Math.min(1, Math.max(0, (want - acc) / seg)) : 0;
      out.push([p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t]);
    }
    return out;
  }

  /** 구간별 진행 방향 코사인의 평균(곡선·고리 획도 비교할 수 있게) */
  function directionCos(u, r, len) {
    var n = Math.max(2, Math.min(8, Math.round(len / 0.07)));
    var a = resample(u, n + 1), b = resample(r, n + 1), i, ax, ay, bx, by, m, sum = 0, cnt = 0;
    for (i = 0; i < n; i++) {
      ax = a[i + 1][0] - a[i][0]; ay = a[i + 1][1] - a[i][1];
      bx = b[i + 1][0] - b[i][0]; by = b[i + 1][1] - b[i][1];
      m = Math.sqrt((ax * ax + ay * ay) * (bx * bx + by * by));
      if (m > 1e-9) sum += (ax * bx + ay * by) / m;
      cnt++;
    }
    return cnt ? sum / cnt : 0;
  }

  /** Ramer-Douglas-Peucker: eps 안쪽의 흔들림을 지웁니다 */
  function simplify(p, eps) {
    if (p.length < 3) return p;
    var a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    var far = 0, at = 0, i, t, d;
    for (i = 1; i < p.length - 1; i++) {
      t = l2 ? Math.max(0, Math.min(1, ((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dy) / l2)) : 0;
      d = dist(p[i], [a[0] + dx * t, a[1] + dy * t]);
      if (d > far) { far = d; at = i; }
    }
    if (far <= eps) return [a, b];
    return simplify(p.slice(0, at + 1), eps).concat(simplify(p.slice(at), eps).slice(1));
  }

  function scriptOf(opts) { return SCRIPTS[opts && opts.script] || SCRIPTS.kana; }

  /** 부호 있는 넓이(끝과 시작을 이어서). 화면 좌표라 양수면 시계 방향입니다 */
  function signedArea(p) {
    var a = 0, i, j;
    for (i = 0; i < p.length; i++) { j = (i + 1) % p.length; a += p[i][0] * p[j][1] - p[j][0] * p[i][1]; }
    return a / 2;
  }

  /** 닫힌 획이면 본보기의 넓이, 아니면 0 */
  function loopArea(r, len) {
    if (r.length < 4 || dist(r[0], r[r.length - 1]) > CLOSED_GAP * len) return 0;
    var a = signedArea(r);
    return Math.abs(a) > CLOSED_AREA * len * len ? a : 0;
  }

  function thresholds(opts) {
    var base = scriptOf(opts)[opts && opts.mode === 'kids' ? 'kids' : 'work'], t = {}, k;
    for (k in base) t[k] = opts && typeof opts[k] === 'number' ? opts[k] : base[k];
    return t;
  }

  function matchStroke(user, ref, opts) {
    var u = toPts(user), r = toPts(ref), t = thresholds(opts);
    var refLen = strokeLen(r), uLen = strokeLen(u);
    var isDot = refLen < DOT_REF;
    if (!u.length || !r.length || (!isDot && uLen < 0.25 * refLen && uLen < 0.03)) {
      return { ok: false, reason: 'short', score: 0, d: { start: null, end: null, mean: null, cos: null } };
    }
    var isShort = refLen < SHORT_REF;
    var a = resample(u, 32), b = resample(r, 32), i, mean = 0;
    for (i = 0; i < 32; i++) mean += dist(a[i], b[i]);
    mean /= 32;
    var uf = u[0], ul = u[u.length - 1], rf = r[0], rl = r[r.length - 1];
    var d = { start: dist(uf, rf), end: dist(ul, rl), mean: mean, cos: directionCos(u, r, refLen) };
    var reversed = dist(uf, rl) + dist(ul, rf) < d.start + d.end && d.cos < 0;
    var startR = t.startR * (isShort ? SHORT_SCALE : 1), endR = t.endR * (isShort ? SHORT_SCALE : 1);
    var reason = null;
    if (isDot) reversed = false;
    /* 가나는 v15.1 동작을 그대로 두고, 알파벳·한자의 닫힌 획만 도는 방향을 따로 알려 줍니다 */
    var loop = opts && opts.script && opts.script !== 'kana' ? loopArea(r, refLen) : 0;
    var ua = loop ? signedArea(u) : 0;
    if (loop && ua * loop < 0 && Math.abs(ua) > TURN_AREA * Math.abs(loop)) reason = 'turn';
    else if (reversed || (!isShort && d.cos < t.minCos)) reason = 'dir';
    else if (d.start > startR) reason = 'start';
    else if (d.end > endR) reason = 'end';
    else if (!isShort && d.mean > t.meanD) reason = 'shape';
    /* 손 떨림을 지운 꺾은선의 길이가 지나치게 길면 왔다 갔다 한 낙서입니다 */
    else if (strokeLen(simplify(u, WOBBLE)) > refLen * t.maxLen + 0.12) reason = 'shape';
    var pen = (d.start / startR + d.end / endR + d.mean / t.meanD) / 6;
    var score = Math.max(0, Math.min(100, Math.round(100 * (1 - pen))));
    var res = { ok: !reason, score: score, d: d };
    if (reason) res.reason = reason;
    if (reason === 'turn') res.turn = loop < 0 ? 'ccw' : 'cw';   // 그려야 하는 방향
    return res;
  }

  /* ---------- 획순 세션 ---------- */
  function createStrokeSession(charData, opts) {
    var strokes = (charData && charData.s) || [];
    var o = opts || {};
    var session = {
      idx: 0,
      total: strokes.length,
      accept: function (userPts) {
        var idx = session.idx, j, m, later;
        if (idx >= session.total) return { ok: false, reason: 'done', idx: idx, done: true };
        m = matchStroke(userPts, strokes[idx], o);
        /* 뒤 획에 훨씬 더 가깝게 그었으면(평행한 가로획 등) 순서 오류로 봅니다 */
        var sc = scriptOf(o);
        for (j = idx + 1; j < session.total && j <= idx + sc.ahead; j++) {
          later = matchStroke(userPts, strokes[j], o);
          if (!later.ok) continue;
          if (!m.ok || (later.d.mean < m.d.mean * 0.6 && m.d.mean - later.d.mean > sc.orderGap)) {
            return { ok: false, reason: 'order', idx: idx, done: false, wrongOrder: j };
          }
        }
        if (!m.ok) {
          var no = { ok: false, reason: m.reason, score: m.score, idx: idx, done: false };
          if (m.turn) no.turn = m.turn;
          return no;
        }
        session.idx = idx + 1;
        return { ok: true, score: m.score, idx: session.idx, done: session.idx === session.total };
      },
      undo: function () { if (session.idx > 0) session.idx--; return session.idx; },
      reset: function () { session.idx = 0; },
      progress: function () { return session.total ? session.idx / session.total : 0; }
    };
    return session;
  }

  var CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';
  var HINTS = {
    order: ['{n} 획을 먼저 써요', '{n} 번 선부터 그려 볼까요? 🐣'],
    dir: ['획의 방향이 반대예요. 번호가 있는 쪽에서 시작해요', '반대 방향이에요! 번호 있는 곳에서 출발해요 🚀'],
    start: ['시작 위치가 달라요', '출발하는 곳을 다시 볼까요? 👀'],
    end: ['끝나는 위치를 확인해요', '어디에서 멈추는지 살펴봐요 🛑'],
    shape: ['본보기 선을 따라 그어 보세요', '연한 선을 살살 따라가 봐요 ✏️'],
    short: ['조금 더 길게 그어요', '선을 조금 더 길게 쭉 그려요 🌈'],
    turn: ['동그라미를 반대 방향으로 그렸어요. 시계 반대 방향으로 그려요', '동그라미를 반대 방향으로 그렸어요. 시계 반대 방향으로 그려요 🔄'],
    turncw: ['동그라미를 반대 방향으로 그렸어요. 시계 방향으로 그려요', '동그라미를 반대 방향으로 그렸어요. 시계 방향으로 그려요 🔄']
  };
  /** turn: 판정 결과의 res.turn ('cw' 는 b, p 처럼 시계 방향으로 그리는 동그라미) */
  function hintFor(reason, strokeNo, kids, turn) {
    var h = HINTS[reason === 'turn' && turn === 'cw' ? 'turncw' : reason] || HINTS.shape;
    var n = Number(strokeNo) || 1;
    return h[kids ? 1 : 0].replace('{n}', CIRCLED.charAt(n - 1) || String(n));
  }

  /* ---------- 성조 부호 ---------- */
  var TONES = {
    1: [[0.15, 0.5], [0.85, 0.5]],
    2: [[0.2, 0.8], [0.8, 0.2]],
    3: [[0.15, 0.35], [0.45, 0.75], [0.85, 0.25]],
    4: [[0.2, 0.2], [0.8, 0.8]]
  };
  /* minLen: 최소 길이(칸 대비), flat: 1성이 기울어도 되는 각, slant: 2·4성 각의 범위,
   * straight: 직선 획의 현/길이, dip·rise: 3성이 내려갔다 올라오는 높이(너비 대비) */
  var TONE_RULES = {
    kids: { minLen: 0.12, flat: 22, slant: [25, 80], straight: 0.88, dip: 0.18, rise: 0.25 },
    work: { minLen: 0.15, flat: 16, slant: [28, 76], straight: 0.93, dip: 0.22, rise: 0.30 }
  };

  /** 그은 선이 몇 성 모양인지. 어느 것도 아니면 0 (위치·크기는 보지 않습니다) */
  function toneShape(p, t) {
    var len = strokeLen(p), a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dy = b[1] - a[1];
    var q = resample(p, 41), i, low = 0, x0 = 1, x1 = 0, back = 0;
    for (i = 0; i < q.length; i++) {
      if (q[i][1] > q[low][1]) low = i;
      x0 = Math.min(x0, q[i][0]); x1 = Math.max(x1, q[i][0]);
      if (i) back += Math.max(0, q[i - 1][0] - q[i][0]);
    }
    var w = x1 - x0;
    /* 모든 성조는 왼쪽에서 오른쪽으로 씁니다 */
    if (dx <= 0 || back > 0.15 * w) return 0;
    /* 3성: 가운데에서 가장 낮아지는 V 또는 체크 모양 */
    var down = q[low][1] - a[1], up = q[low][1] - b[1];
    if (low > 4 && low < 34 && down > t.dip * w && up > t.rise * w) {
      var lx = (q[low][0] - x0) / w;
      var legs = dist(a, q[low]) + dist(q[low], b);
      return lx > 0.1 && lx < 0.75 && strokeLen(simplify(p, WOBBLE)) < legs * 1.15 ? 3 : 0;
    }
    if (Math.sqrt(dx * dx + dy * dy) < t.straight * strokeLen(simplify(p, WOBBLE)) || len <= 0) return 0;
    var deg = Math.atan2(-dy, dx) * 180 / Math.PI;    // 위로 올라가면 +
    if (Math.abs(deg) <= t.flat) return 1;
    if (deg >= t.slant[0] && deg <= t.slant[1]) return 2;
    if (-deg >= t.slant[0] && -deg <= t.slant[1]) return 4;
    return 0;
  }

  /** userStroke 는 점 배열(0..1), tone 은 1~4. { ok, best(알아본 성조, 0=없음), reason } */
  function judgeTone(userStroke, tone, opts) {
    var p = toPts(userStroke), t = TONE_RULES[opts && opts.mode === 'kids' ? 'kids' : 'work'];
    var want = Number(tone);
    if (p.length < 2 || strokeLen(p) < t.minLen) return { ok: false, best: 0, reason: 'short' };
    var best = toneShape(p, t);
    if (best === want) return { ok: true, best: best };
    var back = toneShape(p.slice().reverse(), t);
    return { ok: false, best: best, reason: !best && back === want ? 'dir' : 'shape' };
  }

  /* ---------- 비트맵 ---------- */
  function paintSeg(grid, G, ax, ay, bx, by, rad) {
    var x0 = Math.max(0, Math.floor(Math.min(ax, bx) - rad)), x1 = Math.min(G - 1, Math.ceil(Math.max(ax, bx) + rad));
    var y0 = Math.max(0, Math.floor(Math.min(ay, by) - rad)), y1 = Math.min(G - 1, Math.ceil(Math.max(ay, by) + rad));
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, x, y, px, py, t, ex, ey;
    for (y = y0; y <= y1; y++) {
      for (x = x0; x <= x1; x++) {
        px = x + 0.5 - ax; py = y + 0.5 - ay;
        t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0;
        ex = px - t * dx; ey = py - t * dy;
        if (ex * ex + ey * ey <= rad * rad) grid[y * G + x] = 1;
      }
    }
  }

  /** 획(0..1 좌표) 목록을 G×G 이진 격자로. widthCells 는 획 두께(칸). */
  function rasterize(strokes, G, widthCells) {
    G = G || GRID;
    var rad = (widthCells || BRUSH * G / GRID) / 2, grid = new Uint8Array(G * G), i, j, p;
    for (i = 0; strokes && i < strokes.length; i++) {
      p = toPts(strokes[i]);
      if (p.length === 1) paintSeg(grid, G, p[0][0] * G, p[0][1] * G, p[0][0] * G, p[0][1] * G, rad);
      for (j = 1; j < p.length; j++) paintSeg(grid, G, p[j - 1][0] * G, p[j - 1][1] * G, p[j][0] * G, p[j][1] * G, rad);
    }
    return grid;
  }

  function dilate(grid, G, r) {
    var out = new Uint8Array(G * G), offs = [], R = Math.floor(r), dx, dy, x, y, k, nx, ny;
    for (dy = -R; dy <= R; dy++) for (dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= r * r) offs.push(dx, dy);
    for (y = 0; y < G; y++) {
      for (x = 0; x < G; x++) {
        if (!grid[y * G + x]) continue;
        for (k = 0; k < offs.length; k += 2) {
          nx = x + offs[k]; ny = y + offs[k + 1];
          if (nx >= 0 && ny >= 0 && nx < G && ny < G) out[ny * G + nx] = 1;
        }
      }
    }
    return out;
  }

  function count(grid) { var n = 0, i; for (i = 0; i < grid.length; i++) if (grid[i]) n++; return n; }

  function bbox(grid, G) {
    var x0 = G, y0 = G, x1 = -1, y1 = -1, x, y;
    for (y = 0; y < G; y++) for (x = 0; x < G; x++) if (grid[y * G + x]) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    return { cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2, side: Math.max(x1 - x0 + 1, y1 - y0 + 1) };
  }

  function clampScale(s) { return Math.max(SCALE_MIN, Math.min(SCALE_MAX, s)); }

  /** 사용자 잉크의 외접 상자를 마스크 상자에 맞춰 옮기고 같은 비율로 늘립니다. */
  function alignInk(userGrid, maskGrid, G) {
    var u = bbox(userGrid, G), m = bbox(maskGrid, G);
    if (!u || !m) return userGrid;
    var s = clampScale(m.side / u.side), out = new Uint8Array(G * G), x, y, sx, sy;
    for (y = 0; y < G; y++) {
      for (x = 0; x < G; x++) {
        sx = Math.floor((x + 0.5 - m.cx) / s + u.cx);
        sy = Math.floor((y + 0.5 - m.cy) / s + u.cy);
        if (sx >= 0 && sy >= 0 && sx < G && sy < G && userGrid[sy * G + sx]) out[y * G + x] = 1;
      }
    }
    return out;
  }

  /** 획 좌표 상태에서 맞추면 획 두께가 변하지 않습니다. */
  function alignStrokes(strokes, maskGrid, G, width) {
    var list = [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, i, j, p;
    for (i = 0; i < strokes.length; i++) {
      p = toPts(strokes[i]);
      if (!p.length) continue;
      for (j = 0; j < p.length; j++) {
        x0 = Math.min(x0, p[j][0]); x1 = Math.max(x1, p[j][0]);
        y0 = Math.min(y0, p[j][1]); y1 = Math.max(y1, p[j][1]);
      }
      list.push(p);
    }
    var m = bbox(maskGrid, G);
    if (!list.length || !m) return list;
    var side = Math.max(x1 - x0, y1 - y0) * G;
    var s = side > 0 ? clampScale(Math.max(1, m.side - width) / side) : 1;
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return list.map(function (st) {
      return st.map(function (q) { return [(q[0] - cx) * s + m.cx / G, (q[1] - cy) * s + m.cy / G]; });
    });
  }

  /** 마스크 중 덮이지 않은 가장 큰 연결 덩어리의 칸 수 */
  function largestMissing(maskGrid, covered, G) {
    var seen = new Uint8Array(G * G), best = 0, i, n, c, x, y, dx, dy, j, stack;
    for (i = 0; i < G * G; i++) {
      if (!maskGrid[i] || covered[i] || seen[i]) continue;
      n = 0; stack = [i]; seen[i] = 1;
      while (stack.length) {
        c = stack.pop(); n++; x = c % G; y = (c - x) / G;
        for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || y + dy < 0 || x + dx >= G || y + dy >= G) continue;
          j = (y + dy) * G + x + dx;
          if (!seen[j] && maskGrid[j] && !covered[j]) { seen[j] = 1; stack.push(j); }
        }
      }
      if (n > best) best = n;
    }
    return best;
  }

  function shiftStrokes(list, dx, dy) {
    return list.map(function (st) { return st.map(function (p) { return [p[0] + dx, p[1] + dy]; }); });
  }
  function shiftGrid(grid, G, dx, dy) {
    var out = new Uint8Array(G * G), x, y;
    for (y = 0; y < G; y++) for (x = 0; x < G; x++) {
      if (grid[y * G + x] && x + dx >= 0 && y + dy >= 0 && x + dx < G && y + dy < G) out[(y + dy) * G + x + dx] = 1;
    }
    return out;
  }

  /* ---------- 선 따라 비교 ---------- */
  function features(strokes) {
    var out = [], i, j, p, len, n, q, a, b;
    for (i = 0; strokes && i < strokes.length; i++) {
      p = toPts(strokes[i]);
      if (!p.length) continue;
      len = strokeLen(p); n = Math.max(2, Math.round(len / 0.02) + 1);
      q = resample(p, n);
      var pts = [];
      for (j = 0; j < n; j++) {
        a = q[Math.max(0, j - 2)]; b = q[Math.min(n - 1, j + 2)];
        /* [x, y, 기울기, 점이라 기울기가 없음] */
        pts.push([q[j][0], q[j][1], Math.atan2(b[1] - a[1], b[0] - a[0]), len < 0.05]);
      }
      out.push({ len: len, step: len / (n - 1), pts: pts });
    }
    return out;
  }

  function extent(f) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    f.forEach(function (s) {
      s.pts.forEach(function (p) {
        x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
        y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
      });
    });
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  }

  /** from 의 점 중 to 와 만나는 비율과, 한 획에서 연달아 어긋난 가장 긴 길이 */
  function follow(from, to, t) {
    var all = [], worst = 0, hit = 0, n = 0, least = 1;
    to.forEach(function (s) { all.push.apply(all, s.pts); });
    from.forEach(function (s) {
      var cur = 0, own = 0;
      s.pts.forEach(function (p) {
        var k, q, dx, dy, d, ok = false;
        for (k = 0; k < all.length && !ok; k++) {
          q = all[k]; dx = p[0] - q[0]; dy = p[1] - q[1];
          if (dx * dx + dy * dy > t.tol * t.tol) continue;
          d = Math.abs(p[2] - q[2]) % Math.PI;
          ok = p[3] || q[3] || Math.min(d, Math.PI - d) <= t.ang;
        }
        n++;
        if (ok) { hit++; own++; cur = 0; } else { cur += s.step; worst = Math.max(worst, cur); }
      });
      least = Math.min(least, own / s.pts.length);
    });
    return { frac: n ? hit / n : 0, run: worst, least: least };
  }

  /** 다른 선과 떨어져 있는 짧은 획의 수 */
  function looseDots(f, maxLen) {
    return f.filter(function (s) {
      return s.len < maxLen && f.every(function (o) {
        return o === s || s.pts.every(function (p) {
          return o.pts.every(function (q) { return dist(p, q) > 0.05; });
        });
      });
    }).length;
  }

  /** 알파벳의 곧은 획(a, d 의 세로획 등)은 곧은 선으로 있어야 합니다. 동그라미의 옆구리로는 모자랍니다.
   * 조금 밀린 것은 허용해 ±0.06 안에서 가장 잘 맞는 자리를 찾습니다 */
  function straightFound(s, u, need) {
    var a = s.pts[0], b = s.pts[s.pts.length - 1], best = 0, dx, dy;
    /* 손 떨림은 지우고 곧은 획인지 봅니다 */
    if (dist(a, b) < 0.2 || simplify(s.pts, 0.025).length > 2) return true;
    for (dx = -4; dx <= 4 && best < need; dx++) for (dy = -4; dy <= 4 && best < need; dy++) {
      var moved = [{ step: s.step, pts: s.pts.map(function (p) { return [p[0] + dx * 0.015, p[1] + dy * 0.015, p[2], p[3]]; }) }];
      best = Math.max(best, follow(moved, u, { tol: 0.035, ang: 0.35 }).frac);
    }
    return best >= need;
  }

  /** 통과하면 '', 빠진 곳이 있으면 'coverage', 남는 선이 있으면 'outside' */
  function traceCheck(strokes, ref, t, latin) {
    var u = features(strokes), r = features(ref);
    if (!u.length || !r.length) return 'coverage';
    var bu = extent(u), br = extent(r);
    var k = Math.max(br.w, br.h) / Math.max(bu.w, bu.h, 1e-6);
    /* 가로세로 비율이 조금 다른 손글씨는 축마다 살짝 맞춰 줍니다 */
    function fit(want, have) {
      return want > 0.2 && have > 0.05 ? Math.max(k * 0.8, Math.min(k * 1.25, want / have)) : k;
    }
    var kx = fit(br.w, bu.w), ky = fit(br.h, bu.h);
    u.forEach(function (s) {
      s.len *= k; s.step *= k;
      s.pts.forEach(function (p) {
        p[0] = (p[0] - bu.cx) * kx + br.cx;
        p[1] = (p[1] - bu.cy) * ky + br.cy;
      });
    });
    var miss = follow(r, u, t), extra = follow(u, r, t);
    var dots = r.filter(function (s) { return s.len < 0.04; }).length;
    if (miss.run > t.run || miss.frac < t.frac || miss.least < t.each) return 'coverage';
    /* i, j 의 점: 있어야 할 점이 빠지거나, 없어야 할 점이 있으면 다른 글자입니다 */
    var loose = latin ? looseDots(u, TRACE_DOT) : 0;
    if (loose < dots) return 'coverage';
    if (latin && !r.every(function (s) { return straightFound(s, u, t.line); })) return 'coverage';
    if (latin && !u.every(function (s) { return straightFound(s, r, t.line); })) return 'outside';
    if (extra.run > t.run || extra.frac < t.frac || (latin && !dots && loose > 0)) return 'outside';
    return '';
  }

  function fail(reason) { return { ok: false, coverage: 0, outside: 1, area: 0, reason: reason }; }

  function evaluate(grid, maskGrid, wideM, nm, G, t) {
    var nu = count(grid);
    if (!nu) return fail('empty');
    var wideU = dilate(grid, G, R_USER * G / GRID), cov = 0, out = 0, i;
    for (i = 0; i < grid.length; i++) {
      if (maskGrid[i] && wideU[i]) cov++;
      if (grid[i] && !wideM[i]) out++;
    }
    var res = { ok: false, coverage: cov / nm, outside: out / nu, area: nu / nm };
    if (res.coverage < t.coverage || largestMissing(maskGrid, wideU, G) > t.missing * nm) res.reason = 'coverage';
    else if (res.outside > t.outside) res.reason = 'outside';
    else if (res.area < AREA_MIN || res.area > AREA_MAX) res.reason = 'area';
    else res.ok = true;
    return res;
  }

  /** user 는 획 배열 또는 G×G 격자. maskGrid 는 G×G 격자. */
  function scoreGlyph(user, maskGrid, opts) {
    opts = opts || {};
    var G = opts.G || (maskGrid ? Math.round(Math.sqrt(maskGrid.length)) : GRID);
    var t = GLYPH[opts.mode === 'kids' ? 'kids' : 'work'];
    var k = G / GRID, width = BRUSH * k;
    if (!maskGrid || !count(maskGrid)) return fail('empty');
    var raw = user instanceof Uint8Array, nm = count(maskGrid), wideM = dilate(maskGrid, G, R_MASK * k);
    var aligned = raw ? alignInk(user, maskGrid, G) : alignStrokes(user || [], maskGrid, G, width);
    var best = null, i, res, dx, dy;
    for (i = 0; i < NUDGES.length; i++) {
      dx = NUDGES[i][0] * NUDGE * k; dy = NUDGES[i][1] * NUDGE * k;
      res = evaluate(raw ? shiftGrid(aligned, G, Math.round(dx), Math.round(dy))
        : rasterize(shiftStrokes(aligned, dx / G, dy / G), G, width), maskGrid, wideM, nm, G, t);
      if (res.ok && !raw && maskGrid.ref) {
        var off = traceCheck(user, maskGrid.ref, TRACE[opts.mode === 'kids' ? 'kids' : 'work'], maskGrid.latin);
        if (off) { res.ok = false; res.reason = off; }
        return res;
      }
      if (res.ok || res.reason === 'empty') return res;
      if (!best) best = res;
    }
    return best;
  }

  /* ---------- 글자 마스크 (브라우저 전용) ---------- */
  function fontStack(lang) {
    var ja = '"Hiragino Sans","Noto Sans JP"', zh = '"PingFang SC","Noto Sans SC"';
    var cjk = lang === 'zh' ? zh + ',' + ja : ja + ',' + zh;
    return cjk + ',"Helvetica Neue",Arial,sans-serif';
  }
  /** Zhang-Suen 세선화: 글꼴 두께를 지우고 뼈대만 남깁니다. */
  function skeleton(grid, S) {
    var g = new Uint8Array(grid), changed = true, pass, x, y, i, k, p, b, a, del;
    var off = [-S, -S + 1, 1, S + 1, S, S - 1, -1, -S - 1];  // 위부터 시계 방향
    while (changed) {
      changed = false;
      for (pass = 0; pass < 2; pass++) {
        del = [];
        for (y = 1; y < S - 1; y++) for (x = 1; x < S - 1; x++) {
          i = y * S + x;
          if (!g[i]) continue;
          p = []; b = 0; a = 0;
          for (k = 0; k < 8; k++) { p.push(g[i + off[k]] ? 1 : 0); b += p[k]; }
          if (b < 2 || b > 6) continue;
          for (k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) a++;
          if (a !== 1) continue;
          if (pass === 0 ? (p[0] && p[2] && p[4]) || (p[2] && p[4] && p[6])
            : (p[0] && p[2] && p[6]) || (p[0] && p[4] && p[6])) continue;
          del.push(i);
        }
        for (k = 0; k < del.length; k++) g[del[k]] = 0;
        if (del.length) changed = true;
      }
    }
    return g;
  }

  /** S×S 글꼴 비트맵을 손글씨 획 두께의 G×G 마스크로 바꿉니다. */
  function normalizeWidth(src, S, G) {
    G = G || GRID;
    var sk = skeleton(src, S), out = new Uint8Array(G * G), f = G / S, rad = BRUSH * G / GRID / 2;
    var next = [1, S - 1, S, S + 1], seen = new Uint8Array(S * S), x, y, i, j, k, c, stack, has, sx, sy, n;
    function paint(a, b) {
      paintSeg(out, G, (a % S + 0.5) * f, (Math.floor(a / S) + 0.5) * f,
        (b % S + 0.5) * f, (Math.floor(b / S) + 0.5) * f, rad);
    }
    for (i = 0; i < S * S; i++) {
      if (!sk[i]) continue;
      paint(i, i);
      for (k = 0; k < 4; k++) { j = i + next[k]; if (j < S * S && sk[j] && Math.abs(j % S - i % S) <= 1) paint(i, j); }
    }
    /* 세선화에서 통째로 사라진 작은 점(i, j 의 점 등)은 중심에 다시 찍습니다 */
    for (i = 0; i < S * S; i++) {
      if (!src[i] || seen[i]) continue;
      stack = [i]; seen[i] = 1; has = false; sx = 0; sy = 0; n = 0;
      while (stack.length) {
        c = stack.pop(); x = c % S; y = (c - x) / S; sx += x; sy += y; n++;
        if (sk[c]) has = true;
        for (k = 0; k < 9; k++) {
          if (x + (k % 3) - 1 < 0 || x + (k % 3) - 1 >= S) continue;
          j = c + (k % 3) - 1 + (Math.floor(k / 3) - 1) * S;
          if (j >= 0 && j < S * S && src[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
        }
      }
      if (!has) { c = Math.round(sy / n) * S + Math.round(sx / n); paint(c, c); }
    }
    return out;
  }

  function glyphMask(ch, opts) {
    opts = opts || {};
    var G = opts.G || GRID;
    var cd = (opts.strokes && opts.strokes[ch]) || (opts.kana && opts.kana[ch]);
    if (cd && cd.s) {
      var mask = rasterize(cd.s, G, BRUSH * G / GRID);
      if (TRACE_CHARS.test(ch)) { mask.ref = cd.s; mask.latin = ch < '\u0080'; }
      return mask;
    }
    if (typeof document === 'undefined') return null;
    var S = G * 2, cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    var ctx = cv.getContext('2d');
    if (!ctx) return null;
    if (opts.lang) cv.lang = opts.lang === 'zh' ? 'zh-CN' : opts.lang;
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = Math.round(S * 0.78) + 'px ' + fontStack(opts.lang);
    ctx.fillText(ch, S / 2, S / 2);
    var data = ctx.getImageData(0, 0, S, S).data, grid = new Uint8Array(S * S), i;
    for (i = 0; i < S * S; i++) if (data[i * 4 + 3] > 100) grid[i] = 1;
    return normalizeWidth(grid, S, G);
  }

  /* ---------- 단어 ---------- */
  var SKIP = /^[\s!-\/:-@\[-`{-~\u00a1\u00b7\u00bf\u2010-\u206f\u3000-\u3004\u3008-\u3020\u3030\u303d\u30a0\u30fb\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65\uffe0-\uffee]$/;
  function cellsFor(text, lang) {
    var s = String(text == null ? '' : text), out = [], i, c, ch;
    if (s.normalize) s = s.normalize('NFC');
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      ch = c >= 0xd800 && c <= 0xdbff && i + 1 < s.length ? s.charAt(i) + s.charAt(++i) : s.charAt(i);
      if (!SKIP.test(ch)) out.push(ch);
    }
    return out;
  }

  function now() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  /** cellsInk: 칸마다 획 배열, masks: 칸마다 격자 */
  function judgeWord(cellsInk, masks, opts) {
    var t0 = now(), cells = [], ok = !!(masks && masks.length), i, r;
    for (i = 0; masks && i < masks.length; i++) {
      r = scoreGlyph((cellsInk && cellsInk[i]) || [], masks[i], opts);
      cells.push({ ok: r.ok, coverage: r.coverage, outside: r.outside, reason: r.reason });
      if (!r.ok) ok = false;
    }
    return { ok: ok, cells: cells, ms: now() - t0 };
  }

  return {
    PRESETS: PRESETS,
    SCRIPTS: SCRIPTS,
    TONES: TONES,
    judgeTone: judgeTone,
    createStrokeSession: createStrokeSession,
    GLYPH: GLYPH,
    TRACE: TRACE,
    G: GRID,
    resample: resample,
    strokeLen: strokeLen,
    matchStroke: matchStroke,
    createKanaSession: createStrokeSession,
    hintFor: hintFor,
    rasterize: rasterize,
    dilate: dilate,
    alignInk: alignInk,
    scoreGlyph: scoreGlyph,
    glyphMask: glyphMask,
    normalizeWidth: normalizeWidth,
    cellsFor: cellsFor,
    judgeWord: judgeWord
  };
});
