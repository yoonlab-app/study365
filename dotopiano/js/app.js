// app.js — 도토 피아노: 상태·화면(맵/가져오기/연주/결과/상점/마이페이지)·라우팅
import { arrangeSong, parseTextSong, songFromMusicXMLDoc, LEVELS } from './arranger.js';
import { playShellHTML, initPlay } from './play.js';
import { isLicensed, checkKey, grantLicense } from './license.js';

const LS_KEY = 'dotopiano.v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (sec) => { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const pad2 = (n) => String(n).padStart(2, '0');
const dateStr = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const DAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
const DOTO_SVG_RESULT = `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><ellipse cx="20" cy="15" rx="8" ry="10" fill="#C98A5B"/><ellipse cx="44" cy="15" rx="8" ry="10" fill="#C98A5B"/><ellipse cx="20" cy="16" rx="4" ry="6" fill="#F3D3B5"/><ellipse cx="44" cy="16" rx="4" ry="6" fill="#F3D3B5"/><circle cx="32" cy="35" r="20" fill="#D69A6A"/><ellipse cx="32" cy="41" rx="13" ry="11" fill="#F7E3CC"/><circle cx="25" cy="33" r="2.6" fill="#2A1B12"/><circle cx="39" cy="33" r="2.6" fill="#2A1B12"/><ellipse cx="32" cy="38.5" rx="2.2" ry="1.6" fill="#5A3A26"/><path d="M21 13 Q32 3 43 13 Q32 17 21 13 Z" fill="#8B5A2B"/><rect x="30.5" y="3" width="3" height="5" rx="1" fill="#6E4520"/><circle cx="20" cy="39" r="2.4" fill="#F1B6A0" opacity=".7"/><circle cx="44" cy="39" r="2.4" fill="#F1B6A0" opacity=".7"/></svg>`;
const CAT_LABEL = { kpop: 'K-POP', kdrama: 'K-드라마 OST', anime: '애니 OST', game: '게임 OST', pop: '팝', jpop: 'J-POP', imported: '내가 가져온 곡' };

// ------------------------------------------------------------------ state
function defaultState() {
  return {
    v: 1,
    profiles: [{
      id: 'p1', name: '', coins: 0, streak: 0, lastDate: '', freeze: 0,
      owned: ['hat-acorn', 'piano-ivory', 'bg-paper'], equipped: { hat: 'hat-acorn', piano: 'piano-ivory', bg: 'bg-paper' },
      progress: {}, history: {},
    }],
    active: 0,
    settings: { showFinger: true, showSolfege: true, octaveTol: true, metronome: false, autoAccompany: false, micSens: 1 },
    lastPlay: null,
    selected: { songId: null, level: 0 },
    imported: [],
    onboarded: false,
    ui: { cat: 'all', query: '', showExtras: false, showWanted: false },
  };
}
let state = loadState();
function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const d = defaultState();
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, ui: { ...d.ui, ...(s.ui || {}) }, profiles: (s.profiles && s.profiles.length) ? s.profiles : d.profiles };
  } catch (e) { return defaultState(); }
}
let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }, 30);
}
function saveNow() { clearTimeout(saveTimer); try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }
const profile = () => state.profiles[state.active] || state.profiles[0];

