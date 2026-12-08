// Offline render: the same soundbath engine and the same plan of the day, written to a WAV
// faster than real time. Runs inside render.html, a hidden same-origin frame, because the
// engine calls the global setTimeout and creates its own AudioContext. In this frame both
// are replaced: the context is an OfflineAudioContext, and timers run on the render clock.
//
// A 4-hour stereo render will not fit in one OfflineAudioContext (it would need ~5.5 GB), so
// the file is made of 10-minute segments. Each segment starts 20 s early so the engine's
// fade-in is thrown away, and runs 20 s long so it overlaps the next. The overlaps are joined
// with an equal-power crossfade. Output streams to disk as it goes.
import { createSoundBath } from "./engine/soundbath.js";
import { settingsAt, applySettings } from "./schedule.js";

const SR = 48000, SEG = 600, PRE = 20, XF = 20, STEP = 0.5;
const FADE_IN = 8, FADE_OUT = 30;

// ---- virtual timers on the render clock
let vnow = 0, nextId = 1;
const timers = new Map();
window.setTimeout = (fn, ms = 0) => { const id = nextId++; timers.set(id, { at: vnow + (+ms || 0), fn }); return id; };
window.clearTimeout = (id) => { timers.delete(id); };
function fireDue() {
  for (;;) {
    let best = null;
    for (const [id, t] of timers) if (t.at <= vnow && (!best || t.at < best[1].at)) best = [id, t];
    if (!best) return;
    timers.delete(best[0]);
    try { best[1].fn(); } catch (e) { console.error(e); }
  }
}

// ---- BS.1770 loudness (K-weighted, gated) at 48 kHz
class Meter {
  constructor() {
    this.s1 = [[0, 0], [0, 0]]; this.s2 = [[0, 0], [0, 0]];
    this.sub = 0; this.subN = 0; this.subs = []; this.blocks = [];
  }
  push(L, R) {
    const n = L.length, subLen = SR / 10;
    for (let i = 0; i < n; i++) {
      let e = 0;
      for (let c = 0; c < 2; c++) {
        const x = c ? R[i] : L[i];
        // stage 1: high shelf
        let s = this.s1[c], y = 1.53512485958697 * x + s[0];
        s[0] = -2.69169618940638 * x + 1.69065929318241 * y + s[1];
        s[1] = 1.19839281085285 * x - 0.73248077421585 * y;
        // stage 2: RLB high-pass
        const x2 = y; s = this.s2[c]; y = x2 + s[0];
        s[0] = -2 * x2 + 1.99004745483398 * y + s[1];
        s[1] = x2 - 0.99007225036621 * y;
        e += y * y;
      }
      this.sub += e;
      if (++this.subN === subLen) {
        this.subs.push(this.sub / subLen); this.sub = 0; this.subN = 0;
        const k = this.subs.length;
        if (k >= 4) this.blocks.push((this.subs[k - 1] + this.subs[k - 2] + this.subs[k - 3] + this.subs[k - 4]) / 4);
      }
    }
  }
  lufs() {
    const lk = (z) => -0.691 + 10 * Math.log10(z);
    const abs = this.blocks.filter((z) => lk(z) > -70);
    if (!abs.length) return -Infinity;
    const rel = lk(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
    const g = abs.filter((z) => lk(z) > rel);
    return lk(g.reduce((a, b) => a + b, 0) / g.length);
  }
}

// ---- one segment through the engine
async function renderSegment(k, seconds, job, signal) {
  const len = Math.round((PRE + seconds) * SR);
  const ctx = new OfflineAudioContext(2, len, SR);
  const realResume = ctx.resume.bind(ctx);
  let started = false;
  ctx.resume = () => (started ? realResume() : Promise.resolve());   // the engine awaits resume() before rendering
  window.AudioContext = function () { return ctx; };
  window.webkitAudioContext = undefined;
  timers.clear(); vnow = 0;

  const sound = createSoundBath();
  const last = {};
  const wallAt = (tau) => job.startMs + (k * SEG + tau - PRE) * 1000;
  sound.setFrequency(128, { instant: true });
  sound.setVolume(1);                          // level is set afterwards, by loudness
  applySettings(sound, settingsAt(wallAt(0), job.play), last);
  await sound.start();

  const step = (t) => {
    ctx.suspend(t).then(() => {
      if (signal.aborted) { realResume(); return; }
      vnow = t * 1000;
      fireDue();
      applySettings(sound, settingsAt(wallAt(t), job.play), last);
      if (t + STEP < len / SR) step(t + STEP);
      realResume();
    });
  };
  step(STEP);
  started = true;
  const buf = await ctx.startRendering();
  if (signal.aborted) throw new DOMException("Render stopped", "AbortError");
  const off = PRE * SR;
  return [buf.getChannelData(0).subarray(off), buf.getChannelData(1).subarray(off)];
}

// ---- 24-bit WAV
function wavHeader(frames) {
  const data = frames * 2 * 3, h = new DataView(new ArrayBuffer(44));
  const s = (o, t) => { for (let i = 0; i < 4; i++) h.setUint8(o + i, t.charCodeAt(i)); };
  s(0, "RIFF"); h.setUint32(4, 36 + data, true); s(8, "WAVE");
  s(12, "fmt "); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true);
  h.setUint32(24, SR, true); h.setUint32(28, SR * 6, true); h.setUint16(32, 6, true); h.setUint16(34, 24, true);
  s(36, "data"); h.setUint32(40, data, true);
  return new Uint8Array(h.buffer);
}
function pcm24(L, R, gain, stats) {
  const out = new Uint8Array(L.length * 6);
  for (let i = 0, o = 0; i < L.length; i++) {
    for (const ch of [L, R]) {
      let x = ch[i] * gain;
      const a = Math.abs(x); if (a > stats.peak) stats.peak = a;
      if (x > 0.999) { x = 0.999; stats.clipped++; } else if (x < -0.999) { x = -0.999; stats.clipped++; }
      const v = Math.round(x * 8388607);
      out[o++] = v & 255; out[o++] = (v >> 8) & 255; out[o++] = (v >> 16) & 255;
    }
  }
  return out;
}

