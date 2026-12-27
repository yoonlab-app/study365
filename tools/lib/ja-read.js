// Japanese kana reading helpers: romaji + Korean hangul pronunciation guide.
// Used by tools/build-curriculum.mjs. Kept deterministic so tests can re-run.

const BASIC = {
  // hiragana -> [romaji, hangul]
  'あ': ['a', '아'], 'い': ['i', '이'], 'う': ['u', '우'], 'え': ['e', '에'], 'お': ['o', '오'],
  'か': ['ka', '카'], 'き': ['ki', '키'], 'く': ['ku', '쿠'], 'け': ['ke', '케'], 'こ': ['ko', '코'],
  'さ': ['sa', '사'], 'し': ['shi', '시'], 'す': ['su', '스'], 'せ': ['se', '세'], 'そ': ['so', '소'],
  'た': ['ta', '타'], 'ち': ['chi', '치'], 'つ': ['tsu', '츠'], 'て': ['te', '테'], 'と': ['to', '토'],
  'な': ['na', '나'], 'に': ['ni', '니'], 'ぬ': ['nu', '누'], 'ね': ['ne', '네'], 'の': ['no', '노'],
  'は': ['ha', '하'], 'ひ': ['hi', '히'], 'ふ': ['fu', '후'], 'へ': ['he', '헤'], 'ほ': ['ho', '호'],
  'ま': ['ma', '마'], 'み': ['mi', '미'], 'む': ['mu', '무'], 'め': ['me', '메'], 'も': ['mo', '모'],
  'や': ['ya', '야'], 'ゆ': ['yu', '유'], 'よ': ['yo', '요'],
  'ら': ['ra', '라'], 'り': ['ri', '리'], 'る': ['ru', '루'], 'れ': ['re', '레'], 'ろ': ['ro', '로'],
  'わ': ['wa', '와'], 'を': ['o', '오'], 'ん': ['n', 'ㄴ'],
  'が': ['ga', '가'], 'ぎ': ['gi', '기'], 'ぐ': ['gu', '구'], 'げ': ['ge', '게'], 'ご': ['go', '고'],
  'ざ': ['za', '자'], 'じ': ['ji', '지'], 'ず': ['zu', '즈'], 'ぜ': ['ze', '제'], 'ぞ': ['zo', '조'],
  'だ': ['da', '다'], 'ぢ': ['ji', '지'], 'づ': ['zu', '즈'], 'で': ['de', '데'], 'ど': ['do', '도'],
  'ば': ['ba', '바'], 'び': ['bi', '비'], 'ぶ': ['bu', '부'], 'べ': ['be', '베'], 'ぼ': ['bo', '보'],
  'ぱ': ['pa', '파'], 'ぴ': ['pi', '피'], 'ぷ': ['pu', '푸'], 'ぺ': ['pe', '페'], 'ぽ': ['po', '포'],
  'ぁ': ['a', '아'], 'ぃ': ['i', '이'], 'ぅ': ['u', '우'], 'ぇ': ['e', '에'], 'ぉ': ['o', '오'],
  'ゔ': ['vu', '부'], 'ゎ': ['wa', '와'],
};
const DIGRAPH = {
  'きゃ': ['kya', '캬'], 'きゅ': ['kyu', '큐'], 'きょ': ['kyo', '쿄'],
  'しゃ': ['sha', '샤'], 'しゅ': ['shu', '슈'], 'しょ': ['sho', '쇼'],
  'ちゃ': ['cha', '차'], 'ちゅ': ['chu', '추'], 'ちょ': ['cho', '초'],
  'にゃ': ['nya', '냐'], 'にゅ': ['nyu', '뉴'], 'にょ': ['nyo', '뇨'],
  'ひゃ': ['hya', '햐'], 'ひゅ': ['hyu', '휴'], 'ひょ': ['hyo', '효'],
  'みゃ': ['mya', '먀'], 'みゅ': ['myu', '뮤'], 'みょ': ['myo', '묘'],
  'りゃ': ['rya', '랴'], 'りゅ': ['ryu', '류'], 'りょ': ['ryo', '료'],
  'ぎゃ': ['gya', '갸'], 'ぎゅ': ['gyu', '규'], 'ぎょ': ['gyo', '교'],
  'じゃ': ['ja', '자'], 'じゅ': ['ju', '주'], 'じょ': ['jo', '조'],
  'びゃ': ['bya', '뱌'], 'びゅ': ['byu', '뷰'], 'びょ': ['byo', '뵤'],
  'ぴゃ': ['pya', '퍄'], 'ぴゅ': ['pyu', '퓨'], 'ぴょ': ['pyo', '표'],
  'ふぁ': ['fa', '파'], 'ふぃ': ['fi', '피'], 'ふぇ': ['fe', '페'], 'ふぉ': ['fo', '포'],
  'てぃ': ['ti', '티'], 'でぃ': ['di', '디'], 'とぅ': ['tu', '투'], 'どぅ': ['du', '두'],
  'うぃ': ['wi', '위'], 'うぇ': ['we', '웨'], 'うぉ': ['wo', '워'], 'ゔぁ': ['va', '바'],
};

