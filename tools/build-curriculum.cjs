#!/usr/bin/env node
/* Study 365 v15 · 커리큘럼 빌더
 * tools/source/v14-duo-data.json (v14 인라인 데이터) + 새 입문 유닛 정의를 합쳐
 * curriculum/{kids,work}-{ja,zh,en}.json 6개 파일을 만듭니다.
 * 실행: node tools/build-curriculum.cjs
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { romanize, toHangul } = require('./lib/ja-read.js');
const { pinyinToHangul } = require('./lib/pinyin-read.js');
const { wordKo, hasWord } = require('./lib/en-read.js');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'curriculum');
const v14 = JSON.parse(fs.readFileSync(path.join(__dirname, 'source', 'v14-duo-data.json'), 'utf8'));

const PUNCT = /^[.,!?;:…。，！？、；：「」]+$/;
const JA_PARTICLES = new Set(['は', 'が', 'を', 'に', 'で', 'と', 'の', 'も', 'へ', 'から', 'まで', 'より']);
const JA_SENT_END = new Set(['か', 'ね', 'よ']);

function isPunct(s) { return PUNCT.test(String(s || '')); }

/* ---------------- v14 토큰 문자열 파서 ---------------- */
function parseV14(str) {
  return String(str || '').trim().split(/\s+/).filter(Boolean).map((tok) => {
    const i = tok.indexOf('|');
    if (i >= 0) return { t: tok.slice(0, i), r: tok.slice(i + 1) };
    return { t: tok, r: '' };
  });
}

function jaReadOf(tk) {
  // furigana if present, else the kana surface itself
  return tk.r || tk.t;
}
function groupJaTokens(tokens) {
  const out = [];
  for (const tk of tokens) {
    const prev = out[out.length - 1];
    if (prev && !isPunct(prev.t) && !isPunct(tk.t) &&
      (JA_PARTICLES.has(tk.t) || (JA_SENT_END.has(tk.t) && /(です|ます|だ)$/.test(jaReadOf(prev))))) {
      const merged = jaReadOf(prev) + jaReadOf(tk);
      prev.t += tk.t;
      prev.r = merged;
    } else {
      out.push({ t: tk.t, r: tk.r });
    }
  }
  return out;
}

/* ---------------- 토큰 객체 만들기 ---------------- */
function joinReading(tokens) {
  let s = '';
  for (const tk of tokens) {
    if (!tk.r) continue;
    if (s && !/[,.;:!?]$/.test(s)) s += ' ';
    s += tk.r;
  }
  return s;
}
function joinKoRead(tokens) {
  let s = '';
  for (const tk of tokens) {
    if (isPunct(tk.t)) { s += tk.t; continue; }
    if (s && !isPunct(s.slice(-1))) s += ' ';
    s += tk.koRead || '';
  }
  return s;
}

/** ja token list -> unified token objects */
function jaTokens(tokens, kids) {
  return tokens.map((tk) => {
    if (isPunct(tk.t)) return { t: tk.t, r: '', koRead: '', ...(kids ? { romaji: '' } : {}) };
    const read = jaReadOf(tk);
    const o = { t: tk.t, r: read };
    if (kids) {
      o.koRead = toHangul(read);
      o.romaji = romanize(read);
    }
    return o;
  });
}
/** zh token list ({t, r:pinyin}) -> unified token objects */
function zhTokens(tokens, kids) {
  return tokens.map((tk) => {
    if (isPunct(tk.t)) return { t: tk.t, r: '', ...(kids ? { koRead: '' } : {}) };
    const o = { t: tk.t, r: tk.r };
    if (kids) o.koRead = pinyinToHangul(tk.r);
    return o;
  });
}
/** en text -> unified token objects */
function enTokens(text, kids) {
  const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
  return parts.map((p) => {
    if (isPunct(p)) return { t: p, r: '', ...(kids ? { koRead: '' } : {}) };
    const o = { t: p, r: '' };
    if (kids) {
      const k = wordKo(p);
      if (!k) throw new Error('en koRead missing: ' + p);
      o.koRead = k;
    }
    return o;
  });
}

function buildJaItem(id, kind, tokens, ko, kids) {
  const toks = jaTokens(tokens, kids);
  const text = toks.map((t) => t.t).join('');
  const reading = toks.map((t) => t.r || '').join('');
  const item = { id, kind, text, ko, reading, tokens: toks };
  if (kids) {
    item.kana = reading;
    item.romaji = romanize(reading);
    item.koRead = joinKoRead(toks);
  }
  return item;
}
function buildZhItem(id, kind, tokens, ko, kids) {
  const toks = zhTokens(tokens, kids);
  const text = toks.map((t) => t.t).join('');
  const reading = joinReading(toks);
  const item = { id, kind, text, ko, reading, tokens: toks };
  if (kids) {
    item.koRead = pinyinToHangul(reading);
    if (/[가-힣]/.test(item.koRead) === false) item.koRead = toks.filter((t) => t.koRead).map((t) => t.koRead).join(' ');
  }
  return item;
}
function buildEnItem(id, kind, text, ko, kids) {
  const toks = enTokens(text, kids);
  const joined = toks.reduce((acc, t) => isPunct(t.t) ? acc + t.t : (acc ? acc + ' ' + t.t : t.t), '');
  const item = { id, kind, text: joined, ko, tokens: toks };
  if (kids) item.koRead = joinKoRead(toks);
  return item;
}