// ------------------------------------------------------------------ IndexedDB (가져온 곡)
let idbP = null;
function idb() {
  if (!idbP) idbP = new Promise((res, rej) => {
    const r = indexedDB.open('dotopiano', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('songs')) r.result.createObjectStore('songs', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return idbP;
}
async function idbPut(song) {
  try { const db = await idb(); await new Promise((res, rej) => { const tx = db.transaction('songs', 'readwrite'); tx.objectStore('songs').put(song); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); return true; } catch (e) { return false; }
}
async function idbGet(id) {
  try { const db = await idb(); return await new Promise((res) => { const tx = db.transaction('songs', 'readonly'); const rq = tx.objectStore('songs').get(id); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); }); } catch (e) { return null; }
}
async function idbDel(id) {
  try { const db = await idb(); await new Promise((res) => { const tx = db.transaction('songs', 'readwrite'); tx.objectStore('songs').delete(id); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {}
}

// ------------------------------------------------------------------ catalog
let catalog = null;
const songCache = new Map();
async function loadCatalog() {
  if (catalog) return catalog;
  const r = await fetch('data/catalog.json', { cache: 'no-cache' });
  catalog = await r.json();
  return catalog;
}
function getMeta(id) {
  if (!id) return null;
  const imp = state.imported.find((x) => x.id === id);
  if (imp) return imp;
  if (catalog && catalog.songs[id]) return catalog.songs[id];
  const w = catalog && (catalog.wanted || []).find((x) => x.id === id);
  return w || null;
}
function allMeta() {
  const list = [];
  for (const m of state.imported) list.push({ ...m, cat: 'imported' });
  if (catalog) {
    for (const id of catalog.top) if (catalog.songs[id]) list.push({ ...catalog.songs[id], hasFile: true, tier: 'top' });
    if (state.ui.showExtras) for (const [id, m] of Object.entries(catalog.songs)) if (!catalog.top.includes(id)) list.push({ ...m, hasFile: true, tier: 'extra' });
    if (state.ui.showWanted) for (const w of (catalog.wanted || [])) list.push({ ...w, hasFile: false, tier: 'wanted' });
  }
  return list;
}
async function loadSong(id) {
  if (songCache.has(id)) return songCache.get(id);
  let song = null;
  if (id.startsWith('imp__')) song = await idbGet(id);
  if (!song) {
    try {
      const r = await fetch(`data/songs/${id}.json`, { cache: 'force-cache' });
      if (r.ok) song = await r.json();
    } catch (e) {}
  }
  if (song) songCache.set(id, song);
  return song;
}

// ------------------------------------------------------------------ shell
let screen = 'map';
let playCtrl = null;
let navToken = 0;

function setTab(name) {
  $$('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
}
function renderTop() {
  const p = profile();
  const d = new Date();
  $('#topbar').innerHTML = `
    <div class="brand">🌰 도토 피아노 <small>가족 전용 피아노 연습</small></div>
    <span class="pill day">${DAYS[d.getDay()]}</span>
    <div class="spacer"></div>
    <span class="pill">${esc(p.name || '나')}</span>
    <span class="pill coin">◆ ${p.coins}</span>
    <span class="pill fire">🔥 ${p.streak}</span>`;
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

function go(name, opts = {}) {
  const token = ++navToken;
  if (playCtrl) { try { playCtrl.destroy(); } catch (e) {} playCtrl = null; }
  screen = name;
  $('#tabbar').classList.toggle('hidden', name === 'play');
  setTab(name === 'map' ? 'map' : name === 'import' ? 'import' : name === 'shop' ? 'shop' : name === 'mypage' ? 'mypage' : '');
  renderTop();
  const host = $('#screen');
  if (name === 'map') { host.innerHTML = mapHTML(); }
  else if (name === 'import') { host.innerHTML = importHTML(); refreshImportResults(); }
  else if (name === 'shop') { host.innerHTML = shopHTML(); }
  else if (name === 'mypage') { host.innerHTML = mypageHTML(); }
  host.scrollTop = 0;
}

// ------------------------------------------------------------------ map screen
function starsOf(prof, songId, levelKey) {
  const lv = prof.progress[songId] && prof.progress[songId][levelKey];
  if (!lv) return 0;
  return Object.values(lv).reduce((a, s) => a + (s.stars || 0), 0);
}
function clearedCount(prof, songId, levelKey) {
  const lv = prof.progress[songId] && prof.progress[songId][levelKey];
  if (!lv) return 0;
  return Object.values(lv).filter((s) => s.cleared).length;
}
function nextStage(prof, songId, levelKey) {
  for (let i = 0; i < 3; i++) {
    const k = levelKey + '-' + (i + 1);
    if (!(prof.progress[songId] && prof.progress[songId][levelKey] && prof.progress[songId][levelKey][k] && prof.progress[songId][levelKey][k].cleared)) return i;
  }
  return 2; // 전부 클리어 → 완곡 마스터
}

function songItemHTML(m) {
  const p = profile();
  const sel = state.selected.songId === m.id;
  let badge = '';
  if (m.cat === 'imported') badge = '<span class="si-badge new">가져온 곡</span>';
  else if (!m.hasFile) badge = '<span class="si-badge none">파일 없음</span>';
  else if (m.year && m.year >= 2020) badge = `<span class="si-badge new">${m.year}</span>`;
  else badge = `<span class="si-badge ${m.cat === 'kpop' ? 'kpop' : ''}">${esc(CAT_LABEL[m.cat] || m.cat)}</span>`;
  return `<button class="song-item ${sel ? 'on' : ''} ${m.hasFile === false ? 'empty' : ''}" data-a="pick" data-id="${esc(m.id)}">
    <span><span class="si-t">${esc(m.title)}</span><br><span class="si-a">${esc(m.artist)}${m.series ? ' · ' + esc(m.series) : ''}</span></span>${badge}</button>`;
}

function mapHTML() {
  const p = profile();
  if (!catalog) return '<div class="scr"><p>불러오는 중…</p></div>';
  // 선택 곡 보정
  let sel = state.selected;
  if (!sel.songId || !getMeta(sel.songId)) { sel.songId = catalog.top[0]; sel.level = 0; }
  const meta = getMeta(sel.songId);
  const ui = state.ui;
  const list = allMeta().filter((m) => {
    if (ui.cat !== 'all' && (m.cat || 'kpop') !== ui.cat) return false;
    if (ui.query) { const q = ui.query.toLowerCase(); if (!((m.title || '') + ' ' + (m.artist || '')).toLowerCase().includes(q)) return false; }
    return true;
  });
  const catChips = [['all', '전체'], ...(catalog.cats || []).map(([k, l]) => [k, l]), ['imported', '가져온 곡']]
    .map(([k, l]) => `<button class="chip ${ui.cat === k ? 'on' : ''}" data-a="cat" data-cat="${k}">${esc(l)}</button>`).join('');
  const listHTML = list.slice(0, 120).map(songItemHTML).join('') || '<div class="list-more">검색 결과가 없어요</div>';
  const extrasBtn = `<div class="list-more"><button class="chip" data-a="extras">${ui.showExtras ? '추가 확보 127곡 숨기기' : '추가 확보 곡 127곡 보기(애니·게임·팝)'}</button> <button class="chip" data-a="wanted">${ui.showWanted ? '파일 없는 요청곡 숨기기' : '파일 없는 요청곡 10곡 보기'}</button></div>`;

  const hasFile = meta.hasFile !== false;
  const lvIdx = Math.min(4, Math.max(0, sel.level));
  const lv = LEVELS[lvIdx] || LEVELS[0];
  const lvKey = lv.key;
  const nxt = nextStage(p, meta.id, lvKey);
  const stages = hasFile ? [{ name: '파트 1', sub: '앞부분' }, { name: '파트 2', sub: '후렴' }, { name: '완곡 마스터', sub: '처음부터 끝까지' }] : [];
  const levelTabs = LEVELS.map((l, i) => {
    const st = hasFile ? (state.lastPlay && state.lastPlay.songId === meta.id ? 0 : 0) : 0;
    const lvP = p.progress[meta.id] && p.progress[meta.id][l.key];
    const stars = lvP ? Object.values(lvP).reduce((a, s) => a + (s.stars || 0), 0) : 0;
    const cleared = lvP ? Object.values(lvP).filter((s) => s.cleared).length : 0;
    return `<button class="${i === lvIdx ? 'on' : ''}" data-a="level" data-i="${i}">${l.name}<small>${hasFile ? (stars ? '★'.repeat(Math.min(5, stars)) + (stars > 5 ? ' ' + stars : '') : cleared + '/3') : '파일 없음'}</small></button>`;
  }).join('');

  // 구불구불 스테이지 노드 위치 (%)
  const pos = [{ x: 68, y: 20 }, { x: 28, y: 52 }, { x: 66, y: 84 }];
  let nodes = '';
  let path = '';
  if (hasFile) {
    stages.forEach((st, i) => {
      const k = lvKey + '-' + (i + 1);
      const rec = p.progress[meta.id] && p.progress[meta.id][lvKey] && p.progress[meta.id][lvKey][k];
      const cleared = !!(rec && rec.cleared);
      const stars = rec ? rec.stars || 0 : 0;
      const locked = i > 0 && !(p.progress[meta.id] && p.progress[meta.id][lvKey] && p.progress[meta.id][lvKey][lvKey + '-' + i] && p.progress[meta.id][lvKey][lvKey + '-' + i].cleared);
      // 잠금은 '앞 파트 미완료'일 때만 표시. 레벨 탭은 자유롭게 열 수 있음
      const cls = ['stage-node', i === nxt && !cleared ? 'next' : '', i === 2 ? 'master' : '', cleared ? 'cleared' : '', locked ? 'locked' : ''].join(' ');
      const badge = i === 2 ? '<span class="sn-badge">완곡 마스터</span>' : '';
      const inner = badge + (locked
        ? `<span class="sn-lock">🔒</span><span class="sn-name">${st.name}</span><span class="sn-sub">${st.sub}</span>`
        : cleared
          ? `<span class="sn-name">${st.name}</span><span class="sn-sub">${st.sub}</span><span class="sn-stars">${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, 3 - stars))}</span>`
          : `<span class="sn-name">${st.name}</span><span class="sn-sub">${st.sub}</span><span class="sn-stars">▶</span>`);
      nodes += `<button class="${cls}" style="left:${pos[i].x}%;top:${pos[i].y}%" data-a="stage" data-i="${i}" data-locked="${locked ? 1 : 0}">${inner}</button>`;
      if (i === nxt && !cleared) nodes += `<div class="start-bubble" style="left:${pos[i].x}%;top:calc(${pos[i].y}% + 70px)">시작하기</div>`;
    });
    path = `<svg class="winding" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M 68 20 C 92 30, 8 42, 28 52 C 46 60, 90 68, 66 84" fill="none" stroke="#CDE7E3" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0.1 4.2"/><path d="M 68 20 C 92 30, 8 42, 28 52 C 46 60, 90 68, 66 84" fill="none" stroke="rgba(47,184,176,.35)" stroke-width="1.1" stroke-linecap="round"/></svg>`;
  }

  const last = state.lastPlay;
  const todayLabel = last && last.songId === meta.id ? null : null;
  const nextStageMeta = hasFile ? stages[nxt] : null;
  const todayText = hasFile
    ? `${meta.title} · ${lv.name} · ${nextStageMeta.name}`
    : `${meta.title} · 파일이 아직 없어요`;

  return `
  <section class="scr map">
    <div class="map-grid">
      <div class="panel card">
        <h2>곡 고르기 <small>확보 ${catalog.total}곡 중 100곡 카탈로그</small></h2>
        <div class="sp-row"><input type="search" id="songSearch" placeholder="곡·가수 검색 (예: 아일릿, BTS)" value="${esc(ui.query)}"></div>
        <div class="chips" style="margin-bottom:8px">${catChips}</div>
        <div class="song-list" id="songList">${listHTML}</div>
        ${extrasBtn}
      </div>
      <div class="panel card" style="min-height:0">
        <div class="song-head">
          <span class="sh-title">${esc(meta.title)}</span><span class="sh-artist">${esc(meta.artist)}${meta.year ? ' · ' + meta.year : ''}</span>
          <span class="sh-meta">${hasFile ? esc(meta.keyName || '') + ' · ' + (meta.totalBars || 0) + '마디' : '파일 없음'}</span>
        </div>
        <div class="level-tabs">${levelTabs}</div>
        <div class="map-actions">
          <button class="today-btn" data-a="today" ${hasFile ? '' : 'disabled'}><b>오늘의 스테이지</b><span>${esc(todayText)}</span></button>
          ${hasFile ? `<button class="listen-btn" data-a="listen">▶ 전체 듣기</button><button class="master-btn" data-a="master">완곡 마스터</button>` : `<button class="listen-btn" data-a="goto-import" data-id="${esc(meta.id)}">곡 파일 가져오기</button>`}
        </div>
        ${hasFile ? `<div class="stage-map" id="stageMap">${path}${nodes}</div>
        <div class="map-foot"><span>${esc(meta.source || '')}</span><span>${meta.url ? `<a href="${esc(meta.url)}" target="_blank" rel="noopener" style="color:var(--ink-2)">출처 보기</a>` : ''}</span></div>`
        : `<div class="stage-map" style="display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;min-height:240px">
             <div><p style="font-weight:800;font-size:18px;margin-bottom:6px">${esc(meta.title)} · ${esc(meta.artist)}</p>
             <p style="color:var(--ink-2);margin-bottom:8px">이 곡은 아직 악보 파일이 없어요.<br>${esc(meta.why || '')}</p>
             <p style="color:var(--ink-2);font-size:14px">.mid / .mxl 파일이 있으면 [곡 가져오기]에서 넣으면 바로 5단계로 편곡돼요.</p></div>
           </div>`}
      </div>
    </div>
  </section>`;
}

// ------------------------------------------------------------------ import screen
function importHTML() {
  return `
  <section class="scr import">
    <div class="imp-grid">
      <div class="panel card">
        <h2>곡 가져오기 <small>.mid · .midi · .musicxml · .xml · .mxl (여러 개 한꺼번에 OK)</small></h2>
        <div class="dropzone" id="dropzone">
          <b>여기로 파일을 끌어다 놓거나 눌러서 고르기</b>
          파일 하나를 넣으면 입문·초급·중급·고급·전문가 5단계 × 3파트(15스테이지) 악보가 바로 만들어져요.
          <input type="file" id="fileInput" accept=".mid,.midi,.xml,.musicxml,.mxl" multiple class="hidden">
        </div>
        <div class="imp-form">
          <label>또는 멜로디·코드를 붙여넣기 (파일이 없을 때)</label>
          <textarea id="textSong" placeholder="멜로디: 솔 솔 라 라 | 솔 솔 미 - | 파 파 미 미 | 레 레 도 -
코드: C | C | F C | G C"></textarea>
          <div class="sp-row" style="margin-top:8px">
            <input type="text" id="impTitle" placeholder="제목" style="flex:1">
            <input type="text" id="impArtist" placeholder="아티스트" style="flex:1">
            <button class="btn primary" data-a="import-text">분석해서 5단계 만들기</button>
          </div>
        </div>
      </div>
      <div class="panel card">
        <h2>가져온 곡 <small id="impCount"></small></h2>
        <div class="imp-result" id="impResults"><p style="color:var(--ink-2)">아직 가져온 곡이 없어요.</p></div>
        <p style="margin-top:10px;font-size:13px;color:var(--ink-2)">곡 파일은 이 기기(브라우저 저장소)에만 저장돼요. 외부로 보내지 않아요. 출처가 분명한 공개·무료 MIDI/MusicXML만 넣어 주세요.</p>
      </div>
    </div>
  </section>`;
}
function refreshImportResults() {
  const host = $('#impResults'); if (!host) return;
  $('#impCount').textContent = state.imported.length + '곡';
  if (!state.imported.length) { host.innerHTML = '<p style="color:var(--ink-2)">아직 가져온 곡이 없어요.</p>'; return; }
  host.innerHTML = state.imported.slice().reverse().map((m) => `
    <div class="imp-item">
      <div><div class="ii-title">${esc(m.title)}</div>
      <div class="ii-sub">${esc(m.artist || '')} · ${esc(m.keyName || '')} · ${m.totalBars}마디 · 5단계 ${ (m.levelNotes || []).join(' / ')}음</div></div>
      <div class="ii-acts"><button class="btn primary" data-a="practice-imported" data-id="${esc(m.id)}">연습</button><button class="btn" data-a="del-imported" data-id="${esc(m.id)}">삭제</button></div>
    </div>`).join('');
}

// ------------------------------------------------------------------ shop / mypage
const ITEMS = [
  { id: 'hat-acorn', slot: 'hat', name: '도토리 모자 (기본)', price: 0, icon: '🌰' },
  { id: 'hat-leaf', slot: 'hat', name: '초록 잎 모자', price: 10, icon: '🍃' },
  { id: 'hat-crown', slot: 'hat', name: '골든 왕관', price: 20, icon: '👑' },
  { id: 'hat-phones', slot: 'hat', name: '헤드폰', price: 30, icon: '🎧' },
  { id: 'piano-ivory', slot: 'piano', name: '아이보리 피아노 (기본)', price: 0, icon: '🎹' },
  { id: 'piano-walnut', slot: 'piano', name: '월넛 피아노', price: 20, icon: '🪵' },
  { id: 'piano-sky', slot: 'piano', name: '하늘 피아노', price: 25, icon: '💠' },
  { id: 'bg-paper', slot: 'bg', name: '모눈 종이 (기본)', price: 0, icon: '📄' },
  { id: 'bg-sunrise', slot: 'bg', name: '아침 노을', price: 25, icon: '🌅' },
  { id: 'bg-forest', slot: 'bg', name: '숲속', price: 25, icon: '🌲' },
];
function shopHTML() {
  const p = profile();
  const groups = [['hat', '도토 모자'], ['piano', '피아노'], ['bg', '배경']];
  return `<section class="scr shop">
    <h2 style="font-size:24px;margin-bottom:4px">상점 <small style="font-size:14px;color:var(--ink-2)">도토리 ${p.coins}개 · 돈 결제는 없어요</small></h2>
    ${groups.map(([slot, label]) => `<h3 style="margin:14px 0 8px;font-size:17px">${label}</h3>
      <div class="shop-grid">${ITEMS.filter((i) => i.slot === slot).map((it) => {
        const owned = p.owned.includes(it.id);
        const eq = p.equipped[it.slot] === it.id;
        return `<div class="shop-item card ${owned ? 'owned' : ''}">
          <div style="font-size:30px">${it.icon}</div>
          <div style="font-weight:800">${esc(it.name)}</div>
          <div class="price">${eq ? '사용 중' : owned ? '보유' : '◆ ' + it.price}</div>
          ${eq ? '' : owned ? `<button class="btn" data-a="equip" data-id="${it.id}">입기</button>` : `<button class="btn primary" data-a="buy" data-id="${it.id}" ${p.coins < it.price ? 'disabled' : ''}>사기</button>`}
        </div>`;
      }).join('')}</div>`).join('')}
  </section>`;
}
function weekDotsHTML(p) {
  const out = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const ds = dateStr(d);
    out.push(`<i class="${p.history[ds] ? 'done' : ''} ${i === 0 ? 'today' : ''}" title="${ds}">${['일', '월', '화', '수', '목', '금', '토'][d.getDay()]}</i>`);
  }
  return out.join('');
}
function mypageHTML() {
  const p = profile();
  const s = state.settings;
  const totalStars = Object.values(p.progress).reduce((a, lv) => a + Object.values(lv).reduce((b, lv2) => b + Object.values(lv2).reduce((c, st) => c + (st.stars || 0), 0), 0), 0);
  const totalCleared = Object.values(p.progress).reduce((a, lv) => a + Object.values(lv).reduce((b, lv2) => b + Object.values(lv2).filter((st) => st.cleared).length, 0), 0);
  const sw = (k, label, desc) => `<div class="set-row"><span>${label}${desc ? `<br><small style="font-weight:500;color:var(--ink-2)">${desc}</small>` : ''}</span><button class="switch ${s[k] ? 'on' : ''}" data-a="setting" data-k="${k}"></button></div>`;
  return `<section class="scr mypage">
    <div class="mp-grid">
      <div class="panel card">
        <h2>마이페이지</h2>
        <div class="profile-row">${state.profiles.map((pr, i) => `<button class="profile-chip ${i === state.active ? 'on' : ''}" data-a="switch-profile" data-i="${i}">${esc(pr.name || '프로필 ' + (i + 1))}</button>`).join('')}
          ${state.profiles.length < 4 ? '<button class="profile-chip" data-a="add-profile">+ 프로필</button>' : ''}
          <button class="profile-chip" data-a="rename-profile">이름 바꾸기</button></div>
        <div class="week-dots">${weekDotsHTML(p)}</div>
        <div class="kv"><span>연속 연습</span><b>🔥 ${p.streak}일</b></div>
        <div class="kv"><span>클리어한 스테이지</span><b>${totalCleared}개</b></div>
        <div class="kv"><span>모은 별</span><b>★ ${totalStars}개</b></div>
        <div class="kv"><span>도토리</span><b>◆ ${p.coins}개</b></div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          <button class="btn" data-a="export">데이터 내보내기</button>
          <button class="btn" data-a="import-json">데이터 가져오기</button>
          <button class="btn" data-a="reset">초기화</button>
          <input type="file" id="jsonInput" accept=".json" class="hidden">
        </div>
      </div>
      <div class="panel card">
        <h2>설정</h2>
        ${sw('showFinger', '손가락 번호 보기')}
        ${sw('showSolfege', '한글 계이름 보기')}
        ${sw('octaveTol', '옥타브 달라도 맞은 것으로 (도·도′ 허용)')}
        ${sw('metronome', '메트로놈 소리')}
        ${sw('autoAccompany', '한 손 연습 때 반대 손 자동 반주')}
        <div class="set-row"><span>마이크 감도<br><small style="font-weight:500;color:var(--ink-2)">잘 안 잡히면 오른쪽으로</small></span>
          <input type="range" min="0.6" max="1.6" step="0.1" value="${s.micSens || 1}" id="micSens" style="width:160px"></div>
        <p style="margin-top:12px;font-size:13px;color:var(--ink-2)">화면이 안 꺼지게 하려면 iPad 설정 → 디스플레이 및 밝기 → 자동 잠금을 5분으로 두세요. 이 앱은 영상·카메라·로그인·서버를 쓰지 않아요.</p>
        <p style="margin-top:8px;font-size:12px;color:var(--ink-2)">곡 출처: AnimeMidi 공개 시트(animemidi.wordpress.com) · github DBraun/kpop_midi · github ShadowShahriar/midi · Singular Sound 포럼(BeatBuddy 커뮤니티). 모두 공개 공유된 MIDI를 가족 개인 연습용으로만 담았어요.</p>
      </div>
    </div>
  </section>`;
}

// ------------------------------------------------------------------ play & result
async function startPlay(songId, levelIdx, stageIdx, mode = 'practice') {
  const token = ++navToken;
  const meta = getMeta(songId);
  if (!meta) { toast('곡 정보를 찾을 수 없어요'); return; }
  if (meta.hasFile === false) { toast('이 곡은 아직 악보 파일이 없어요'); return; }
  const song = await loadSong(songId);
  if (token !== navToken) return;
  if (!song) { toast('곡 데이터를 불러올 수 없어요'); return; }
  state.selected = { songId, level: levelIdx };
  const prevLP = state.lastPlay || {};
  const resumeBeat = (mode !== 'listen' && prevLP.songId === songId && prevLP.levelIdx === levelIdx && prevLP.stageIdx === stageIdx && (prevLP.beat || 0) > 0.5) ? prevLP.beat : 0;
  state.lastPlay = { songId, levelIdx, stageIdx, mode, hand: mode === 'listen' ? 'both' : 'both', beat: resumeBeat };
  save();
  if (playCtrl) { try { playCtrl.destroy(); } catch (e) {} playCtrl = null; }
  screen = 'play'; setTab(''); $('#tabbar').classList.add('hidden');
  const host = $('#screen');
  host.innerHTML = playShellHTML();
  const lastHand = state.lastHand || 'both';
  try {
    playCtrl = await initPlay(host, {
      song, levelIdx, stageIdx, mode, resumeBeat,
      hand: mode === 'listen' ? 'both' : lastHand,
      settings: state.settings,
      onProgress: (pr) => { state.lastPlay = { ...pr, ts: Date.now() }; state.lastHand = pr.hand; save(); },
      onFinish: (res) => handleFinish(song, levelIdx, stageIdx, res),
      onExit: () => { closePlay(); go('map'); },
      onListenAll: () => { if (stageIdx !== 2) startPlay(songId, levelIdx, 2, 'listen'); },
    });
  } catch (e) {
    console.error(e);
    toast('화면을 열지 못했어요: ' + e.message);
    go('map');
  }
}
function closePlay() { if (playCtrl) { try { playCtrl.destroy(); } catch (e) {} playCtrl = null; } }

function handleFinish(song, levelIdx, stageIdx, res) {
  if (res.mode === 'listen') { return; }
  const p = profile();
  const lvKey = song.levels[levelIdx].key;
  p.progress[song.id] = p.progress[song.id] || {};
  p.progress[song.id][lvKey] = p.progress[song.id][lvKey] || {};
  const k = lvKey + '-' + (stageIdx + 1);
  const prev = p.progress[song.id][lvKey][k] || { stars: 0, acc: 0, cleared: false };
  const firstClear = res.cleared && !prev.cleared;
  const rec = {
    stars: Math.max(prev.stars || 0, res.cleared ? res.stars : 0),
    acc: Math.max(prev.acc || 0, res.acc || 0),
    cleared: prev.cleared || !!res.cleared,
    at: Date.now(), mode: res.mode, hand: res.hand, timeSec: res.timeSec,
  };
  p.progress[song.id][lvKey][k] = rec;
  let coins = 0;
  if (firstClear) coins += 3;
  if (res.cleared && res.stars === 3 && (prev.stars || 0) < 3) coins += 2;
  // 연속일수
  const today = dateStr();
  if (res.cleared) {
    if (p.lastDate !== today) {
      const y = dateStr(new Date(Date.now() - 86400000));
      p.streak = p.lastDate === y ? (p.streak || 0) + 1 : 1;
      p.lastDate = today;
    }
    p.history[today] = true;
  }
  p.coins = (p.coins || 0) + coins;
  state.lastPlay = { ...(state.lastPlay || {}), beat: 0 };
  saveNow(); renderTop();

  const host = $('#screen');
  const stars = res.cleared ? res.stars : 0;
  const worst = res.worstBar ? `${res.worstBar}마디 앞에서 자주 걸렸어요` : '흐름이 좋았어요!';
  const nextStageIdx = stageIdx < 2 ? stageIdx + 1 : null;
  const resultHTML = `<div class="result-wrap"><div class="result-card">
    <div class="rdoto">${DOTO_SVG_RESULT}</div>
    <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <h2>${res.cleared ? (stageIdx === 2 ? '완곡 마스터!' : '스테이지 완료!') : '조금만 더!'}</h2>
    <p>정확도 ${Math.round((res.acc || 0) * 100)}% · ${res.hits}/${res.total} · ${fmtTime(res.timeSec)} · ${worst}</p>
    <div class="rewards"><span>◆ +${coins}</span><span>🔥 ${p.streak}일째</span></div>
    <div class="pm-row">
      ${nextStageIdx !== null ? `<button class="btn primary" data-a="res-next" data-l="${levelIdx}" data-s="${nextStageIdx}">다음 스테이지</button>` : ''}
      <button class="btn" data-a="res-again" data-l="${levelIdx}" data-s="${stageIdx}">다시 하기</button>
      <button class="btn ink" data-a="res-map">맵으로</button>
    </div></div></div>`;
  const old = host.querySelector('.result-wrap'); if (old) old.remove();
  host.insertAdjacentHTML('beforeend', resultHTML);
  $('#screen').dataset.resSong = song.id;
}

// ------------------------------------------------------------------ import handlers
async function importFiles(files) {
  const list = Array.from(files).filter(Boolean);
  if (!list.length) return;
  let ok = 0, fail = 0;
  for (const f of list) {
    try {
      const songRaw = await parseFileToSong(f);
      const base = f.name.replace(/\.[^.]+$/, '');
      let title = base, artist = '';
      const mm = base.match(/^(.+?)\s*[-–_]\s*(.+)$/);
      if (mm) { artist = mm[1].trim(); title = mm[2].trim(); }
      title = title.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
      artist = artist.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
      await saveImported(songRaw, title, artist, 'file');
      ok++;
    } catch (e) { fail++; console.warn('import fail', f.name, e); }
  }
  toast(ok ? `${ok}곡을 5단계로 만들었어요${fail ? ' · 실패 ' + fail : ''}` : '가져오지 못했어요: ' + fail + '건');
  refreshImportResults(); renderTop();
  if (ok && screen !== 'import') go('import');
  return ok;
}
async function parseFileToSong(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.mid') || name.endsWith('.midi')) {
    if (!window.ToneMidi) await loadScript('vendor/tonejs-midi.min.js');
    const buf = await file.arrayBuffer();
    const midi = new window.ToneMidi.Midi(buf);
    const ppq = midi.header.ppq || 480;
    const bpm = midi.header.tempos && midi.header.tempos[0] ? Math.round(midi.header.tempos[0].bpm) : 0;
    const ts = (midi.header.timeSignatures && midi.header.timeSignatures[0] && midi.header.timeSignatures[0].timeSignature) || [4, 4];
    const tracks = [];
    for (const tr of midi.tracks) {
      if (!tr.notes || !tr.notes.length) continue;
      if (tr.instrument && tr.instrument.percussion) continue;
      const notes = tr.notes.map((n) => ({ b: n.ticks / ppq, d: Math.max(0.05, n.durationTicks / ppq), m: n.midi, v: Math.round((n.velocity || 0.7) * 100) })).filter((n) => n.m >= 21 && n.m <= 108);
      if (notes.length) tracks.push({ name: tr.name || tr.instrument.name || '', notes });
    }
    if (!tracks.length) throw new Error('음표가 없어요');
    return { bpm: bpm > 20 ? bpm : 100, timeSig: ts, tracks };
  }
  if (name.endsWith('.xml') || name.endsWith('.musicxml')) {
    const text = await file.text();
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('MusicXML을 읽지 못했어요');
    return songFromMusicXMLDoc(doc);
  }
  if (name.endsWith('.mxl')) {
    if (!window.JSZip) await loadScript('vendor/jszip.min.js');
    const zip = await window.JSZip.loadAsync(await file.arrayBuffer());
    const containerXml = await zip.file('META-INF/container.xml').async('string');
    const m = containerXml.match(/full-path="([^"]+)"/);
    const rootPath = m ? m[1] : Object.keys(zip.files).find((k) => /\.(xml|musicxml)$/i.test(k) && !k.startsWith('META-INF'));
    const xml = await zip.file(rootPath).async('string');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('MusicXML을 읽지 못했어요');
    return songFromMusicXMLDoc(doc);
  }
  throw new Error('지원하지 않는 형식: ' + file.name);
}
function slugId(title, artist) {
  const s = (artist + '__' + title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 48) || ('song-' + Date.now());
  return 'imp__' + s + '-' + String(Date.now()).slice(-4);
}
async function saveImported(songRaw, title, artist, kind) {
  const arr = arrangeSong(songRaw);
  const id = slugId(title, artist);
  const song = {
    v: 1, id, title, artist: artist || '알 수 없음', cat: 'imported', series: '', year: null,
    source: kind === 'text' ? '직접 입력(멜로디·코드)' : '파일 가져오기', url: '', bpm: arr.bpm, timeSig: arr.timeSig,
    keyName: arr.keyName, keyFifths: arr.keyFifths, totalBars: arr.totalBars, origNotes: songRaw.tracks.reduce((a, t) => a + t.notes.length, 0),
    levels: arr.levels.map((lv) => ({ key: lv.key, name: lv.name, bpm: lv.bpm, transpose: lv.transpose, fifths: lv.fifths, useFlat: lv.useFlat, stages: lv.stages, notes: lv.notes })),
    importedAt: Date.now(),
  };
  const putOk = await idbPut(song);
  if (!putOk) throw new Error('저장 공간이 부족해요');
  songCache.set(id, song);
  const meta = { id, title, artist: song.artist, cat: 'imported', bpm: song.bpm, keyName: song.keyName, totalBars: song.totalBars, origNotes: song.origNotes, levelNotes: song.levels.map((l) => l.notes.length), addedAt: Date.now() };
  state.imported.push(meta);
  state.selected = { songId: id, level: 0 };
  saveNow();
  return meta;
}
function loadScript(src) {
  return new Promise((res, rej) => {
    if (Array.from(document.scripts).some((s) => s.src.endsWith(src))) return res();
    const s = document.createElement('script'); s.src = src; s.onload = () => res(); s.onerror = () => rej(new Error('불러오기 실패 ' + src)); document.head.appendChild(s);
  });
}

// ------------------------------------------------------------------ global click
document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a;
  if (a === 'tab') { return go(t.dataset.tab); }
  if (a === 'pick') { state.selected.songId = t.dataset.id; state.selected.level = state.selected.level || 0; save(); $('#screen').innerHTML = mapHTML(); return; }
  if (a === 'cat') { state.ui.cat = t.dataset.cat; save(); $('#screen').innerHTML = mapHTML(); return; }
  if (a === 'extras') { state.ui.showExtras = !state.ui.showExtras; save(); $('#screen').innerHTML = mapHTML(); return; }
  if (a === 'wanted') { state.ui.showWanted = !state.ui.showWanted; save(); $('#screen').innerHTML = mapHTML(); return; }
  if (a === 'level') { state.selected.level = parseInt(t.dataset.i, 10) || 0; save(); $('#screen').innerHTML = mapHTML(); return; }
  if (a === 'stage') {
    const sel = state.selected; const meta = getMeta(sel.songId);
    if (!meta || meta.hasFile === false) return;
    const i = parseInt(t.dataset.i, 10);
    if (t.dataset.locked === '1' && !confirm('앞 파트를 마치지 않았어요. 그래도 시작할까요?')) return;
    return startPlay(sel.songId, sel.level || 0, i, 'practice');
  }
  if (a === 'today') {
    const sel = state.selected; const meta = getMeta(sel.songId); if (!meta || meta.hasFile === false) return;
    const lvKey = LEVELS[sel.level || 0].key; const i = nextStage(profile(), sel.songId, lvKey);
    return startPlay(sel.songId, sel.level || 0, i, 'practice');
  }
  if (a === 'master') { return startPlay(state.selected.songId, state.selected.level || 0, 2, 'practice'); }
  if (a === 'listen') { return startPlay(state.selected.songId, state.selected.level || 0, 2, 'listen'); }
  if (a === 'goto-import') { state.ui.preTitle = ''; return go('import'); }
  if (a === 'import-text') {
    const txt = ($('#textSong') || {}).value || '';
    const title = ($('#impTitle') || {}).value || '';
    const artist = ($('#impArtist') || {}).value || '';
    if (!txt.trim()) return toast('멜로디를 먼저 적어 주세요');
    try { await saveImported(parseTextSong(txt, 96), title.trim() || '내 멜로디', artist.trim(), 'text'); toast('5단계로 만들었어요'); refreshImportResults(); }
    catch (e) { toast('읽지 못했어요: ' + e.message); }
    return;
  }
  if (a === 'practice-imported') { state.selected = { songId: t.dataset.id, level: 0 }; return go('map'); }
  if (a === 'del-imported') {
    const id = t.dataset.id;
    if (!confirm('이 곡을 기기에서 지울까요?')) return;
    await idbDel(id); state.imported = state.imported.filter((x) => x.id !== id); songCache.delete(id); saveNow(); refreshImportResults(); return;
  }
  if (a === 'buy') {
    const it = ITEMS.find((x) => x.id === t.dataset.id); const p = profile(); if (!it) return;
    if (p.coins < it.price) return toast('도토리가 모자라요');
    p.coins -= it.price; p.owned.push(it.id); saveNow(); $('#screen').innerHTML = shopHTML(); renderTop(); toast(it.name + ' 샀어요!'); return;
  }
  if (a === 'equip') {
    const it = ITEMS.find((x) => x.id === t.dataset.id); const p = profile(); if (!it) return;
    p.equipped[it.slot] = it.id; saveNow(); $('#screen').innerHTML = shopHTML(); return;
  }
  if (a === 'switch-profile') { state.active = parseInt(t.dataset.i, 10) || 0; saveNow(); renderTop(); $('#screen').innerHTML = mypageHTML(); return; }
  if (a === 'add-profile') {
    const name = prompt('새 프로필 이름(별명)'); if (!name) return;
    if (state.profiles.length >= 4) return toast('프로필은 4개까지예요');
    state.profiles.push({ id: 'p' + (state.profiles.length + 1), name: name.trim(), coins: 0, streak: 0, lastDate: '', freeze: 0, owned: ['hat-acorn', 'piano-ivory', 'bg-paper'], equipped: { hat: 'hat-acorn', piano: 'piano-ivory', bg: 'bg-paper' }, progress: {}, history: {} });
    state.active = state.profiles.length - 1; saveNow(); renderTop(); $('#screen').innerHTML = mypageHTML(); return;
  }
  if (a === 'rename-profile') {
    const name = prompt('이름(별명)', profile().name || ''); if (name === null) return;
    profile().name = name.trim(); saveNow(); renderTop(); $('#screen').innerHTML = mypageHTML(); return;
  }
  if (a === 'setting') {
    const k = t.dataset.k; state.settings[k] = !state.settings[k]; saveNow();
    $('#screen').innerHTML = mypageHTML(); return;
  }
  if (a === 'export') {
    const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
    const aEl = document.createElement('a'); aEl.href = URL.createObjectURL(blob); aEl.download = 'dotopiano-backup-' + dateStr() + '.json'; aEl.click();
    setTimeout(() => URL.revokeObjectURL(aEl.href), 1000); return;
  }
  if (a === 'import-json') { $('#jsonInput').click(); return; }
  if (a === 'reset') {
    if (!confirm('모든 연습 기록과 설정을 지울까요? 되돌릴 수 없어요.')) return;
    if (!confirm('정말 지울까요? 한 번 더 확인해요.')) return;
    localStorage.removeItem(LS_KEY); location.reload(); return;
  }
  if (a === 'res-next') { return startPlay(state.selected.songId, parseInt(t.dataset.l, 10), parseInt(t.dataset.s, 10), 'practice'); }
  if (a === 'res-again') { return startPlay(state.selected.songId, parseInt(t.dataset.l, 10), parseInt(t.dataset.s, 10), 'practice'); }
  if (a === 'res-map') { closePlay(); return go('map'); }
  if (a === 'lic-check') {
    const inp = $('#licInput'); const ok = await checkKey(inp.value);
    if (ok) { grantLicense(); $('#licenseGate').classList.add('hidden'); $('#licErr').textContent = ''; startApp(); }
    else { $('#licErr').textContent = '키가 맞지 않아요. 다시 확인해 주세요.'; inp.select(); }
    return;
  }
  if (a === 'onboard-go') {
    const v = ($('#onboardName') || {}).value || '';
    profile().name = v.trim() || '나'; state.onboarded = true; saveNow(); $('#onboardModal').classList.add('hidden'); renderTop(); go('map'); return;
  }
  if (a === 'onboard-skip') { state.onboarded = true; if (!profile().name) profile().name = '나'; saveNow(); $('#onboardModal').classList.add('hidden'); renderTop(); go('map'); return; }
});

// 검색·파일·슬라이더·드래그
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'songSearch') {
    state.ui.query = t.value; save();
    const box = $('#songList'); if (!box) return;
    const ui = state.ui;
    const list = allMeta().filter((m) => (ui.cat === 'all' || (m.cat || 'kpop') === ui.cat) && (!ui.query || ((m.title || '') + ' ' + (m.artist || '')).toLowerCase().includes(ui.query.toLowerCase())));
    box.innerHTML = list.slice(0, 120).map(songItemHTML).join('') || '<div class="list-more">검색 결과가 없어요</div>';
  }
  if (t.id === 'micSens') { state.settings.micSens = parseFloat(t.value) || 1; save(); }
  if (t.id === 'impTitle') state.ui.impTitle = t.value;
  if (t.id === 'impArtist') state.ui.impArtist = t.value;
});
document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.id === 'fileInput') { await importFiles(t.files); t.value = ''; }
  if (t.id === 'jsonInput' && t.files && t.files[0]) {
    try { const j = JSON.parse(await t.files[0].text()); if (!j.profiles) throw new Error('백업 파일이 아니에요'); state = { ...defaultState(), ...j }; saveNow(); toast('가져왔어요'); go('map'); }
    catch (e) { toast('가져오지 못했어요: ' + e.message); }
  }
});
// 드래그앤드롭 (전역)
document.addEventListener('dragover', (ev) => { const dz = ev.target.closest && ev.target.closest('#dropzone'); if (dz) { ev.preventDefault(); dz.classList.add('over'); } });
document.addEventListener('dragleave', (ev) => { const dz = ev.target.closest && ev.target.closest('#dropzone'); if (dz) dz.classList.remove('over'); });
document.addEventListener('drop', async (ev) => { const dz = ev.target.closest && ev.target.closest('#dropzone'); if (dz) { ev.preventDefault(); dz.classList.remove('over'); await importFiles(ev.dataTransfer.files); } });
document.addEventListener('click', (ev) => {
  const dz = ev.target.closest && ev.target.closest('#dropzone'); if (dz) { const fi = $('#fileInput'); if (fi) fi.click(); }
});