function kataToHira(ch) {
  const c = ch.charCodeAt(0);
  if (c >= 0x30A1 && c <= 0x30F6) return String.fromCharCode(c - 0x60);
  return ch;
}
function isKana(ch) {
  const c = ch.charCodeAt(0);
  return (c >= 0x3041 && c <= 0x3096) || (c >= 0x30A1 && c <= 0x30FA);
}
const SMALL = new Set(['ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ゎ']);
const VOWEL_KANA = { o: 'おこそとのほもよろごぞどぼぽ', u: 'うくすつぬふむゆるぐずづぶぷ' };

/** Split kana string into units: each unit = {r, h, sokuon?, long?} */
function parseKana(input) {
  const text = input;
  const units = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const h = kataToHira(ch);
    if (h === 'っ') { units.push({ type: 'sokuon' }); i++; continue; }
    if (h === 'ー') { units.push({ type: 'long' }); i++; continue; }
    if (h === 'ん') { units.push({ type: 'n' }); i++; continue; }
    const next = i + 1 < text.length ? kataToHira(text[i + 1]) : '';
    const pair = h + next;
    if (DIGRAPH[pair]) { units.push({ type: 'kana', r: DIGRAPH[pair][0], h: DIGRAPH[pair][1], lastH: next }); i += 2; continue; }
    if (BASIC[h]) { units.push({ type: 'kana', r: BASIC[h][0], h: BASIC[h][1], lastH: h }); i++; continue; }
    if (ch === ' ' || ch === '　') { units.push({ type: 'space' }); i++; continue; }
    units.push({ type: 'other', ch }); i++;
  }
  return units;
}

function romanize(text) {
  const units = parseKana(String(text || ''));
  let out = '';
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.type === 'sokuon') {
      const nx = units[i + 1];
      if (nx && nx.type === 'kana') out += nx.r.startsWith('ch') ? 't' : nx.r[0];
      continue;
    }
    if (u.type === 'long') { const m = out.match(/([aeiou])[^aeiou]*$/); out += m ? m[1] : '-'; continue; }
    if (u.type === 'n') { out += 'n'; continue; }
    if (u.type === 'kana') { out += u.r; continue; }
    if (u.type === 'space') { out += ' '; continue; }
    out += u.ch;
  }
  // Particle rules: final は -> wa, final へ -> e; standalone を -> o (already o).
  const t = String(text || '').replace(/\s+/g, '');
  if (t.length >= 1 && t.endsWith('は') && out.endsWith('ha')) out = out.slice(0, -2) + 'wa';
  else if (t.length >= 2 && t.endsWith('へ') && out.endsWith('he')) out = out.slice(0, -2) + 'e';
  return out;
}