/* v14 kids 항목 변환 */
function v14KidsItem(id, lang, pair) {
  const [raw, ko] = pair;
  const rawToks = parseV14(raw);
  if (lang === 'ja') return buildJaItem(id, 'sentence', groupJaTokens(rawToks), ko, true);
  if (lang === 'zh') return buildZhItem(id, 'sentence', rawToks, ko, true);
  return buildEnItem(id, 'sentence', raw, ko, true);
}
function v14WorkItem(id, lang, pair) {
  const [raw, ko] = pair;
  const rawToks = parseV14(raw);
  if (lang === 'ja') return buildJaItem(id, 'sentence', groupJaTokens(rawToks), ko, false);
  if (lang === 'zh') return buildZhItem(id, 'sentence', rawToks, ko, false);
  return buildEnItem(id, 'sentence', raw, ko, false);
}

/* ---------------- 레슨 나누기 ---------------- */
function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
function lessonsFromItems(unitId, items, size, titles) {
  const groups = chunk(items, size);
  return groups.map((g, gi) => ({
    id: unitId + '-l' + (gi + 1),
    title: titles ? titles[gi] || ('레슨 ' + (gi + 1)) : ('레슨 ' + (gi + 1)),
    items: g,
  }));
}

/* ======================================================================
   키즈 일본어 · 히라가나 입문 유닛 (1단계 맨 앞)
   ====================================================================== */
const JA_KANA_UNITS = [
  { title: 'あ행 · あいうえお', emoji: 'あ', kana: ['あ', 'い', 'う', 'え', 'お'],
    words: [['あめ', '비'], ['いぬ', '강아지'], ['うた', '노래'], ['えき', '역'], ['おにぎり', '주먹밥']],
    desc: 'あ행 다섯 글자의 소리와 모양을 배워요.' },
  { title: 'か행 · かきくけこ', emoji: 'か', kana: ['か', 'き', 'く', 'け', 'こ'],
    words: [['かさ', '우산'], ['きのこ', '버섯'], ['くるま', '자동차'], ['こおり', '얼음'], ['かお', '얼굴']],
    desc: 'か행 다섯 글자를 소리로 듣고 찾아 봐요.' },
  { title: 'さ행 · さしすせそ', emoji: 'さ', kana: ['さ', 'し', 'す', 'せ', 'そ'],
    words: [['さかな', '물고기'], ['すし', '초밥'], ['せみ', '매미'], ['そら', '하늘'], ['さる', '원숭이']],
    desc: 'さ행 다섯 글자를 글자와 소리로 연결해요.' },
  { title: 'た행 · たちつてと', emoji: 'た', kana: ['た', 'ち', 'つ', 'て', 'と'],
    words: [['たまご', '계란'], ['つき', '달'], ['て', '손'], ['とり', '새'], ['たこ', '문어']],
    desc: 'た행 다섯 글자를 익히고 짧은 단어를 읽어요.' },
  { title: 'な행 · なにぬねの', emoji: 'な', kana: ['な', 'に', 'ぬ', 'ね', 'の'],
    words: [['なつ', '여름'], ['にじ', '무지개'], ['ぬりえ', '색칠공부'], ['ねこ', '고양이'], ['のり', '김']],
    desc: 'な행 다섯 글자를 소리 내어 따라 해요.' },
  { title: 'は행 · はひふへほ', emoji: 'は', kana: ['は', 'ひ', 'ふ', 'へ', 'ほ'],
    words: [['はな', '꽃'], ['ひと', '사람'], ['ふね', '배'], ['へび', '뱀'], ['ほし', '별']],
    desc: 'は행 다섯 글자를 듣고 찾고 말해요.' },
  { title: 'ま행 · まみむめも', emoji: 'ま', kana: ['ま', 'み', 'む', 'め', 'も'],
    words: [['まめ', '콩'], ['みみ', '귀'], ['むし', '벌레'], ['め', '눈'], ['もも', '복숭아']],
    desc: 'ま행 다섯 글자를 배우고 단어로 익혀요.' },
  { title: 'や행·ら행 · やゆよ らりるれろ', emoji: 'ら', kana: ['や', 'ゆ', 'よ', 'ら', 'り', 'る', 'れ', 'ろ'],
    words: [['やま', '산'], ['ゆき', '눈'], ['よる', '밤'], ['りんご', '사과'], ['らいおん', '사자']],
    desc: 'や행과 ら행 글자를 나눠서 익혀요.' },
  { title: 'わ행·ん · わをん', emoji: 'ん', kana: ['わ', 'を', 'ん'],
    words: [['わに', '악어'], ['ほん', '책'], ['かばん', '가방'], ['みかん', '귤'], ['ぱん', '빵']],
    desc: 'わ행과 ん으로 히라가나 50음을 마무리해요.' },
];

