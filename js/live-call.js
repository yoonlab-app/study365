/* Study 365 v15 · 실시간 AI 통화 파이프라인 (Gemini Live WebSocket)
 *
 *  상태 기계: idle → requesting-mic → connecting → live → reconnecting → closed
 *  · 실시간 연결이 끝내 실패하거나 재연결 5회를 넘기면 통화를 끄지 않고
 *    bridge.onGiveUp() → 기존 경로(음성인식 + REST/TTS)로 끊김 없이 자동 전환합니다.
 *  · 마이크 에코 게이트는 gateUntil 시각 기반 + 2초 워치독입니다. 코치 목소리를 재생하는 동안(재생 중이며
 *    오디오 시계가 움직일 때)에는 아무리 길게 말해도 마이크를 열지 않고(v14.0.2 와 같은 보호),
 *    재생이 없는데 3초 넘게 닫혀 있을 때(시계 정지·잔류 잠금)만 자동으로 엽니다.
 *  · 재생은 적응형 지터 버퍼(160ms → underrun 마다 +80ms, 최대 500ms, 정상 시 완만 감소).
 *  · 재연결 시 nextTime=0 · sources=[] 로 재생 상태를 초기화합니다.
 *  · 모델 목록이 오래됐거나 모두 실패하면 fetchLiveModels 로 자동 갱신합니다.
 *  · 오디오 세션 인터럽트(visibilitychange, ctx.onstatechange) 시 재생 상태를 초기화합니다.
 *  · 최근 3회 통화의 모델·종료코드·버퍼 상태를 진단에 남깁니다.
 * 브라우저에서는 window.S365Live.create(bridge) 로 씁니다. */
