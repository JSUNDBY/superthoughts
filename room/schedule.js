// The shared plan of the day: which In C voicing plays when, what the light looks like,
// and how a set of choices is applied to a running soundbath engine. The live room and the
// offline renderer both read this file, so a rendered file plays what the room would play.

// The In C rooms, ratios copied from baths/site/data/journeys.js.
export const ROOMS = {
  "inc":       { name: "In C",       mood: "sparse",      voices: [] },
  "inc-bells": { name: "More bells", mood: "sparsebells", voices: [] },
  "inc-fifth": { name: "Fifth held", mood: "sparse", voices: [{ ratio: 1.5, peak: 0.05, pan: 0.4 }] },
  "inc-low":   { name: "Low fifth",  mood: "sparse", voices: [{ ratio: 0.75, peak: 0.1, pan: -0.35 }] },
  "inc-open":  { name: "Open",       mood: "sparse", voices: [{ ratio: 0.75, peak: 0.09, pan: -0.35 }, { ratio: 1.5, peak: 0.045, pan: 0.4 }] },
  "inc-sixth": { name: "Sixth",      mood: "sparse", voices: [{ ratio: 0.8333, peak: 0.08, pan: -0.3 }] },
  "inc-ninth": { name: "Ninth",      mood: "sparse", voices: [{ ratio: 1.125, peak: 0.045, pan: 0.3 }] },
  "inc-third": { name: "Third",      mood: "sparse", voices: [{ ratio: 1.25, peak: 0.05, pan: 0.35 }] },
};

// What a player can choose by hand. Voicings are the In C rooms (More bells is a character
// here, not a voicing). Characters are the engine's own moods.
export const VOICINGS = ["inc", "inc-third", "inc-fifth", "inc-low", "inc-open", "inc-sixth", "inc-ninth"];
export const CHARACTERS = [
  { id: "sparse",      name: "Quiet" },
  { id: "sparsebells", name: "Bells" },
  { id: "default",     name: "Full" },
  { id: "sleep",       name: "Sleep" },
];
export const FIELDS = [
  { id: "off",   name: "None" },
  { id: "rain",  name: "Rain" },
  { id: "noise", name: "Hush" },
];

// The day. Colours come from the Superthoughts light pairs (sessions/light.js), kept in one
// universe: gold and amber leading, into sage, sky, jade and dusk teal. hy = horizon height
// from the top, hw = band half-width, dim = overall level (the room never gets bright).
const rgb = (s) => s.split(",").map((v) => +v / 255);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const DAY = [
  { from: 5,  name: "Morning",   rooms: ["inc-third", "inc-fifth"],
    room: hex("#10181a"), warm: rgb("242,180,100"), core: rgb("255,232,190"), cool: rgb("168,205,191"), hy: 0.30, hw: 0.060, dim: 0.78 },
  { from: 11, name: "Midday",    rooms: ["inc-open", "inc-bells"],
    room: hex("#0f1a22"), warm: rgb("255,176,72"),  core: rgb("255,240,200"), cool: rgb("140,200,235"), hy: 0.27, hw: 0.070, dim: 0.80 },
  { from: 15, name: "Afternoon", rooms: ["inc-fifth", "inc-low"],
    room: hex("#0f1f1c"), warm: rgb("240,190,80"),  core: rgb("255,244,205"), cool: rgb("70,190,150"),  hy: 0.33, hw: 0.060, dim: 0.76 },
  { from: 18, name: "Evening",   rooms: ["inc-sixth", "inc-third"],
    room: hex("#121620"), warm: rgb("250,150,95"),  core: rgb("255,228,200"), cool: rgb("110,200,200"), hy: 0.40, hw: 0.050, dim: 0.68 },
  { from: 21, name: "Night",     rooms: ["inc-ninth", "inc"],
    room: hex("#0b1416"), warm: rgb("200,150,90"),  core: rgb("230,205,160"), cool: rgb("70,140,150"),  hy: 0.46, hw: 0.040, dim: 0.52 },
];
export const SLOT_MIN = 23;      // a room holds about this long before the next voicing eases in
export const BLEND_MIN = 40;     // the light drifts into the next part of the day over this long
export const LIGHT_KEYS = ["room", "warm", "core", "cool", "hy", "hw", "dim"];

export const hourOf = (ms) => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
export function partIndex(h) { let i = DAY.length - 1; for (let k = 0; k < DAY.length; k++) if (h >= DAY[k].from) i = k; return h < DAY[0].from ? DAY.length - 1 : i; }
export function lerp(a, b, t) { return Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t; }
export function lightAt(h) {
  const i = partIndex(h), j = (i + 1) % DAY.length;
  const until = ((DAY[j].from - h) + 24) % 24 * 60;          // minutes to the next part
  const t = until < BLEND_MIN ? 1 - until / BLEND_MIN : 0;
  const e = t * t * (3 - 2 * t), A = DAY[i], B = DAY[j], out = {};
  for (const k of LIGHT_KEYS) out[k] = lerp(A[k], B[k], e);
  return out;
}
export function roomAt(ms) {
  const h = hourOf(ms), part = DAY[partIndex(h)];
  const slot = Math.floor((h * 60) / SLOT_MIN);
  return { part, id: part.rooms[slot % part.rooms.length] };
}
// The light of the part of the day a held voicing belongs to: the current part if it plays
// there, otherwise the first part that uses it.
export function lightForVoicing(id, h) {
  const cur = DAY[partIndex(h)];
  if (cur.rooms.includes(id)) return lightAt(h);
  const p = DAY.find((d) => d.rooms.includes(id)) || DAY[DAY.length - 1];
  const out = {}; for (const k of LIGHT_KEYS) out[k] = p[k]; return out;
}

// What should sound at wall-clock `ms`, given the player's choices. Following the day uses
// the room's own mood with the ebb on, exactly as the unattended room always has.
// `sleepMood` overrides the character while a sleep timer runs.
export function settingsAt(ms, play, sleepMood = false) {
  let s;
  if (play.follow) { const r = roomAt(ms); s = { voicing: r.id, mood: ROOMS[r.id].mood, ebb: true, field: play.field }; }
  else s = { voicing: play.voicing, mood: play.mood, ebb: play.ebb, field: play.field };
  if (sleepMood) s.mood = "sleep";
  return s;
}

// Apply only what changed since the last call. `last` is a plain object the caller keeps
// per engine. A voicing change re-arms the ebb, the same as the original room did.
export function applySettings(sound, s, last) {
  if (s.mood !== last.mood) sound.setMood(s.mood);
  if (s.voicing !== last.voicing) { sound.setEbb(s.ebb); sound.setVoicing(ROOMS[s.voicing].voices); }
  else if (s.ebb !== last.ebb) sound.setEbb(s.ebb);
  if (s.field !== last.field) sound.setAmbient(s.field);
  Object.assign(last, s);
}
