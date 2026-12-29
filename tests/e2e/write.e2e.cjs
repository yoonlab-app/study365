/* 쓰기 연습 브라우저 E2E (iPhone 390x844, 터치).
 * 실행: node tests/e2e/write.e2e.cjs   (playwright 가 없으면 건너뜁니다)
 * 환경변수 S365_SHOTS=<폴더> 를 주면 화면 캡처를 남깁니다. */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

let playwright = null;
try { playwright = require('playwright'); } catch (e) {
  console.log('SKIP: playwright 가 없어 E2E 를 건너뜁니다.');
  process.exit(0);
}

const ROOT = path.join(__dirname, '..', '..');
const SHOTS = process.env.S365_SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

const results = [];
function pass(name) { results.push(name); console.log('PASS', name); }

/* 화면에 보이는 글자의 명도 대비(7:1 이상)를 검사합니다 */
async function contrast(page, selector, label) {
  const bad = await page.evaluate((sel) => {
    function rgb(s) { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; }
    function lum(c) { const a = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
    function bgOf(el) {
      for (; el; el = el.parentElement) {
        const c = rgb(getComputedStyle(el).backgroundColor);
        if (c.length < 4 || c[3] > 0.5) return c;
      }
      return [255, 255, 255];
    }
    const root = document.querySelector(sel);
    if (!root) return [{ missing: sel }];
    const out = [];
    root.querySelectorAll('*').forEach((el) => {
      const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
      if (!own || !/[\p{L}\p{N}]/u.test(own)) return;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (!r.width || cs.visibility === 'hidden') return;
      const a = lum(rgb(cs.color)), b = lum(bgOf(el));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 7) out.push({ text: own.slice(0, 30), cls: el.className, ratio: Math.round(ratio * 100) / 100 });
    });
    return out;
  }, selector);
  assert.deepEqual(bad, [], 'contrast ' + label);
  pass('contrast ' + label);
}

