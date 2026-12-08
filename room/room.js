// Superthoughts Room: sound and light for a space, all day, with no one touching it, or
// played by hand when someone wants to.
// Sound is the Superthoughts soundbath engine, untouched, held in the key of C (128 Hz) all day. Only the
// voicing, character and field move, so every change is a voice easing in or out, never a cut.
// The light is the Superthoughts horizon: dark room, one soft band, gold into teal, always dim.
import { createSoundBath } from "./engine/soundbath.js";
import { ROOMS, VOICINGS, CHARACTERS, FIELDS, DAY, LIGHT_KEYS, hourOf, partIndex, lerp, lightAt, roomAt,
  lightForVoicing, settingsAt, applySettings } from "./schedule.js";

// ---- options, from the link: ?at=19:30 previews a time, ?speed=60 runs the clock fast,
// ?screen=off for speaker-only rooms, ?vol=0.6 sets the level.
const q = new URLSearchParams(location.search);
const speed = Math.max(1, Number(q.get("speed")) || 1);
const screenOff = q.get("screen") === "off";
let clockBase = Date.now();
if (q.get("at")) {
  const [h, m] = q.get("at").split(":").map(Number), d = new Date();
  d.setHours(h || 0, m || 0, 0, 0); clockBase = d.getTime();
}
const realStart = Date.now();
const now = () => clockBase + (Date.now() - realStart) * speed;

// ---- what the player has chosen. Kept on the device, so a restart comes back the same.
const KEY = "st-room-play";
const play = Object.assign({ follow: true, voicing: "inc", mood: "sparse", ebb: true, field: "off", vol: 1 },
  (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } })());
if (q.has("vol")) play.vol = Number(q.get("vol"));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(play)); } catch (_) {} };

// ---- sound
const sound = createSoundBath();
const last = {};
let sleep = null;          // { start, end, vol0 } while a sleep timer runs
let asleep = false;        // the timer has run out and the room is quiet
function sync() {
  applySettings(sound, settingsAt(now(), play, !!sleep), last);
  renderPanel();
}

// ---- light (WebGL, one full-screen pass)
const cv = document.getElementById("light");
const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
const FS = `precision mediump float;
uniform vec2 res; uniform float t, breath, dim, hy, hw, desc;
uniform vec3 room, warm, core, cool;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec2 uv = gl_FragCoord.xy / res; float y = 1.0 - uv.y;
  // the horizon is never ruled straight: two slow swells run along it
  float und = 0.010*sin(uv.x*2.3 + t*0.019) + 0.006*sin(uv.x*5.1 - t*0.011);
  float h = hy + 0.012*sin(t*0.0021) + und;
  float d = (y - h) / hw;
  // a horizon, not a line: a thin bright seam, a wide glow of sky above it, a darker,
  // shorter reflection below
  float seam = exp(-d*d*2.2);
  float sky = exp(-max(h - y, 0.0) / (hw*5.5)) * step(y, h) * 0.55;
  float below = exp(-max(y - h, 0.0) / (hw*2.2)) * step(h, y) * 0.32;
  float band = seam*0.55 + sky + below;
  // warm on one side, cool on the other, the meeting point wandering over many minutes
  float s = clamp(uv.x + 0.18*sin(t*0.0037), 0.0, 1.0);
  vec3 edge = mix(warm, cool, smoothstep(0.0, 1.0, s));
  vec3 light = mix(edge, core, seam*0.7);
  // the glow is never even along its length: slow soft clouds of light drift through it
  float cloud = 0.78 + 0.22*sin(uv.x*3.1 + t*0.006 + sin(uv.x*1.7 - t*0.004)*1.4);
  float br = 0.93 + 0.07*breath;
  vec3 col = room + light*band*cloud*br;
  // golden light coming down through the room, slowly, then gone
  float dy = h + desc*(1.08 - h);
  float dd = (y - dy) / (hw*3.2);
  float fall = exp(-dd*dd) * smoothstep(0.0, 0.18, desc) * (1.0 - smoothstep(0.7, 1.0, desc));
  col += mix(warm, core, 0.35) * fall * 0.13 * br;
  vec2 v = uv - 0.5; col *= 1.0 - 0.45*dot(v, v)*1.6;
  col *= dim;
  col += (hash(gl_FragCoord.xy + fract(t*0.37)*91.0) - 0.5) * 0.014 * dim;
  gl_FragColor = vec4(col, 1.0);
}`;
const VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const U = {}; for (const n of ["res", "t", "breath", "dim", "hy", "hw", "desc", "room", "warm", "core", "cool"]) U[n] = gl.getUniformLocation(prog, n);