function buildJaKanaUnits(prefix, level) {
  const units = [];
  JA_KANA_UNITS.forEach((def, ui) => {
    const unitId = `${prefix}-l${level}-u${String(ui + 1).padStart(2, '0')}`;
    const kanaItems = def.kana.map((k, i) => ({
      id: `${unitId}-i${String(i + 1).padStart(2, '0')}`,
      kind: 'kana',
      text: k,
      ko: k === 'ん' ? '응' : toHangul(k),
      kana: k,
      romaji: romanize(k),
      koRead: k === 'ん' ? '응' : toHangul(k),
      tokens: [{ t: k, r: k, koRead: k === 'ん' ? '응' : toHangul(k), romaji: romanize(k) }],
    }));
    const wordItems = def.words.map(([w, ko], i) => ({
      id: `${unitId}-i${String(kanaItems.length + i + 1).padStart(2, '0')}`,
      kind: 'word',
      text: w,
      ko,
      kana: w,
      romaji: romanize(w),
      koRead: toHangul(w),
      tokens: [{ t: w, r: w, koRead: toHangul(w), romaji: romanize(w) }],
    }));
    const lessons = [];
    const kChunks = chunk(kanaItems, 5);
    kChunks.forEach((g, gi) => {
      lessons.push({
        id: `${unitId}-l${lessons.length + 1}`,
        title: kChunks.length > 1 ? `소리 듣고 글자 찾기 ${gi + 1}` : '소리 듣고 글자 찾기',
        items: g,
      });
    });
    lessons.push({ id: `${unitId}-l${lessons.length + 1}`, title: '짧은 단어', items: wordItems });
    const hintWord = wordItems[0];
    units.push({
      id: unitId,
      title: def.title,
      emoji: def.emoji,
      desc: def.desc,
      mission: {
        title: def.title + ' 전화',
        desc: `선생님과 ${def.title.split(' · ')[0]} 글자가 들어간 단어를 말해 봐요.`,
        topic: `${def.title} 글자와 짧은 단어`,
        hint: { t: hintWord.text, r: hintWord.kana, koRead: hintWord.koRead, romaji: hintWord.romaji, ko: hintWord.ko, tip: '배운 글자가 들어간 단어를 말해 봐요.' },
      },
      lessons,
    });
  });
  return units;
}

/* ======================================================================
   키즈 중국어 · 병음 입문 유닛 (1단계 맨 앞)
   ====================================================================== */
function zhPinyinItem(id, syl, ko) {
  const reading = syl;
  return {
    id, kind: 'pinyin', text: syl, ko, reading,
    koRead: pinyinToHangul(syl),
    tokens: [{ t: syl, r: syl, koRead: pinyinToHangul(syl) }],
  };
}
const ZH_PINYIN_UNITS = [
  { title: '성모 ㅂ·ㅍ·ㅁ·f · b p m f', emoji: 'b',
    syllables: [['bā', '병음 b + a'], ['pā', '병음 p + a'], ['mā', '병음 m + a'], ['fā', '병음 f + a']],
    words: [
      { raw: '爸爸|bàba', ko: '아빠' },
      { raw: '妈妈|māma', ko: '엄마' },
      { raw: '米饭|mǐfàn', ko: '밥' },
    ],
    desc: '성모 b·p·m·f 소리를 배우고 쉬운 단어를 읽어요.' },
  { title: '성모 ㄷ·ㅌ·ㄴ·ㄹ · d t n l', emoji: 'd',
    syllables: [['dā', '병음 d + a'], ['tā', '병음 t + a'], ['nǎ', '병음 n + a'], ['lā', '병음 l + a']],
    words: [
      { raw: '弟弟|dìdi', ko: '남동생' },
      { raw: '牛奶|niúnǎi', ko: '우유' },
      { raw: '老师|lǎoshī', ko: '선생님' },
    ],
    desc: '성모 d·t·n·l 소리를 배우고 단어로 익혀요.' },
  { title: '성모 ㄱ·ㅋ·ㅎ · g k h', emoji: 'g',
    syllables: [['gē', '병음 g + e'], ['kā', '병음 k + a'], ['hā', '병음 h + a']],
    words: [
      { raw: '哥哥|gēge', ko: '형·오빠' },
      { raw: '好|hǎo', ko: '좋다' },
      { raw: '苹果|píngguǒ', ko: '사과' },
    ],
    desc: '성모 g·k·h 소리를 배워요.' },
  { title: '성모 ㅈ·ㅊ·ㅅ · j q x', emoji: 'j',
    syllables: [['jī', '병음 j + i'], ['qī', '병음 q + i'], ['xī', '병음 x + i']],
    words: [
      { raw: '姐姐|jiějie', ko: '언니' },
      { raw: '谢谢|xièxie', ko: '고마워' },
      { raw: '喜欢|xǐhuan', ko: '좋아하다' },
    ],
    desc: '성모 j·q·x 소리를 배워요.' },
  { title: '성모 ㅉ·ㅊ·ㅆ·zh ch sh r · z c s', emoji: 'z',
    syllables: [['zì', '병음 z + i'], ['cài', '병음 c + ai'], ['sān', '병음 s + an'], ['shī', '병음 sh + i'], ['rì', '병음 r + i']],
    words: [
      { raw: '再见|zàijiàn', ko: '잘 가' },
      { raw: '生日|shēngrì', ko: '생일' },
    ],
    desc: '성모 z·c·s와 zh·ch·sh·r 소리를 배워요.' },
  { title: '단운모 a o e i u ü', emoji: 'a',
    syllables: [['ā', '병음 a'], ['ō', '병음 o'], ['ē', '병음 e'], ['ī', '병음 i'], ['ū', '병음 u'], ['ǖ', '병음 ü']],
    words: [],
    desc: '운모 a·o·e·i·u·ü 소리를 배워요.' },
  { title: '네 가지 성조', emoji: 'ˉ',
    syllables: [['mā', '1성 · 높고 평평'], ['má', '2성 · 올라가요'], ['mǎ', '3성 · 내려갔다 올라가요'], ['mà', '4성 · 내려가요']],
    words: [],
    desc: '한 음절이 성조에 따라 어떻게 달라지는지 들어 봐요.' },
];
function buildZhPinyinUnits(prefix, level) {
  return ZH_PINYIN_UNITS.map((def, ui) => {
    const unitId = `${prefix}-l${level}-u${String(ui + 1).padStart(2, '0')}`;
    const sylItems = def.syllables.map(([s, ko], i) => zhPinyinItem(`${unitId}-i${String(i + 1).padStart(2, '0')}`, s, ko));
    const wordItems = def.words.map((w, i) => buildZhItem(`${unitId}-i${String(sylItems.length + i + 1).padStart(2, '0')}`, 'word', parseV14(w.raw), w.ko, true));
    const all = sylItems.concat(wordItems);
    const lessons = chunk(all, 4).map((g, gi) => ({ id: `${unitId}-l${gi + 1}`, title: gi === 0 ? '병음 소리 찾기' : '병음으로 단어 읽기', items: g }));
    const hintItem = all[0];
    return {
      id: unitId,
      title: def.title,
      emoji: def.emoji,
      desc: def.desc,
      mission: {
        title: def.title.split(' · ')[0] + ' 전화',
        desc: `선생님과 병음 ${def.syllables.map((s) => s[0]).join(' ')} 소리를 말해 봐요.`,
        topic: def.title + ' 병음 소리',
        hint: { t: hintItem.text, r: hintItem.reading || '', koRead: hintItem.koRead, ko: hintItem.ko, tip: '병음을 소리 내어 따라 해 봐요.' },
      },
      lessons,
    };
  });
}

