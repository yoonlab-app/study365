// English word -> Korean pronunciation guide for the kids English course.
// A small hand-written dictionary keeps the Hangul guide consistent.
const DICT = {
  a: '어', airport: '에어포트', am: '앰', apple: '애플', apples: '애플즈', are: '아',
  at: '앳', bag: '백', banana: '버내너', bananas: '버내너즈', bed: '베드',
  beautiful: '뷰티풀', bird: '버드', birthday: '벌스데이', blow: '블로우', blue: '블루',
  book: '북', books: '북스', borrow: '바로우', breakfast: '브렉퍼스트', brother: '브라더',
  bus: '버스', buy: '바이', cake: '케이크', can: '캔', candles: '캔들즈', candy: '캔디',
  carrots: '캐럿츠', cat: '캣', cheap: '칲', class: '클래스', color: '컬러',
  cookies: '쿠키즈', cooks: '쿡스', count: '카운트', cream: '크림', dad: '대드',
  do: '두', dogs: '도그즈', "don't": '돈트', eat: '이트', egg: '에그', eight: '에이트',
  elephant: '엘리펀트', expensive: '익스펜시브', face: '페이스', family: '패밀리',
  fast: '패스트', fine: '파인', fish: '피시', five: '파이브', for: '포',
  friends: '프렌즈', get: '겟', go: '고', going: '고잉', good: '굿', grandma: '그랜마',
  green: '그린', happy: '해피', has: '해즈', have: '해브', hello: '헬로', here: '히어',
  high: '하이', hot: '핫', how: '하우', hungry: '헝그리', i: '아이', "i'll": '아일',
  "i'm": '아임', ice: '아이스', igloo: '이글루', in: '인', is: '이즈', it: '잇',
  "it's": '잇츠', job: '잡', jump: '점프', jumping: '점핑', "let's": '렛츠', like: '라이크',
  little: '리틀', long: '롱', love: '러브', many: '매니', me: '미', milk: '밀크',
  mina: '미나', mom: '맘', monkeys: '멍키즈', morning: '모닝', much: '머치', music: '뮤직',
  my: '마이', name: '네임', need: '니드', night: '나이트', nine: '나인', noodles: '누들즈',
  nose: '노즈', octopus: '옥터퍼스', old: '올드', one: '원', out: '아웃', outside: '아웃사이드',
  pencil: '펜슬', play: '플레이', please: '플리즈', plus: '플러스', present: '프레즌트',
  rabbits: '래빗츠', rainbow: '레인보우', raining: '레이닝', read: '리드', red: '레드',
  rope: '로프', run: '런', school: '스쿨', see: '시', seven: '세븐', sing: '싱',
  singing: '싱잉', sister: '시스터', sky: '스카이', sleeping: '슬리핑', snows: '스노우즈',
  so: '소', soccer: '사커', some: '썸', song: '송', spring: '스프링', station: '스테이션',
  sunny: '써니', take: '테이크', tall: '톨', teacher: '티처', ten: '텐', thank: '땡크',
  the: '더', this: '디스', three: '쓰리', time: '타임', to: '투', today: '투데이',
  together: '투게더', tomorrow: '투모로우', too: '투', train: '트레인', two: '투',
  umbrella: '엄브렐러', up: '업', very: '베리', want: '원트', wash: '와시', what: '왓',
  when: '웬', where: '웨어', winter: '윈터', with: '위드', years: '이어즈', yellow: '옐로우',
  you: '유', yummy: '여미',
};

function wordKo(word) {
  const k = String(word || '').toLowerCase().replace(/[^a-z']/g, '');
  if (!k) return '';
  if (DICT[k]) return DICT[k];
  // simple fallback: read letter names
  const LETTER = { a: '에이', b: '비', c: '씨', d: '디', e: '이', f: '에프', g: '지', h: '에이치', i: '아이', j: '제이', k: '케이', l: '엘', m: '엠', n: '엔', o: '오', p: '피', q: '큐', r: '알', s: '에스', t: '티', u: '유', v: '브이', w: '더블유', x: '엑스', y: '와이', z: '지' };
  return k.split('').map((ch) => LETTER[ch] || ch).join('');
}

function hasWord(word) {
  return !!DICT[String(word || '').toLowerCase().replace(/[^a-z']/g, '')];
}

module.exports = { wordKo, hasWord, DICT };
