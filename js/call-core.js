/* Study 365 v15 · 실시간 통화 핵심 로직 (순수 · 테스트 가능)
 *  - CallFSM   : idle → requesting-mic → connecting → live → reconnecting → closed (+ legacy 자동 전환)
 *  - JitterBuffer: 초기 160ms, underrun 마다 +80ms(최대 500ms), 정상이면 완만히 감소
 *  - MicGate   : gateUntil 시각 기반 + 2초 워치독. 재생이 실제로 이어지는 동안에는 열지 않고,
 *                재생이 없는데 3초 넘게 닫혀 있을 때(시계 정지·잔류 잠금)만 자동 해제합니다.
 *  - 진단 기록 : 최근 3회 통화의 모델·종료코드·버퍼 상태
 * 브라우저에서는 window.S365CallCore, Node 테스트에서는 module.exports 로 씁니다. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.S365CallCore = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var STATES = ['idle', 'requesting-mic', 'connecting', 'live', 'reconnecting', 'legacy', 'closed'];
  var TRANSITIONS = {
    'idle': { start: 'requesting-mic' },
    'requesting-mic': { 'mic-ok': 'connecting', 'mic-fail': 'closed', fallback: 'legacy', close: 'closed' },
    'connecting': { connected: 'live', fallback: 'legacy', close: 'closed' },
    'live': { reconnect: 'reconnecting', fallback: 'legacy', close: 'closed' },
    'reconnecting': { reconnected: 'live', fallback: 'legacy', close: 'closed' },
    'legacy': { close: 'closed' },
    'closed': { reset: 'idle' },
  };

  function createCallFSM(onChange) {
    var state = 'idle', path = '', seq = 0;
    var history = [];
    function emit(ev, from, to) {
      seq++;
      history.push({ seq: seq, event: ev, from: from, to: to });
      if (history.length > 30) history.shift();
      if (typeof onChange === 'function') { try { onChange({ state: state, path: path, event: ev, from: from }); } catch (e) {} }
    }
    return {
      states: STATES.slice(),
      state: function () { return state; },
      path: function () { return path; },
      history: function () { return history.slice(); },
      can: function (ev) { return !!(TRANSITIONS[state] && TRANSITIONS[state][ev]); },
      send: function (ev) {
        var to = TRANSITIONS[state] && TRANSITIONS[state][ev];
        if (!to) return false;
        var from = state;
        state = to;
        if (state === 'connecting' || state === 'live' || state === 'reconnecting') path = 'live';
        else if (state === 'legacy') path = 'legacy';
        else if (state === 'idle' || state === 'closed') path = '';
        emit(ev, from, to);
        return true;
      },
      reset: function () { state = 'idle'; path = ''; emit('reset', 'closed', 'idle'); },
    };
  }

  /* ---------- 적응형 지터 버퍼 ---------- */
  function createJitterBuffer(opts) {
    opts = opts || {};
    var initial = opts.initial != null ? opts.initial : 0.16;
    var step = opts.step != null ? opts.step : 0.08;
    var max = opts.max != null ? opts.max : 0.5;
    var min = opts.min != null ? opts.min : initial;
    var decayStep = opts.decayStep != null ? opts.decayStep : 0.02;
    var decayEvery = opts.decayEvery != null ? opts.decayEvery : 20;
    var threshold = opts.threshold != null ? opts.threshold : 0.05;
    var target = initial, nextTime = 0, chunks = 0, underruns = 0, goodStreak = 0, peak = initial;

    function round2(n) { return Math.round(n * 1000) / 1000; }
    return {
      target: function () { return target; },
      nextTime: function () { return nextTime; },
      /** 다음 조각을 언제 재생할지 정합니다. 반환값 at(초)에 소리를 시작하면 됩니다. */
      schedule: function (now, duration) {
        var underrun = false, at;
        if (!nextTime || nextTime <= now + threshold) {
          underrun = nextTime > 0;
          if (underrun) {
            underruns++;
            target = round2(Math.min(max, target + step));
            goodStreak = 0;
          }
          at = now + target;
        } else {
          at = nextTime;
          goodStreak++;
          if (goodStreak >= decayEvery) {
            target = round2(Math.max(min, target - decayStep));
            goodStreak = 0;
          }
        }
        nextTime = at + duration;
        chunks++;
        if (target > peak) peak = target;
        return { at: at, underrun: underrun, target: target };
      },
      /** 끊김·재연결 시 재생 시각을 버립니다(버퍼 목표는 유지). */
      reset: function () { nextTime = 0; goodStreak = 0; },
      /** 처음부터(목표값도 160ms로) */
      clear: function () { nextTime = 0; goodStreak = 0; target = initial; chunks = 0; underruns = 0; peak = initial; },
      stats: function () { return { target: target, peak: peak, underruns: underruns, chunks: chunks }; },
    };
  }

  /* ---------- 마이크 에코 게이트 ---------- */
  function createMicGate(opts) {
    opts = opts || {};
    var leadMs = opts.leadMs != null ? opts.leadMs : 240;        // 재생이 끝난 뒤 잔향 여유
    var maxClosedMs = opts.maxClosedMs != null ? opts.maxClosedMs : 3000;  // 3초 넘게 닫혀 있으면 자동 해제
    var gateUntil = 0, closedSince = 0, forced = 0;

    function open() { gateUntil = 0; closedSince = 0; }
    return {
      /** 앞으로 remainingMs 동안은 마이크를 보내지 않습니다(코치 목소리 재생 중). */
      hold: function (remainingMs, now) {
        var until = now + Math.max(0, remainingMs) + leadMs;
        if (!gateUntil) closedSince = now;
        if (until > gateUntil) gateUntil = until;
      },
      /**
       * playing=true 이면 재생이 이어지는 동안에는 절대 강제로 열지 않습니다
       * (긴 코치 발화 3초 뒤에 마이크가 열려 스피커 소리가 되돌아가던 v15.0.0 퇴행 수정).
       * playing 이 false/생략일 때만 3초 초과 시 자동 해제합니다.
       */
      isOpen: function (now, playing) {
        if (!gateUntil) return true;
        if (now >= gateUntil) { open(); return true; }
        if (!playing && now - closedSince > maxClosedMs) { forced++; open(); return true; }   // 워치독 안전장치
        return false;
      },
      /** 2초마다 부르는 워치독. 재생 중이 아니고 3초 넘게 닫혀 있으면 강제로 엽니다. */
      watchdog: function (now, playing) {
        if (gateUntil && !playing && now - closedSince > maxClosedMs) { forced++; open(); return true; }
        return false;
      },
      release: function () { open(); },
      gateUntil: function () { return gateUntil; },
      closedFor: function (now) { return gateUntil ? now - closedSince : 0; },
      stats: function () { return { forced: forced, isClosed: !!gateUntil }; },
    };
  }

  /* ---------- 최근 3회 통화 진단 ---------- */
  function pushCallDiag(list, entry, max) {
    var out = Array.isArray(list) ? list.slice() : [];
    out.push(entry);
    var m = max || 3;
    if (out.length > m) out = out.slice(out.length - m);
    return out;
  }

  function formatCallDiag(entries) {
    if (!entries || !entries.length) return ['최근 통화 기록 없음'];
    return entries.map(function (e, i) {
      var t = e && e.at ? String(e.at).replace('T', ' ').slice(5, 16) : '';
      var b = (e && e.buffer) || {};
      return '#' + (i + 1) + ' ' + t + ' ' + (e.model || '모델?') +
        ' · 종료 ' + (e.exitCode != null && e.exitCode !== '' ? e.exitCode : '-') +
        (e.reason ? '(' + String(e.reason).slice(0, 40) + ')' : '') +
        ' · ' + (e.path || 'live') + (e.fallback ? '→legacy' : '') +
        ' · 재연결 ' + (e.reconnects || 0) + '회' +
        ' · 버퍼 ' + (b.peak != null ? Math.round(b.peak * 1000) + 'ms' : (b.target != null ? Math.round(b.target * 1000) + 'ms' : '-')) +
        (b.underruns != null ? '·underrun ' + b.underruns : '');
    });
  }

  return {
    STATES: STATES,
    TRANSITIONS: TRANSITIONS,
    createCallFSM: createCallFSM,
    createJitterBuffer: createJitterBuffer,
    createMicGate: createMicGate,
    pushCallDiag: pushCallDiag,
    formatCallDiag: formatCallDiag,
  };
});
