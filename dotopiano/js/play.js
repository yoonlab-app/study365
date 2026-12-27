// play.js — 연주 화면: OSMD 대보표 렌더 + 손가락 번호/계이름 오버레이 + 하늘색 커서 + 판정
import { buildMusicXML } from './musicxml.js';
import { solfegeOf, isSharp } from './arranger.js';
import * as Eng from './engine.js';

const DOTO_SVG = `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
<ellipse cx="20" cy="15" rx="8" ry="10" fill="#C98A5B"/><ellipse cx="44" cy="15" rx="8" ry="10" fill="#C98A5B"/>
<ellipse cx="20" cy="16" rx="4" ry="6" fill="#F3D3B5"/><ellipse cx="44" cy="16" rx="4" ry="6" fill="#F3D3B5"/>
<circle cx="32" cy="35" r="20" fill="#D69A6A"/><ellipse cx="32" cy="41" rx="13" ry="11" fill="#F7E3CC"/>
<circle cx="25" cy="33" r="2.6" fill="#2A1B12"/><circle cx="39" cy="33" r="2.6" fill="#2A1B12"/>
<ellipse cx="32" cy="38.5" rx="2.2" ry="1.6" fill="#5A3A26"/>
<path d="M21 13 Q32 3 43 13 Q32 17 21 13 Z" fill="#8B5A2B"/><rect x="30.5" y="3" width="3" height="5" rx="1" fill="#6E4520"/>
<circle cx="20" cy="39" r="2.4" fill="#F1B6A0" opacity=".7"/><circle cx="44" cy="39" r="2.4" fill="#F1B6A0" opacity=".7"/>
</svg>`;

let scriptCache = {};
function loadScript(src) {
  if (scriptCache[src]) return scriptCache[src];
  scriptCache[src] = new Promise((res, rej) => {
    if (Array.from(document.scripts).some(s => s.src.endsWith(src))) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = () => res(); s.onerror = () => { delete scriptCache[src]; rej(new Error('불러오기 실패: ' + src)); };
    document.head.appendChild(s);
  });
  return scriptCache[src];
}

export function playShellHTML() {
  return `
<div class="play-wrap">
  <div class="progress-top"><i id="pvFill"></i></div>
  <div class="play-bar">
    <button class="pbtn pause" data-p="pause" aria-label="일시정지"><i></i><i></i></button>
    <div class="bubble-row"><div class="doto" id="pvDoto">${DOTO_SVG}</div><div class="bubble" id="pvBubble">한 음씩 천천히!</div></div>
    <div class="timer-wrap"><i class="rec-dot" id="pvDot"></i><span id="pvTimer">0:00</span></div>
    <button class="pbtn ghost" data-p="restart">다시하기</button>
  </div>
  <div class="sheet-card">
    <div class="sheet-meta">
      <div class="sm-left"><span class="sm-title" id="pvTitle"></span><span class="sm-artist" id="pvArtist"></span></div>
      <div class="sm-right"><span class="sm-detail" id="pvDetail"></span>
        <button class="pgbtn" data-p="prevpage" aria-label="이전 줄">‹</button><span id="pvPage">1 / 1</span><button class="pgbtn" data-p="nextpage" aria-label="다음 줄">›</button>
      </div>
    </div>
    <div class="sheet-viewport" id="pvViewport">
      <div class="sheet-stage" id="pvStage">
        <div class="osmd-host" id="pvOsmd"></div>
        <div class="ovl" id="pvOvl"></div>
        <div class="note-hl" id="pvHl" style="opacity:0"></div>
        <div class="cursor-bar" id="pvCursor"></div>
      </div>
      <div class="sheet-loading" id="pvLoading">악보를 그리는 중…</div>
    </div>
  </div>
  <div class="play-ctrls">
    <div class="seg" id="pvModeSeg"><button data-p="mode-practice">연습</button><button data-p="mode-challenge">도전</button></div>
    <div class="seg" id="pvHandSeg"><button data-p="hand-r">오른손</button><button data-p="hand-l">왼손</button><button data-p="hand-both">양손</button></div>
    <div class="seg" id="pvSpeedSeg"><button data-p="speed-0.5">0.5×</button><button data-p="speed-0.75">0.75×</button><button data-p="speed-1">1×</button></div>
    <button class="cbtn" data-p="metronome">메트로놈</button>
    <button class="cbtn" data-p="kb">가상 건반</button>
    <button class="cbtn micbtn" data-p="mic">마이크</button>
    <button class="cbtn listen" data-p="listen">▶ 전체 듣기</button>
  </div>
  <div class="vkb hidden" id="pvVkb">
    <div class="vkb-top"><button data-p="kb-down">◀</button><span id="vkbRange">C4 – C6</span><button data-p="kb-up">▶</button></div>
    <div class="vkb-keys" id="vkbKeys"></div>
  </div>
  <div class="play-start" id="pvStart">
    <button class="glass-big" data-p="start">시작</button>
    <div class="start-hint" id="pvStartHint">시작을 누르면 마이크를 한 번 물어봐요. 가상 건반으로도 칠 수 있어요.</div>
  </div>
  <div class="play-modal hidden" id="pvModal"><div class="pm-card" id="pvModalCard"></div></div>
</div>`;
}

