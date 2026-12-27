// engine.js — 오디오 엔진 (AudioContext 1개 · 마이크 스트림 1개 · rAF 없음)
// Web Audio 피아노 합성, 메트로놈, AudioWorklet + YIN 음정 인식

let ctx = null;
let master = null;
let micStream = null;
let micSource = null;
let workletNode = null;
let micSink = null;
let workletReady = false;
let micOn = false;
let onPitchCb = null;
let micState = { on: false, err: '' };

const WORKLET_CODE = `
class YinProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.size = (options && options.processorOptions && options.processorOptions.size) || 2048;
    this.buf = new Float32Array(this.size);
    this.i = 0;
  }
  process(inputs) {
    const inp = inputs[0];
    if (!inp || !inp.length) return true;
    const ch = inp[0];
    for (let k = 0; k < ch.length; k++) {
      this.buf[this.i++] = ch[k];
      if (this.i >= this.size) {
        this.port.postMessage(this.buf.slice(0));
        this.i = 0;
      }
    }
    return true;
  }
}
registerProcessor('yin-processor', YinProcessor);
`;

export function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);
  }
  return ctx;
}
export function ctxTime() { return ctx ? ctx.currentTime : 0; }
export function isCtxRunning() { return !!ctx && ctx.state === 'running'; }
export async function resumeCtx() {
  const c = getCtx();
  if (c.state !== 'running') { try { await c.resume(); } catch (e) {} }
  return c.state;
}
export async function suspendCtx() {
  if (ctx && ctx.state === 'running') { try { await ctx.suspend(); } catch (e) {} }
}

// ---- 피아노 소리 (합성) ----
export function playNote(midi, durSec = 0.6, when = 0, vel = 0.75, timbre = null) {
  const c = getCtx();
  const t0 = (when || c.currentTime) + 0.001;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const g = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = Math.min(9000, 1800 + f * 3.2);
  lp.Q.value = 0.5;
  g.connect(lp); lp.connect(master);
  const parts = [
    { mult: 1, type: 'triangle', gain: 0.62 },
    { mult: 2, type: 'sine', gain: 0.26 },
    { mult: 3, type: 'sine', gain: 0.10 },
    { mult: 4.02, type: 'sine', gain: 0.05 },
  ];
  const dur = Math.max(0.25, Math.min(durSec, 4));
  const peak = 0.5 * vel;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(peak * 0.55, t0 + 0.09);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.55);
  const oscs = [];
  for (const p of parts) {
    const o = c.createOscillator();
    o.type = p.type; o.frequency.value = f * p.mult;
    const og = c.createGain(); og.gain.value = p.gain;
    o.connect(og); og.connect(g);
    o.start(t0); o.stop(t0 + dur + 0.6);
    oscs.push(o);
  }
  return { stop: () => { try { oscs.forEach(o => o.stop()); g.disconnect(); lp.disconnect(); } catch (e) {} } };
}

export function playClick(accent = false, when = 0) {
  const c = getCtx();
  const t0 = (when || c.currentTime) + 0.001;
  const o = c.createOscillator(); o.type = 'square';
  o.frequency.value = accent ? 1760 : 1320;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(accent ? 0.18 : 0.10, t0 + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.07);
}