function resize() {
  const s = Math.min(window.devicePixelRatio || 1, 1.5) * 0.75;   // soft image, light GPU load
  cv.width = Math.round(innerWidth * s); cv.height = Math.round(innerHeight * s);
  gl.viewport(0, 0, cv.width, cv.height);
}
addEventListener("resize", resize); resize();

// The light eases toward its target over several seconds, so a held voicing or a new part
// of the day arrives as a slow change of weather, never a switch.
const targetLight = () => play.follow ? lightAt(hourOf(now())) : lightForVoicing(play.voicing, hourOf(now()));
let shown = targetLight(), lastFrame = performance.now(), sleepDim = 1;
const DESC_S = 190;   // one descent of the light, then a rest before the next
function frame() {
  const real = Date.now() / 1000, T = targetLight();
  const dt = Math.min(0.25, (performance.now() - lastFrame) / 1000); lastFrame = performance.now();
  const ease = 1 - Math.exp(-dt / 3);
  for (const k of LIGHT_KEYS) shown[k] = lerp(shown[k], T[k], ease);
  let want = 1;
  if (sleep) want = 1 - 0.6 * Math.min(1, (Date.now() - sleep.start) / (sleep.end - sleep.start));
  if (asleep) want = 0;
  sleepDim += (want - sleepDim) * (1 - Math.exp(-dt / (asleep ? 20 : 3)));
  const breath = 0.5 + 0.5 * Math.sin((real * 2 * Math.PI) / 11);   // the same 11 s breath as Baths
  const cyc = (real % (DESC_S * 2)) / DESC_S;                        // descend, then rest for as long
  gl.uniform2f(U.res, cv.width, cv.height);
  gl.uniform1f(U.t, real % 100000); gl.uniform1f(U.breath, breath);
  gl.uniform1f(U.dim, screenOff ? 0 : shown.dim * sleepDim); gl.uniform1f(U.hy, shown.hy); gl.uniform1f(U.hw, shown.hw);
  gl.uniform1f(U.desc, cyc < 1 ? cyc : 0);
  gl.uniform3fv(U.room, shown.room); gl.uniform3fv(U.warm, shown.warm); gl.uniform3fv(U.core, shown.core); gl.uniform3fv(U.cool, shown.cool);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- the label: what is playing, shown briefly, then gone
const el = (id) => document.getElementById(id);
const label = el("label"), panel = el("panel"), ctlBtn = el("controls");
let labelTimer = null;
const nameOf = (list, id) => (list.find((x) => x.id === id) || {}).name || "";
function describe() {
  if (asleep) return "Sleep timer ended · Tap to play again";
  const s = settingsAt(now(), play, !!sleep);
  let t = play.follow ? `${DAY[partIndex(hourOf(now()))].name} · ${ROOMS[s.voicing].name}`
                      : `Held · ${ROOMS[s.voicing].name} · ${nameOf(CHARACTERS, s.mood)}`;
  if (s.field !== "off") t += ` · ${nameOf(FIELDS, s.field)}`;
  if (sleep) t += ` · Sleep, ${Math.max(1, Math.ceil((sleep.end - Date.now()) / 60000))} min`;
  return t;
}
function showLabel() {
  label.textContent = describe();
  label.classList.add("on"); ctlBtn.classList.add("on"); document.body.classList.remove("idle");
  clearTimeout(labelTimer);
  labelTimer = setTimeout(() => {
    if (panel.classList.contains("open")) return;
    label.classList.remove("on"); ctlBtn.classList.remove("on"); document.body.classList.add("idle");
  }, 6000);
}

// ---- the play panel
function buttons(host, items, onPick) {
  host.textContent = "";
  for (const it of items) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = it.name; b.dataset.id = it.id;
    b.addEventListener("click", () => { onPick(it.id); sync(); save(); showLabel(); });
    host.appendChild(b);
  }
}
// The first touch of a voicing, character or breathing takes the room off the clock and
// holds what is playing, so nothing jumps.
function hold() {
  if (!play.follow) return;
  const s = settingsAt(now(), play);
  play.voicing = s.voicing === "inc-bells" ? "inc" : s.voicing;
  play.mood = s.mood; play.ebb = s.ebb; play.follow = false;
}
buttons(el("voicings"), VOICINGS.map((id) => ({ id, name: ROOMS[id].name })), (id) => { hold(); play.voicing = id; });
buttons(el("characters"), CHARACTERS, (id) => { hold(); play.mood = id; });
buttons(el("fields"), FIELDS, (id) => { play.field = id; });
el("follow").addEventListener("click", () => { play.follow = true; sync(); save(); showLabel(); });
el("holdBtn").addEventListener("click", () => { hold(); sync(); save(); showLabel(); });
el("ebb").addEventListener("click", () => { hold(); play.ebb = !play.ebb; sync(); save(); showLabel(); });
function shift() {
  hold();
  const vs = VOICINGS.filter((v) => v !== play.voicing);
  play.voicing = vs[(Math.random() * vs.length) | 0];
  const cs = ["sparse", "sparsebells", "default"].filter((c) => c !== play.mood);
  if (Math.random() < 0.5) play.mood = cs[(Math.random() * cs.length) | 0];
  sync(); save(); showLabel();
}
el("shift").addEventListener("click", shift);
el("vol").addEventListener("input", (e) => {
  play.vol = Number(e.target.value) / 100;
  if (sleep) sleep.vol0 = play.vol; else sound.setVolume(play.vol);
  save();
});
el("sleep").addEventListener("change", (e) => {
  const min = Number(e.target.value);
  if (!min) { sleep = null; sound.setVolume(play.vol); }
  else sleep = { start: Date.now(), end: Date.now() + min * 60000, vol0: play.vol };
  sync(); showLabel();
});
function renderPanel() {
  const s = settingsAt(now(), play, !!sleep);
  el("follow").setAttribute("aria-pressed", play.follow);
  el("holdBtn").setAttribute("aria-pressed", !play.follow);
  for (const b of el("voicings").children) b.setAttribute("aria-pressed", b.dataset.id === (s.voicing === "inc-bells" ? "inc" : s.voicing));
  for (const b of el("characters").children) b.setAttribute("aria-pressed", b.dataset.id === s.mood);
  for (const b of el("fields").children) b.setAttribute("aria-pressed", b.dataset.id === s.field);
  el("ebb").setAttribute("aria-pressed", s.ebb);
  el("ebb").textContent = s.ebb ? "Breathing on" : "Breathing off";
  el("vol").value = Math.round(play.vol * 100);
  if (!sleep) el("sleep").value = "0";
}
function togglePanel(open = !panel.classList.contains("open")) {
  panel.classList.toggle("open", open);
  ctlBtn.setAttribute("aria-expanded", open);
  showLabel();
}
ctlBtn.addEventListener("click", () => togglePanel());
el("close").addEventListener("click", () => togglePanel(false));