/* ======================================================================
   키즈 영어 · 알파벳·파닉스 입문 유닛 (1단계 맨 앞)
   ====================================================================== */
const EN_LETTER_UNITS = [
  { title: '알파벳 A–F', emoji: 'A', letters: [['A', '에이'], ['B', '비'], ['C', '씨'], ['D', '디'], ['E', '이'], ['F', '에프']], desc: '알파벳 A부터 F까지 이름과 모양을 배워요.' },
  { title: '알파벳 G–L', emoji: 'G', letters: [['G', '지'], ['H', '에이치'], ['I', '아이'], ['J', '제이'], ['K', '케이'], ['L', '엘']], desc: '알파벳 G부터 L까지 배워요.' },
  { title: '알파벳 M–R', emoji: 'M', letters: [['M', '엠'], ['N', '엔'], ['O', '오'], ['P', '피'], ['Q', '큐'], ['R', '알']], desc: '알파벳 M부터 R까지 배워요.' },
  { title: '알파벳 S–Z', emoji: 'S', letters: [['S', '에스'], ['T', '티'], ['U', '유'], ['V', '브이'], ['W', '더블유'], ['X', '엑스'], ['Y', '와이'], ['Z', '지']], desc: '알파벳 S부터 Z까지 배우고 알파벳을 마무리해요.' },
];
const EN_PHONICS_UNITS = [
  { title: '파닉스 · 단모음', emoji: '🔤', words: [['apple', '애플', '사과'], ['egg', '에그', '달걀'], ['igloo', '이글루', '이글루'], ['octopus', '옥터퍼스', '문어'], ['umbrella', '엄브렐러', '우산']], desc: 'a·e·i·o·u 단모음으로 시작하는 단어를 읽어요.' },
  { title: '파닉스 · 첫소리', emoji: '🐱', words: [['cat', '캣', '고양이'], ['dog', '도그', '강아지'], ['sun', '썬', '해'], ['book', '북', '책'], ['fish', '피시', '물고기']], desc: '첫소리 c·d·s·b·f가 들어간 단어를 읽어요.' },
];
function buildEnIntroUnits(prefix, level) {
  const units = [];
  EN_LETTER_UNITS.forEach((def) => {
    const unitId = `${prefix}-l${level}-u${String(units.length + 1).padStart(2, '0')}`;
    const items = def.letters.map(([ch, ko], i) => ({
      id: `${unitId}-i${String(i + 1).padStart(2, '0')}`,
      kind: 'letter', text: ch, ko: '알파벳 ' + ch, koRead: ko,
      tokens: [{ t: ch, r: '', koRead: ko }],
    }));
    const lessons = chunk(items, 3).map((g, gi) => ({ id: `${unitId}-l${gi + 1}`, title: '알파벳 ' + g[0].text + '–' + g[g.length - 1].text, items: g }));
    units.push({
      id: unitId, title: def.title, emoji: def.emoji, desc: def.desc,
      mission: {
        title: def.title + ' 전화', desc: '선생님과 알파벳 이름을 주고받아요.',
        topic: def.title + ' 알파벳',
        hint: { t: items[0].text, koRead: items[0].koRead, ko: items[0].ko, tip: '알파벳 이름을 소리 내어 말해 봐요.' },
      },
      lessons,
    });
  });
  EN_PHONICS_UNITS.forEach((def) => {
    const unitId = `${prefix}-l${level}-u${String(units.length + 1).padStart(2, '0')}`;
    const items = def.words.map(([w, kr, ko], i) => ({
      id: `${unitId}-i${String(i + 1).padStart(2, '0')}`,
      kind: 'word', text: w, ko, koRead: kr,
      tokens: [{ t: w, r: '', koRead: kr }],
    }));
    const lessons = chunk(items, 3).map((g, gi) => ({ id: `${unitId}-l${gi + 1}`, title: gi === 0 ? '소리 듣고 단어 찾기' : '단어 읽기', items: g }));
    units.push({
      id: unitId, title: def.title, emoji: def.emoji, desc: def.desc,
      mission: {
        title: def.title + ' 전화', desc: '선생님과 파닉스 단어를 말해 봐요.',
        topic: def.title + ' 단어',
        hint: { t: items[0].text, koRead: items[0].koRead, ko: items[0].ko, tip: '첫소리를 살려 단어를 말해 봐요.' },
      },
      lessons,
    });
  });
  return units;
}