// ---- YIN 기본주파수 추정 ----
export function yin(buf, sampleRate, threshold = 0.15, minF = 65, maxF = 2100) {
  const N = buf.length; // 2048
  let rms = 0; for (let i = 0; i < N; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / N);
  if (rms < 0.006) return { freq: 0, midi: 0, conf: 0, rms };
  const half = Math.floor(N / 2);
  const tauMax = Math.min(half, Math.floor(sampleRate / minF));
  const tauMin = Math.max(2, Math.floor(sampleRate / maxF));
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < half; i++) { const df = buf[i] - buf[i + tau]; s += df * df; }
    d[tau] = s;
  }
  // cumulative mean normalized difference
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1; let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cmnd[tau] = run > 0 ? d[tau] * tau / run : 1; }
  let tauEst = -1;
  for (let tau = tauMin; tau < tauMax; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 < tauMax && cmnd[tau + 1] < cmnd[tau]) tau++;
      tauEst = tau; break;
    }
  }
  if (tauEst < 0) {
    let best = tauMin, bestV = 1;
    for (let tau = tauMin; tau < tauMax; tau++) if (cmnd[tau] < bestV) { bestV = cmnd[tau]; best = tau; }
    if (bestV > 0.45) return { freq: 0, midi: 0, conf: 0, rms };
    tauEst = best;
  }
  // parabolic interpolation
  let x0 = tauEst;
  if (tauEst > 1 && tauEst < tauMax) {
    const s0 = cmnd[tauEst - 1], s1 = cmnd[tauEst], s2 = cmnd[tauEst + 1];
    const den = (2 * s1 - s2 - s0);
    if (Math.abs(den) > 1e-9) x0 = tauEst + (s2 - s0) / (2 * den);
  }
  const freq = sampleRate / x0;
  const conf = Math.max(0, 1 - cmnd[tauEst]);
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  return { freq, midi, conf, rms };
}

// ---- 마이크 (스트림 1개 재사용) ----
export function micStateGet() { return micState; }
export async function startMic(onPitch, sensitivity = 1) {
  const c = getCtx();
  onPitchCb = onPitch;
  if (micOn && workletNode) { micState.on = true; micState.err = ''; return true; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { micState = { on: false, err: '이 브라우저는 마이크를 지원하지 않아요' }; return false; }
  try {
    if (!micStream) {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
        video: false,
      });
    }
    await resumeCtx();
    if (!workletReady && c.audioWorklet) {
      const url = URL.createObjectURL(new Blob([WORKLET_CODE], { type: 'application/javascript' }));
      try { await c.audioWorklet.addModule(url); workletReady = true; } finally { URL.revokeObjectURL(url); }
    }
    if (!micSource) {
      micSource = c.createMediaStreamSource(micStream);
      if (workletReady) {
        workletNode = new AudioWorkletNode(c, 'yin-processor', { numberOfInputs: 1, numberOfOutputs: 1, processorOptions: { size: 2048 } });
        micSink = c.createGain(); micSink.gain.value = 0;
        micSource.connect(workletNode); workletNode.connect(micSink); micSink.connect(c.destination);
        workletNode.port.onmessage = (ev) => {
          if (!micOn) return;
          const buf = ev.data;
          const res = yin(buf, c.sampleRate, sensitivity >= 1 ? 0.15 : 0.22, 65, 2100);
          if (res.conf > 0.72 && res.midi >= 24 && res.midi <= 100) {
            if (onPitchCb) onPitchCb(res);
          }
        };
      }
    }
    micOn = true; micState = { on: true, err: '' };
    return true;
  } catch (e) {
    micOn = false;
    micState = { on: false, err: (e && e.name === 'NotAllowedError') ? '마이크 권한이 거부됐어요' : ('마이크를 켤 수 없어요: ' + (e && e.message || e)) };
    return false;
  }
}
export function pauseMic() { micOn = false; }
export function resumeMic() { if (micStream && workletNode) micOn = true; }
export function stopMic(keepStream = true) {
  // 화면을 나갈 때: 마이크를 완전히 끊는다 (스트림도 정지)
  micOn = false;
  if (workletNode) { try { workletNode.port.onmessage = null; workletNode.disconnect(); } catch (e) {} workletNode = null; }
  if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
  if (micSink) { try { micSink.disconnect(); } catch (e) {} micSink = null; }
  if (micStream && !keepStream) {
    try { micStream.getTracks().forEach(t => t.stop()); } catch (e) {}
    micStream = null;
  }
  micState = { on: false, err: '' };
  onPitchCb = null;
}
export function releaseAll() {
  stopMic(false);
  suspendCtx();
}