const SOKUON_CODA = { k: 'ㄱ', g: 'ㄱ', s: 'ㅅ', sh: 'ㅅ', t: 'ㅅ', ch: 'ㅅ', ts: 'ㅅ', p: 'ㅂ', b: 'ㅂ', m: 'ㅁ', n: 'ㄴ', r: 'ㄹ', d: 'ㅅ', j: 'ㅅ' };
// Korean syllable final consonant map from coda letter
const CODA = { 'ㄱ': 'ㄱ', 'ㅅ': 'ㅅ', 'ㅂ': 'ㅂ', 'ㅁ': 'ㅁ', 'ㄴ': 'ㄴ', 'ㄹ': 'ㄹ' };

function hangulToCoda(syllable, coda) {
  if (!syllable) return '응';
  const code = syllable.charCodeAt(0) - 0xAC00;
  if (code < 0 || code > 11171) return syllable + coda;
  const initial = Math.floor(code / 588);
  const vowel = Math.floor((code % 588) / 28);
  // 받침 index: 0 none, 1 ㄱ, 4 ㄴ, 5 ㄷ, 8 ㄹ, 16 ㅁ, 17 ㅂ, 19 ㅅ, 21 ㅇ
  const map = { 'ㄱ': 1, 'ㄴ': 4, 'ㄹ': 8, 'ㅁ': 16, 'ㅂ': 17, 'ㅅ': 19 };
  return String.fromCharCode(0xAC00 + initial * 588 + vowel * 28 + map[coda]);
}
function vowelIndex(hangul) {
  const code = hangul.charCodeAt(0) - 0xAC00;
  if (code < 0 || code > 11171) return -1;
  return Math.floor((code % 588) / 28);
}

function toHangul(text) {
  const units = parseKana(String(text || ''));
  // Expand a long-vowel unit into '-'
  const flat = [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const nx = units[i + 1];
    if (u.type === 'kana' && nx && nx.type === 'kana') {
      const r = u.r;
      const isLong = (r.endsWith('o') && (nx.r === 'u' || nx.r === 'o')) ||
        (r.endsWith('e') && nx.r === 'i') ||
        (r.endsWith('u') && nx.r === 'u');
      if (isLong) {
        flat.push({ type: 'kana', h: u.h, r: u.r, longAfter: true });
        i++;
        continue;
      }
    }
    flat.push(u);
  }
  let out = '';
  for (let i = 0; i < flat.length; i++) {
    const u = flat[i];
    if (u.type === 'sokuon') {
      const nx = flat[i + 1];
      if (nx && nx.type === 'kana') {
        // find coda from romaji first consonant
        const key = nx.r.startsWith('ch') ? 'ch' : nx.r[0];
        const coda = SOKUON_CODA[key];
        if (coda) out = out.slice(0, -1) + hangulToCoda(out.slice(-1), coda);
      }
      continue;
    }
    if (u.type === 'long') { out += '-'; continue; }
    if (u.type === 'n') {
      // attach ㄴ as coda of previous syllable when possible
      if (out && /[가-힣]/.test(out.slice(-1))) out = out.slice(0, -1) + hangulToCoda(out.slice(-1), 'ㄴ');
      else out += 'ㄴ';
      continue;
    }
    if (u.type === 'kana') { out += u.h; if (u.longAfter) out += '-'; continue; }
    if (u.type === 'space') { out += ' '; continue; }
    out += u.ch;
  }
  // particle rules
  const compact = String(text || '').replace(/\s+/g, '');
  if (compact.length >= 1 && compact.endsWith('は') && out.endsWith('하')) out = out.slice(0, -1) + '와';
  else if (compact.length >= 2 && compact.endsWith('へ') && out.endsWith('헤')) out = out.slice(0, -1) + '에';
  // a few common words follow the textbook spelling
  const OVER = { 'こんにちは': '곤니치와', 'こんばんは': '곤반와', 'きれい': '키레이', 'かばん': '가방' };
  if (OVER[compact]) return OVER[compact];
  return out;
}

module.exports = { romanize, toHangul, isKana, BASIC, DIGRAPH };
