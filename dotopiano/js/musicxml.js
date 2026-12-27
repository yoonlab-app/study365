// musicxml.js — 우리 노트 목록 → OSMD가 읽는 대보표(2단) MusicXML 생성
// 입력: { title, subtitle, composer, bpm, timeSig:[4,4], fifths, fromBar, toBar, notes:[{b,d,m,h}] }
// b·d는 무대(stage) 시작을 0박으로 한 박(beat) 단위. h: 'r'|'l'

const DIV = 4; // 4분음표 = 4 divisions (16분음표 해상도)
const PITCH = [
  ['C', 0], ['C', 1], ['D', 0], ['E', -1], ['E', 0], ['F', 0],
  ['F', 1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0],
];
const DUR_TABLE = [
  { t: 16, type: 'whole', dots: 0 }, { t: 12, type: 'half', dots: 1 }, { t: 8, type: 'half', dots: 0 },
  { t: 6, type: 'quarter', dots: 1 }, { t: 4, type: 'quarter', dots: 0 }, { t: 3, type: 'eighth', dots: 1 },
  { t: 2, type: 'eighth', dots: 0 }, { t: 1, type: '16th', dots: 0 },
];
function decompose(ticks) {
  const out = [];
  let t = Math.round(ticks);
  while (t > 0) {
    const d = DUR_TABLE.find(x => x.t <= t) || DUR_TABLE[DUR_TABLE.length - 1];
    out.push(d); t -= d.t;
  }
  return out;
}
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function pitchXml(m) {
  const pc = ((m % 12) + 12) % 12, oct = Math.floor(m / 12) - 1;
  const [step, alter] = PITCH[pc];
  return `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${oct}</octave></pitch>`;
}

export function buildMusicXML(st) {
  const [num, den] = st.timeSig || [4, 4];
  const bpb = num * (4 / den);
  const barTicks = Math.round(bpb * DIV);
  const bars = Math.max(1, st.toBar - st.fromBar + 1);
  const notes = (st.notes || []).filter(n => n && n.m >= 21 && n.m <= 108);
  const handSegs = { r: [], l: [] };
  for (const n of notes) {
    const hand = n.h === 1 || n.h === 'l' ? 'l' : 'r';
    let s = Math.max(0, n.b), e = Math.min(n.b + n.d, bars * bpb);
    if (e - s < 0.01) continue;
    let first = true;
    while (s < e - 1e-9) {
      const bar = Math.floor(s / bpb + 1e-9);
      const barEnd = (bar + 1) * bpb;
      const segEnd = Math.min(e, barEnd);
      handSegs[hand].push({ bar, start: s - bar * bpb, dur: segEnd - s, m: n.m, tieStart: segEnd < e - 1e-9, tieStop: !first });
      s = segEnd; first = false;
    }
  }
  // 마디·손별 그룹(같은 시작 = 화음), 겹침은 다음 시작까지로 자름
  function groups(hand, bar) {
    const segs = handSegs[hand].filter(x => x.bar === bar).sort((a, b) => a.start - b.start || b.m - a.m);
    const gs = [];
    for (const s of segs) {
      const g = gs[gs.length - 1];
      if (g && Math.abs(g.start - s.start) < 0.05) g.notes.push(s);
      else gs.push({ start: s.start, end: s.start + s.dur, notes: [s] });
    }
    for (let i = 0; i < gs.length; i++) {
      const next = gs[i + 1];
      if (next) gs[i].end = Math.min(gs[i].end, next.start);
    }
    return gs.filter(g => g.end - g.start > 0.05);
  }

  const voiceXml = (hand, voice, staff, bar) => {
    const x = [];
    {
      const gs = groups(hand, bar);
      let cursor = 0;
      if (!gs.length) {
        x.push(`<note><rest measure="yes"/><duration>${barTicks}</duration><voice>${voice}</voice><staff>${staff}</staff></note>`);
        return x.join('');
      }
      const restXml = (ticks) => {
        if (ticks <= 0) return '';
        return decompose(ticks).map(d => `<note><rest/><duration>${d.t}</duration><voice>${voice}</voice><type>${d.type}</type>${'<dot/>'.repeat(d.dots)}<staff>${staff}</staff></note>`).join('');
      };
      for (const g of gs) {
        const sTick = Math.round(g.start * DIV), eTick = Math.round(g.end * DIV);
        if (sTick > cursor) { x.push(restXml(sTick - cursor)); cursor = sTick; }
        const ticks = Math.max(1, eTick - sTick);
        const pieces = decompose(ticks);
        g.notes.forEach((n, ni) => {
          pieces.forEach((d, pi) => {
            const tieStart = (pi < pieces.length - 1) || n.tieStart;
            const tieStop = (pi > 0) || n.tieStop;
            x.push(`<note>${ni > 0 ? '<chord/>' : ''}${pitchXml(n.m)}<duration>${d.t}</duration>` +
              (tieStop ? '<tie type="stop"/>' : '') + (tieStart ? '<tie type="start"/>' : '') +
              `<voice>${voice}</voice><type>${d.type}</type>${'<dot/>'.repeat(d.dots)}<staff>${staff}</staff>` +
              ((tieStop || tieStart) ? `<notations>${tieStop ? '<tied type="stop"/>' : ''}${tieStart ? '<tied type="start"/>' : ''}</notations>` : '') +
              `</note>`);
          });
        });
        cursor = eTick;
      }
      if (cursor < barTicks) { x.push(restXml(barTicks - cursor)); cursor = barTicks; }
    }
    return x.join('');
  };

  const measures = [];
  for (let bar = 0; bar < bars; bar++) {
    const mNum = (st.fromBar || 1) + bar;
    let x = `<measure number="${mNum}">`;
    if (bar === 0) {
      x += `<attributes><divisions>${DIV}</divisions><key><fifths>${st.fifths || 0}</fifths></key>` +
        `<time><beats>${num}</beats><beat-type>${den}</beat-type></time><staves>2</staves>` +
        `<clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`;
      x += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(st.bpm || 100)}</per-minute></metronome></direction-type><sound tempo="${Math.round(st.bpm || 100)}"/></direction>`;
    }
    const rh = voiceXml('r', 1, 1, bar);
    const lh = voiceXml('l', 5, 2, bar);
    x += rh + `<backup><duration>${barTicks}</duration></backup>` + lh + `</measure>`;
    measures.push(x);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
<work><work-title>${esc(st.title || '')}</work-title></work>
<identification><creator type="composer">${esc(st.composer || '')}</creator><encoding><software>Doto Piano</software></encoding></identification>
<part-list><score-part id="P1"><part-name>Piano</part-name><part-abbreviation>Pno.</part-abbreviation></score-part></part-list>
<part id="P1">
${measures.join('\n')}
</part>
</score-partwise>`;
}
