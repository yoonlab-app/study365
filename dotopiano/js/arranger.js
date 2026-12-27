// arranger.js — 5단계(입문·초급·중급·고급·전문가) 자동 편곡 엔진 (순수 JS, Node·브라우저 공용)
// 입력: { bpm, timeSig:[4,4], tracks:[{name, notes:[{b,d,m,v}]}] }  (b·d = 박(beat) 단위)
// 출력: { bpm, timeSig, keyFifths, totalBars, levels:[{key,name,bpm,transpose,notes:[[b,d,m,f,h]],stages:[...]}] }

export const LEVELS = [
  { key: 'L0', name: '입문',  scale: 0.60, min: 46, max: 96  },
  { key: 'L1', name: '초급',  scale: 0.75, min: 56, max: 112 },
  { key: 'L2', name: '중급',  scale: 0.90, min: 64, max: 126 },
  { key: 'L3', name: '고급',  scale: 1.00, min: 70, max: 160 },
  { key: 'L4', name: '전문가', scale: 1.00, min: 70, max: 200 },
];

const MAX_STAGE3_BARS = 48;
const MODES = {
  major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  minor: [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
};
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const SOLFEGE = ['도', '도#', '레', '레#', '미', '파', '파#', '솔', '솔#', '라', '라#', '시'];
const SOLFEGE_FLAT = ['도', '레b', '레', '미b', '미', '파', '솔b', '솔', '라b', '라', '시b', '시'];

export function solfegeOf(midi, useFlat) {
  const pc = ((midi % 12) + 12) % 12;
  return (useFlat ? SOLFEGE_FLAT : SOLFEGE)[pc];
}
export function noteName(midi, useFlat) {
  const pc = ((midi % 12) + 12) % 12;
  return (useFlat ? FLAT_NAMES : SHARP_NAMES)[pc] + (Math.floor(midi / 12) - 1);
}
export function isSharp(pc) { return [1, 3, 6, 8, 10].includes(((pc % 12) + 12) % 12); }
export function whiteIndex(m) {
  const pc = ((m % 12) + 12) % 12, oct = Math.floor(m / 12);
  const w = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][pc];
  return oct * 7 + w;
}
const q = (n, g = 0.25) => Math.round(n / g) * g;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- key detection (Krumhansl-Schmuckler)
export function detectKey(pcWeights) {
  let best = { fifths: 0, mode: 'major', score: -Infinity };
  for (let r = 0; r < 12; r++) {
    for (const mode of ['major', 'minor']) {
      const prof = MODES[mode];
      let s = 0;
      for (let i = 0; i < 12; i++) s += pcWeights[(r + i) % 12] * prof[i];
      if (s > best.score) best = { root: r, mode, score: s };
    }
  }
  const majorFifth = ((best.root * 7) % 12 + 12) % 12; // root → circle of fifths index for major
  const fifthsMajor = majorFifth > 6 ? majorFifth - 12 : majorFifth;
  // minor key: relative major is root+3
  const fifths = best.mode === 'major' ? fifthsMajor : (((best.root + 3) * 7) % 12 > 6 ? (((best.root + 3) * 7) % 12) - 12 : ((best.root + 3) * 7) % 12);
  return { fifths, mode: best.mode, root: best.root };
}
function keyName(fifths, mode) {
  const maj = { '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', '0': 'C', '1': 'G', '2': 'D', '3': 'A', '4': 'E', '5': 'B', '6': 'F#', '7': 'C#' };
  const min = { '-7': 'Abm', '-6': 'Ebm', '-5': 'Bbm', '-4': 'Fm', '-3': 'Cm', '-2': 'Gm', '-1': 'Dm', '0': 'Am', '1': 'Em', '2': 'Bm', '3': 'F#m', '4': 'C#m', '5': 'G#m', '6': 'D#m', '7': 'A#m' };
  return mode === 'minor' ? (min[String(fifths)] || 'Am') : (maj[String(fifths)] || 'C');
}
// key에 임시표가 3개 이상이면 임시표가 가장 적어지는 방향으로 반음 이조한다 (입문·초급용)
export function normFifths(x) { let v = ((x % 12) + 12) % 12; if (v > 6) v -= 12; return v; }
export function transposeToC(fifths) {
  if (Math.abs(fifths) < 3) return { delta: 0, fifths };
  let best = { delta: 0, fifths, abs: Math.abs(fifths) };
  for (let t = -6; t <= 6; t++) {
    const nf = normFifths(fifths + 7 * t);
    const abs = Math.abs(nf) + Math.abs(t) * 0.01;
    if (abs < best.abs) best = { delta: t, fifths: nf, abs };
  }
  return { delta: best.delta, fifths: best.fifths };
}