// job: { minutes, lufs, startMs, play }; write(Uint8Array) is awaited for each chunk.
// onProgress(fraction). Returns { lufs, peakDb, clipped, gainDb }.
// One render at a time: segments share this frame's clock and timers.
let busy = false;
window.renderJob = async function renderJob(job, write, onProgress, signal) {
  if (busy) throw new Error("A render is already running");
  busy = true;
  try { return await renderAll(job, write, onProgress, signal); } finally { busy = false; }
};
async function renderAll(job, write, onProgress, signal) {
  const total = Math.round(job.minutes * 60), frames = total * SR;
  const segs = Math.ceil(total / SEG);
  const stats = { peak: 0, clipped: 0 }, meter = new Meter();
  let gain = 1, tail = null, done = 0;
  await write(wavHeader(frames));
  for (let k = 0; k < segs; k++) {
    if (signal.aborted) throw new DOMException("Render stopped", "AbortError");
    const bodyS = Math.min(SEG, total - k * SEG), last = k === segs - 1;
    let [L, R] = await renderSegment(k, bodyS + (last ? 0 : XF), job, signal);
    if (k === 0) {
      // set the level once, from the first ten minutes, and keep the peak under -1 dBFS
      const m = new Meter(); m.push(L.subarray(0, bodyS * SR), R.subarray(0, bodyS * SR));
      let p = 0; for (let i = 0; i < bodyS * SR; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i]));
      gain = Math.pow(10, (job.lufs - m.lufs()) / 20);
      const ceiling = Math.pow(10, -1 / 20);
      if (p * gain > ceiling) gain = ceiling / p;
    }
    L = Float32Array.from(L.subarray(0, bodyS * SR + (last ? 0 : XF * SR)));
    R = Float32Array.from(R.subarray(0, bodyS * SR + (last ? 0 : XF * SR)));
    if (tail) {
      const n = XF * SR;
      for (let i = 0; i < n; i++) {
        const t = i / n, a = Math.cos(t * Math.PI / 2), b = Math.sin(t * Math.PI / 2);
        L[i] = tail[0][i] * a + L[i] * b; R[i] = tail[1][i] * a + R[i] * b;
      }
    }
    tail = last ? null : [L.slice(bodyS * SR), R.slice(bodyS * SR)];
    L = L.subarray(0, bodyS * SR); R = R.subarray(0, bodyS * SR);
    // the file's own edges: a gentle fade in at the start, a long fade out at the end
    const base = k * SEG * SR;
    for (let i = 0; i < L.length; i++) {
      const f = base + i, fromEnd = frames - f;
      let g = 1;
      if (f < FADE_IN * SR) g = Math.sin((f / (FADE_IN * SR)) * Math.PI / 2) ** 2;
      if (fromEnd < FADE_OUT * SR) g *= Math.sin((fromEnd / (FADE_OUT * SR)) * Math.PI / 2) ** 2;
      if (g !== 1) { L[i] *= g; R[i] *= g; }
    }
    const scaled = [L.map((v) => v * gain), R.map((v) => v * gain)];
    meter.push(scaled[0], scaled[1]);
    const CH = SR * 30;                    // write in 30 s chunks
    for (let i = 0; i < L.length; i += CH) {
      await write(pcm24(L.subarray(i, i + CH), R.subarray(i, i + CH), gain, stats));
    }
    done += bodyS;
    onProgress(done / total);
  }
  return { lufs: meter.lufs(), peakDb: 20 * Math.log10(stats.peak || 1e-9), clipped: stats.clipped, gainDb: 20 * Math.log10(gain) };
}