(async () => {
  const srv = await serve();
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await playwright.chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|ERR_/.test(m.text())) errors.push(m.text()); });
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    const cdp = await ctx.newCDPSession(page);
    await page.goto(url);
    await page.waitForFunction(() => window.__s365duo && window.S365Curriculum.isLoaded());
    async function boot() {
      await page.evaluate(() => { window.__gateStart && window.__gateStart(); window.__dismissVersionBanner && window.__dismissVersionBanner(); });
    }
    await boot();

    const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
    const theme = (t) => page.evaluate((v) => window.__setDark(v === 'dark'), t);
    const setMode = async (m, l) => { await page.evaluate(([a, b]) => { window.__s365core.setLang(b); window.__s365core.setMode(a); }, [m, l]); };
    const hideXp = () => page.evaluate(() => { const x = document.getElementById('xpPop'); if (x) x.classList.remove('show'); });

    /* 손가락으로 점들을 따라 긋습니다 (실제 터치 이벤트) */
    async function swipe(points) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: points[0][0], y: points[0][1] }] });
      for (let i = 1; i < points.length; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: points[i][0], y: points[i][1] }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    async function drawOn(selector, nth, stroke) {
      const box = await page.locator(selector).nth(nth).boundingBox();
      const pts = [];
      for (let i = 0; i < stroke.length; i++) {
        const a = stroke[i], b = stroke[Math.min(i + 1, stroke.length - 1)];
        pts.push([box.x + a[0] * box.width, box.y + a[1] * box.height]);
        pts.push([box.x + (a[0] + b[0]) / 2 * box.width, box.y + (a[1] + b[1]) / 2 * box.height]);
      }
      await swipe(pts);
    }
    const view = () => page.evaluate(() => window.S365WriteUI.debug.view());
    const ref = (ch) => page.evaluate((c) => window.S365WriteUI.debug.ref(c), ch);

    /* ---------- 탭과 진입 경로 ---------- */
    await setMode('work', 'ja');
    await page.click('#tabbtn-write');
    await page.waitForSelector('#wrHome .wr-home');
    const fit = await page.evaluate(() => Array.from(document.querySelectorAll('.tabbar .tab')).map((t) => ({ t: t.textContent.trim(), w: t.getBoundingClientRect().width, s: t.scrollWidth })));
    assert.equal(fit.length, 6);
    for (const f of fit) assert.ok(f.s <= Math.ceil(f.w), 'tab label fits ' + JSON.stringify(f));
    await shot('home-light'); await contrast(page, '#view-write', 'home work light'); await contrast(page, '.tabbar', 'tabbar light');
    await theme('dark'); await shot('home-dark'); await contrast(page, '#view-write', 'home work dark'); await contrast(page, '.tabbar', 'tabbar dark'); await theme('light');
    pass('6 tabs fit at 390px');

    await page.click('#tabbtn-path');
    await page.click('[data-duo="kanapick"]');
    await page.waitForSelector('.wr-grid');
    assert.equal(await page.locator('.wr-cell-b').count(), 46);
    await shot('picker-light'); await contrast(page, '#wrOverlay', 'picker light');
    await theme('dark'); await shot('picker-dark'); await contrast(page, '#wrOverlay', 'picker dark'); await theme('light');
    await page.click('[data-wrset="kata"]');
    assert.equal(await page.locator('[data-wrch="ア"]').count(), 1);
    await page.click('[data-wrset="hira"]');
    pass('path card opens picker with 46 + 46 kana');

    /* ---------- 따라쓰기 ---------- */
    await page.click('[data-wrch="あ"]');
    await page.waitForSelector('#wrOverlay .wr-canvas');
    const a = await ref('あ');
    assert.equal(a.length, 3);
    await shot('trainer-light'); await contrast(page, '#wrOverlay', 'trainer light');
    await theme('dark'); await page.click('[data-wr="model"]'); await page.click('[data-wr="model"]'); await shot('trainer-dark'); await contrast(page, '#wrOverlay', 'trainer dark'); await theme('light');
    await page.click('[data-wr="model"]'); await page.click('[data-wr="model"]');
    const canvas = '#wrOverlay .wr-canvas';
    await drawOn(canvas, 0, a[0].slice().reverse());
    assert.equal((await view()).idx, 0, 'reversed stroke rejected');
    assert.ok((await page.textContent('#wrOverlay .wr-hint')).length > 3);
    await shot('trainer-rejected');
    await drawOn(canvas, 0, [[0.1, 0.9], [0.5, 0.92], [0.9, 0.94]]);
    assert.equal((await view()).idx, 0, 'random line rejected');
    await drawOn(canvas, 0, a[1]);
    assert.equal((await view()).idx, 0, 'wrong order rejected');
    pass('trainer rejects reversed, random and out-of-order strokes');
    await drawOn(canvas, 0, a[0]);
    assert.equal((await view()).idx, 1);
    await page.click('[data-wr="undo"]');
    assert.equal((await view()).idx, 0, 'undo');
    await drawOn(canvas, 0, a[0]);
    await drawOn(canvas, 0, a[1]);
    assert.equal((await view()).idx, 2);
    assert.equal(await page.textContent('#wrOverlay .wr-pct'), '67%');
    await shot('trainer-progress');
    await page.click('[data-wr="clear"]');
    assert.equal((await view()).idx, 0, 'clear');
    pass('trainer undo, clear, progress');
    await page.click('[data-wr="preview"]');
    await page.waitForTimeout(700);
    await shot('trainer-preview');
    const xp0 = await page.evaluate(() => window.__s365core.growth('work').xp);
    for (const s of a) await drawOn(canvas, 0, s);
    await page.waitForFunction(() => window.S365WriteUI.debug.view().ch === 'い', null, { timeout: 4000 });
    const after = await page.evaluate(() => ({ xp: window.__s365core.growth('work').xp, p: JSON.parse(localStorage.getItem('s365_write_kana_work') || window.__s365core.get('s365_write_kana_work', '{}')) }));
    assert.equal(after.xp - xp0, 2, 'xp once');
    assert.equal(after.p['あ'].n, 1);
    pass('all strokes accepted by real touch input, XP saved, next char');
    await hideXp();
    await page.click('[data-wr="back"]');
    await page.waitForSelector('.wr-cell-b.wr-done');
    await shot('picker-done');
    await page.click('#wrOverlay [data-wr="close"]');
    assert.equal(await page.locator('#wrOverlay').count(), 0);

    /* ---------- 터치 스크롤 간섭 ---------- */
    async function scrollGesture(x, y) {
      const pts = [];
      for (let k = 0; k <= 18; k++) pts.push([x, y - k * 10]);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
      for (const p of pts.slice(1)) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p[0], y: p[1] }] });
        await page.waitForTimeout(16);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(500);
    }
    await page.setViewportSize({ width: 390, height: 460 });
    await page.click('#tabbtn-write');
    const top = () => page.evaluate(() => document.getElementById('view-write').scrollTop);
    await scrollGesture(200, 250);
    assert.ok(await top() > 0, 'write tab scrolls');
    await page.evaluate(() => window.S365WriteUI.openTrainer({ chars: ['あ'], start: 0 }));
    await page.waitForSelector('#wrOverlay .wr-canvas');
    const otop = () => page.evaluate(() => document.getElementById('wrOverlay').scrollTop);
    const box = await page.locator(canvas).boundingBox();
    await scrollGesture(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await otop(), 0, 'swipe on canvas does not scroll');
    await scrollGesture(8, 420);
    assert.ok(await otop() > 0, 'swipe outside canvas scrolls');
    pass('touch scroll: canvas blocks, outside scrolls');
    await page.evaluate(() => window.S365WriteUI.close());
    await page.setViewportSize({ width: 390, height: 844 });

    /* ---------- 키즈 화면 대비 ---------- */
    await setMode('kids', 'ja');
    for (const t of ['light', 'dark']) {
      await theme(t);
      await page.click('#tabbtn-write');
      await contrast(page, '#view-write', 'home kids ' + t);
      await page.evaluate(() => window.S365WriteUI.openPicker('hira'));
      await contrast(page, '#wrOverlay', 'picker kids ' + t);
      await page.click('[data-wrch="い"]');
      await page.waitForSelector('#wrOverlay .wr-canvas');
      await shot('trainer-kids-' + t);
      await contrast(page, '#wrOverlay', 'trainer kids ' + t);
      await page.evaluate(() => window.S365WriteUI.close());
    }
    await theme('light');

    /* ---------- 단어 쓰기 문제 ---------- */
    async function correctInk() {
      // 판정 마스크의 가운데 부분을 점으로 찍어 올바른 잉크를 만듭니다
      return page.evaluate(() => {
        const q = window.__s365duo.debug.current(), l = window.__s365core.lang();
        return window.S365WriteUI.loadKana().then((d) => q.cells.map((ch) => {
          const m = window.S365Write.glyphMask(ch, { kana: d.chars, lang: l, G: 48 });
          if (d.chars[ch]) return d.chars[ch].s;
          const out = [];
          for (let y = 1; y < 47; y++) for (let x = 1; x < 47; x++) {
            const i = y * 48 + x;
            if (m[i] && m[i - 1] && m[i + 1] && m[i - 48] && m[i + 48]) out.push([[(x + 0.5) / 48, (y + 0.5) / 48], [(x + 0.6) / 48, (y + 0.5) / 48]]);
          }
          return out;
        }));
      });
    }
    const cur = () => page.evaluate(() => window.__s365duo.debug.current());
    async function startDrill() {
      assert.ok(await page.evaluate(() => window.__s365duo.startWriteDrill()), 'drill starts');
      await page.waitForSelector('#duoPlayer .wr-cw canvas');
    }
    const quit = () => page.evaluate(() => { document.querySelector('#duoPlayer [data-duo="quit"]').click(); const b = document.querySelector('#duoSheet [data-duo="quitok"]'); if (b) b.click(); });

    await setMode('kids', 'ja');
    await startDrill();
    let q = await cur();
    assert.equal(q.type, 8);
    assert.equal(await page.locator('#duoPlayer [data-duo="check"]').isDisabled(), true);
    await shot('word-kids-light'); await contrast(page, '#duoPlayer', 'word kids light');
    await theme('dark'); await page.evaluate(() => window.__s365duo.debug.jumpTo(8)); await shot('word-kids-dark'); await contrast(page, '#duoPlayer', 'word kids dark'); await theme('light');
    await page.evaluate(() => window.__s365duo.debug.jumpTo(8));
    // 엉뚱한 선: 막혀야 합니다
    for (let i = 0; i < q.cells.length; i++) await drawOn('#duoPlayer .wr-cw canvas', i, [[0.15, 0.5], [0.5, 0.5], [0.85, 0.5]].map((p) => q.cells[i] === 'ー' || q.cells[i] === '一' ? [p[0], p[0]] : p));
    await page.click('#duoPlayer [data-duo="check"]');
    q = await cur();
    assert.equal(q.fb, false, 'wrong ink does not advance');
    assert.equal(q.tries, 1);
    assert.equal(await page.locator('#duoPlayer .wr-cw.wr-bad').count(), q.cells.length);
    await shot('word-wrong-light'); await contrast(page, '#duoPlayer', 'word wrong light');
    await theme('dark'); await page.evaluate(() => document.querySelector('#duoPlayer [data-duo="mute"]').click()); await page.evaluate(() => document.querySelector('#duoPlayer [data-duo="mute"]').click()); await shot('word-wrong-dark'); await contrast(page, '#duoPlayer', 'word wrong dark'); await theme('light');
    pass('wrong writing keeps the question and marks cells red');
    // 3번 실패하면 정답을 보여 주고 다음으로
    await page.click('#duoPlayer [data-duo="check"]');
    await page.click('#duoPlayer [data-duo="check"]');
    await page.waitForSelector('#duoPlayer [data-duo="wrnext"]');
    await shot('word-reveal');
    await page.click('#duoPlayer [data-duo="wrnext"]');
    await page.waitForSelector('#duoPlayer .duo-fb-bad');
    pass('after 3 tries the answer shows and 다음으로 counts as wrong');
    await quit();
    // 올바른 글씨: 통과 (손가락으로 직접)
    await startDrill();
    for (let n = 0; n < 5; n++) {
      q = await cur();
      const ink = await correctInk();
      const kana = await page.evaluate((cells) => cells.every((c) => !!window.S365WriteUI.charData(c)), q.cells);
      if (kana) {
        for (let i = 0; i < ink.length; i++) for (const s of ink[i]) await drawOn('#duoPlayer .wr-cw canvas', i, s);
      } else {
        await page.evaluate((v) => window.__s365duo.debug.setInk(v), ink);
      }
      if (n === 0) await shot('word-inked');
      await page.click('#duoPlayer [data-duo="check"]');
      await page.waitForSelector('#duoPlayer .duo-fb-ok', { timeout: 3000 });
      if (n === 0) await shot('word-ok');
      await page.click('#duoPlayer [data-duo="next"]');
      await hideXp();
    }
    await page.waitForSelector('#duoPlayer .duo-res');
    await shot('drill-result');
    pass('correct writing passes all 5 drill questions');
    await quit();

    for (const [m, l] of [['work', 'ja'], ['work', 'zh'], ['work', 'en'], ['kids', 'en'], ['kids', 'zh']]) {
      await setMode(m, l);
      await startDrill();
      const info = await cur();
      await shot('word-' + m + '-' + l);
      const ink = await correctInk();
      await page.evaluate((v) => window.__s365duo.debug.setInk(v), ink);
      const t0 = Date.now();
      await page.click('#duoPlayer [data-duo="check"]');
      await page.waitForSelector('#duoPlayer .duo-fb-ok', { timeout: 3000 });
      console.log('  ' + m + '/' + l + ' "' + info.target + '" passed, ' + (Date.now() - t0) + 'ms incl. click');
      await contrast(page, '#duoPlayer', 'word ' + m + ' ' + l);
      await quit();
    }
    pass('word writing passes in every language and mode');

    /* ---------- 레슨 안 쓰기 문제 ---------- */
    await setMode('kids', 'ja');
    await page.evaluate(() => window.__s365duo.debug.startLesson(0, 1));
    const queue = await page.evaluate(() => window.__s365duo.debug.queue());
    assert.equal(queue.filter((x) => x.type === 9).length, 1);
    assert.ok(queue.filter((x) => x.type === 8).length <= 2);
    await page.evaluate(() => window.__s365duo.debug.jumpTo(9));
    await page.waitForSelector('#duoPlayer .wr-board canvas');
    const kch = (await cur()).t;
    const ks = await ref(kch);
    await shot('kana-lesson-light'); await contrast(page, '#duoPlayer', 'lesson kana light');
    for (let i = 0; i < 3; i++) await drawOn('#duoPlayer .wr-board canvas', 0, ks[0].slice().reverse());
    await page.waitForSelector('#duoPlayer [data-duo="wrskip"]');
    assert.equal((await cur()).fb, false);
    for (const s of ks) await drawOn('#duoPlayer .wr-board canvas', 0, s);
    await page.waitForSelector('#duoPlayer .duo-fb-ok', { timeout: 3000 });
    pass('lesson kana question: skip offered after 3 rejects, all strokes pass');
    await quit();

    /* ---------- 유닛 쓰기 · 단어장 ---------- */
    await page.click('#tabbtn-path');
    await page.locator('[data-duo="unitwrite"]').first().click();
    await page.waitForSelector('#wrOverlay .wr-canvas');
    assert.equal((await view()).ch, 'あ');
    await page.evaluate(() => window.S365WriteUI.close());
    await shot('path-kids');
    await page.evaluate(() => window.__s365duo.saveWord({ t: 'ねこ', ko: '고양이', kind: 'word' }));
    await page.click('#tabbtn-words');
    await shot('words');
    await page.locator('[data-duo="wwrite"]').first().click();
    await page.waitForSelector('#duoPlayer .wr-cw canvas');
    assert.equal((await page.evaluate(() => window.__s365duo.debug.player())).len, 1);
    await quit();
    pass('unit 쓰기 button and words tab ✍️ button');

    assert.deepEqual(errors, [], 'no page errors');
    pass('no page errors');
    console.log('\nE2E: ' + results.length + ' checks passed');
  } catch (e) {
    console.error('page errors:', errors);
    throw e;
  } finally {
    await browser.close();
    srv.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