// ---- chord detection
const CHORD_TEMPLATES = [
  { q: '',    iv: [0, 4, 7] },
  { q: 'm',   iv: [0, 3, 7] },
  { q: '7',   iv: [0, 4, 7, 10] },
  { q: 'm7',  iv: [0, 3, 7, 10] },
  { q: 'maj7',iv: [0, 4, 7, 11] },
  { q: 'dim', iv: [0, 3, 6] },
  { q: 'sus4',iv: [0, 5, 7] },
  { q: 'sus2',iv: [0, 2, 7] },
];
function matchChord(weights) {
  let total = 0; for (let i = 0; i < 12; i++) total += weights[i];
  if (total < 0.2) return null;
  let best = null;
  for (let root = 0; root < 12; root++) {
    for (const tpl of CHORD_TEMPLATES) {
      let inW = 0, outW = 0;
      for (let i = 0; i < 12; i++) {
        const rel = ((i - root) % 12 + 12) % 12;
        if (tpl.iv.includes(rel)) inW += weights[i]; else outW += weights[i];
      }
      let score = (inW - outW * 0.6) / total - tpl.iv.length * 0.01;
      // root 가중치 보정
      if (weights[root] > 0) score += 0.05 * (weights[root] / total);
      if (!best || score > best.score) best = { root, q: tpl.q, iv: tpl.iv, score, frac: inW / total };
    }
  }
  return best && best.frac >= 0.55 ? best : null;
}
function chordTones(ch) {
  // root 기준 반음 배열(0, 3or4, 7, ...) 반환
  return ch ? ch.iv : [0, 4, 7];
}

// ---- helpers on note lists
function groupByOnset(notes) {
  const out = [];
  for (const n of notes) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.b - n.b) < 1e-6) last.notes.push(n);
    else out.push({ b: n.b, notes: [n] });
  }
  return out;
}
function trackStats(t) {
  const g = groupByOnset(t.notes);
  const mono = g.filter(x => x.notes.length === 1).length / Math.max(1, g.length);
  const avg = t.notes.reduce((a, n) => a + n.m, 0) / Math.max(1, t.notes.length);
  const nm = (t.name || '').toLowerCase();
  let hint = 0;
  if (/melod|vocal|lead|main|voix|rh\b|right|ピアノ|보컬|멜로/.test(nm)) hint += 2;
  if (/bass|left|lh\b|accomp|반주|왼손/.test(nm)) hint -= 2;
  return { g, mono, avg, count: t.notes.length, score: hint + mono * 1.5 + (avg - 60) / 24 + Math.min(1, t.notes.length / 400) };
}

// ---- fingering
function assignFingersHand(notes, hand) {
  // notes: [{b,m,...}] 정렬 필요 (b asc, 같은 b 안에서 m asc)
  notes.sort((a, b) => a.b - b.b || a.m - b.m);
  let anchor = null;
  let i = 0;
  while (i < notes.length) {
    const b = notes[i].b; let j = i;
    while (j < notes.length && notes[j].b === b) j++;
    const grp = notes.slice(i, j).sort((x, y) => x.m - y.m);
    const wmin = whiteIndex(grp[0].m), wmax = whiteIndex(grp[grp.length - 1].m);
    if (anchor === null) anchor = Math.max(wmin, wmax - 4);
    if (wmax > anchor + 4) anchor = wmax - 4;
    if (wmin < anchor) anchor = wmin;
    let fingers = hand === 'r'
      ? grp.map(n => whiteIndex(n.m) - anchor + 1)
      : grp.map(n => 5 - (whiteIndex(n.m) - anchor));
    if (grp.length > 1) {
      if (hand === 'r') {
        for (let k = 1; k < fingers.length; k++) if (fingers[k] <= fingers[k - 1]) fingers[k] = fingers[k - 1] + 1;
        if (fingers[fingers.length - 1] > 5) {
          fingers[fingers.length - 1] = 5;
          for (let k = fingers.length - 2; k >= 0; k--) if (fingers[k] >= fingers[k + 1]) fingers[k] = fingers[k + 1] - 1;
        }
      } else {
        for (let k = 1; k < fingers.length; k++) if (fingers[k] >= fingers[k - 1]) fingers[k] = fingers[k - 1] - 1;
        if (fingers[fingers.length - 1] < 1) {
          fingers[fingers.length - 1] = 1;
          for (let k = fingers.length - 2; k >= 0; k--) if (fingers[k] <= fingers[k + 1]) fingers[k] = fingers[k + 1] + 1;
        }
      }
      fingers = fingers.map(f => clamp(f, 1, 5));
    } else fingers = [clamp(fingers[0], 1, 5)];
    grp.forEach((n, k) => { n.f = fingers[k]; });
    i = j;
  }
  return notes;
}

// ---- octave shift helper: median을 [lo, hi]로
function octaveShift(notes, lo, hi) {
  if (!notes.length) return 0;
  const sorted = notes.map(n => n.m).sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  let mid = (lo + hi) / 2, sh = 0;
  while (med + sh + 12 <= hi && med + sh < mid) sh += 12;
  while (med + sh > hi) sh -= 12;
  while (med + sh < lo) sh += 12;
  return sh;
}

