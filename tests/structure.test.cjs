/* 저장소 구조 · 배포 파일 불변식 테스트
 * 실행: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('index.html 은 커리큘럼 데이터를 품지 않고 curriculum/ JSON 과 js/ 모듈을 불러옵니다', () => {
  assert.ok(!/S365_DUO_DATA/.test(html), 'inline v14 data must be gone');
  assert.ok(html.length < 120000, `index.html size ${html.length}`);
  const srcs = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map((m) => m[1].split('?')[0]);
  for (const need of ['js/cloud-sync.js', 'js/call-core.js', 'js/curriculum.js', 'js/lesson-engine.js', 'js/write-engine.js', 'js/write-ui.js', 'js/duo.js', 'js/live-call.js', 'js/app-core.js']) {
    assert.ok(srcs.includes(need), `script tag ${need}`);
    assert.ok(fs.existsSync(path.join(ROOT, need)), `file ${need}`);
  }
  const cssHref = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map((m) => m[1].split('?')[0]).find((h) => h.startsWith('css/'));
  assert.equal(cssHref, 'css/app.css');
  assert.ok(fs.existsSync(path.join(ROOT, 'css/app.css')));
  // 로드 순서: 의존 모듈이 먼저
  assert.ok(srcs.indexOf('js/call-core.js') < srcs.indexOf('js/live-call.js'));
  assert.ok(srcs.indexOf('js/curriculum.js') < srcs.indexOf('js/duo.js'));
  assert.ok(srcs.indexOf('js/lesson-engine.js') < srcs.indexOf('js/duo.js'));
  assert.ok(srcs.indexOf('js/lesson-engine.js') < srcs.indexOf('js/write-engine.js'));
  assert.ok(srcs.indexOf('js/write-engine.js') < srcs.indexOf('js/write-ui.js'));
  assert.ok(srcs.indexOf('js/write-ui.js') < srcs.indexOf('js/duo.js'));
  assert.ok(srcs.indexOf('js/duo.js') < srcs.indexOf('js/app-core.js'));
  assert.ok(srcs.indexOf('js/live-call.js') < srcs.indexOf('js/app-core.js'));
});

test('기존 호환성 파일(매니페스트·아이콘)과 v2 동기화 경로가 그대로 있습니다', () => {
  for (const f of ['manifest.json', 'icon.png', 'icon-round.png', '.nojekyll']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.name, 'Study 365 · 1:1 AI 전화외국어');
  assert.equal(manifest.icons.length, 2);
  const cloud = fs.readFileSync(path.join(ROOT, 'js/cloud-sync.js'), 'utf8');
  assert.match(cloud, /\/api\/sync\//);
  const core = fs.readFileSync(path.join(ROOT, 'js/app-core.js'), 'utf8');
  assert.match(core, /CLOUD_SYNC_APP = "study365"/);
  assert.match(core, /s365_/);
  assert.match(core, /CLOUD_SYNC_KEY_PREFIXES = \["s365_", "steady_"\]/);
  assert.match(core, /APP_VERSION = "v15\.[012]\.\d+"/);
});

test('진단용 통화 기록 키는 동기화 대상에서 빠져 있습니다', () => {
  const core = fs.readFileSync(path.join(ROOT, 'js/app-core.js'), 'utf8');
  assert.match(core, /CLOUD_SYNC_KEY_SKIP = \[[^\]]*"s365_diag_calls"/);
  assert.match(core, /DIAG_CALLS_KEY = "s365_diag_calls"/);
});

test('실시간 통화 파이프라인 요구사항이 코드에 들어 있습니다', () => {
  const live = fs.readFileSync(path.join(ROOT, 'js/live-call.js'), 'utf8');
  assert.match(live, /createCallFSM/);
  assert.match(live, /createJitterBuffer/);
  assert.match(live, /createMicGate/);
  assert.match(live, /visibilitychange/);
  assert.match(live, /onstatechange/);
  assert.match(live, /jb\.reset\(\)/);
  assert.match(live, /fetchLiveModels/);
  assert.match(live, /onGiveUp/);
  assert.match(live, /MAX_RECONNECT = 5/);
  assert.match(live, /MODEL_TTL_MS/);
  // v15.0.1: 재생 중에는 게이트를 강제로 열지 않는다 (isPlaying 을 isOpen/watchdog 에 전달)
  assert.match(live, /gate\.isOpen\(now\(\), playing\)/);
  assert.match(live, /gate\.watchdog\(now\(\), s \? isPlaying\(s\) : false\)/);
  // v15.0.1: 끊김(interrupted) 시 말풍선 정리
  assert.match(live, /function onInterrupted\(sess\)/);
  const core = fs.readFileSync(path.join(ROOT, 'js/app-core.js'), 'utf8');
  // v15.0.1: renderCoachTail 이 null 인 live 대신 LV.session() 을 쓴다
  assert.match(core, /var s = \(LV && LV\.isActive\(\)\) \? LV\.session\(\) : null;/);
  assert.match(core, /if \(LV\) LV\.stop\("hangup"\);/);
  assert.match(core, /beginLegacyCall/);
  assert.match(core, /onLiveGiveUp/);
  // 미션 기본값 피자 버그 제거
  assert.ok(!/startMission[\s\S]{0,600}KIDS_SITUATIONS\[0\]/.test(core), 'startMission must not default to KIDS_SITUATIONS[0]');
  assert.match(core, /missionStarted\(\)/);
  // 무료 체험 설정 안내
  assert.match(core, /trial_not_configured/);
  assert.match(core, /configured === false/);
});

test('레슨 엔진 코드에 순서 강제·1토큰 금지·풀 제한이 들어 있습니다', () => {
  const eng = fs.readFileSync(path.join(ROOT, 'js/lesson-engine.js'), 'utf8');
  assert.match(eng, /PHASE = \{ intro: 0, recognize: 1, reRecognize: 2, produce: 3 \}/);
  assert.match(eng, /1토큰 문장은 배열 문제 금지/);
  assert.match(eng, /type: 0, phase: PHASE\.intro/);
  assert.match(eng, /onQuestionShown/);
  assert.match(eng, /q\.t0 = nowMs/);
});
