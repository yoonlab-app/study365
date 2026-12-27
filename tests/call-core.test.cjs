/* 실시간 통화 핵심 로직 테스트 (상태 기계 · 지터 버퍼 · 마이크 게이트 · 진단)
 * 실행: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CC = require('../js/call-core.js');

test('상태 기계: idle → requesting-mic → connecting → live → reconnecting → live → closed', () => {
  const events = [];
  const fsm = CC.createCallFSM((e) => events.push(e.state));
  assert.equal(fsm.state(), 'idle');
  assert.ok(fsm.send('start'));
  assert.equal(fsm.state(), 'requesting-mic');
  assert.ok(fsm.send('mic-ok'));
  assert.equal(fsm.state(), 'connecting');
  assert.equal(fsm.path(), 'live');
  assert.ok(fsm.send('connected'));
  assert.equal(fsm.state(), 'live');
  assert.ok(fsm.send('reconnect'));
  assert.equal(fsm.state(), 'reconnecting');
  assert.ok(fsm.send('reconnected'));
  assert.equal(fsm.state(), 'live');
  assert.ok(fsm.send('close'));
  assert.equal(fsm.state(), 'closed');
  assert.equal(fsm.path(), '');
  assert.ok(fsm.send('reset'));
  assert.equal(fsm.state(), 'idle');
  assert.deepEqual(events.slice(0, 5), ['requesting-mic', 'connecting', 'live', 'reconnecting', 'live']);
});

test('상태 기계: 실시간 실패 시 통화를 끄지 않고 legacy 로 자동 전환', () => {
  for (const path of [
    ['start', 'mic-ok', 'fallback'],            // connecting 중 실패
    ['start', 'mic-ok', 'connected', 'fallback'], // live 중 끊김 초과
    ['start', 'mic-ok', 'connected', 'reconnect', 'fallback'],
    ['start', 'fallback'],                      // 마이크를 못 켜도 legacy 로 이어짐
  ]) {
    const fsm = CC.createCallFSM();
    for (const ev of path.slice(0, -1)) assert.ok(fsm.send(ev), `send ${ev}`);
    assert.ok(fsm.send('fallback'), `fallback from ${fsm.state()}`);
    assert.equal(fsm.state(), 'legacy');
    assert.equal(fsm.path(), 'legacy');
    assert.ok(fsm.send('close'));
    assert.equal(fsm.state(), 'closed');
  }
});

test('상태 기계: 허용되지 않은 전이는 거부합니다', () => {
  const fsm = CC.createCallFSM();
  assert.equal(fsm.send('connected'), false);
  assert.equal(fsm.state(), 'idle');
  fsm.send('start');
  assert.equal(fsm.send('connected'), false);
  assert.equal(fsm.state(), 'requesting-mic');
});

test('지터 버퍼: 초기 160ms, underrun 마다 +80ms (최대 500ms)', () => {
  const jb = CC.createJitterBuffer();
  const r1 = jb.schedule(10.0, 0.1);
  assert.equal(r1.underrun, false);
  assert.ok(Math.abs(r1.at - 10.16) < 1e-9, 'first chunk starts at now + 160ms');
  assert.ok(Math.abs(jb.nextTime() - 10.26) < 1e-9);

  // 이어지는 조각은 nextTime 에 그대로 붙습니다
  const r2 = jb.schedule(10.05, 0.1);
  assert.equal(r2.underrun, false);
  assert.ok(Math.abs(r2.at - 10.26) < 1e-9);

  // 늦게 도착(underrun) → 목표 버퍼 +80ms
  const r3 = jb.schedule(11.0, 0.1);
  assert.equal(r3.underrun, true);
  assert.ok(Math.abs(r3.target - 0.24) < 1e-9, `target after 1 underrun: ${r3.target}`);
  assert.ok(Math.abs(r3.at - (11.0 + 0.24)) < 1e-9);

  // underrun 이 반복되면 500ms 에서 멈춥니다
  let last = r3;
  for (let i = 0; i < 20; i++) last = jb.schedule(100 + i * 5, 0.1);
  assert.equal(last.target, 0.5);
  assert.equal(jb.stats().peak, 0.5);
  assert.equal(jb.stats().underruns, 21);
});

test('지터 버퍼: 정상이 이어지면 목표가 완만히 줄어듭니다 (160ms 아래로는 안 내려감)', () => {
  const jb = CC.createJitterBuffer({ decayEvery: 5, decayStep: 0.02 });
  // 첫 조각(160ms) → underrun 1번(240ms) → 이후 계속 정상
  jb.schedule(0, 0.05);
  jb.schedule(5, 0.05); // underrun → 240ms
  assert.equal(jb.stats().target, 0.24);
  let t = 5.05;
  for (let i = 0; i < 15; i++) {
    jb.schedule(t, 0.05);
    t += 0.05;
  }
  assert.ok(jb.stats().target < 0.24, 'target decays when stream is healthy');
  assert.ok(jb.stats().target >= 0.16, 'target never below 160ms');
  // reset 은 nextTime만 비우고 목표값은 유지
  const before = jb.target();
  jb.reset();
  assert.equal(jb.nextTime(), 0);
  assert.equal(jb.target(), before);
});

test('마이크 게이트: 재생 중에는 닫히고, 끝나면 열립니다', () => {
  const gate = CC.createMicGate();
  const now = 100000;
  assert.equal(gate.isOpen(now), true);
  gate.hold(500, now);          // 앞으로 500ms + 여유 240ms
  assert.equal(gate.isOpen(now + 100), false);
  assert.equal(gate.isOpen(now + 700), false);
  assert.equal(gate.isOpen(now + 740), true);
  assert.equal(gate.isOpen(now + 750), true);
});

test('마이크 게이트: 3초가 넘게 닫혀 있으면 워치독·isOpen 이 자동으로 엽니다', () => {
  const gate = CC.createMicGate();
  const now = 200000;
  gate.hold(60000, now);        // 비정상적으로 긴 hold (iOS 오디오 세션 정지 등)
  assert.equal(gate.isOpen(now + 2000), false);
  assert.equal(gate.watchdog(now + 2000), false, '2초 시점엔 아직 3초 미만');
  assert.equal(gate.watchdog(now + 3001), true, '3초 초과 시 자동 해제');
  assert.equal(gate.isOpen(now + 3002), true);
  assert.equal(gate.stats().forced, 1);

  // 워치독 없이도 isOpen 이 3초 초과를 감지
  gate.hold(60000, now);
  assert.equal(gate.isOpen(now + 3500), true);
  assert.equal(gate.stats().forced, 2);
  assert.equal(gate.gateUntil(), 0);
});

test('마이크 게이트: 재생 중(playing=true)에는 3초가 지나도 열지 않는다 (v15.0.0 퇴행 방지)', () => {
  const gate = CC.createMicGate();
  const now = 300000;
  // 6초짜리 긴 코치 발화: 100ms 마다 다음 조각 끝까지 hold 를 연장한다
  gate.hold(6000, now);
  for (let t = now + 100; t <= now + 6000; t += 100) {
    gate.hold(now + 6000 - t, t);
  }
  // 재생 중에는 3초는커녕 5.9초가 지나도 닫혀 있어야 한다
  assert.equal(gate.isOpen(now + 3000, true), false);
  assert.equal(gate.isOpen(now + 5900, true), false);
  // 워치독도 재생 중에는 열지 않는다
  assert.equal(gate.watchdog(now + 3200, true), false);
  assert.equal(gate.isOpen(now + 3300, true), false);
  assert.equal(gate.stats().forced, 0);
  // 발화가 끝나고 여유(240ms)가 지나면 열린다
  assert.equal(gate.isOpen(now + 6241, true), true);
  assert.equal(gate.stats().forced, 0);

  // 재생 중이 아닌데(시계 정지 등) 닫혀 있으면 3초 뒤 워치독이 연다
  gate.hold(60000, now);
  assert.equal(gate.isOpen(now + 2000, false), false);
  assert.equal(gate.watchdog(now + 3001, false), true);
  assert.equal(gate.stats().forced, 1);
  gate.hold(60000, now + 10000);
  assert.equal(gate.isOpen(now + 13500, false), true);
  assert.equal(gate.stats().forced, 2);
});

test('진단: 최근 3회 통화의 모델·종료코드·버퍼 상태를 남깁니다', () => {
  let list = [];
  list = CC.pushCallDiag(list, { at: '2026-12-27T04:00:00Z', model: 'm1', exitCode: 1007, reason: 'bad config', path: 'live', buffer: { target: 0.16, peak: 0.24, underruns: 2 } });
  list = CC.pushCallDiag(list, { at: '2026-12-27T04:01:00Z', model: 'm2', exitCode: 'fallback', reason: 'no model', path: 'legacy', fallback: true, reconnects: 1, buffer: { target: 0.32, peak: 0.4, underruns: 4 } });
  list = CC.pushCallDiag(list, { at: '2026-12-27T04:02:00Z', model: 'm3', exitCode: 'hangup', path: 'live', reconnects: 0, buffer: { target: 0.16, peak: 0.16, underruns: 0 } });
  list = CC.pushCallDiag(list, { at: '2026-12-27T04:03:00Z', model: 'm4', exitCode: 'hangup', path: 'live', reconnects: 0, buffer: { target: 0.16, peak: 0.16, underruns: 0 } });
  assert.equal(list.length, 3);
  assert.deepEqual(list.map((x) => x.model), ['m2', 'm3', 'm4']);
  const lines = CC.formatCallDiag(list);
  assert.equal(lines.length, 3);
  assert.match(lines[0], /m2/);
  assert.match(lines[0], /legacy/);
  assert.match(lines[0], /400ms/);
  assert.match(lines[1], /종료 hangup/);
});