/* ======================================================================
   새 키즈 테마 유닛 3개 (하루 일과 · 쇼핑·가게 · 여행·교통)
   ====================================================================== */
const NEW_THEMES = [
  {
    key: 'day', title: '하루 일과', emoji: '⏰',
    desc: '아침부터 밤까지 하루 일과를 말해요.',
    mission: '선생님께 전화해 아침에 몇 시에 일어나는지 말해 보세요.',
    items: {
      ja: [
        ['あさ しちじ に おきます 。', '아침 일곱 시에 일어나요.'],
        ['がっこう へ いきます 。', '학교에 가요.'],
        ['よる は くじ に ねます 。', '밤에는 아홉 시에 자요.'],
        ['かお を あらいます 。', '얼굴을 씻어요.'],
        ['ごはん を たべます 。', '밥을 먹어요.'],
        ['ほん を よみます 。', '책을 읽어요.'],
      ],
      zh: [
        ['我 早上 七点 起床 。', '아침 일곱 시에 일어나.', 'wǒ zǎoshang qīdiǎn qǐchuáng'],
        ['我 去 学校 。', '나는 학교에 가.', 'wǒ qù xuéxiào'],
        ['晚上 九点 睡觉 。', '밤 아홉 시에 자.', 'wǎnshang jiǔdiǎn shuìjiào'],
        ['我 洗脸 。', '나는 세수해.', 'wǒ xǐliǎn'],
        ['我 吃 早饭 。', '나는 아침밥을 먹어.', 'wǒ chī zǎofàn'],
        ['我 看 书 。', '나는 책을 읽어.', 'wǒ kàn shū'],
      ],
      en: [
        ['I get up at seven in the morning .', '나는 아침 일곱 시에 일어나.'],
        ['I go to school .', '나는 학교에 가.'],
        ['I go to bed at nine at night .', '나는 밤 아홉 시에 자.'],
        ['I wash my face .', '나는 세수해.'],
        ['I eat breakfast .', '나는 아침을 먹어.'],
        ['I read books .', '나는 책을 읽어.'],
      ],
    },
    hint: {
      ja: ['あさ なんじ に おきます か ？', '아침 몇 시에 일어나요?', '아침에 몇 시에 일어나는지 답해요. (しちじに おきます。)'],
      zh: ['你 早上 几点 起床 ？', '아침 몇 시에 일어나?', '몇 시에 일어나는지 답해요. (我七点起床。)', 'nǐ zǎoshang jǐdiǎn qǐchuáng'],
      en: ['What time do you get up ?', '몇 시에 일어나?', '몇 시에 일어나는지 답해요. (At seven .)'],
    },
  },
  {
    key: 'shop', title: '쇼핑·가게', emoji: '🛍️',
    desc: '가게에서 가격을 묻고 물건을 사요.',
    mission: '가게에 전화해 얼마인지 묻고 사고 싶은 것을 말해 보세요.',
    items: {
      ja: [
        ['いくら ですか ？', '얼마예요?'],
        ['これ を ください 。', '이거 주세요.'],
        ['おかし を かいます 。', '과자를 사요.'],
        ['たかい です ね 。', '비싸네요.'],
        ['やすい です よ 。', '싸요.'],
        ['ありがとう ございます 。', '감사합니다.'],
      ],
      zh: [
        ['多少 钱 ？', '얼마예요?', 'duōshao qián'],
        ['我 要 这个 。', '이거 주세요.', 'wǒ yào zhège'],
        ['我 买 糖果 。', '나는 사탕을 사요.', 'wǒ mǎi tángguǒ'],
        ['太 贵 了 。', '너무 비싸요.', 'tài guì le'],
        ['很 便宜 。', '아주 싸요.', 'hěn piányi'],
        ['谢谢 。', '고마워요.', 'xièxie'],
      ],
      en: [
        ['How much is it ?', '얼마예요?'],
        ['I want this one .', '이거 주세요.'],
        ['I buy candy .', '나는 사탕을 사요.'],
        ["It's too expensive .", '너무 비싸요.'],
        ["It's very cheap .", '아주 싸요.'],
        ['Thank you !', '고마워요!'],
      ],
    },
    hint: {
      ja: ['なに を かいます か ？', '뭘 살 거예요?', '사고 싶은 것을 말해요. (おかしを かいます。)'],
      zh: ['你 要 买 什么 ？', '뭘 살 거예요?', '사고 싶은 것을 말해요. (我要买糖果。)', 'nǐ yào mǎi shénme'],
      en: ['What do you want to buy ?', '뭘 사고 싶어?', '사고 싶은 것을 말해요. (I want candy .)'],
    },
  },
  {
    key: 'travel', title: '여행·교통', emoji: '🚉',
    desc: '역과 공항에서 길을 묻고 이동해요.',
    mission: '역이나 공항에 전화해 어디인지 묻고 어떻게 가는지 말해 보세요.',
    items: {
      ja: [
        ['えき は どこ ですか ？', '역이 어디예요?'],
        ['でんしゃ に のります 。', '전철을 타요.'],
        ['くうこう へ いきます 。', '공항에 가요.'],
        ['バス は なんじ ですか ？', '버스는 몇 시예요?'],
        ['ここ は どこ ですか ？', '여기가 어디예요?'],
        ['ありがとう ！', '고마워요!'],
      ],
      zh: [
        ['车站 在 哪里 ？', '역이 어디예요?', 'chēzhàn zài nǎlǐ'],
        ['我 坐 地铁 。', '나는 지하철을 타요.', 'wǒ zuò dìtiě'],
        ['我 去 机场 。', '나는 공항에 가요.', 'wǒ qù jīchǎng'],
        ['公共 汽车 几点 来 ？', '버스는 몇 시에 와?', 'gōnggòng qìchē jǐdiǎn lái'],
        ['这里 是 哪里 ？', '여기가 어디예요?', 'zhèlǐ shì nǎlǐ'],
        ['谢谢 ！', '고마워요!', 'xièxie'],
      ],
      en: [
        ['Where is the station ?', '역이 어디예요?'],
        ['I take the train .', '나는 기차를 타요.'],
        ['I go to the airport .', '나는 공항에 가요.'],
        ['When is the bus ?', '버스는 몇 시예요?'],
        ['Where am I ?', '여기가 어디예요?'],
        ['Thank you !', '고마워요!'],
      ],
    },
    hint: {
      ja: ['どこ へ いきます か ？', '어디에 가요?', '가는 곳을 말해요. (えきへ いきます。)'],
      zh: ['你 去 哪里 ？', '어디에 가?', '가는 곳을 말해요. (我去机场。)', 'nǐ qù nǎlǐ'],
      en: ['Where are you going ?', '어디에 가?', '가는 곳을 말해요. (I go to the airport .)'],
    },
  },
];