// ---- main
export function arrangeSong(song) {
  let [num, den] = song.timeSig && song.timeSig.length === 2 ? song.timeSig : [4, 4];
  const okSig = (num === 4 && den === 4) || (num === 3 && den === 4) || (num === 6 && den === 8) || (num ===2 && den === 4);
  if (!okSig) { num = 4; den = 4; } // 이상한 박자(1/8 등)는 4/4로 다듬는다
  const bpb = Math.max(1, num * (4 / Math.max(1, den))); // 한 마디의 박 수 (4/4→4, 3/4→3, 6/8→3)
  const bpm = song.bpm && song.bpm > 20 ? Math.round(song.bpm) : 100;
  const tracksIn = (song.tracks || []).filter(t => t.notes && t.notes.length);

  // 1) 양자화 + 마디 시작 정렬
  const tracks = tracksIn.map(t => ({
    name: t.name || '',
    notes: t.notes.map(n => ({ b: q(n.b), d: Math.max(0.25, q(n.d)), m: Math.round(n.m), v: n.v || 70 })),
  }));
  let all = tracks.flatMap(t => t.notes);
  if (!all.length) throw new Error('empty song');
  const minB = Math.min(...all.map(n => n.b));
  const barOff = Math.floor(minB / bpb + 1e-6) * bpb;
  for (const t of tracks) for (const n of t.notes) n.b = q(n.b - barOff);
  all = tracks.flatMap(t => t.notes);
  const maxEnd = Math.max(...all.map(n => n.b + n.d));
  let totalBars = Math.max(1, Math.ceil(maxEnd / bpb - 1e-6));
  for (const t of tracks) t.notes = t.notes.filter(n => n.b < totalBars * bpb);
  // 2) 키 분석
  const pcW = new Array(12).fill(0);
  for (const n of all) pcW[((n.m % 12) + 12) % 12] += Math.min(n.d, 2);
  const keyInfo = detectKey(pcW);
  const useFlat = keyInfo.fifths < 0;
  // 3) 멜로디 트랙 선정
  const stats = tracks.map(t => trackStats(t));
  let melodyIdx = 0, bestScore = -Infinity;
  stats.forEach((s, i) => { if (s.score > bestScore) { bestScore = s.score; melodyIdx = i; } });
  const melodyTrack = tracks[melodyIdx];
  const otherTracks = tracks.filter((_, i) => i !== melodyIdx);
  // 4) 멜로디(단선율)와 오른손 여분 음/반주 음 분리
  let melody = [], rhExtra = [], acc = [];
  const oneTrack = tracks.length === 1;
  {
    const g = groupByOnset(melodyTrack.notes.slice().sort((a, b) => a.b - b.b || b.m - a.m));
    for (const grp of g) {
      const ns = grp.notes.slice().sort((a, b) => b.m - a.m);
      melody.push({ ...ns[0], b: grp.b });
      for (let k = 1; k < ns.length; k++) rhExtra.push({ ...ns[k], b: grp.b });
    }
    for (const t of otherTracks) for (const n of t.notes) acc.push({ ...n });
    if (oneTrack) acc = rhExtra.slice(); // 한 트랙이면 화음의 아래 음들이 반주
    // 멜로디 길이 정리: 다음 멜로디 음까지, 최대 2박
    for (let i = 0; i < melody.length; i++) {
      const next = melody[i + 1];
      let d = melody[i].d;
      if (next) d = Math.min(d, Math.max(0.25, next.b - melody[i].b));
      melody[i].d = clamp(q(d), 0.25, i === melody.length - 1 ? 4 : 2);
    }
  }
  // 4.5) 멜로디가 늦게 시작하는 인트로 구간은 잘라낸다 (1마디만 여유로 남김)
  {
    const mStart = Math.min(...melody.map(n => n.b));
    const skipBars = Math.floor(mStart / bpb + 1e-6) - 1;
    if (skipBars > 0) {
      const trim = skipBars * bpb;
      const cut = (arr) => { for (const n of arr) n.b -= trim; const k = arr.filter(n => n.b >= 0); arr.length = 0; arr.push(...k); };
      cut(melody); cut(rhExtra); cut(acc);
      for (const t of tracks) { cut(t.notes); }
      totalBars = Math.max(1, totalBars - skipBars);
    }
  }

  // 5) 반주가 비어 있으면(멜로디만 있는 파일) 1번 트랙 전체를 반주 후보로
  if (!acc.length) acc = melodyTrack.notes.map(n => ({ ...n }));
  // 6) 화음(반마디 단위)
  const halves = totalBars * 2;
  const chords = new Array(halves).fill(null);
  {
    let prev = null;
    for (let h = 0; h < halves; h++) {
      const t0 = (h * bpb) / 2, t1 = t0 + bpb / 2;
      const w = new Array(12).fill(0);
      for (const n of acc) {
        const ov = Math.min(t1, n.b + n.d) - Math.max(t0, n.b);
        if (ov > 0.05) w[((n.m % 12) + 12) % 12] += Math.min(ov, 1);
      }
      for (const n of melody) { // 멜로디 음도 화성 풍부하게 소량 반영
        const ov = Math.min(t1, n.b + n.d) - Math.max(t0, n.b);
        if (ov > 0.05) w[((n.m % 12) + 12) % 12] += Math.min(ov, 0.5) * 0.6;
      }
      const m = matchChord(w);
      if (m) prev = m;
      chords[h] = prev ? { root: prev.root, q: prev.q, iv: prev.iv } : null;
    }
    // 앞쪽 빈 칸은 처음 유효한 코드로 채움
    const firstValid = chords.find(c => c);
    for (let h = 0; h < halves; h++) if (!chords[h]) chords[h] = firstValid || { root: 0, q: '', iv: [0, 4, 7] };
  }
  const chordAt = (beat) => chords[clamp(Math.floor(beat / (bpb / 2)), 0, halves - 1)] || { root: 0, q: '', iv: [0, 4, 7] };
  // 7) 후렴 구간 찾기 (저장 한도 48마디 안에서)
  const effBars = Math.min(totalBars, MAX_STAGE3_BARS);
  const chorus = findChorus(melody, bpb, effBars);
  // 8) 5단계 만들기
  const levels = [];
  for (const LV of LEVELS) {
    const idx = LEVELS.indexOf(LV);
    let notesRaw = []; // [{b,d,m,f,h}]
    let transpose = 0, fifthsOut = keyInfo.fifths;
    const lvBpm = clamp(Math.round(bpm * LV.scale), LV.min, LV.max);

    if (idx === 0) { // 입문
      const tr = transposeToC(keyInfo.fifths);
      transpose = tr.delta; fifthsOut = tr.fifths;
      const mel = melody.map(n => ({ b: n.b, d: n.d, m: n.m + transpose }));
      const sh = octaveShift(mel, 60, 70);
      for (const n of mel) n.m += sh;
      notesRaw = buildIntro(mel, bpb, totalBars).map(n => ({ ...n, h: 'r' }));
      if (notesRaw.length < Math.min(8, melody.length)) {
        notesRaw = buildBeginnerMelody(mel, bpb).map(n => ({ ...n, h: 'r' }));
      }
    } else if (idx === 1) { // 초급
      const tr = transposeToC(keyInfo.fifths);
      transpose = tr.delta; fifthsOut = tr.fifths;
      const mel = melody.map(n => ({ b: n.b, d: n.d, m: n.m + transpose }));
      const sh = octaveShift(mel, 60, 72);
      for (const n of mel) n.m += sh;
      const rh = buildBeginnerMelody(mel, bpb);
      const lh = buildRootBass(chords, bpb, totalBars).map(n => ({ ...n, m: n.m + transpose }));
      notesRaw = [...rh.map(n => ({ ...n, h: 'r' })), ...lh.map(n => ({ ...n, h: 'l' }))];
    } else if (idx === 2) { // 중급
      transpose = 0; fifthsOut = keyInfo.fifths;
      const mel = melody.map(n => ({ ...n }));
      const sh = octaveShift(mel, 60, 76);
      for (const n of mel) n.m += sh;
      const rh = buildBeginnerMelody(mel, bpb);
      // 강박 2음 화음
      for (const n of rh.slice()) {
        const inBar = ((n.b % bpb) + bpb) % bpb;
        if (inBar !== 0 && inBar !== 2) continue;
        const ch = chordAt(n.b);
        const tones = chordTones(ch).map(iv => (ch.root + iv) % 12);
        let best = null;
        for (let p = n.m - 3; p >= n.m - 9; p--) if (tones.includes(((p % 12) + 12) % 12)) { best = p; break; }
        if (best !== null) rh.push({ b: n.b, d: n.d, m: best });
      }
      const lh = buildBlockTriads(chords, bpb, totalBars);
      notesRaw = [...rh.map(n => ({ ...n, h: 'r' })), ...lh.map(n => ({ ...n, h: 'l' }))];
    } else if (idx === 3) { // 고급
      transpose = 0; fifthsOut = keyInfo.fifths;
      const mel = melody.map(n => ({ ...n }));
      const sh = octaveShift(mel, 62, 79);
      for (const n of mel) n.m += sh;
      const rh = buildFullMelody(mel);
      const lh = buildArpeggio(chords, bpb, totalBars);
      notesRaw = [...rh.map(n => ({ ...n, h: 'r' })), ...lh.map(n => ({ ...n, h: 'l' }))];
    } else { // 전문가: 원곡 그대로
      transpose = 0; fifthsOut = keyInfo.fifths;
      notesRaw = buildOriginal(tracks, melodyIdx, bpb, totalBars);
    }
    // 48마디까지만 저장 (파트3 전체 = 최대 48마디)
    const maxBeat = MAX_STAGE3_BARS * bpb;
    notesRaw = notesRaw.filter(n => n.b < maxBeat && n.m >= 21 && n.m <= 108).map(n => ({ ...n, b: q(n.b) }));
    // 손가락 번호
    for (const hand of ['r', 'l']) {
      const hs = notesRaw.filter(n => n.h === hand && n.f === undefined).map(n => ({ b: n.b, m: n.m, ref: n }));
      if (hs.length) { assignFingersHand(hs, hand); hs.forEach(x => { x.ref.f = x.ref.f ?? x.f; }); }
    }
    // 중복(같은 손·같은 박·같은 음) 제거
    const seenN = new Set(); notesRaw = notesRaw.filter(n => { const k = n.h + '|' + n.b + '|' + n.m; if (seenN.has(k)) return false; seenN.add(k); return true; });
    for (const n of notesRaw) if (!n.f) n.f = 3;

    // 스테이지 3개: 파트1 앞부분, 파트2 후렴, 파트3 전체
    const p1End = Math.min(16, totalBars);
    const cStart = chorus.start, cLen = chorus.len;
    const stages = [
      { key: LV.key + '-1', name: '파트 1', sub: '앞부분', from: 1, to: p1End },
      { key: LV.key + '-2', name: '파트 2', sub: '후렴', from: cStart + 1, to: cStart + cLen },
      { key: LV.key + '-3', name: '완곡 마스터', sub: '처음부터 끝까지', master: true, from: 1, to: Math.min(MAX_STAGE3_BARS, totalBars) },
    ];
    for (const st of stages) {
      const b0 = (st.from - 1) * bpb, b1 = st.to * bpb;
      st.noteCount = notesRaw.filter(n => n.b >= b0 && n.b < b1).length;
      st.measures = st.to - st.from + 1;
    }
    levels.push({ key: LV.key, name: LV.name, bpm: lvBpm, transpose, fifths: fifthsOut, useFlat: fifthsOut < 0, notes: notesRaw.map(n => [n.b, n.d, n.m, n.f, n.h === 'r' ? 0 : 1]), stages });
  }

  return {
    bpm, timeSig: [num, den], bpb, keyFifths: keyInfo.fifths, keyMode: keyInfo.mode,
    keyName: keyName(keyInfo.fifths, keyInfo.mode), useFlat,
    totalBars, levels,
  };
}