// ------------------------------------------------------------------ boot
function showOnboarding() {
  const m = document.createElement('div');
  m.id = 'onboardModal'; m.className = 'modal-bg';
  m.innerHTML = `<div class="modal-card">
    <div style="font-size:44px">🌰</div>
    <h2>도토 피아노</h2>
    <p>가족끼리만 쓰는 아이패드 피아노 연습장이에요.<br>이름(별명)을 알려 주세요.</p>
    <input id="onboardName" placeholder="예: 다은" autocomplete="off">
    <div class="pm-row"><button class="btn primary" data-a="onboard-go">시작하기</button><button class="btn" data-a="onboard-skip">그냥 시작</button></div>
  </div>`;
  document.body.appendChild(m);
}

window.addEventListener('error', (ev) => { showErrCard((ev.error && ev.error.message) || ev.message); });
window.addEventListener('unhandledrejection', (ev) => { showErrCard((ev.reason && ev.reason.message) || String(ev.reason)); });
function showErrCard(msg) {
  const c = $('#errCard');
  if (!c) return;
  c.querySelector('.em').textContent = msg || '알 수 없는 오류';
  c.classList.add('show');
}

let started = false;
function startApp() {
  if (started) return; started = true;
  $('#tabbar').classList.remove('hidden');
  if (!state.onboarded) { go('map'); showOnboarding(); } else go('map');
  registerSW();
}
async function boot() {
  renderTop();
  try { await loadCatalog(); } catch (e) { console.error(e); }
  if (!isLicensed()) { $('#licenseGate').classList.remove('hidden'); setTimeout(() => { const i = $('#licInput'); if (i) i.focus(); }, 100); return; }
  startApp();
}
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'licInput') { const b = document.querySelector('[data-a="lic-check"]'); if (b) b.click(); }
});
async function registerSW() {
  // Service Worker
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner();
        });
      });
    } catch (e) { console.warn('sw', e); }
  }
}
function showUpdateBanner() {
  if ($('.update-banner')) return;
  const b = document.createElement('button'); b.className = 'update-banner'; b.textContent = '새 버전 준비됨 · 누르면 새로고침';
  b.onclick = () => location.reload(); document.body.appendChild(b);
}
window.__dotoDebug = { get state() { return state; }, ctrl: () => playCtrl, go, startPlay, get screen() { return screen; } };
boot();

// 탭바 클릭
$$('#tabbar button').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
window.addEventListener('beforeunload', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