/* 테마 유닛 → v15 유닛 */
/** 새 중국어 테마 줄(한자 토큰 + 병음 문자열)을 v14 토큰 형식으로 바꿉니다 */
function zhRowTokens(text, pinyin) {
  const toks = parseV14(text);
  const pin = String(pinyin || '').trim().split(/\s+/);
  let pi = 0;
  toks.forEach((t) => { if (!isPunct(t.t)) t.r = pin[pi++] || ''; });
  return toks;
}
function buildThemeUnit(prefix, level, unitIdx, lang, def, existing) {
  const unitId = `${prefix}-l${level}-u${String(unitIdx + 1).padStart(2, '0')}`;
  let items = [];
  let title, emoji, desc, missionText, rec;
  if (existing) {
    // v14 kids unit: {t, e, d, m, p, r}
    title = existing.t; emoji = existing.e; desc = existing.d; missionText = existing.m;
    existing.p.forEach((pair, i) => {
      items.push(v14KidsItem(`${unitId}-i${String(i + 1).padStart(2, '0')}`, lang, pair));
    });
    rec = existing.r;
  } else {
    title = def.title; emoji = def.emoji; desc = def.desc; missionText = def.mission;
    const list = def.items[lang];
    list.forEach((row, i) => {
      const id = `${unitId}-i${String(i + 1).padStart(2, '0')}`;
      if (lang === 'ja') items.push(buildJaItem(id, 'sentence', groupJaTokens(parseV14(row[0])), row[1], true));
      else if (lang === 'zh') items.push(buildZhItem(id, 'sentence', zhRowTokens(row[0], row[2]), row[1], true));
      else items.push(buildEnItem(id, 'sentence', row[0], row[1], true));
    });
    rec = def.hint[lang];
  }
  const lessons = chunk(items, 3).map((g, gi) => ({
    id: `${unitId}-l${gi + 1}`,
    title: gi === 0 ? '표현 익히기' : '표현 다지기',
    items: g,
  }));
  // 추천 문장(미션 힌트)
  let hint;
  if (lang === 'ja') {
    const it = buildJaItem('h', 'sentence', groupJaTokens(parseV14(rec[0])), rec[1], true);
    hint = { t: it.text, r: it.kana, koRead: it.koRead, romaji: it.romaji, ko: rec[1], tip: rec[2] || '' };
  } else if (lang === 'zh') {
    const it = buildZhItem('h', 'sentence', zhRowTokens(rec[0], rec[3]), rec[1], true);
    hint = { t: it.text, r: it.reading, koRead: it.koRead, ko: rec[1], tip: rec[2] || '' };
  } else {
    const it = buildEnItem('h', 'sentence', rec[0], rec[1], true);
    hint = { t: it.text, koRead: it.koRead, ko: rec[1], tip: rec[2] || '' };
  }
  return {
    id: unitId, title, emoji, desc,
    mission: {
      title: title + ' 전화',
      desc: missionText,
      topic: title + ' · ' + desc,
      hint,
    },
    lessons,
  };
}