// ---------- level builders ----------

function buildIntro(melody, bpb, totalBars) {
  // 강박(마디 첫 박·셋째 박)의 긴 음 위주로 추리고, 반복 음은 하나로 합침
  const perBar = [];
  for (let bar = 0; bar < totalBars; bar++) {
    const b0 = bar * bpb, b1 = b0 + bpb;
    const inBar = melody.filter(n => n.b >= b0 - 1e-6 && n.b < b1 - 1e-6);
    if (!inBar.length) continue;
    const first = inBar.find(n => Math.abs(n.b - b0) < 1e-6) || inBar[0];
    const picked = [first];
    if (bpb >= 4) {
      const second = inBar.find(n => n.b >= b0 + bpb / 2 - 1e-6);
      if (second && second !== first) picked.push(second);
    }
    for (const n of picked) perBar.push({ b: n.b, d: n.d, m: n.m });
  }
  // 반복 음 합치기 + 길이 1~2박으로 정규화
  const out = [];
  for (const n of perBar) {
    const last = out[out.length - 1];
    if (last && last.m === n.m && n.b - last.b <= bpb) { last.hold = true; continue; }
    out.push({ b: n.b, d: n.d, m: n.m, hold: false });
  }
  for (let i = 0; i < out.length; i++) {
    const n = out[i], next = out[i + 1];
    let d = next ? Math.min(2, next.b - n.b) : 2;
    d = Math.max(1, Math.round(d * 2) / 2);
    n.d = d;
    if (next && n.b + n.d > next.b) n.d = Math.max(0.5, next.b - n.b);
  }
  return out.map(({ b, d, m }) => ({ b, d, m }));
}