const $ = (root, id) => root.querySelector('#' + id);
const fmtTime = (sec) => { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

export async function initPlay(root, opts) {
  const { song, levelIdx, stageIdx, settings, profile, onExit, onFinish, onProgress } = opts;
  const level = song.levels[levelIdx];
  const stage = level.stages[stageIdx];
  const bpb = (song.timeSig[0] || 4) * (4 / (song.timeSig[1] || 4));
  const b0 = (stage.from - 1) * bpb, b1 = stage.to * bpb;
  const useFlat = level.fifths < 0;
  const baseBpm = level.bpm;

  const S = {
    destroyed: false, phase: 'ready', mode: opts.mode || 'practice', hand: opts.hand || 'both',
    speed: opts.speed || 1, metronome: !!settings.metronome, kbOpen: false, kbBase: 60,
    ptr: 0, hits: 0, misses: 0, wrongStreak: 0, missByBar: {}, t0: 0, pausedAt: 0, elapsed: 0,
    curBeat: 0, lastEvent: 0, raf: 0, page: 0, pages: [], systems: [], onsets: [], ovlByNote: new Map(),
    noteEls: new Map(), aborts: null, scoreToken: 0, nextClickBeat: 0, acc: null, done: false,
    lastDetected: { midi: 0, t: 0 }, countClicks: 0, listenPtr: 0,
  };
  if (S.mode === 'listen') S.hand = 'both';

  // ---------- 무대 노트 ----------
  const allNotes = level.notes
    .filter(n => n[0] >= b0 - 1e-6 && n[0] < b1 - 1e-6)
    .map(n => ({ b: +(n[0] - b0).toFixed(3), d: n[1], m: n[2], f: n[3], h: n[4] === 0 ? 'r' : 'l' }));
  const stageBeats = Math.max(bpb, ...allNotes.map(n => n.b + n.d)) + 0.5;

  // ---------- DOM ----------
  const q = (sel) => root.querySelector(sel);
  const ids = ['pvFill','pvBubble','pvTimer','pvDot','pvTitle','pvArtist','pvDetail','pvPage','pvViewport','pvStage','pvOsmd','pvOvl','pvCursor','pvHl','pvLoading','pvModeSeg','pvHandSeg','pvSpeedSeg','pvVkb','vkbKeys','vkbRange','pvStart','pvStartHint','pvModal','pvModalCard','pvDoto','pvSel'];
  const D = {}; ids.forEach(id => { D[id] = root.querySelector('#' + id); });

  D.pvTitle.textContent = song.title + ' / ' + level.name;
  D.pvArtist.textContent = song.artist + (song.series ? ' · ' + song.series : '');
  D.pvDetail.textContent = '♩=' + baseBpm + ' · ' + song.timeSig[0] + '/' + song.timeSig[1] + (level.transpose ? ' · 이조 ' + (level.transpose > 0 ? '+' : '') + level.transpose : '');
  D.pvDoto.innerHTML = DOTO_SVG;

  const ac = new AbortController(); S.aborts = ac;
  const on = (target, ev, fn, o = {}) => target.addEventListener(ev, fn, { signal: ac.signal, ...o });

  // ---------- OSMD 렌더 ----------
  let osmd = null;
  let scale = 1, svgOff = { x: 0, y: 0 };

  function measureViewport() {
    const r = D.pvViewport.getBoundingClientRect();
    return { w: Math.max(600, Math.round(r.width)), h: Math.max(200, Math.round(r.height)) };
  }

  async function renderScore() {
    await loadScript('vendor/osmd.min.js');
    if (S.destroyed) return;
    const OSMD = window.opensheetmusicdisplay.OpenSheetMusicDisplay;
    const vp = measureViewport();
    D.pvStage.style.width = vp.w + 'px';
    D.pvOsmd.style.width = vp.w + 'px';
    D.pvOsmd.innerHTML = '';
    const xml = buildMusicXML({
      title: song.title + ' / ' + level.name, composer: song.artist,
      bpm: baseBpm, timeSig: song.timeSig, fifths: level.fifths, fromBar: stage.from, toBar: stage.to, notes: allNotes,
    });
    const inst = new OSMD(D.pvOsmd, {
      backend: 'svg', autoResize: false, drawTitle: true, drawSubtitle: false, drawComposer: false, drawLyricist: false,
      drawPartNames: false, drawPartAbbreviations: false, drawMeasureNumbers: true, drawMeasureNumbersOnlyAtSystemStart: true,
      disableCursor: true, followCursor: false, drawingParameters: 'default', stretchLastSystemLine: true,
    });
    try { await inst.load(xml); } catch (e) { console.error('OSMD load', e); D.pvLoading.textContent = '악보를 그리지 못했어요: ' + e.message; return; }
    if (S.destroyed) return;
    inst.render();
    osmd = inst;
    buildGeometry();
    D.pvLoading.classList.add('hidden');
  }

  function buildGeometry() {
    const svg = D.pvOsmd.querySelector('svg');
    if (!svg) return;
    const vb = svg.viewBox && svg.viewBox.baseVal;
    const stRect = D.pvStage.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    // OSMD 좌표는 'unit' 단위 (10 unit = 10px = 1 CSS px at zoom 1). viewBox는 px 단위.
    if (vb && vb.width > 0) { scale = (svgRect.width / vb.width) * 10; svgOff = { x: svgRect.left - stRect.left - vb.x * (svgRect.width / vb.width), y: svgRect.top - stRect.top - vb.y * (svgRect.height / vb.height) }; }
    else { scale = 10; svgOff = { x: svgRect.left - stRect.left, y: svgRect.top - stRect.top }; }
    const PX = (ux, uy) => ({ x: svgOff.x + ux * scale, y: svgOff.y + uy * scale });

    const gs = osmd.GraphicSheet;
    const systems = [];
    for (const pg of gs.MusicPages) for (const sys of (pg.MusicSystems || [])) {
      const box = sys.PositionAndShape; const abs = box.AbsolutePosition; const sz = box.Size;
      const p0 = PX(abs.x, abs.y), p1 = PX(abs.x + sz.width, abs.y + sz.height);
      systems.push({ sys, top: p0.y, bottom: p1.y, left: p0.x, right: p1.x });
    }
    S.systems = systems;
    // 그래픽 노트 목록
    const gmap = new Map();
    systems.forEach((sm, si) => {
      const staffLines = sm.sys.StaffLines || [];
      staffLines.forEach((sl, staffIdx) => {
        for (const gm of (sl.Measures || [])) {
          if (!gm || gm.MeasureNumber < 0) continue;
          for (const se of (gm.staffEntries || [])) {
            let beat = 0;
            try { beat = se.getAbsoluteTimestamp().RealValue * 4; } catch (e) { continue; }
            for (const gve of (se.graphicalVoiceEntries || [])) {
              for (const gn of (gve.notes || [])) {
                const sn = gn.sourceNote; if (!sn || sn.isRest()) continue;
                const midi = sn.Pitch.getHalfTone() + 12; // OSMD halfTone은 C4=48 기준 → +12로 MIDI(60) 맞춤
                const na = gn.PositionAndShape.AbsolutePosition;
                const c = PX(na.x, na.y);
                const k = staffIdx + '|' + Math.round(beat * 4) + '|' + midi;
                if (!gmap.has(k)) gmap.set(k, []);
                gmap.get(k).push({ x: c.x, y: c.y, w: 12, h: 12, si, beat, midi, staff: staffIdx });
              }
            }
          }
        }
      });
    });
    // 오버레이(손가락 번호·계이름)
    D.pvOvl.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const n of allNotes) {
      const staff = n.h === 'r' ? 0 : 1;
      let cand = gmap.get(staff + '|' + Math.round(n.b * 4) + '|' + n.m);
      if (!cand) {
        for (const arr of gmap.values()) { const f = arr.find(g => g.staff === staff && g.midi === n.m && Math.abs(g.beat - n.b) <= 0.26); if (f) { cand = [f]; break; } }
      }
      if (!cand || !cand.length) continue;
      const g = cand[0]; // 같은 음이 겹치면 첫 번째
      n._g = g;
      // 손가락 번호 (음표 위)
      if (settings.showFinger !== false) {
        const fEl = document.createElement('div');
        fEl.className = 'ovl-finger';
        fEl.textContent = String(n.f || '');
        fEl.style.left = g.x + 'px'; fEl.style.top = (g.y - 26) + 'px';
        frag.appendChild(fEl);
      }
      // 계이름 (음표 아래)
      if (settings.showSolfege !== false) {
        const sEl = document.createElement('div');
        sEl.className = 'ovl-sol' + (isSharp(n.m) ? ' acc' : '');
        sEl.textContent = solfegeOf(n.m, useFlat);
        sEl.style.left = g.x + 'px'; sEl.style.top = (g.y + 22) + 'px';
        frag.appendChild(sEl);
      }
    }
    D.pvOvl.appendChild(frag);

    // 페이지: 2줄(system)씩
    S.pages = [];
    for (let i = 0; i < systems.length; i += 2) S.pages.push({ a: i, b: Math.min(i + 1, systems.length - 1) });
    if (!S.pages.length) S.pages = [{ a: 0, b: 0 }];
    let maxH = 0;
    for (const p of S.pages) maxH = Math.max(maxH, systems[p.b].bottom - systems[p.a].top);
    S.availH = D.pvViewport.getBoundingClientRect().height || 9999;
    D.pvViewport.style.flex = '0 0 auto';
    S.maxH = maxH;
    setPage(-1);
    buildOnsets();
    positionCursor(true);
  }

  function setPage(p) {
    p = Math.max(0, Math.min(S.pages.length - 1, p));
    if (p === S.page && D.pvStage.dataset.pageSet) return;
    S.page = p; D.pvStage.dataset.pageSet = '1';
    const pg = S.pages[p];
    const top = S.systems[pg.a] ? S.systems[pg.a].top : 0;
    const span = S.systems[pg.b] ? (S.systems[pg.b].bottom - top + 14) : 200;
    D.pvViewport.style.height = Math.min(S.availH || 9999, Math.ceil(span)) + 'px';
    D.pvStage.style.transform = `translateY(${-(top - 10)}px)`;
    D.pvPage.textContent = (p + 1) + ' / ' + S.pages.length;
    D.pvPage.classList.toggle('hidden', S.pages.length <= 1);
  }

  // ---------- 온셋(같은 박에 칠 음 묶음) ----------
  function buildOnsets() {
    const sel = allNotes.filter(n => S.hand === 'both' || n.h === S.hand);
    const map = new Map();
    for (const n of sel) {
      const k = Math.round(n.b * 4);
      if (!map.has(k)) map.set(k, { b: n.b, notes: [] });
      map.get(k).notes.push(n);
    }
    S.onsets = Array.from(map.values()).sort((a, b) => a.b - b.b);
    for (const o of S.onsets) {
      const gs = o.notes.map(n => n._g).filter(Boolean);
      o.gs = gs;
      o.x = gs.length ? Math.min(...gs.map(g => g.x)) : 0;
      o.sys = gs.length ? Math.min(...gs.map(g => g.si)) : 0;
      o.page = Math.floor(o.sys / 2);
      o.state = 'pending'; o.matched = new Set();
    }
    S.ptr = 0;
  }

  function cursorAt(beat) {
    const os = S.onsets; if (!os.length) return null;
    if (beat <= os[0].b) return { x: os[0].x, sys: os[0].sys, page: os[0].page };
    let lo = 0, hi = os.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (os[mid].b <= beat) lo = mid; else hi = mid - 1; }
    const a = os[lo], nx = os[lo + 1];
    if (!nx) return { x: a.x + Math.min(30, (beat - a.b) * 12), sys: a.sys, page: a.page };
    const f = Math.max(0, Math.min(1, (beat - a.b) / Math.max(0.001, nx.b - a.b)));
    if (a.sys === nx.sys) return { x: a.x + (nx.x - a.x) * f, sys: a.sys, page: a.page };
    return { x: a.x + 26 * f, sys: a.sys, page: a.page };
  }

  function placeCursor(c, hlOnset) {
    if (!c || !S.systems[c.sys]) return;
    const sm = S.systems[c.sys];
    D.pvCursor.style.transform = `translate(${c.x.toFixed(1)}px, 0)`;
    D.pvCursor.style.top = (sm.top - 6) + 'px';
    D.pvCursor.style.height = (sm.bottom - sm.top + 12) + 'px';
    if (c.page !== S.page) setPage(c.page);
    const hl = D.pvHl;
    if (hl) {
      const gs = hlOnset && hlOnset.gs && hlOnset.gs.length ? hlOnset.gs : null;
      if (gs && gs[0] && S.systems[gs[0].si]) {
        const x0 = Math.min(...gs.map(g => g.x)) - 15, y0 = Math.min(...gs.map(g => g.y)) - 22;
        const w = Math.max(...gs.map(g => g.x)) - Math.min(...gs.map(g => g.x)) + 30, h = 44;
        hl.style.opacity = '1';
        hl.style.width = w + 'px'; hl.style.height = h + 'px';
        hl.style.transform = `translate(${x0.toFixed(1)}px, ${y0.toFixed(1)}px)`;
      } else hl.style.opacity = '0';
    }
  }

  function nearestOnset(beat) {
    const os = S.onsets; if (!os.length) return null;
    let lo = 0, hi = os.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (os[mid].b <= beat + 0.2) lo = mid; else hi = mid - 1; }
    return os[lo];
  }

  function positionCursor(force = false) {
    if (S.phase === 'ready' || S.phase === 'paused' || S.phase === 'done') return;
    let beat = 0;
    if (S.phase === 'countin') beat = 0;
    else if (S.mode === 'practice') {
      const o = S.onsets[Math.min(S.ptr, S.onsets.length - 1)];
      beat = o ? o.b : stageBeats;
      if (S.ptr >= S.onsets.length) beat = stageBeats;
      placeCursor(cursorAt(beat), S.ptr < S.onsets.length ? o : null);
      return;
    } else beat = S.curBeat;
    placeCursor(cursorAt(beat), nearestOnset(beat));
  }

  // ---------- 판정 표시 ----------
  function flashNote(n, kind) {
    const g = n._g; if (!g) return;
    const d = document.createElement('div');
    d.className = 'judge-mark ' + kind;
    d.textContent = kind === 'hit' ? '✓' : kind === 'miss' ? '·' : '✗';
    d.style.left = g.x + 'px'; d.style.top = (g.y - 46) + 'px';
    D.pvOvl.appendChild(d);
    setTimeout(() => { try { d.remove(); } catch (e) {} }, 900);
  }
  function setBubble(text, tone) {
    D.pvBubble.textContent = text;
    D.pvBubble.dataset.tone = tone || '';
    D.pvBubble.classList.remove('pop'); void D.pvBubble.offsetWidth; D.pvBubble.classList.add('pop');
  }
  function setTimerLabel(sec) { D.pvTimer.textContent = fmtTime(sec); }
  function setProgress(beat) {
    const pct = Math.max(0, Math.min(100, (beat / stageBeats) * 100));
    D.pvFill.style.width = pct.toFixed(1) + '%';
  }
  function syncSegs() {
    const mark = (seg, attr, vals) => { if (!seg) return; seg.querySelectorAll('button').forEach(b => { const k = b.dataset.p.split('-').slice(1).join('-'); b.classList.toggle('on', vals.includes(k)); }); };
    D.pvModeSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === 'mode-' + S.mode));
    const lb = q('[data-p="listen"]'); if (lb) lb.classList.toggle('on', S.mode === 'listen');
    D.pvHandSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === 'hand-' + (S.hand === 'both' ? 'both' : S.hand)));
    D.pvSpeedSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', parseFloat(b.dataset.p.split('-')[1]) === S.speed));
    q('[data-p="metronome"]').classList.toggle('on', S.metronome);
    q('[data-p="kb"]').classList.toggle('on', S.kbOpen);
    const micBtn = q('[data-p="mic"]');
    const st = Eng.micStateGet();
    micBtn.classList.toggle('on', st.on);
    micBtn.textContent = st.on ? '🎤 마이크 켜짐' : '🎤 마이크';
  }

  // ---------- 가상 건반 ----------
  function renderVkb() {
    const keys = D.vkbKeys;
    keys.innerHTML = '';
    const lo = S.kbBase, hi = lo + 36; // 3옥타브
    const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
    const whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
    const ww = 100 / whites.length;
    whites.forEach((m, i) => {
      const k = document.createElement('button');
      k.className = 'wk'; k.dataset.m = m;
      k.style.left = (i * ww) + '%'; k.style.width = ww + '%';
      k.innerHTML = (m % 12 === 0 ? '<span>' + solfegeOf(m, false) + (Math.floor(m / 12) - 1) + '</span>' : '');
      keys.appendChild(k);
      if (isBlack(m + 1) && m + 1 <= hi) {
        const b = document.createElement('button');
        b.className = 'bk'; b.dataset.m = m + 1;
        b.style.left = (i * ww + ww * 0.68) + '%'; b.style.width = (ww * 0.64) + '%';
        keys.appendChild(b);
      }
    });
    const nm = (m) => solfegeOf(m, false);
    D.vkbRange.textContent = '도' + (Math.floor(lo / 12) - 1) + ' – 도' + (Math.floor(hi / 12) - 1);
  }
  function vkbKeyDown(ev) {
    const t = ev.target.closest('[data-m]'); if (!t) return;
    ev.preventDefault();
    const midi = parseInt(t.dataset.m, 10);
    t.classList.add('down'); setTimeout(() => t.classList.remove('down'), 160);
    Eng.playNote(midi, 0.55, 0, 0.8);
    onDetected(midi, 'virtual');
  }
  on(D.vkbKeys, 'pointerdown', vkbKeyDown);

  // ---------- 엔진 연결 ----------
  function onDetectedPitch(res) {
    if (S.phase !== 'running') return;
    const now = performance.now();
    if (now - S.lastDetected.t < 90 && res.midi === S.lastDetected.midi) return; // 같은 소리 연타 방지
    S.lastDetected = { midi: res.midi, t: now };
    onDetected(res.midi, 'mic');
  }
  function onDetected(midi, src) {
    if (S.phase !== 'running' || S.mode !== 'practice') {
      if (S.phase === 'running' && S.mode === 'challenge') challengeDetect(midi);
      return;
    }
    const o = S.onsets[S.ptr];
    if (!o) return;
    const idx = o.notes.findIndex(n => !o.matched.has(n) && (n.m === midi || (settings.octaveTol && ((n.m - midi) % 12 + 12) % 12 === 0)));
    if (idx >= 0) {
      const n = o.notes[idx]; o.matched.add(n);
      flashNote(n, 'hit');
      if (o.matched.size >= o.notes.length) {
        o.state = 'hit'; S.hits++; S.wrongStreak = 0; S.ptr++;
        playAccompany(o);
        const nx = S.onsets[S.ptr];
        setProgress(nx ? nx.b : stageBeats);
        positionCursor();
        saveProgress();
        if (S.ptr >= S.onsets.length) { finish(true); return; }
        if (S.wrongStreak === 0 && S.ptr % 8 === 0) setBubble('잘하고 있어!', 'good');
      }
    } else {
      S.misses++; S.wrongStreak++;
      const exp = o.notes[0];
      flashNote(exp, 'wrong');
      const nm = solfegeOf(exp.m, useFlat);
      setBubble(S.wrongStreak >= 3 ? '괜찮아, 다시 해 보자! 정답은 ' + nm : '정답은 ' + nm + ' !', 'warn');
      if (S.wrongStreak === 3) showSlowRestart();
    }
  }
  function showSlowRestart() {
    const m = D.pvModalCard;
    if (!D.pvModal.classList.contains('hidden')) return;
    m.innerHTML = `<h3>3번 틀렸어요</h3><p>천천히 다시 해 볼까요?</p>
      <div class="pm-row"><button class="btn primary" data-p="slow-restart">천천히 다시</button><button class="btn" data-p="close-modal">계속</button></div>`;
    D.pvModal.classList.remove('hidden');
    S.modalKind = 'slow';
  }

  function playAccompany(o) {
    if (!settings.autoAccompany) return;
    if (S.hand === 'both') return;
    const other = S.hand === 'r' ? 'l' : 'r';
    const c = Eng.getCtx();
    for (const n of allNotes) {
      if (n.h === other && Math.abs(n.b - o.b) < 0.01) {
        Eng.playNote(n.m, Math.min(2, n.d * 60 / (baseBpm * S.speed)), c.currentTime + 0.01, 0.38);
      }
    }
  }

  function challengeDetect(midi) {
    const beat = S.curBeat;
    const winB = Math.max(0.35, (baseBpm * S.speed / 60) * 0.45);
    let best = null;
    for (let i = S.ptr; i < S.onsets.length; i++) {
      const o = S.onsets[i];
      if (o.b > beat + winB) break;
      if (o.state !== 'pending') continue;
      const match = o.notes.find(n => !o.matched.has(n) && (n.m === midi || (settings.octaveTol && ((n.m - midi) % 12 + 12) % 12 === 0)));
      if (match && Math.abs(o.b - beat) <= winB + 0.25) {
        const dist = Math.abs(o.b - beat);
        if (!best || dist < best.dist) best = { o, n: match, dist };
      }
    }
    if (best) {
      best.o.matched.add(best.n);
      flashNote(best.n, 'hit');
      if (best.o.matched.size >= best.o.notes.length) { best.o.state = 'hit'; S.hits++; }
    } else if (S.onsets[S.ptr] && Math.abs(beat - S.onsets[S.ptr].b) < winB) {
      S.wrongStreak++;
      if (S.wrongStreak === 3) setBubble('괜찮아, 다시 해 보자!', 'warn');
    }
  }

  // ---------- 진행 루프 (rAF 1개) ----------
  function beatNow() {
    if (S.phase === 'countin') {
      const spb = 60 / (baseBpm * S.speed);
      const startT = S.t0; const now = Eng.ctxTime();
      return -(startT - now) / spb; // 음수(카운트인)
    }
    if (S.phase !== 'running') return S.curBeat;
    const spb = 60 / (baseBpm * S.speed);
    return (Eng.ctxTime() - S.t0) / spb;
  }

  function tick() {
    if (S.destroyed) return;
    if (S.phase === 'countin' || S.phase === 'running') {
      const beat = beatNow();
      if (S.phase === 'countin' && beat >= 0) { S.phase = 'running'; S.t0 = Eng.ctxTime() - beat * (60 / (baseBpm * S.speed)); }
      S.curBeat = S.phase === 'countin' ? 0 : Math.max(0, beat);
      // 메트로놈
      if (S.metronome) scheduleClicks();
      if (S.mode === 'listen' && S.phase === 'running') {
        const spbL = 60 / (baseBpm * S.speed);
        const nowT = Eng.ctxTime();
        while (S.listenPtr < S.onsets.length && S.onsets[S.listenPtr].b <= S.curBeat + 0.35) {
          const o = S.onsets[S.listenPtr]; const when = Math.max(nowT + 0.005, S.t0 + o.b * spbL);
          for (const n of o.notes) Eng.playNote(n.m, Math.max(0.22, Math.min(3, n.d * spbL * 0.95)), when, 0.72, 1);
          S.listenPtr++;
        }
        setProgress(S.curBeat);
        placeCursor(cursorAt(S.curBeat), nearestOnset(S.curBeat));
        if (!S.onsets.length || S.curBeat > S.onsets[S.onsets.length - 1].b + 1.6) { finishListen(); return; }
        const elapsedL = Eng.ctxTime() - S.t0; S.elapsed = elapsedL; setTimerLabel(elapsedL);
        D.pvDot.classList.toggle('blink', true);
        S.raf = requestAnimationFrame(tick);
        return;
      }
      if (S.mode === 'challenge' && S.phase === 'running') {
        // 놓침 처리
        const lateB = 0.30 * (baseBpm * S.speed / 60); // +0.3초
        while (S.ptr < S.onsets.length && S.curBeat > S.onsets[S.ptr].b + Math.max(0.35, lateB)) {
          const o = S.onsets[S.ptr];
          if (o.state === 'pending') { o.state = 'miss'; S.misses++; for (const n of o.notes) flashNote(n, 'miss'); registerMiss(o); }
          S.ptr++;
        }
        if (S.ptr >= S.onsets.length && S.curBeat > S.onsets[S.onsets.length - 1].b + 2) { finish(true); return; }
        setProgress(S.curBeat);
        placeCursor(cursorAt(S.curBeat), nearestOnset(S.curBeat));
      } else if (S.mode === 'practice') {
        positionCursor();
      }
      const elapsed = S.phase === 'countin' ? 0 : (Eng.ctxTime() - S.t0);
      S.elapsed = elapsed;
      setTimerLabel(elapsed);
      D.pvDot.classList.toggle('blink', S.phase === 'running');
      S.raf = requestAnimationFrame(tick);
    } else {
      S.raf = requestAnimationFrame(tick);
    }
  }

  function scheduleClicks() {
    const spb = 60 / (baseBpm * S.speed);
    const now = Eng.ctxTime();
    // 카운트인 4박 + 진행박 클릭
    if (!S.countSched) { S.countSched = true; S.nextClickBeat = S.phase === 'countin' ? -(S.countBeats || 2) : Math.ceil(Math.max(0, beatNow())); }
    while (S.nextClickBeat * spb + S.t0 <= now + 0.12) {
      const b = S.nextClickBeat;
      const when = S.t0 + b * spb;
      if (when >= now - 0.02) Eng.playClick(Math.abs(b) % bpb === 0 || b === -(S.countBeats || 2), Math.max(now + 0.001, when));
      S.nextClickBeat++;
    }
  }

  // ---------- 시작·일시정지·다시하기 ----------
  async function startRun(reset = true) {
    const c = Eng.getCtx(); // 사용자 제스처 안에서 먼저 생성
    Eng.resumeCtx();
    if (reset) {
      for (const o of S.onsets) { o.state = 'pending'; o.matched = new Set(); }
      S.ptr = 0; S.hits = 0; S.misses = 0; S.wrongStreak = 0; S.missByBar = {}; S.elapsed = 0; S.done = false;
      for (const m of S.noteEls.values()) m.remove(); S.noteEls.clear();
    }
    D.pvStart.classList.add('hidden'); D.pvModal.classList.add('hidden');
    S.listenPtr = 0; S.countSched = false;
    const spb = 60 / (baseBpm * S.speed);
    if (S.mode === 'listen') {
      setBubble('처음부터 끝까지 들려줄게요!', 'good');
      syncSegs();
      S.t0 = Eng.ctxTime() + (S.metronome ? 4 * spb + 0.15 : 0.35);
      S.phase = S.metronome ? 'countin' : 'running';
      setTimerLabel(0); setProgress(0);
      placeCursor(cursorAt(0));
      if (!S.raf) S.raf = requestAnimationFrame(tick);
      return;
    }
    setBubble(S.mode === 'challenge' ? '끝까지 연주하세요!' : '한 음씩 천천히!', '');
    const st = Eng.micStateGet();
    if (!st.on) { Eng.startMic(onDetectedPitch, settings.micSens || 1); }
    syncSegs();
    // 카운트인 (메트로놈 켜면 4박, 아니면 2박)
    S.countBeats = S.metronome ? 4 : 2;
    S.t0 = Eng.ctxTime() + S.countBeats * spb + 0.15;
    S.phase = 'countin';
    setTimerLabel(0); setProgress(0);
    placeCursor(cursorAt(0));
    if (!S.raf) S.raf = requestAnimationFrame(tick);
    updateStartHint();
  }

  function pauseRun(auto = false) {
    if (S.phase !== 'countin' && S.phase !== 'running') return;
    S.phase = 'paused';
    Eng.pauseMic();
    Eng.suspendCtx();
    const m = D.pvModalCard;
    m.innerHTML = `<h3>일시정지</h3><p>${song.title} · ${level.name} · ${stage.name}</p>
      <div class="pm-row"><button class="btn primary" data-p="resume">계속</button><button class="btn" data-p="restart">처음부터</button><button class="btn" data-p="exit">나가기</button></div>`;
    D.pvModal.classList.remove('hidden'); S.modalKind = 'pause';
    saveProgress();
  }
  async function resumeRun() {
    D.pvModal.classList.add('hidden');
    await Eng.resumeCtx();
    Eng.resumeMic();
    S.phase = 'running';
    S.t0 = Eng.ctxTime() - S.curBeat * (60 / (baseBpm * S.speed));
    S.countSched = false;
    if (!S.raf) S.raf = requestAnimationFrame(tick);
    syncSegs();
  }

  function registerMiss(o) {
    const bar = Math.floor(o.b / bpb) + stage.from;
    S.missByBar[bar] = (S.missByBar[bar] || 0) + 1;
  }

  function saveProgress() {
    if (!onProgress) return;
    const beatRef = S.mode === 'practice' ? (S.onsets[S.ptr] ? S.onsets[S.ptr].b : stageBeats) : S.curBeat;
    onProgress({ songId: song.id, levelIdx, stageIdx, beat: beatRef, ptr: S.ptr, hits: S.hits, misses: S.misses, mode: S.mode, hand: S.hand, inProgress: S.phase !== 'done' });
  }

  function finish(cleared) {
    if (S.done) return; S.done = true; S.phase = 'done';
    cancelAnimationFrame(S.raf); S.raf = 0;
    Eng.pauseMic(); Eng.suspendCtx();
    const total = S.onsets.length || 1;
    const acc = S.hits / total;
    const worstBar = Object.keys(S.missByBar).sort((a, b) => S.missByBar[b] - S.missByBar[a])[0];
    const res = {
      songId: song.id, levelIdx, stageIdx, mode: S.mode, hand: S.hand, cleared: !!cleared,
      hits: S.hits, misses: S.misses, total, acc, stars: acc >= 0.9 ? 3 : acc >= 0.8 ? 2 : 1,
      worstBar: worstBar ? parseInt(worstBar, 10) : null, timeSec: Math.round(S.elapsed),
    };
    setBubble('수고했어요!', 'good');
    if (onFinish) onFinish(res);
  }

  function finishListen() {
    S.phase = 'done';
    cancelAnimationFrame(S.raf); S.raf = 0;
    Eng.suspendCtx();
    const m = D.pvModalCard;
    m.innerHTML = `<h3>전체 듣기 끝</h3><p>${song.title} · ${level.name}</p>
      <div class="pm-row"><button class="btn primary" data-p="listen-replay">처음부터 다시 듣기</button><button class="btn" data-p="exit">나가기</button></div>`;
    D.pvModal.classList.remove('hidden'); S.modalKind = 'listen';
  }

  function updateStartHint() {
    const st = Eng.micStateGet();
    D.pvStartHint.textContent = st.on ? '마이크가 켜져 있어요. 연습할 준비가 됐어요!' : (st.err ? st.err + ' · 가상 건반으로도 칠 수 있어요' : '시작을 누르면 마이크를 한 번 물어봐요. 가상 건반으로도 칠 수 있어요.');
  }

  // ---------- 버튼 처리 ----------
  on(root, 'click', (ev) => {
    const t = ev.target.closest('[data-p]'); if (!t) return;
    const p = t.dataset.p;
    if (p === 'start') { startRun(true); return; }
    if (p === 'listen-replay') { Eng.resumeCtx(); startRun(true); return; }
    if (p === 'listen') {
      if (S.mode === 'listen') { Eng.resumeCtx(); startRun(true); return; }
      if (opts.onListenAll && stageIdx !== 2) { opts.onListenAll(); return; }
      S.mode = 'listen'; S.hand = 'both'; syncSegs(); buildOnsets(); Eng.resumeCtx(); startRun(true); return;
    }
    if (p === 'pause') { if (S.phase === 'running' || S.phase === 'countin') pauseRun(); return; }
    if (p === 'restart') { if (D.pvModal.classList.contains('hidden')) { startRun(true); } else { startRun(true); } return; }
    if (p === 'resume') { resumeRun(); return; }
    if (p === 'exit') { if (onExit) onExit(); return; }
    if (p === 'close-modal') { D.pvModal.classList.add('hidden'); if (S.phase === 'running') Eng.resumeMic(); return; }
    if (p === 'slow-restart') { S.speed = 0.5; syncSegs(); startRun(true); return; }
    if (p === 'prevpage') { setPage(S.page - 1); return; }
    if (p === 'nextpage') { setPage(S.page + 1); return; }
    if (p === 'mode-practice' || p === 'mode-challenge') { S.mode = p === 'mode-practice' ? 'practice' : 'challenge'; syncSegs(); D.pvModal.classList.add('hidden'); if (S.phase === 'running' || S.phase === 'paused' || S.phase === 'countin' || S.phase === 'done') { Eng.resumeCtx(); startRun(true); } else { D.pvStart.classList.remove('hidden'); syncSegs(); } return; }
    if (p === 'hand-r' || p === 'hand-l' || p === 'hand-both') { S.hand = p.slice(5); syncSegs(); buildOnsets(); setKbBaseForHand(); if (S.kbOpen) renderVkb(); positionCursor(); saveProgress(); return; }
    if (p.startsWith('speed-')) { S.speed = parseFloat(p.slice(6)); syncSegs(); if (S.phase === 'running' || S.phase === 'countin' || S.phase === 'paused') { Eng.resumeCtx(); startRun(true); } return; }
    if (p === 'metronome') { S.metronome = !S.metronome; syncSegs(); return; }
    if (p === 'kb') { S.kbOpen = !S.kbOpen; D.pvVkb.classList.toggle('hidden', !S.kbOpen); if (S.kbOpen && !D.vkbKeys.children.length) renderVkb(); syncSegs(); return; }
    if (p === 'kb-up') { S.kbBase = Math.min(72, S.kbBase + 12); renderVkb(); return; }
    if (p === 'kb-down') { S.kbBase = Math.max(24, S.kbBase - 12); renderVkb(); return; }
    if (p === 'mic') {
      const st = Eng.micStateGet();
      if (st.on) { Eng.pauseMic(); Eng.micStateSetOff && Eng.micStateSetOff(); }
      else { Eng.getCtx(); Eng.resumeCtx(); Eng.startMic(onDetectedPitch, settings.micSens || 1).then(() => { syncSegs(); updateStartHint(); }); }
      setTimeout(syncSegs, 50);
      return;
    }
  });

  // ---------- 화면 전환/백그라운드 ----------
  const onVis = () => { if (document.hidden && (S.phase === 'running' || S.phase === 'countin')) pauseRun(true); };
  document.addEventListener('visibilitychange', onVis, { signal: ac.signal });

  // ---------- 시작 ----------
  syncSegs();
  if (S.mode === 'listen') {
    const sb = D.pvStart && D.pvStart.querySelector('.glass-big');
    if (sb) sb.textContent = '▶ 듣기';
    D.pvStartHint.textContent = song.title + ' · ' + level.name + ' 전체를 피아노 소리로 처음부터 끝까지 들려드려요. 커서가 악보를 따라가요.';
  }
  // 가상 건반 기본 옥타브: 첫 음 기준
  function setKbBaseForHand() {
    const selN = allNotes.filter(n => S.hand === 'both' || n.h === S.hand);
    const loN = selN.length ? Math.min(...selN.map(n => n.m)) : 60;
    S.kbBase = Math.max(24, Math.min(60, Math.floor(loN / 12) * 12));
  }
  setKbBaseForHand();
  positionCursorInit();
  function positionCursorInit() {
    // 시작 전 커서를 지금 차례(S.ptr) 음 위치에 두기
    if (S.onsets.length) { const o = S.onsets[Math.min(S.ptr, S.onsets.length - 1)]; placeCursor({ x: o.x, sys: o.sys, page: o.page }, o); }
  }
  await renderScore();
  if (S.destroyed) return null;
  // 이어서 하기: 저장된 박자 위치에서 다음 음부터
  if (opts.resumeBeat > 0.3 && S.mode !== 'listen') {
    const ri = S.onsets.findIndex(o => o.b >= opts.resumeBeat - 0.01);
    if (ri > 0 && ri < S.onsets.length) { S.ptr = ri; S.hits = ri; setBubble('이어서 할게요!', 'good'); }
  }
  positionCursorInit();

  const ctrl = {
    debugDump() {
      const gs = osmd.GraphicSheet;
      const sys0 = gs.MusicPages[0].MusicSystems[0];
      const gms = sys0.GraphicalMeasures;
      const shapes = gms.map(g => Array.isArray(g) ? g.length : typeof g);
      const staffLines = sys0.StaffLines.map(sl => (sl.Measures || []).map(m => ({ n: m.MeasureNumber, se: (m.staffEntries || []).length })));
      const gm0 = gms[0][0];
      let se0 = null;
      try {
        const se = gm0.staffEntries[0];
        const gn = se.graphicalVoiceEntries[0].notes[0];
        se0 = { ts: se.getAbsoluteTimestamp().RealValue, gn: { ht: gn.sourceNote.Pitch.getHalfTone(), pos: gn.PositionAndShape.AbsolutePosition, size: gn.PositionAndShape.Size } };
      } catch (e) { se0 = String(e); }
      return { gmsLen: gms.length, shapes, staffLines, gm0Keys: gm0 ? Object.keys(gm0).slice(0, 30) : null, se0, totalSystems: gs.MusicPages.reduce((a, p) => a + p.MusicSystems.length, 0) };
    },
    destroy() {
      S.destroyed = true;
      cancelAnimationFrame(S.raf); S.raf = 0;
      try { ac.abort(); } catch (e) {}
      document.removeEventListener('visibilitychange', onVis);
      Eng.stopMic(false);
      Eng.suspendCtx();
      if (osmd) { try { osmd.clear && osmd.clear(); } catch (e) {} osmd = null; }
      D.pvOsmd.innerHTML = ''; D.pvOvl.innerHTML = ''; D.pvCursor.remove();
    },
    getDebug: () => {
      const out = { systems: S.systems.length, pages: S.pages.length, matched: allNotes.filter(n => n._g).length, allNotes: allNotes.length, scale, svgOff, sysSample: S.systems.slice(0, 4).map(x => ({ top: Math.round(x.top), bottom: Math.round(x.bottom), left: Math.round(x.left), right: Math.round(x.right) })) };
      try {
        const gs = osmd.GraphicSheet;
        out.musicPages = gs.MusicPages.length;
        out.sysPerPage = gs.MusicPages.map(p => (p.MusicSystems || []).length);
        const p0 = gs.MusicPages[0];
        const sys0 = p0.MusicSystems[0];
        out.sys0Box = { pos: sys0.PositionAndShape.AbsolutePosition, size: sys0.PositionAndShape.Size };
        const gms = sys0.GraphicalMeasures;
        out.meas0 = gms ? gms.map(st => st.length) : null;
        const gm = gms && gms[0] && gms[0][0];
        out.gm0 = gm ? { n: gm.MeasureNumber, se: (gm.staffEntries || []).length } : null;
        const se = gm && gm.staffEntries && gm.staffEntries[0];
        if (se) {
          const ts = se.getAbsoluteTimestamp();
          out.ts0 = { num: ts.Numerator, den: ts.Denominator, real: ts.RealValue };
          const gve = se.graphicalVoiceEntries && se.graphicalVoiceEntries[0];
          const gn = gve && gve.notes && gve.notes[0];
          if (gn) out.gn0 = { rest: gn.sourceNote.isRest(), ht: gn.sourceNote.Pitch.getHalfTone(), pos: gn.PositionAndShape.AbsolutePosition, size: gn.PositionAndShape.Size };
        }
        const svg = D.pvOsmd.querySelector('svg');
        out.vb = svg && svg.viewBox && svg.viewBox.baseVal ? { x: svg.viewBox.baseVal.x, y: svg.viewBox.baseVal.y, w: svg.viewBox.baseVal.width, h: svg.viewBox.baseVal.height } : null;
        out.svgRect = svg ? (r => ({ l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }))(svg.getBoundingClientRect()) : null;
      } catch (e) { out.err = String(e); }
      return out;
    },
    getState: () => ({ phase: S.phase, mode: S.mode, hand: S.hand, speed: S.speed, ptr: S.ptr, hits: S.hits, misses: S.misses, onsets: S.onsets.length, systems: S.systems.length, pages: S.pages.length, curBeat: S.curBeat, nextMidi: S.onsets[S.ptr] ? S.onsets[S.ptr].notes.map(n => n.m) : [], cursor: D.pvCursor.style.transform, cursorTop: D.pvCursor.style.top, cursorH: D.pvCursor.style.height, stageT: D.pvStage.style.transform }),
  };
  return ctrl;
}
