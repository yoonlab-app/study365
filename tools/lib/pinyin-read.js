// Pinyin -> Korean hangul pronunciation guide (Chinese foreign-word notation).
// Tones are ignored. Syllables are split greedily.

const INITIALS = [
  ['zh', 'ㅈ'], ['ch', 'ㅊ'], ['sh', 'ㅅ'], ['b', 'ㅂ'], ['p', 'ㅍ'], ['m', 'ㅁ'], ['f', 'ㅍ'],
  ['d', 'ㄷ'], ['t', 'ㅌ'], ['n', 'ㄴ'], ['l', 'ㄹ'], ['g', 'ㄱ'], ['k', 'ㅋ'], ['h', 'ㅎ'],
  ['j', 'ㅈ'], ['q', 'ㅊ'], ['x', 'ㅅ'], ['r', 'ㄹ'], ['z', 'ㅉ'], ['c', 'ㅊ'], ['s', 'ㅆ'],
];
const FINALS = [
  ['iang', '양'], ['iong', '융'], ['uang', '왕'], ['ueng', '웡'], ['üan', '위안'], ['ian', '옌'], ['iao', '야오'],
  ['ang', '앙'], ['eng', '엉'], ['ong', '옹'], ['ai', '아이'], ['ei', '에이'], ['ao', '아오'], ['ou', '어우'],
  ['an', '안'], ['en', '언'], ['er', '얼'], ['ia', '야'], ['ie', '예'], ['iu', '이우'], ['in', '인'], ['ing', '잉'],
  ['ua', '와'], ['uo', '워'], ['uai', '와이'], ['ui', '웨이'], ['uan', '완'], ['un', '운'], ['üe', '위에'],
  ['ü', '위'], ['ve', '위에'], ['vn', '윈'],
  ['a', '아'], ['o', '오'], ['e', '어'], ['i', '이'], ['u', '우'],
];
// finals after j q x: written with u but read like ü-series; i-series stays two-part
const JQX_FINAL = { ia: '이아', ie: '이에', iao: '이아오', iu: '이우', ian: '이엔', in: '인', iang: '이앙', ing: '잉', iong: '융', i: '이' };
const INI_ORDER = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

function compose(initial, block) {
  if (!initial || !block) return block || initial || '';
  const first = block[0], rest = block.slice(1);
  const code = first.charCodeAt(0) - 0xAC00;
  if (code < 0 || code > 11171) return initial + block;
  const v = Math.floor((code % 588) / 28);
  const c = code % 28;
  const ii = INI_ORDER.indexOf(initial);
  if (ii < 0) return initial + block;
  return String.fromCharCode(0xAC00 + ii * 588 + v * 28 + c) + rest;
}

function splitSyllable(s) {
  let ini = '';
  for (const [k] of INITIALS) { if (s.startsWith(k)) { ini = k; break; } }
  return { ini, fin: s.slice(ini.length) };
}

const ZERO = {
  a: '아', o: '오', e: '어', ai: '아이', ei: '에이', ao: '아오', ou: '어우', an: '안', en: '언', ang: '앙', eng: '엉', er: '얼',
  yi: '이', ya: '야', ye: '예', yao: '야오', you: '유', yan: '옌', yin: '인', yang: '양', ying: '잉', yong: '융',
  yu: '위', yue: '위에', yuan: '위안', yun: '윈', yo: '요',
  wu: '우', wa: '와', wo: '워', wai: '와이', wei: '웨이', wan: '완', wen: '원', wang: '왕', weng: '웡',
};

function syllableToHangul(s) {
  if (!s) return '';
  if (ZERO[s]) return ZERO[s];
  if (/^[yw]/.test(s)) {
    // unknown y/w form: strip the glide and try again
    const rest = s.slice(1);
    return syllableToHangul(rest);
  }
  const { ini, fin } = splitSyllable(s);
  let initialJamo = '';
  for (const [k, j] of INITIALS) if (k === ini) initialJamo = j;
  let f = fin;
  if (/^[jqx]$/.test(ini) && f.startsWith('u')) f = 'ü' + f.slice(1);
  if (/^[jqx]$/.test(ini) && JQX_FINAL[f]) return compose(initialJamo, JQX_FINAL[f]);
  if (f === 'i' && /^(z|c|s|zh|ch|sh|r)$/.test(ini)) return compose(initialJamo, '으');
  for (const [k, h] of FINALS) {
    if (f === k) return compose(initialJamo, h);
  }
  // unknown: read letters one by one so we never crash
  if (!ini) return syllableToHangul(s[0]) + syllableToHangul(s.slice(1));
  return initialJamo + syllableToHangul(f);
}

function valid(s) {
  if (!s) return false;
  if (ZERO[s]) return true;
  if (/^[yw]/.test(s)) return false;
  const { ini, fin } = splitSyllable(s);
  const f = (/^[jqx]$/.test(ini) && fin.startsWith('u')) ? 'ü' + fin.slice(1) : fin;
  return FINALS.some(([k]) => k === f) || (/^[jqx]$/.test(ini) && !!JQX_FINAL[fin]);
}

const TONE = /[\u00c0-\u024f]/g;
function stripTones(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function countTones(s) { return (s.match(TONE) || []).length; }

/** transliterate one pinyin word (no spaces), using tone marks to find syllable borders */
function wordToHangul(word) {
  const raw = String(word || '').toLowerCase().normalize('NFC').replace(/v/g, 'ü').replace(/[^a-zü\u00c0-\u024f']/g, '');
  if (!raw) return '';
  let out = '', i = 0;
  while (i < raw.length) {
    let pick = '';
    // 1) longest valid syllable that carries exactly one tone mark
    for (let len = Math.min(6, raw.length - i); len >= 1; len--) {
      const cand = raw.slice(i, i + len);
      const plain = stripTones(cand);
      if (countTones(cand) !== 1) continue;
      if (plain.includes('ü') || valid(plain)) { pick = cand; break; }
    }
    // 2) neutral-tone syllable: longest valid one without a tone mark
    if (!pick) {
      for (let len = Math.min(6, raw.length - i); len >= 1; len--) {
        const cand = raw.slice(i, i + len);
        const plain = stripTones(cand);
        if (countTones(cand) !== 0) continue;
        if (plain.includes('ü') || valid(plain)) { pick = cand; break; }
      }
    }
    if (!pick) pick = raw[i];
    // "dàngāo" = dàn + gāo: if the picked syllable ends with g and the next char is a toned vowel, the g starts the next syllable
    if (pick.length > 1 && pick.endsWith('g')) {
      const nx = raw[i + pick.length] || '';
      const shorter = pick.slice(0, -1);
      if (nx && /[\u00c0-\u024f]/.test(nx) && valid(stripTones(shorter))) pick = shorter;
    }
    out += syllableToHangul(stripTones(pick));
    i += pick.length;
  }
  return out;
}

/** transliterate a pinyin phrase, keeping spaces and punctuation */
function pinyinToHangul(pinyin) {
  return String(pinyin || '').split(/(\s+)/).map((part) => {
    if (!part || /^\s+$/.test(part)) return part;
    if (!/[a-zA-ZüÜ\u00c0-\u024f]/.test(part)) return part;
    return part.replace(/[A-Za-züÜ\u00c0-\u024f']+/g, (w) => wordToHangul(w));
  }).join('');
}

module.exports = { pinyinToHangul, wordToHangul };