function buildBeginnerMelody(melody, bpb) {
  // 8분음표 눈금으로 단순화 (16분음표는 8분음표로 합침), 길이는 다음 음까지
  const snapped = [];
  for (const n of melody) {
    const b = q(n.b, 0.5), d = Math.max(0.5, q(n.d, 0.5));
    const last = snapped[snapped.length - 1];
    if (last && Math.abs(last.b - b) < 1e-6) { if (n.m > last.m) last.m = n.m; continue; }
    snapped.push({ b, d, m: n.m });
  }
  for (let i = 0; i < snapped.length; i++) {
    const next = snapped[i + 1];
    let d = next ? Math.min(Math.max(0.5, next.b - snapped[i].b), 2) : Math.min(2, Math.max(0.5, snapped[i].d));
    snapped[i].d = Math.max(0.25, Math.round(d * 4) / 4);
  }
  return snapped;
}

function buildFullMelody(melody) {
  const snapped = [];
  for (const n of melody) {
    const b = q(n.b, 0.25), d = Math.max(0.25, q(n.d, 0.25));
    const last = snapped[snapped.length - 1];
    if (last && Math.abs(last.b - b) < 1e-6) { if (n.m > last.m) last.m = n.m; continue; }
    snapped.push({ b, d, m: n.m });
  }
  for (let i = 0; i < snapped.length; i++) {
    const next = snapped[i + 1];
    let d = snapped[i].d;
    if (next) d = Math.min(d, next.b - snapped[i].b);
    snapped[i].d = Math.max(0.25, d);
  }
  return snapped;
}