(function (root) {
  'use strict';

  var CC = root.S365CallCore;
  var LIVE_FALLBACK = ['gemini-2.5-flash-native-audio-preview-12-2025', 'gemini-3.1-flash-live-preview'];
  var MODEL_TTL_MS = 7 * 24 * 3600 * 1000;   // 저장 모델을 믿는 기간
  var MODEL_KEY = 's365_live_model';
  var MODEL_TIME_KEY = 's365_live_model_t';
  var MAX_RECONNECT = 5;

  function create(b) {
    var fsm = CC.createCallFSM(function (ev) {
      if (ev.state === 'closed') {
        try { b.setCalling(false); } catch (e) {}
      }
    });
    var liveFailed = false;
    var s = null;          // 현재 실시간 세션 상태
    var gate = CC.createMicGate();
    var watchdogTimer = null;
    var hiddenBound = false;

    function now() { return Date.now(); }

    /** 지금 코치 목소리가 실제로 나오고 있는지 (에코 게이트를 닫아야 하는 시간인지) */
    function isPlaying(sess) {
      if (!sess || !sess.ctx) return false;
      // 오디오 장치가 멈춰(interrupted/suspended) 시계가 흐르지 않으면 '재생 중'으로 치지 않습니다 → 워치독이 풀 수 있음
      if (sess.ctx.state && sess.ctx.state !== 'running') return false;
      if (sess.sources && sess.sources.length) return true;
      return !!sess.jb && (sess.jb.nextTime() - sess.ctx.currentTime) > 0.02;
    }

    function liveMode() {
      return !liveFailed && b.getProvider() === 'gemini' && !!b.providerKey() && !!root.WebSocket &&
        !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && b.getStore('s365_live', '1') === '1';
    }

    /* ---------- 모델 고르기 ---------- */
    function pickLiveModel(key) {
      var saved = b.getStore(MODEL_KEY, '');
      if (/transcribe|image|tts|translate|thinking|gemini-4-live|gemini-3\.8-live/i.test(saved)) saved = '';
      var savedAt = Number(b.getStore(MODEL_TIME_KEY, '0')) || 0;
      var fresh = saved && (now() - savedAt) < MODEL_TTL_MS;
      if (fresh) {
        var fast = [saved];
        LIVE_FALLBACK.forEach(function (n) { if (fast.indexOf(n) === -1) fast.push(n); });
        b.log('실시간 모델(저장값 바로 사용): ' + saved);
        return Promise.resolve(fast);
      }
      return fetchLiveModels(key, saved);
    }

    function fetchLiveModels(key, saved) {
      var prev = saved != null ? saved : b.getStore(MODEL_KEY, '');
      return fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': key } })
        .then(function (res) { return res.json().then(function (j) { return { ok: res.ok, status: res.status, j: j || {} }; }); })
        .then(function (res) {
          var names = ((res.j && res.j.models) || []).filter(function (m) {
            return (m.supportedGenerationMethods || []).indexOf('bidiGenerateContent') !== -1;
          }).map(function (m) { return String(m.name).replace(/^models\//, ''); })
            .filter(function (n) { return !/transcribe|image|tts|translate|thinking|pro/i.test(n); });
          function sc(n) {
            if (/^gemini-2\.5-flash-native-audio/.test(n)) return 200;
            if (/^gemini-3\.1-flash-live/.test(n)) return 180;
            var v = parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0;
            return v * 10 + (/live/.test(n) ? 20 : 0) + (/native-audio/.test(n) ? 10 : 0) + (/flash/.test(n) ? 5 : 0);
          }
          names.sort(function (a, b2) { return sc(b2) - sc(a); });
          var list = [];
          if (prev && (!names.length || names.indexOf(prev) !== -1)) list.push(prev);
          LIVE_FALLBACK.forEach(function (n) { if ((!names.length || names.indexOf(n) !== -1) && list.indexOf(n) === -1) list.push(n); });
          names.concat(LIVE_FALLBACK).forEach(function (n) { if (list.indexOf(n) === -1) list.push(n); });
          b.log('실시간 모델 목록 갱신: ' + names.length + '개 (실시간 지원)');
          return list;
        })
        .catch(function () {
          var l = prev ? [prev] : [];
          LIVE_FALLBACK.forEach(function (n) { if (l.indexOf(n) === -1) l.push(n); });
          return l;
        });
    }

    /* ---------- 오디오 변환 ---------- */
    function b64FromBytes(bytes) {
      var bin = '', CH = 0x8000;
      for (var c = 0; c < bytes.length; c += CH) bin += String.fromCharCode.apply(null, bytes.subarray(c, c + CH));
      return _btoa(bin);
    }
    function _btoa(bin) {
      if (typeof root.btoa === 'function') return root.btoa(bin);
      return Buffer.from(bin, 'binary').toString('base64');
    }
    function _atob(txt) {
      if (typeof root.atob === 'function') return root.atob(txt);
      return Buffer.from(txt, 'base64').toString('binary');
    }
    function floatTo16kPcmB64(f32, inRate) {
      var ratio = inRate / 16000, outLen = Math.floor(f32.length / ratio), pcm = new Int16Array(outLen);
      for (var j = 0; j < outLen; j++) {
        var st = Math.floor(j * ratio), en = Math.min(f32.length, Math.floor((j + 1) * ratio)), acc = 0, n = 0;
        for (var k = st; k < en; k++) { acc += f32[k]; n++; }
        var v = Math.max(-1, Math.min(1, n ? acc / n : 0));
        pcm[j] = v < 0 ? v * 0x8000 : v * 0x7FFF;
      }
      return b64FromBytes(new Uint8Array(pcm.buffer));
    }

    /* ---------- 진단 ---------- */
    function diagEntry(code, reason) {
      if (!s) return null;
      var st = s.jb ? s.jb.stats() : {};
      return {
        at: new Date().toISOString(), mode: b.mode ? b.mode() : '', lang: b.lang(),
        model: s.model || (s.models && s.models[s.modelIdx]) || '', path: fsm.path() || 'live',
        exitCode: code != null ? code : '', reason: reason ? String(reason).slice(0, 120) : '',
        fallback: !!s.fallback, reconnects: s.retries || 0,
        buffer: { target: st.target, peak: st.peak, underruns: st.underruns },
      };
    }
    function recordDiag(code, reason) {
      var entry = diagEntry(code, reason);
      if (entry && b.recordDiag) { try { b.recordDiag(entry); } catch (e) {} }
    }

    /* ---------- 시작 ---------- */
    function start() {
      if (s) return;
      var key = b.providerKey();
      var ctx = b.getACtx();   // 버튼을 누른 순간 → 아이폰에서 소리 재생 허용
      if (!ctx) { liveFailed = true; if (b.onGiveUp) b.onGiveUp({ reason: 'no-audio-context', immediate: true }); return; }
      if (!fsm.send('start')) return;
      b.setCalling(true);
      b.syncCallButtons();
      b.startTimer();
      s = {
        ws: null, ctx: ctx, capCtx: null, stream: null, src: null, node: null, ready: false, muted: false,
        jb: CC.createJitterBuffer(), sources: [], coachIdx: -1, userIdx: -1, userText: '', handle: '',
        models: [], modelIdx: 0, model: '', refreshed: false, closedByUs: false, gotAnything: false,
        retries: 0, connectT: 0, started: false, noVadCfg: false, fallback: false, diagDone: false,
      };
      b.setPhase('think');
      b.setBigLabel('연결 중…');
      b.setStatusLine('실시간 통화 연결 중…');
      b.log('실시간 연결 시작 [' + fsm.state() + ']');
      gate.release();
      bindInterrupts();
      if (!watchdogTimer) watchdogTimer = setInterval(function () {
        if (gate.watchdog(now(), s ? isPlaying(s) : false)) b.log('실시간: 마이크 게이트 워치독이 자동으로 열었어요');
      }, 2000);

      // 아이폰: 소리 모드가 '재생 전용'이면 마이크가 InvalidStateError 로 거부됨 → 통화(재생+녹음) 모드로
      b.setAudioSession('play-and-record');
      var constraints = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } };
      var cur = s;

      function gotStream(stream) {
        if (s !== cur) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        cur.stream = stream;
        b.log('실시간: 마이크 켜짐 [' + fsm.state() + ']');
        if (fsm.state() === 'requesting-mic') fsm.send('mic-ok');
        pickLiveModel(key).then(function (models) {
          if (s !== cur) return;
          cur.models = models;
          try { liveConnect(cur); } catch (e) { giveUp(cur, '연결 오류 (' + (e && e.name) + ')'); }
        });
      }
      function micFail(err, retried) {
        b.log('실시간: 마이크 오류 ' + (err && err.name) + (err && err.message ? ' ' + String(err.message).slice(0, 60) : ''));
        if (!retried && err && err.name === 'InvalidStateError') {
          b.setAudioSession('auto');
          setTimeout(function () {
            b.setAudioSession('play-and-record');
            navigator.mediaDevices.getUserMedia(constraints).then(gotStream, function (e2) { micFail(e2, true); });
          }, 300);
          return;
        }
        // 마이크를 못 켜도 통화는 끄지 않고 기존 경로로 자동 전환합니다
        giveUp(cur, (err && err.name === 'NotAllowedError') ? '마이크 권한이 필요해요 (아이폰 설정 → 크롬 → 마이크 켜기)' : '마이크를 켤 수 없어요 (' + (err && err.name) + ')');
      }
      navigator.mediaDevices.getUserMedia(constraints).then(gotStream, function (e) { micFail(e, false); });
    }

    /* ---------- WebSocket 연결 ---------- */
    function liveConnect(sess) {
      var model = sess.models[sess.modelIdx];
      if (!model) {
        if (!sess.refreshed) {
          sess.refreshed = true;
          b.log('실시간: 모델 목록을 새로 받아 다시 시도합니다');
          fetchLiveModels(b.providerKey()).then(function (list) {
            if (s !== sess) return;
            sess.models = list; sess.modelIdx = 0;
            liveConnect(sess);
          });
          return;
        }
        giveUp(sess, '이 키로 쓸 수 있는 실시간 모델이 없어요');
        return;
      }
      // 재연결 시 재생 상태 초기화 (v14: nextTime·sources 를 안 비워 마이크 게이트가 엉켰음)
      sess.ready = false; sess.gotAnything = false; sess.connectT = now(); sess.model = model;
      sess.jb.reset(); sess.sources = []; gate.release();
      b.log('실시간 모델: ' + model);
      var ws;
      try {
        ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(b.providerKey()));
      } catch (e) { giveUp(sess, '실시간 연결을 만들 수 없어요'); return; }
      sess.ws = ws;
      ws.onopen = function () {
        if (s !== sess || sess.ws !== ws) return;
        var setup = {
          model: 'models/' + model,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          },
          systemInstruction: { parts: [{ text: b.systemPrompt() }] },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          contextWindowCompression: { slidingWindow: {} },
          sessionResumption: sess.handle ? { handle: sess.handle } : {},
        };
        if (!sess.noVadCfg) {
          setup.realtimeInputConfig = {
            automaticActivityDetection: { disabled: false, prefixPaddingMs: 120, silenceDurationMs: 450 },
          };
        }
        ws.send(JSON.stringify({ setup: setup }));
      };
      ws.onmessage = function (ev) {
        if (s !== sess || sess.ws !== ws) return;
        var d = ev.data;
        if (typeof d === 'string') liveOnMessage(sess, d);
        else if (d && d.text) d.text().then(function (t) { if (s === sess) liveOnMessage(sess, t); });
        else if (d instanceof ArrayBuffer) liveOnMessage(sess, new TextDecoder().decode(d));
      };
      ws.onerror = function () { b.log('실시간: 연결 오류'); };
      ws.onclose = function (ev) {
        if (sess.ws !== ws) return;
        b.log('실시간 연결 종료 ' + ev.code + (ev.reason ? ' ' + String(ev.reason).slice(0, 80) : ''));
        if (s !== sess || sess.closedByUs) return;
        var reason = String(ev.reason || '');
        if (!sess.ready || !sess.gotAnything) {
          // 설정 단계나 첫 응답 전 끊김: VAD 설정이 거부(1007)됐으면 빼고 재시도, 모델 문제면 다음 모델로
          if (/API key|permission|unauth|invalid.*key/i.test(reason)) { giveUp(sess, 'API 키 인증 실패 · ' + reason, ev.code); return; }
          if (!sess.ready && !sess.noVadCfg && (ev.code === 1007 || /realtimeInputConfig|automaticActivityDetection|silenceDuration/i.test(reason))) {
            sess.noVadCfg = true; liveConnect(sess); return;
          }
          sess.handle = '';
          if (b.getStore(MODEL_KEY, '') === sess.models[sess.modelIdx]) { b.setStore(MODEL_KEY, ''); b.setStore(MODEL_TIME_KEY, '0'); }
          if (sess.modelIdx < sess.models.length - 1 && sess.modelIdx < 6) { sess.modelIdx++; liveConnect(sess); return; }
          if (!sess.refreshed) {
            sess.refreshed = true;
            b.log('실시간: 모델 목록을 새로 받아 다시 시도합니다');
            fetchLiveModels(b.providerKey()).then(function (list) {
              if (s !== sess) return;
              sess.models = list; sess.modelIdx = 0;
              liveConnect(sess);
            });
            return;
          }
          giveUp(sess, '실시간 연결 실패' + (reason ? ' · ' + reason : ''), ev.code);
          return;
        }
        // 통화 중 끊김: 이어서 다시 연결 (최대 5번), 넘으면 기존 경로로 자동 전환
        if (sess.retries < MAX_RECONNECT) {
          sess.retries++;
          if (fsm.state() === 'live') fsm.send('reconnect');
          b.setStatusLine('연결이 끊겨 다시 연결하는 중… (' + sess.retries + '/' + MAX_RECONNECT + ')');
          setTimeout(function () { if (s === sess) liveConnect(sess); }, 600);
        } else {
          giveUp(sess, '실시간 연결이 ' + (MAX_RECONNECT + 1) + '번 끊겼어요 · ' + (reason || ev.code), ev.code);
        }
      };
    }

    function liveOnMessage(sess, text) {
      var m;
      try { m = JSON.parse(text); } catch (e) { return; }
      if (m.setupComplete) {
        sess.ready = true;
        if (fsm.state() === 'connecting') fsm.send('connected');
        else if (fsm.state() === 'reconnecting') fsm.send('reconnected');
        sess.retries = 0;
        b.setStore(MODEL_KEY, sess.models[sess.modelIdx]);
        b.setStore(MODEL_TIME_KEY, String(now()));
        b.log('실시간 준비 완료 [' + fsm.state() + ']');
        startLiveMic(sess);
        if (!sess.started) {
          sess.started = true;
          if (b.onReady) { try { b.onReady(); } catch (e) {} }
          // 코치가 먼저 인사하도록 신호
          try { sess.ws.send(JSON.stringify({ realtimeInput: { text: '(전화가 연결되었습니다. 먼저 인사하고 질문해 주세요.)' } })); } catch (e) {}
        }
        liveSetListen(sess);
        return;
      }
      if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.newHandle) sess.handle = m.sessionResumptionUpdate.newHandle;
      if (m.goAway) { b.log('실시간: 곧 재연결'); }
      var sc = m.serverContent;
      if (!sc) return;
      sess.gotAnything = true;
      var list = b.getChats();
      if (sc.inputTranscription && sc.inputTranscription.text) {
        sess.userText += sc.inputTranscription.text;
        var ut = sess.userText.trim();
        if (sess.userIdx >= 0 && list[sess.userIdx]) { list[sess.userIdx].target = ut; b.queueRender(); }
        else b.showLive(ut);
      }
      if (sc.interrupted) { onInterrupted(sess); }
      if (sc.modelTurn && sc.modelTurn.parts) {
        sc.modelTurn.parts.forEach(function (p) {
          if (p.inlineData && /audio/.test(p.inlineData.mimeType || '') && p.inlineData.data) {
            ensureCoachMsg(sess);
            livePlay(sess, p.inlineData.data, p.inlineData.mimeType);
          }
        });
      }
      if (sc.outputTranscription && sc.outputTranscription.text) {
        ensureCoachMsg(sess);
        var cm = list[sess.coachIdx];
        if (cm) { cm.target = (cm.target + sc.outputTranscription.text).replace(/^\s+/, ''); b.queueTailRender(); }
        try { b.maybeEarlyTip(sess.coachIdx, sess.userIdx); } catch (e) {}
      }
      if (sc.turnComplete || sc.generationComplete) {
        if (sc.turnComplete) liveTurnDone(sess);
      }
    }

    // 끊김(interrupted: 사용자가 끼어들거나 에코 때문에 코치 발화가 잘림) 시 재생만 멈추면
    // coachIdx·userIdx 가 남아 다음 턴이 이전 말풍선에 붙고 '코치가 말하는 중' 상태에 갇힙니다.
    // 말풍선을 정리하고 듣기 상태로 돌려놓습니다.
    function onInterrupted(sess) {
      stopPlayback(sess);
      var ci = sess.coachIdx, ui = sess.userIdx;
      if (ci >= 0) {
        var list = b.getChats();
        var learner = ui >= 0 && list[ui] ? list[ui].target : '';
        try { b.maybeEarlyTip(ci, ui, true); } catch (e) {}
        try { b.enrichLive(ci, ui, learner); } catch (e) {}
      }
      sess.coachIdx = -1; sess.userIdx = -1; sess.userText = '';
      b.queueRender();
      setTimeout(function () { if (s === sess && sess.coachIdx < 0) liveSetListen(sess); }, 60);
    }

    // 코치가 말하기 시작하면: 지금까지 받아쓴 내 말을 말풍선으로 확정
    function ensureCoachMsg(sess) {
      if (sess.coachIdx >= 0) return;
      var list = b.getChats();
      var ut = sess.userText.trim();
      b.showLive('');
      if (ut) {
        list.push({ sender: 'user', target: ut });
        sess.userIdx = list.length - 1;
        b.bumpStat('turns', 1);
        b.addTurn();
        b.noteExamAnswer(ut);
      }
      list.push({ sender: 'coach', target: '', reading: '', kor: '', ko: '', pcm: [] });
      sess.coachIdx = list.length - 1;
      b.setSpeakingIdx(sess.coachIdx);
      b.setPhase('coach');
      b.setStatusLine('코치가 말하는 중 · 말풍선을 누르면 다시 들어요');
      b.queueRender();
    }

    function liveTurnDone(sess) {
      var ci = sess.coachIdx, ui = sess.userIdx;
      var list = b.getChats();
      var learner = ui >= 0 && list[ui] ? list[ui].target : '';
      sess.coachIdx = -1; sess.userIdx = -1; sess.userText = '';
      b.queueRender();
      if (ci >= 0) {
        try { b.maybeEarlyTip(ci, ui, true); } catch (e) {}
        try { b.enrichLive(ci, ui, learner); } catch (e) {}
      }
      // 코치 음성이 다 끝나면 듣기 상태로
      var wait = Math.max(0, (sess.jb.nextTime() - sess.ctx.currentTime) * 1000) + 50;
      setTimeout(function () { if (s === sess && sess.coachIdx < 0) liveSetListen(sess); }, wait);
    }

    function liveSetListen(sess) {
      if (s !== sess || !b.isCalling()) return;
      b.clearSpeaking();
      b.setPhase('listen');
      b.renderDock();
      b.setStatusLine(sess.muted ? '음소거 중 · 왼쪽 버튼을 누르면 다시 들어요' : '편하게 말하세요 · 말하는 동안 글자가 바로 나와요');
    }

    /* ---------- 마이크 → WebSocket ---------- */
    function startLiveMic(sess) {
      if (sess.node || !sess.stream) return;
      var ctx = sess.ctx;
      // 아이폰: 마이크가 켜진 뒤 만든 오디오 장치로 받아야 소리가 뭉개지지 않음
      if (b.isIOS()) {
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          sess.capCtx = new AC();
          try { sess.capCtx.resume(); } catch (e) {}
          ctx = sess.capCtx;
        } catch (e) { ctx = sess.ctx; }
      }
      function wire(c) {
        sess.src = c.createMediaStreamSource(sess.stream);
        sess.node = (c.createScriptProcessor || c.createJavaScriptNode).call(c, 2048, 1, 1);
        sess.gotAudio = false;
        sess.node.onaudioprocess = function (e) {
          sess.gotAudio = true;
          if (s !== sess || !sess.ready || sess.muted || !sess.ws || sess.ws.readyState !== 1) return;
          // 코치 목소리가 나오는 동안은 마이크를 보내지 않음 (스피커 소리가 다시 들어가는 것 방지)
          // v15.0.1: 재생 중(playing)에는 3초가 지나도 열지 않습니다. v15.0.0 은 3초마다 게이트를 강제로 열어
          // 스피커 소리가 마이크로 새어 Gemini 가 코치 말을 스스로 끊었습니다(v14.0.2 퇴행).
          var playing = isPlaying(sess);
          if (!gate.isOpen(now(), playing)) {
            // 재생이 길게 이어지는 동안 다음 조각 끝까지 gateUntil 연장
            var remain = (sess.jb.nextTime() - sess.ctx.currentTime) * 1000;
            if (remain > 0) gate.hold(remain, now());
            return;
          }
          var d = e.inputBuffer.getChannelData(0);
          var sum = 0;
          for (var i = 0; i < d.length; i += 8) sum += d[i] * d[i];
          if (Math.sqrt(sum / (d.length / 8)) > 0.02) b.wavesLoud();
          try {
            sess.ws.send(JSON.stringify({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: floatTo16kPcmB64(d, c.sampleRate) } } }));
          } catch (er) {}
        };
        sess.src.connect(sess.node);
        sess.node.connect(c.destination);
      }
      wire(ctx);
      // 1.5초 안에 마이크 데이터가 안 오면 다른 오디오 장치로 다시 연결
      setTimeout(function () {
        if (s !== sess || sess.gotAudio || ctx === sess.ctx) return;
        b.log('실시간: 마이크 장치 전환');
        try { sess.node.disconnect(); sess.src.disconnect(); } catch (e) {}
        sess.node = null;
        wire(sess.ctx);
      }, 1500);
    }

    /* ---------- 재생: 적응형 지터 버퍼 ---------- */
    function livePlay(sess, b64, mime) {
      var rate = parseInt(((mime || '').match(/rate=(\d+)/) || [0, 24000])[1], 10) || 24000;
      var bin = _atob(b64), n = bin.length >> 1, f = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
        if (v >= 0x8000) v -= 0x10000;
        f[i] = v / 0x8000;
      }
      var list = b.getChats();
      var cm = list[sess.coachIdx];
      if (cm && cm.pcm) { cm.pcm.push(f); cm.rate = rate; }
      playPcm(sess.ctx, f, rate, sess);
    }

    function playPcm(ctx, f, rate, sess) {
      try {
        if (ctx.state !== 'running' && ctx.resume) {
          var rs = ctx.resume();
          if (rs && rs.catch) rs.catch(function () {});
        }
      } catch (e) {}
      var buf = ctx.createBuffer(1, f.length, rate);
      if (buf.copyToChannel) buf.copyToChannel(f, 0); else buf.getChannelData(0).set(f);
      var node = ctx.createBufferSource();
      node.buffer = buf;
      node.connect(ctx.destination);
      var holder = sess || s || { jb: CC.createJitterBuffer(), sources: [] };
      var res = holder.jb.schedule(ctx.currentTime, buf.duration);
      node.start(res.at);
      // 재생이 끝나는 시각까지 마이크를 잠급니다 (gateUntil)
      var remainMs = Math.max(0, (res.at + buf.duration - ctx.currentTime) * 1000);
      gate.hold(remainMs, now());
      if (holder.sources) {
        holder.sources.push(node);
        node.onended = function () { var k = holder.sources.indexOf(node); if (k >= 0) holder.sources.splice(k, 1); };
      }
      return res;
    }

    function stopPlayback(sess) {
      sess = sess || s;
      if (!sess) return;
      (sess.sources || []).forEach(function (n) { try { n.stop(); } catch (e) {} });
      sess.sources = [];
      if (sess.jb) sess.jb.reset();
      gate.release();
    }

    // 코치 말풍선 다시 듣기: 녹음된 코치 목소리를 그대로 재생
    function replay(m) {
      var ctx = b.getACtx();
      if (!ctx || !m || !m.pcm || !m.pcm.length) return false;
      var holder = s || { jb: CC.createJitterBuffer(), sources: [] };
      if (s) stopPlayback(s);
      else { holder.jb = CC.createJitterBuffer(); holder.sources = []; }
      m.pcm.forEach(function (f) { playPcm(ctx, f, m.rate || 24000, holder); });
      return true;
    }

    /* ---------- 오디오 세션 인터럽트 ---------- */
    function bindInterrupts() {
      if (hiddenBound) return;
      hiddenBound = true;
      document.addEventListener('visibilitychange', function () {
        if (!s) return;
        if (document.hidden) {
          b.log('실시간: 화면이 가려져 재생 상태를 초기화');
          stopPlayback(s);
        }
      });
    }
    function attachCtxInterrupt(ctx, sess) {
      if (!ctx || ctx.__s365Bound) return;
      ctx.__s365Bound = true;
      ctx.onstatechange = function () {
        if (ctx.state === 'interrupted' || ctx.state === 'suspended') {
          if (s === sess) { stopPlayback(sess); b.log('실시간: 오디오 세션 인터럽트 → 재생 상태 초기화'); }
        }
      };
    }
    // 세션이 생기면 ctx 인터럽트를 붙입니다
    var _origStart = start;
    function startWithInterrupt() {
      _origStart();
      if (s && s.ctx) attachCtxInterrupt(s.ctx, s);
    }

    /* ---------- 실시간 포기 → 기존 경로로 자동 전환 ---------- */
    function giveUp(sess, msg, code) {
      if (sess && sess.fallback) return;
      b.log('실시간 포기: ' + msg);
      if (sess) { sess.fallback = true; recordDiag(code != null ? code : 'fallback', msg); }
      closeSession(sess);
      liveFailed = true;
      fsm.send('fallback');
      if (b.onGiveUp) b.onGiveUp({ reason: msg, exitCode: code != null ? code : '', diag: diagEntry(code, msg) });
    }

    function closeSession(sess) {
      sess = sess || s;
      if (!sess) return;
      sess.closedByUs = true;
      try { if (sess.ws) sess.ws.close(); } catch (e) {}
      try { if (sess.node) { sess.node.onaudioprocess = null; sess.node.disconnect(); } } catch (e) {}
      try { if (sess.src) sess.src.disconnect(); } catch (e) {}
      if (sess.stream) sess.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      try { if (sess.capCtx) sess.capCtx.close(); } catch (e) {}
      if (sess.sources) sess.sources.forEach(function (n) { try { n.stop(); } catch (e) {} });
      sess.sources = [];
      gate.release();
      b.setAudioSession('auto');
      b.showLive('');
      if (s === sess) s = null;
    }

    /** 통화 종료(사용자가 끊기 등) */
    function stop(code) {
      if (s) {
        if (!s.diagDone) { s.diagDone = true; recordDiag(code != null ? code : 'hangup', ''); }
        closeSession(s);
      }
      if (fsm.state() !== 'idle' && fsm.state() !== 'closed') fsm.send('close');
      if (fsm.state() === 'closed') fsm.reset();
    }

    function toggleMute() {
      if (!s) return;
      s.muted = !s.muted;
      if (s.muted) {
        try { s.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } catch (e) {}
      }
      liveSetListen(s);
    }

    function sendText(text) {
      if (!s || !s.ready) return false;
      var list = b.getChats();
      list.push({ sender: 'user', target: text });
      b.bumpStat('turns', 1);
      b.addTurn();
      b.renderChat();
      b.noteExamAnswer(text);
      try { s.ws.send(JSON.stringify({ realtimeInput: { text: text } })); } catch (e) { return false; }
      return true;
    }

    function notifyInterrupt() {
      if (!s) return;
      stopPlayback(s);
      b.log('실시간: 오디오 인터럽트 → 재생 상태 초기화');
    }

    return {
      liveMode: liveMode,
      start: startWithInterrupt,
      stop: stop,
      toggleMute: toggleMute,
      sendText: sendText,
      replay: replay,
      stopPlayback: function () { stopPlayback(s); },
      setListen: function () { liveSetListen(s); },
      notifyInterrupt: notifyInterrupt,
      resetFail: function () { liveFailed = false; },
      failed: function () { return liveFailed; },
      isActive: function () { return !!s; },
      session: function () { return s; },
      state: function () { return fsm.state(); },
      path: function () { return fsm.path(); },
      history: function () { return fsm.history(); },
      gateStats: function () { return gate.stats(); },
      bufferStats: function () { return s && s.jb ? s.jb.stats() : null; },
      fetchLiveModels: fetchLiveModels,
    };
  }

  root.S365Live = { create: create, LIVE_FALLBACK: LIVE_FALLBACK };
})(typeof window !== 'undefined' ? window : globalThis);