/* ---------------- 키즈 파일 조립 ---------------- */
function buildKids(lang) {
  const prefix = 'k' + lang;
  const src = v14.kids[lang];
  const byTitle = Object.fromEntries(src.map((u) => [u.t, u]));
  const levels = [];

  if (lang === 'ja') {
    levels.push({ level: 1, title: '1단계 · 히라가나와 첫인사', subtitle: '히라가나 50음 → 첫 인사·숫자·색깔', units: [] });
    levels.push({ level: 2, title: '2단계 · 생활 속 낱말', subtitle: '동물·음식·가족·학교·놀이·하루 일과', units: [] });
    levels.push({ level: 3, title: '3단계 · 문장으로 말하기', subtitle: '날씨·생일·쇼핑·여행', units: [] });
    levels[0].units.push(...buildJaKanaUnits(prefix, 1));
    ['인사', '숫자', '색깔'].forEach((t) => levels[0].units.push(buildThemeUnit(prefix, 1, levels[0].units.length, 'ja', null, byTitle[t])));
    ['동물', '음식', '가족', '학교', '놀이·운동'].forEach((t) => levels[1].units.push(buildThemeUnit(prefix, 2, levels[1].units.length, 'ja', null, byTitle[t])));
    levels[1].units.push(buildThemeUnit(prefix, 2, levels[1].units.length, 'ja', NEW_THEMES[0], null));
    ['날씨·계절', '생일 파티'].forEach((t) => levels[2].units.push(buildThemeUnit(prefix, 3, levels[2].units.length, 'ja', null, byTitle[t])));
    [NEW_THEMES[1], NEW_THEMES[2]].forEach((d) => levels[2].units.push(buildThemeUnit(prefix, 3, levels[2].units.length, 'ja', d, null)));
  } else if (lang === 'zh') {
    levels.push({ level: 1, title: '1단계 · 병음과 첫 마디', subtitle: '성모·운모·성조 → 인사·숫자·색깔', units: [] });
    levels.push({ level: 2, title: '2단계 · 생활 속 낱말', subtitle: '동물·음식·가족·학교·놀이·하루 일과', units: [] });
    levels.push({ level: 3, title: '3단계 · 문장으로 말하기', subtitle: '날씨·생일·쇼핑·여행', units: [] });
    levels[0].units.push(...buildZhPinyinUnits(prefix, 1));
    ['인사', '숫자', '색깔'].forEach((t) => levels[0].units.push(buildThemeUnit(prefix, 1, levels[0].units.length, 'zh', null, byTitle[t])));
    ['동물', '음식', '가족', '학교', '놀이·운동'].forEach((t) => levels[1].units.push(buildThemeUnit(prefix, 2, levels[1].units.length, 'zh', null, byTitle[t])));
    levels[1].units.push(buildThemeUnit(prefix, 2, levels[1].units.length, 'zh', NEW_THEMES[0], null));
    ['날씨·계절', '생일 파티'].forEach((t) => levels[2].units.push(buildThemeUnit(prefix, 3, levels[2].units.length, 'zh', null, byTitle[t])));
    [NEW_THEMES[1], NEW_THEMES[2]].forEach((d) => levels[2].units.push(buildThemeUnit(prefix, 3, levels[2].units.length, 'zh', d, null)));
  } else {
    levels.push({ level: 1, title: '1단계 · 알파벳과 파닉스', subtitle: '알파벳 A–Z → 파닉스 → 인사·숫자·색깔·동물', units: [] });
    levels.push({ level: 2, title: '2단계 · 생활 속 낱말', subtitle: '음식·가족·학교·놀이·하루 일과', units: [] });
    levels.push({ level: 3, title: '3단계 · 문장으로 말하기', subtitle: '날씨·생일·쇼핑·여행', units: [] });
    levels[0].units.push(...buildEnIntroUnits(prefix, 1));
    ['인사', '숫자', '색깔', '동물'].forEach((t) => levels[0].units.push(buildThemeUnit(prefix, 1, levels[0].units.length, 'en', null, byTitle[t])));
    ['음식', '가족', '학교', '놀이·운동'].forEach((t) => levels[1].units.push(buildThemeUnit(prefix, 2, levels[1].units.length, 'en', null, byTitle[t])));
    levels[1].units.push(buildThemeUnit(prefix, 2, levels[1].units.length, 'en', NEW_THEMES[0], null));
    ['날씨·계절', '생일 파티'].forEach((t) => levels[2].units.push(buildThemeUnit(prefix, 3, levels[2].units.length, 'en', null, byTitle[t])));
    [NEW_THEMES[1], NEW_THEMES[2]].forEach((d) => levels[2].units.push(buildThemeUnit(prefix, 3, levels[2].units.length, 'en', d, null)));
  }
  return { v: 2, course: 'kids', lang, levels };
}