// 베이스 음: 코드 루트를 C2~B2(36~47) 사이로
function bassPitch(rootPc, lo = 36) {
  return lo + (((rootPc - lo) % 12) + 12) % 12;
}

function buildRootBass(chords, bpb, totalBars) {
  const out = [];
  for (let bar = 0; bar < totalBars; bar++) {
    const c0 = chords[bar * 2], c1 = chords[bar * 2 + 1];
    const same = c0 && c1 && c0.root === c1.root && c0.q === c1.q;
    if (same || bpb < 4) {
      out.push({ b: bar * bpb, d: bpb, m: bassPitch(c0.root) });
    } else {
      out.push({ b: bar * bpb, d: bpb / 2, m: bassPitch(c0.root) });
      out.push({ b: bar * bpb + bpb / 2, d: bpb / 2, m: bassPitch(c1.root) });
    }
  }
  return out;
}

function triadVoicing(ch, prevTop) {
  // root·3도·5도 음을 [48..64] 근처의 가까운 자리바꿈으로
  const iv = chordTones(ch).slice(0, 3);
  let best = null;
  for (let inv = 0; inv < 3; inv++) {
    const ord = [0, 1, 2].map(k => iv[(k + inv) % 3]);
    let base = 48 + ((ch.root - 48) % 12 + 12) % 12;
    // ord 순서대로 반음 누적
    let pitches = [base];
    for (let k = 1; k < 3; k++) {
      let d = (ord[k] - ord[k - 1] + 12) % 12; if (d === 0) d = 12;
      pitches.push(pitches[k - 1] + d);
    }
    // 전체를 옥타브 단위로 올리거나 내려 [50..64]에 맞춤
    while (pitches[0] < 50) pitches = pitches.map(p => p + 12);
    while (pitches[2] > 66) pitches = pitches.map(p => p - 12);
    if (pitches[0] < 43) pitches = pitches.map(p => p + 12);
    const top = pitches[2];
    const cost = prevTop == null ? Math.abs(top - 59) : Math.abs(top - prevTop) + Math.abs(pitches[0] - (prevTop - 7)) * 0.2;
    if (!best || cost < best.cost) best = { pitches, cost, top };
  }
  return best;
}
function buildBlockTriads(chords, bpb, totalBars) {
  const out = [];
  let prevTop = null;
  for (let bar = 0; bar < totalBars; bar++) {
    const c0 = chords[bar * 2], c1 = chords[bar * 2 + 1];
    const same = c0.root === c1.root && c0.q === c1.q;
    if (same) {
      const v = triadVoicing(c0, prevTop); prevTop = v.top;
      for (const p of v.pitches) out.push({ b: bar * bpb, d: bpb, m: p });
    } else {
      const v0 = triadVoicing(c0, prevTop); prevTop = v0.top;
      for (const p of v0.pitches) out.push({ b: bar * bpb, d: bpb / 2, m: p });
      const v1 = triadVoicing(c1, prevTop); prevTop = v1.top;
      for (const p of v1.pitches) out.push({ b: bar * bpb + bpb / 2, d: bpb / 2, m: p });
    }
  }
  return out;
}

function buildArpeggio(chords, bpb, totalBars) {
  // 8분음표 아르페지오: 낮은 근음 → 5도 → 3도(한 옥타브 위) → 5도 반복
  const out = [];
  for (let bar = 0; bar < totalBars; bar++) {
    const c0 = chords[bar * 2], c1 = chords[bar * 2 + 1];
    const same = c0.root === c1.root && c0.q === c1.q;
    const segs = same ? [{ c: c0, b: bar * bpb, len: bpb }] : [{ c: c0, b: bar * bpb, len: bpb / 2 }, { c: c1, b: bar * bpb + bpb / 2, len: bpb / 2 }];
    for (const sg of segs) {
      const ch = sg.c; const iv = chordTones(ch);
      const third = iv[1] ?? 4, fifth = iv[2] ?? 7;
      const bass = bassPitch(ch.root, 40);
      const pattern = [bass, bass + fifth, bass + 12 + third - 12 + 12, bass + fifth + 12, bass + 12, bass + fifth + 12, bass + 12 + third, bass + fifth + 12];
      // 더 단순하고 듣기 좋은 4음 반복: [근음, 5도, 3도(위), 5도] 를 두 번
      const four = [bass, bass + fifth, bass + 12 + third, bass + fifth + 12];
      const steps = Math.max(1, Math.round(sg.len / 0.5));
      for (let k = 0; k < steps; k++) out.push({ b: sg.b + k * 0.5, d: 0.5, m: four[k % 4] });
    }
  }
  return out;
}