// ---- sleep: darker and quieter over the timer, then a long fade to silence
function sleepTick() {
  if (!sleep) return;
  const f = Math.min(1, (Date.now() - sleep.start) / (sleep.end - sleep.start));
  sound.setVolume(Math.max(0.05, sleep.vol0 * (1 - 0.65 * f)));
  if (f >= 1) { sleep = null; asleep = true; sound.fadeOut(60); el("sleep").value = "0"; showLabel(); }
}
async function wake() {
  if (!asleep) return;
  asleep = false; sound.setVolume(play.vol);
  await sound.start(); sync(); showLabel();
}

// ---- staying on all day
let lock = null;
async function holdScreen() { try { if ("wakeLock" in navigator && !lock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); } } catch (_) {} }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { sound.foregrounded(); holdScreen(); } });
function tick() {
  sleepTick();
  if (asleep) return;
  sync();
  if (!sound.isRunning()) return;
  sound.resume();                        // if the OS suspended audio, bring it back
  holdScreen();
}

// ---- render: the same sound, written to a WAV faster than real time
const dlg = el("renderDlg");
let renderer = null, abort = null;
function renderReady() {
  if (renderer) return renderer;
  renderer = new Promise((res) => {
    const f = document.createElement("iframe");
    f.src = "/room/render.html"; f.hidden = true; f.title = "Renderer";
    document.body.appendChild(f);
    const wait = () => (f.contentWindow && f.contentWindow.renderJob ? res(f.contentWindow) : setTimeout(wait, 100));
    f.addEventListener("load", wait);
  });
  return renderer;
}
const canStream = "showSaveFilePicker" in window;
function openRender() {
  const t = new Date(now());
  let what = play.follow
    ? `Follows the day from ${t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, with the voicings the room would play.`
    : `Holds ${ROOMS[play.voicing].name}, ${nameOf(CHARACTERS, play.mood)}, breathing ${play.ebb ? "on" : "off"}.`;
  if (play.field !== "off") what += ` ${nameOf(FIELDS, play.field)} underneath.`;
  el("rWhat").textContent = what;
  for (const o of el("rLen").options) o.disabled = !canStream && Number(o.value) > 60;
  el("rNote").hidden = canStream;
  el("rStatus").textContent = ""; el("rBar").value = 0; el("rGo").disabled = false; el("rStop").hidden = true;
  dlg.showModal();
}
el("render").addEventListener("click", openRender);
el("rClose").addEventListener("click", () => { if (abort) abort.abort(); dlg.close(); });
el("rStop").addEventListener("click", () => abort && abort.abort());
el("rGo").addEventListener("click", async () => {
  const minutes = Number(el("rLen").value), lufs = Number(el("rLevel").value);
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `superthoughts-room-${play.follow ? "day" : play.voicing}-${minutes}min-${stamp}.wav`;
  let writable = null, parts = null;
  try {
    if (canStream) {
      const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: "WAV audio", accept: { "audio/wav": [".wav"] } }] });
      writable = await handle.createWritable();
    } else parts = [];
  } catch (e) {
    if (e.name === "AbortError") return;           // the save dialog was closed
    // some frames refuse the save dialog; keep the file in memory instead, up to an hour
    if (minutes > 60) { el("rStatus").textContent = "This page can't write files over an hour here. Open it in its own Chrome or Edge tab."; return; }
    writable = null; parts = [];
  }
  await runRender({ minutes, lufs, startMs: now(), play: { ...play } }, name, writable, parts);
});
async function runRender(job, name, writable, parts) {
  abort = new AbortController();
  el("rGo").disabled = true; el("rStop").hidden = false;
  el("rStatus").textContent = "Starting…";
  const t0 = performance.now();
  try {
    const R = await renderReady();
    const write = (u8) => (writable ? writable.write(u8) : (parts.push(u8), Promise.resolve()));
    const res = await R.renderJob(job, write, (f) => {
      el("rBar").value = f;
      const spent = (performance.now() - t0) / 1000, left = spent / f - spent;
      el("rStatus").textContent = `${Math.round(f * 100)}% · ${Math.round((f * job.minutes * 60) / spent)}× real time · about ${Math.max(1, Math.round(left / 60))} min left`;
    }, abort.signal);
    let blob = null;
    if (writable) await writable.close();
    else {
      blob = new Blob(parts, { type: "audio/wav" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    const mins = ((performance.now() - t0) / 60000).toFixed(1);
    el("rStatus").textContent = `Saved ${name}. ${res.lufs.toFixed(1)} LUFS, peak ${res.peakDb.toFixed(1)} dBFS, made in ${mins} min.`
      + (res.clipped ? ` ${res.clipped} samples were clipped.` : "");
    return { ...res, blob, seconds: (performance.now() - t0) / 1000 };
  } catch (e) {
    if (writable) { try { await writable.abort(); } catch (_) {} }
    el("rStatus").textContent = e.name === "AbortError" ? "Render stopped. Nothing was saved." : `Render failed: ${e.message}`;
    return { error: e.message };
  } finally {
    abort = null; el("rGo").disabled = false; el("rStop").hidden = true;
  }
}

// ---- begin: browsers need one tap before sound can play
let begun = false;
el("begin").addEventListener("click", async () => {
  el("door").classList.add("away");
  document.documentElement.requestFullscreen?.().catch(() => {});   // never wait on it: some frames refuse silently
  sync();
  sound.setVolume(play.vol);
  sound.setFrequency(128, { instant: true });
  await sound.start();
  begun = true;
  holdScreen(); showLabel();
  setInterval(tick, 5000);
  addEventListener("pointermove", showLabel);
  addEventListener("pointerdown", () => { wake(); });
  addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("dialog, select, input")) return;
    if (e.key === "Tab") { e.preventDefault(); togglePanel(); return; }
    if (e.key === "f") document.documentElement.requestFullscreen?.();
    else if (e.key === "s") shift();
    else if (/^[1-7]$/.test(e.key)) { hold(); play.voicing = VOICINGS[+e.key - 1]; sync(); save(); }
    showLabel();
  });
});
el("now").textContent = DAY[partIndex(hourOf(now()))].name;
renderPanel();
// debug hook; testRender writes to memory only, for checking the renderer without a save dialog
window.__room = { roomAt, lightAt, now, hourOf, sound, play, get begun() { return begun; }, get current() { return last.voicing; },
  testRender: (minutes = 1, lufs = -20) => runRender({ minutes, lufs, startMs: now(), play: { ...play } }, "test.wav", null, []) };