/* ---------------- 직장인 파일 조립 ---------------- */
const WORK_LEVELS = [
  { level: 1, title: '1단계 · 첫 만남과 회사 소개', subtitle: '인사·자기소개, 회사·직무 소개', from: 0 },
  { level: 2, title: '2단계 · 일정과 회의', subtitle: '일정 잡기, 회의 시작과 진행', from: 2 },
  { level: 3, title: '3단계 · 전화 응대와 메일', subtitle: '전화 응대, 이메일·메신저 표현', from: 4 },
  { level: 4, title: '4단계 · 출장과 식사', subtitle: '출장·공항·호텔, 식사·접대', from: 6 },
  { level: 5, title: '5단계 · 협상과 마무리', subtitle: '업무 보고·발표, 협상·마무리', from: 8 },
];
function buildWork(lang) {
  const prefix = 'w' + lang;
  const src = v14.work[lang];
  const levels = WORK_LEVELS.map((lv) => {
    const units = [];
    for (let k = 0; k < 2; k++) {
      const u = src[lv.from + k];
      const unitIdx = lv.from + k;
      const unitId = `${prefix}-l${lv.level}-u${String(k + 1).padStart(2, '0')}`;
      const items = u.p.map((pair, i) => v14WorkItem(`${unitId}-i${String(i + 1).padStart(2, '0')}`, lang, pair));
      const lessons = chunk(items, 3).map((g, gi) => ({ id: `${unitId}-l${gi + 1}`, title: gi === 0 ? '핵심 표현 1~3' : '핵심 표현 4~6', items: g }));
      // 추천 문장 (v14 r: [tokenString, ko, tip])
      const recTk = parseV14(u.r[0]);
      let hint;
      if (lang === 'ja') {
        const txt = recTk.map((t) => t.t).join('');
        hint = { t: txt, r: recTk.map((t) => jaReadOf(t)).join(''), ko: u.r[1], tip: u.r[2] || '' };
      } else if (lang === 'zh') {
        const txt = recTk.map((t) => t.t).join('');
        hint = { t: txt, r: joinReading(zhTokens(recTk, false)), ko: u.r[1], tip: u.r[2] || '' };
      } else {
        const txt = u.r[0].replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
        hint = { t: txt, ko: u.r[1], tip: u.r[2] || '' };
      }
      units.push({
        id: unitId, title: u.t, emoji: u.e, desc: u.d,
        mission: {
          title: u.t + ' 전화 미션',
          desc: u.m,
          topic: u.t + ' · ' + u.d,
          hint,
        },
        lessons,
      });
    }
    return { level: lv.level, title: lv.title, subtitle: lv.subtitle, units };
  });
  return { v: 2, course: 'work', lang, levels };
}

/* ---------------- 실행 ---------------- */
const COURSE_TITLE = {
  kids: { ja: '키즈 일본어', zh: '키즈 중국어', en: '키즈 영어' },
  work: { ja: '직장인 일본어', zh: '직장인 중국어', en: '직장인 영어' },
};
fs.mkdirSync(OUT_DIR, { recursive: true });
for (const course of ['kids', 'work']) {
  for (const lang of ['ja', 'zh', 'en']) {
    const data = course === 'kids' ? buildKids(lang) : buildWork(lang);
    data.title = COURSE_TITLE[course][lang];
    const file = path.join(OUT_DIR, `${course}-${lang}.json`);
    fs.writeFileSync(file, JSON.stringify(data) + '\n');
    const units = data.levels.reduce((n, lv) => n + lv.units.length, 0);
    const items = data.levels.reduce((n, lv) => n + lv.units.reduce((m, u) => m + u.lessons.reduce((k, le) => k + le.items.length, 0), 0), 0);
    console.log(`${course}-${lang}.json  levels=${data.levels.length} units=${units} items=${items} bytes=${fs.statSync(file).size}`);
  }
}