function buildOriginal(tracks, melodyIdx, bpb, totalBars) {
  const out = [];
  const multi = tracks.length > 1;
  tracks.forEach((t, ti) => {
    const g = groupByOnset(t.notes.slice().sort((a, b) => a.b - b.b || b.m - a.m));
    for (const grp of g) {
      const ns = grp.notes.slice().sort((a, b) => b.m - a.m);
      if (multi) {
        const hand = ti === melodyIdx ? 'r' : 'l';
        for (const n of ns) out.push({ b: n.b, d: Math.min(n.d, 4), m: n.m, h: hand });
      } else {
        out.push({ b: ns[0].b, d: Math.min(ns[0].d, 4), m: ns[0].m, h: 'r' });
        for (let k = 1; k < ns.length; k++) out.push({ b: ns[k].b, d: Math.min(ns[k].d, 4), m: ns[k].m, h: 'l' });
      }
    }
  });
  return out;
}

// ---------- chorus ----------
function findChorus(melody, bpb, totalBars) {
  const w = totalBars >= 32 ? 16 : totalBars >= 12 ? 8 : Math.max(2, Math.floor(totalBars / 2));
  if (totalBars <= w + 4) return { start: Math.min(4, Math.max(0, totalBars - w)), len: Math.min(w, totalBars) };
  const vec = [];
  for (let bar = 0; bar < totalBars; bar++) {
    const v = new Float32Array(12); let cnt = 0;
    for (const n of melody) {
      if (n.b >= bar * bpb && n.b < (bar + 1) * bpb) { v[((n.m % 12) + 12) % 12] += 1; cnt++; }
    }
    const norm = Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1;
    vec.push({ v: Array.from(v).map(x => x / norm), cnt });
  }
  const cos = (a, b) => { let s = 0; for (let i = 0; i < 12; i++) s += a[i] * b[i]; return s; };
  const winVec = (s) => { const v = new Array(12).fill(0); for (let i = s; i < s + w; i++) for (let k = 0; k < 12; k++) v[k] += vec[i].v[k]; const n = Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1; return v.map(x => x / n); };
  const starts = [];
  for (let s = 0; s + w <= totalBars; s += 2) starts.push(s);
  let best = { start: 0, score: -Infinity };
  for (const s of starts) {
    const vs = winVec(s);
    let simMax = 0, dense = 0;
    for (let bar = s; bar < s + w; bar++) dense += vec[bar].cnt;
    for (const o of starts) {
      if (Math.abs(o - s) < w) continue;
      simMax = Math.max(simMax, cos(vs, winVec(o)));
    }
    let avgSim = 0, n = 0;
    for (const o of starts) { if (Math.abs(o - s) < w) continue; avgSim += cos(vs, winVec(o)); n++; }
    avgSim = n ? avgSim / n : 0;
    const score = avgSim * 2 + simMax + dense / (w * 8) * 0.3 + (s >= totalBars * 0.25 && s <= totalBars * 0.75 ? 0.15 : 0);
    if (score > best.score) best = { start: s, score };
  }
  return { start: best.start, len: w };
}

// ---------- 텍스트 입력 (멜로디·코드) → song ----------
const SOL_KO = { '도': 0, '레': 2, '미': 4, '파': 5, '솔': 7, '라': 9, '시': 11 };
const NOTE_EN = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function parseTextMelody(text) {
  // 예: "멜로디: 솔 솔 라 라 | 솔 솔 미 -"  → [{b, d, m}]
  const src = text.split(/\n/).find(l => /멜로디|melody/i.test(l)) || text;
  const toks = src.replace(/^[^:]*:/, '').trim().split(/\s+/).filter(Boolean);
  const notes = []; let beat = 0, last = null;
  for (const t of toks) {
    if (t === '|') { beat = Math.ceil(beat); last = null; continue; }
    if (t === '-' || t === '~') { if (last) last.d += 1; beat += 1; continue; }
    const mm = t.match(/^([가-힣A-Ga-g])([#b♯♭]?)(\d?)([._\-]*)$/);
    if (!mm) { beat += 1; continue; }
    let pc, base;
    const ch = mm[1];
    if (SOL_KO[ch] !== undefined) { pc = SOL_KO[ch]; base = 4; }
    else { pc = NOTE_EN[ch.toLowerCase()]; base = 4; }
    if (mm[2] === '#' || mm[2] === '♯') pc += 1;
    if (mm[2] === 'b' || mm[2] === '♭') pc -= 1;
    let oct = mm[3] ? parseInt(mm[3], 10) : base; // "도5" → C5
    let m = (oct + 1) * 12 + pc;
    if (ch === '도' && !mm[3] && last && last.m > m) m += 12; // 도는 앞 음보다 높으면 다음 옥타브
    if (last && last.m === m && last.b + last.d === beat) { last.d += 1; beat += 1; continue; }
    const n = { b: beat, d: 1, m }; notes.push(n); last = n; beat += 1;
  }
  return notes;
}
export function parseTextSong(text, bpm = 96) {
  const melody = parseTextMelody(text);
  if (!melody.length) throw new Error('멜로디를 읽을 수 없어요');
  const chordLine = text.split(/\n/).find(l => /코드|chord/i.test(l));
  let chordNotes = [];
  if (chordLine) {
    const bars = chordLine.replace(/^[^:]*:/, '').split('|').map(s => s.trim()).filter(Boolean);
    bars.forEach((barStr, bi) => {
      const cs = barStr.split(/\s+/).filter(Boolean);
      cs.forEach((cname, ci) => {
        const mm = cname.match(/^([A-G])([#b]?)(m|maj|dim|sus4|sus2|7|m7)?/);
        if (!mm) return;
        let root = NOTE_EN[mm[1].toLowerCase()] + (mm[2] === '#' ? 1 : mm[2] === 'b' ? -1 : 0);
        const ql = mm[3] || '';
        const iv = ql === 'm' || ql === 'm7' ? [0, 3, 7] : ql === 'dim' ? [0, 3, 6] : ql === 'sus4' ? [0, 5, 7] : ql === 'sus2' ? [0, 2, 7] : [0, 4, 7];
        const b = bi * 4 + ci * (4 / cs.length);
        const durn = 4 / cs.length;
        for (const ivv of iv) chordNotes.push({ b, d: durn, m: 48 + ((root + ivv - 48) % 12 + 12) % 12 });
        chordNotes.push({ b, d: durn, m: 36 + ((root - 36) % 12 + 12) % 12 });
      });
    });
  }
  return { bpm, timeSig: [4, 4], tracks: [ { name: 'Melody', notes: melody }, { name: 'Chords', notes: chordNotes } ] };
}

// ---------- MusicXML에서 song 만들기 (브라우저 DOMParser) ----------
export function songFromMusicXMLDoc(doc) {
  const score = doc.querySelector('score-partwise, score-timewise');
  if (!score) throw new Error('MusicXML 문서가 아니에요');
  const part = doc.querySelector('part');
  if (!part) throw new Error('파트가 없어요');
  let divisions = 1, beats = 4, beatType = 4;
  const tracks = [{ name: 'Piano', notes: [] }];
  const parts = Array.from(doc.querySelectorAll('part'));
  parts.forEach((pt, pi) => {
    const tr = { name: 'Piano ' + (pi + 1), notes: [] };
    let div = 1, b = 0, lastStart = 0;
    for (const m of Array.from(pt.querySelectorAll('measure'))) {
      const attrs = m.querySelector('attributes');
      if (attrs) {
        const d = attrs.querySelector('divisions'); if (d) div = parseFloat(d.textContent) || 1;
        const t = attrs.querySelector('time');
        if (t) { const bb = t.querySelector('beats'), bt = t.querySelector('beat-type'); if (bb) beats = parseInt(bb.textContent, 10) || beats; if (bt) beatType = parseInt(bt.textContent, 10) || beatType; }
      }
      let cursor = b;
      for (const el of Array.from(m.children)) {
        if (el.tagName === 'note') {
          const isChord = !!el.querySelector('chord');
          const isRest = !!el.querySelector('rest');
          const durEl = el.querySelector('duration');
          const dur = durEl ? parseFloat(durEl.textContent) / div : 1;
          const start = isChord ? lastStart : cursor;
          if (!isChord) { lastStart = cursor; cursor += dur; }
          if (isRest) continue;
          const p = el.querySelector('pitch'); if (!p) continue;
          const step = p.querySelector('step').textContent.trim().toUpperCase();
          const alter = p.querySelector('alter') ? parseFloat(p.querySelector('alter').textContent) : 0;
          const oct = parseInt(p.querySelector('octave').textContent, 10);
          const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[step];
          if (base === undefined) continue;
          const m = (oct + 1) * 12 + base + alter;
          const grace = !!el.querySelector('grace');
          const ch = el.querySelector('chord');
          // 붙임줄(tie stop) 두 번째 음은 제외
          const tieStop = Array.from(el.querySelectorAll('tie')).some(x => x.getAttribute('type') === 'stop') || !!el.querySelector('tied[type="stop"]');
          if (grace || tieStop) continue;
          tr.notes.push({ b: start, d: Math.max(0.25, dur), m });
        } else if (el.tagName === 'backup') {
          const durEl = el.querySelector('duration'); if (durEl) cursor -= parseFloat(durEl.textContent) / div;
        } else if (el.tagName === 'forward') {
          const durEl = el.querySelector('duration'); if (durEl) cursor += parseFloat(durEl.textContent) / div;
        }
      }
      b = Math.max(cursor, b + beats);
    }
    if (tr.notes.length) tracks.push(tr);
  });
  tracks.shift();
  if (!tracks.length) throw new Error('음표가 없어요');
  return { bpm: 100, timeSig: [beats, beatType], tracks };
}
