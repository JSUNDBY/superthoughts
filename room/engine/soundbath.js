// Generative sound bath — real-time Web Audio synthesis, warmed up.
// A consonant drone bed on the 176 / 528 Hz overtone family (solfeggio "Love"
// sits at 528 = 176 × 3). Voices are gently harmonic (not bare sines), drift in
// tuning so the chord feels alive, and spread across the stereo field. Singing-
// bowl tones ring with real inharmonic partials and a slow shimmer-beat. A long,
// warm reverb with pre-delay wraps the whole thing. Nothing is sampled; it's
// generated live, so no two listens are the same. Visuals read getBreath() and
// the chosen mode — driven by these parameters, never by analysing the audio.

export function createSoundBath() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null, bus = null, reverbBus = null, voiceWave = null;
  let bellTimer = null;
  let running = false;
  let drones = [];     // each voice keeps its harmonic ratio so the bed can re-root
  let root = 528;      // the frequency currently being voiced (matches the readout)
  let warmthNode = null;   // master tone filter — dimmed way down for Sleep
  let mood = "default";
  let ambient = "off";     // optional rain / soft-noise bed under the bath
  let ambNodes = [];        // current ambient nodes, torn down on change/stop
  let interrupted = false;  // iOS set the context to "interrupted" (a phone call/Siri)
  let recovering = false;   // mid-rebuild, so ignore state churn from closing the old ctx
  // per-mood character. Sleep is darker (less treble), softer, with rare, hushed
  // bowls so nothing startles you awake.
  const MOODS = {
    default: { warmth: 3200, level: 0.8, bellGain: 1.0, bellMin: 15, bellSpan: 20 },
    sleep:   { warmth: 1750, level: 0.58, bellGain: 0.4, bellMin: 55, bellSpan: 65 },
    // low + sparse: darker, quieter, with rare, soft bells (for "In C")
    sparse:  { warmth: 2000, level: 0.5, bellGain: 0.28, bellMin: 100, bellSpan: 110 },
    // In C lab flavours: same bed, bells come around more often / lean toward G.
    // bellChoices are ratios of the root a bell may ring at (0.75 = the G below).
    sparsebells: { warmth: 2000, level: 0.5, bellGain: 0.28, bellMin: 45, bellSpan: 55 },
    sparseg:     { warmth: 2000, level: 0.5, bellGain: 0.28, bellMin: 70, bellSpan: 80, bellChoices: [0.5, 1, 1.5, 1.5, 0.75] },
  };
  const moodCfg = () => MOODS[mood] || MOODS.default;
  // Pitch-tracked warmth: the higher the tone, the more the upper harmonics get
  // rolled off, so high tones (741/852/963) stay smooth on a small phone speaker
  // while low/mid tones keep their body. Below ~450 Hz there's no reduction.
  const warmthFor = (hz) => Math.max(moodCfg().warmth - Math.min(Math.max(hz - 450, 0) * 1.35, 1050), 1500);
  // Perceived-loudness compensation: the ear hears high tones as much louder and
  // sharper (equal-loudness curve), so play them softer. This keeps the Collective
  // from ever feeling "too much" on the bright tones, while low/mid stay full.
  // User volume (0.05..1) multiplies every master-gain target, so mood levels,
  // ebb cycles, and pitch-tracked softening all keep their shape underneath it.
  let userVol = 1;
  const levelFor = (hz) => moodCfg().level * (1 - Math.min(Math.max(hz - 450, 0) / 1100, 0.42)) * userVol;
  function setVolume(v) {
    userVol = Math.min(1, Math.max(0.05, Number(v) || 1));
    if (ctx && running && master) master.gain.setTargetAtTime(levelFor(root), ctx.currentTime, 0.25);
  }

  // The warm convolution reverb you liked — a soft decaying-noise impulse,
  // low-passed for a smooth tail. Kept SHORT so the audio thread never overloads
  // (a long IR is what was crackling). Convolution cost scales with IR length.
  function makeReverb(seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    // MONO impulse → about half the convolution cost of stereo. The dry voices
    // are still panned, so the overall image keeps its width.
    const buf = ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const white = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      lp += (white - lp) * 0.45; // one-pole lowpass → warmer, less hiss
      d[i] = lp;
    }
    const c = ctx.createConvolver();
    c.buffer = buf;
    return c;
  }

  // a slightly harmonic voice at `ratio × root`: fundamental + soft 2nd/3rd, two
  // detuned copies for width, a very slow pitch drift so the tuning breathes,
  // panned in stereo. The ratio is kept so the whole bed can glide to a new root.
  function makeDrone(ratio, peak, lfoHz, pan, driftHz, panRate) {
    const freq = root * ratio;
    const g = ctx.createGain();
    g.gain.value = peak * 0.5;

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan; // static stereo placement (width without an extra LFO per voice)

    // a clean per-voice level AFTER the LFO-swelled gain, so the ebb can fully
    // drop a voice (the LFO keeps modulating g underneath, but vca rules the sum)
    const vca = ctx.createGain(); vca.gain.value = 1;

    const o1 = ctx.createOscillator(); o1.setPeriodicWave(voiceWave); o1.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.setPeriodicWave(voiceWave); o2.frequency.value = freq; o2.detune.value = 9;
    o1.connect(g); o2.connect(g); g.connect(vca); vca.connect(panner); panner.connect(bus);

    // slow swell on the gain
    const lfo = ctx.createOscillator(); lfo.type = "sine"; lfo.frequency.value = lfoHz;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = peak * 0.5;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);

    // slow pitch drift (±7 cents) — gives the chord an organic, living tuning
    const drift = ctx.createOscillator(); drift.type = "sine"; drift.frequency.value = driftHz;
    const driftGain = ctx.createGain(); driftGain.gain.value = 7;
    drift.connect(driftGain); driftGain.connect(o1.detune);
    const drift2 = ctx.createGain(); drift2.gain.value = -7;
    drift.connect(drift2); drift2.connect(o2.detune);

    o1.start(); o2.start(); lfo.start(); drift.start();
    drones.push({ o1, o2, ratio, vca });
  }

  // Extra sustained voices at in-key ratios of the root (e.g. 0.75 = the G
  // below, 1.5 = the G above), on top of the standard bed. Set per journey; the
  // ebb leaves them alone, and they re-root with everything else.
  let voicing = [], extras = [], voicingDirty = false;
  function setVoicing(list) {
    voicing = Array.isArray(list) ? list : [];
    if (!ctx || !running) { voicingDirty = true; return; }
    applyVoicing();
  }
  function applyVoicing() {
    voicingDirty = false;
    const t = ctx.currentTime;
    for (const d of extras) {                                       // fade the old extras out, then free them
      d.vca.gain.cancelScheduledValues(t);
      d.vca.gain.setValueAtTime(d.vca.gain.value, t);
      d.vca.gain.linearRampToValueAtTime(0.0001, t + 6);
      setTimeout(() => { try { d.o1.stop(); d.o2.stop(); } catch (_) {} }, 6500);
    }
    drones = drones.filter((d) => !d.extra);
    extras = [];
    for (const v of voicing) {
      makeDrone(v.ratio, v.peak, v.lfoHz || 0.05, v.pan ?? 0.25, v.driftHz || 0.02);
      const d = drones[drones.length - 1];
      d.extra = true; extras.push(d);
      d.vca.gain.setValueAtTime(0.0001, t);                         // swell in slowly, never a pop
      d.vca.gain.linearRampToValueAtTime(1, t + 8);
    }
  }

  // The ebb (for "In C"): low + sparse by design. The fifth (G) is held out so
  // the bed is pure, open C octaves; then on a slow cycle the bed dims and the
  // deepest sub fades too, leaving just the keynote, holds, and swells back.
  let ebb = false, ebbTimer = null;
  function armEbb(firstDelay = 30000) { clearTimeout(ebbTimer); ebbTimer = setTimeout(ebbCycle, firstDelay); }
  function ebbCycle() {
    if (!ctx || !running || !ebb) return;
    const t = ctx.currentTime;
    const lvl = levelFor(root);
    const recede = 22, hold = 18, ret = 26, gap = 46;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(lvl * 0.4, t + recede);    // fade a bit
    const back = t + recede + hold;
    master.gain.setValueAtTime(lvl * 0.4, back);
    master.gain.linearRampToValueAtTime(lvl, back + ret);          // come back in
    for (const d of drones) {
      if (d.ratio !== 0.25 || d.extra) continue;                   // sparser still: drop the deep sub (fifth is already out)
      d.vca.gain.cancelScheduledValues(t);
      d.vca.gain.setValueAtTime(d.vca.gain.value, t);
      d.vca.gain.linearRampToValueAtTime(0.0001, t + recede);
      d.vca.gain.setValueAtTime(0.0001, back);
      d.vca.gain.linearRampToValueAtTime(1, back + ret);
    }
    ebbTimer = setTimeout(ebbCycle, (recede + hold + ret + gap) * 1000);
  }
  // toggle the ebb on/off. On: hold the fifth out (sparse, open C) + run the
  // cycle. Off: restore full level + every voice.
  function setEbb(on) {
    ebb = !!on;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (ebb) {
      for (const d of drones) {
        if (d.ratio !== 1.5 || d.extra) continue;                  // mute the bed's fifth so it stays pure C octaves (a chosen extra G stays)
        d.vca.gain.cancelScheduledValues(t);
        d.vca.gain.setValueAtTime(d.vca.gain.value, t);
        d.vca.gain.linearRampToValueAtTime(0.0001, t + 5);
      }
      if (running) armEbb();
      return;
    }
    clearTimeout(ebbTimer); ebbTimer = null;
    if (!running) return;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(levelFor(root), t + 4);
    for (const d of drones) {
      d.vca.gain.cancelScheduledValues(t);
      d.vca.gain.setValueAtTime(d.vca.gain.value, t);
      d.vca.gain.linearRampToValueAtTime(1, t + 4);
    }
  }

  // Re-root the whole bed to `hz` (the displayed frequency). Rather than bending
  // the pitch (a slide), we fade the bed down, switch frequency while it's
  // silent, then swell it back — so each tone arrives cleanly, no portamento.
  // The long reverb tail rings across the dip, so it reads as one chord
  // dissolving into the next. `instant` retunes with no fade (used at start).
  function retune(t, hz) {
    for (const d of drones) {
      const target = Math.max(20, hz * d.ratio);
      for (const o of [d.o1, d.o2]) {
        o.frequency.cancelScheduledValues(t);
        o.frequency.setValueAtTime(target, t);
      }
    }
  }
  function setFrequency(hz, { instant = false } = {}) {
    root = hz;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (instant) { retune(t, hz); return; }
    const down = 3.4, hold = 0.5, up = 6.0;
    const at = t + down + hold;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(0.0001, t + down); // slowly fade the bed out
    retune(at, hz);                                      // switch pitch while silent
    bus.gain.setValueAtTime(0.0001, at);
    bus.gain.linearRampToValueAtTime(1, at + up);        // slowly swell back at the new tone
    if (warmthNode) warmthNode.frequency.setTargetAtTime(warmthFor(hz), at, 2.0); // smooth higher tones
    master.gain.setTargetAtTime(levelFor(hz), at, 2.5); // and soften the brighter tones
  }

  // a singing bowl: real inharmonic partials, each two hair-detuned sines so the
  // tone shimmers and beats the way struck metal does. Higher partials fade first.
  function bell() {
    const now = ctx.currentTime;
    const cfg = moodCfg();
    // ring at the current root or a consonant octave/fifth of it — weighted LOW
    // (dropped the high octave) so bells don't get harsh on phone speakers
    const choices = (cfg.bellChoices || [0.5, 0.5, 1, 1, 1.5]).map((r) => root * r);
    const f = choices[(Math.random() * choices.length) | 0];
    // softened the upper partials (the 5.2 "sizzle" most) — that's the harshness
    const partials = [
      { r: 1.0, g: 0.95 * cfg.bellGain, d: 11.0 },
      { r: 2.7, g: 0.24 * cfg.bellGain, d: 7.0 },
      { r: 5.2, g: 0.04 * cfg.bellGain, d: 3.6 },
    ];
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.random() * 1.2 - 0.6;
    // a gentle lowpass on each bell tames the 2-5kHz range phone speakers spike in
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 2700; lp.Q.value = 0.4;
    panner.connect(lp); lp.connect(reverbBus);

    for (const p of partials) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.16 * p.g, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
      const a = ctx.createOscillator(); a.type = "sine"; a.frequency.value = f * p.r;
      const b = ctx.createOscillator(); b.type = "sine"; b.frequency.value = f * p.r; b.detune.value = 0.8;
      a.connect(g); b.connect(g); g.connect(panner);
      a.start(now); b.start(now);
      a.stop(now + p.d + 0.2); b.stop(now + p.d + 0.2);
    }
    bellTimer = setTimeout(bell, (cfg.bellMin + Math.random() * cfg.bellSpan) * 1000);
  }

  async function start() {
    if (!ctx) {
      ctx = new Ctx();
      drones = [];

      // iOS uses a non-standard "interrupted" context state during phone calls
      // and Siri. After the interruption the graph can come back glitchy (a
      // periodic click), so when we return to "running" we rebuild it clean.
      ctx.onstatechange = () => {
        if (recovering || !running || !ctx) return;
        // Only NOTE a real audio-session interruption (phone call / Siri). We must
        // NEVER rebuild here — iOS blocks starting audio in the background, so a
        // rebuild while locked would kill background playback. The actual recovery
        // happens in foregrounded(), once the app is visible again.
        if (ctx.state === "interrupted") interrupted = true;
      };

      // iOS Safari silences Web Audio when the ring/silent switch is on. Asking
      // for the "playback" audio session makes it play like a music app —
      // through the silent switch — so it's audible on every phone.
      try { if ("audioSession" in navigator) navigator.audioSession.type = "playback"; } catch (_) {}

      // warm voice timbre: strong fundamental + a soft octave, barely any upper
      // harmonics — rounder and less synthetic than a bright partial stack
      const real = new Float32Array([0, 1, 0.08, 0.02]);
      voiceWave = ctx.createPeriodicWave(real, new Float32Array(real.length));

      master = ctx.createGain(); master.gain.value = 0;
      // a soft limiter glues everything and prevents any harsh peak
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8; limiter.ratio.value = 6;
      limiter.attack.value = 0.012; limiter.release.value = 0.3;
      // master lowpass rolls off the synthetic high sheen for a warmer body
      const warmth = ctx.createBiquadFilter();
      warmth.type = "lowpass"; warmth.frequency.value = warmthFor(root); warmth.Q.value = 0.3;
      warmthNode = warmth;
      master.connect(warmth); warmth.connect(limiter); limiter.connect(ctx.destination);

      // the warm convolution reverb, kept short + mono so it stays lush but light
      const reverb = makeReverb(3, 2.0);
      const predelay = ctx.createDelay(0.3); predelay.delayTime.value = 0.08;
      const wetLP = ctx.createBiquadFilter();
      wetLP.type = "lowpass"; wetLP.frequency.value = 2600; wetLP.Q.value = 0.3;
      const wet = ctx.createGain(); wet.gain.value = 1.25;
      predelay.connect(reverb); reverb.connect(wetLP); wetLP.connect(wet); wet.connect(master);

      // everything sums on the bus; drones go mostly dry, bowls go mostly wet
      bus = ctx.createGain();
      bus.connect(master);     // dry
      bus.connect(predelay);   // wet
      reverbBus = ctx.createGain(); reverbBus.gain.value = 1.0;
      reverbBus.connect(predelay);
      reverbBus.connect(master); // a little dry on the bowls too

      // consonant bed rooted on the displayed frequency, panned across the field,
      // each voice breathing. The ×1 voice IS the readout frequency and sits
      // loudest; sub-octaves warm it, the fifth and octave add air.
      makeDrone(0.25, 0.11, 0.039, -0.12, 0.018);  // two octaves down — body
      makeDrone(0.5,  0.15, 0.052,  0.10, 0.022);  // octave down — warmth
      makeDrone(1.0,  0.15, 0.068, -0.30, 0.027);  // the displayed frequency (loudest)
      makeDrone(1.5,  0.07, 0.045,  0.45, 0.020);  // a fifth above
    }
    await ctx.resume();
    const t = ctx.currentTime;
    if (warmthNode) warmthNode.frequency.setTargetAtTime(warmthFor(root), t, 1.5);
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(1, t); // clear any mid-transition fade from a prior run
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
    master.gain.linearRampToValueAtTime(levelFor(root), t + 6); // slow, gentle fade in
    running = true;
    if (ambient !== "off") setAmbient(ambient); // re-establish the chosen rain/noise bed
    if (ebb) setEbb(true); // re-apply sparse (fifth out) + re-arm the cycle after a (re)start
    if (voicingDirty || (voicing.length && !extras.length)) applyVoicing(); // extras chosen before playback
    setTimeout(bell, 2500);
  }

  function stop() {
    if (!ctx || !running) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 3.5);
    clearTimeout(bellTimer);
    clearTimeout(ebbTimer);
    stopAmbient(3); // free the noise sources, fading with the bath
    running = false;
  }

  // quick graceful fade, resolves when silent — used before navigating away so
  // the sound eases out instead of cutting off
  function fadeOut(seconds = 1) {
    return new Promise((resolve) => {
      if (!ctx || !running) { resolve(); return; }
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
      master.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      clearTimeout(bellTimer);
      clearTimeout(ebbTimer);
      stopAmbient(seconds);
      running = false;
      setTimeout(resolve, seconds * 1000 + 40);
    });
  }

  // a few seconds of looping noise. `brown` integrates white noise into a warm,
  // low rumble (great for a rain wash); plain white is brighter (the patter).
  function makeNoiseBuffer(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    if (brown) {
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.2;
      }
    } else {
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
    }
    return buf;
  }

  function stopAmbient(fade = 1.2) {
    if (!ctx) { ambNodes = []; return; }
    const t = ctx.currentTime;
    for (const n of ambNodes) {
      try {
        if (n.gain) {
          n.gain.gain.cancelScheduledValues(t);
          n.gain.gain.setValueAtTime(n.gain.gain.value, t);
          n.gain.gain.linearRampToValueAtTime(0.0001, t + fade);
        }
        if (n.src) n.src.stop(t + fade + 0.1);
      } catch (_) {}
    }
    ambNodes = [];
  }

  // Optional ambient bed, built to feel DISTANT and HYPNOTIC, not synthetic:
  //  - low, soft levels
  //  - most of it heard through the bath's reverb (so it sits far away, diffuse)
  //  - one very slow LFO drifts the filter CUTOFFS (a breathing timbre, not an
  //    amplitude swell — amplitude swell read as ocean waves)
  //  - a long (10s) noise loop so there's no audible repeat
  // "rain" = soft wash + gentle mid/high patter; "noise" = a single soft blanket.
  function setAmbient(type) {
    ambient = type === "rain" || type === "noise" ? type : "off";
    if (!ctx) return;
    stopAmbient();
    if (ambient === "off") return;
    const t = ctx.currentTime;
    const rain = ambient === "rain";

    // reverb send → distance/space. Most of the ambient is heard wet (far away);
    // a touch of dry keeps it present. reverbBus already feeds the convolver + a
    // little dry, so this is cheap (no new reverb).
    const wet = ctx.createGain(); wet.gain.value = 1.0; wet.connect(reverbBus);
    ambNodes.push({ gain: wet });

    // one slow LFO (≈40s cycle) drifts the cutoffs so the bed gently shifts
    const drift = ctx.createOscillator(); drift.type = "sine"; drift.frequency.value = 0.025;
    drift.start();
    ambNodes.push({ src: drift });

    // the wash: brown noise, lowpassed, drifting slowly
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(10, true);
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = rain ? 1500 : 1700; lp.Q.value = 0.5;
    const driftA = ctx.createGain(); driftA.gain.value = 280; // ±Hz cutoff sweep
    drift.connect(driftA); driftA.connect(lp.frequency);
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(lp); lp.connect(g);
    g.connect(master);        // a little dry presence
    g.connect(wet);           // mostly heard through the reverb
    src.start();
    g.gain.linearRampToValueAtTime(rain ? 0.03 : 0.032, t + 4);
    ambNodes.push({ src, gain: g });

    if (rain) {
      // the patter: white noise through a broad mid/high band, also drifting
      const src2 = ctx.createBufferSource();
      src2.buffer = makeNoiseBuffer(10, false);
      src2.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass"; hp.frequency.value = 1300; hp.Q.value = 0.5;
      const top = ctx.createBiquadFilter();
      top.type = "lowpass"; top.frequency.value = 4200; top.Q.value = 0.5;
      const driftB = ctx.createGain(); driftB.gain.value = 600;
      drift.connect(driftB); driftB.connect(top.frequency);
      const g2 = ctx.createGain(); g2.gain.value = 0.0001;
      src2.connect(hp); hp.connect(top); top.connect(g2);
      g2.connect(master); g2.connect(wet);
      src2.start();
      g2.gain.linearRampToValueAtTime(0.022, t + 4);
      ambNodes.push({ src: src2, gain: g2 });
    }
  }

  // shift the overall character: "sleep" dims the tone, softens the level, and
  // hushes the bells; "default" restores the full, present sound. Eased so the
  // change is felt, not heard as a jump.
  function setMood(m) {
    mood = MOODS[m] ? m : "default";
    if (!ctx) return;
    const t = ctx.currentTime;
    if (warmthNode) warmthNode.frequency.setTargetAtTime(warmthFor(root), t, 2.5);
    if (running) {
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(levelFor(root), t + 4);
    }
  }

  // resume the context if the OS suspended/interrupted it (after a lock/unlock or
  // a phone call) so the bath keeps going instead of staying frozen. Returning to
  // "running" after an interruption triggers a clean rebuild (see onstatechange).
  function resume() {
    if (ctx && running && (ctx.state === "suspended" || ctx.state === "interrupted")) {
      ctx.resume().catch(() => {});
    }
  }

  // Call when the app returns to the foreground. If a phone call interrupted us,
  // rebuild clean now (safe — we're visible). Otherwise just resume if iOS
  // suspended the context. This is the ONLY place a recovery rebuild happens, so
  // background/locked playback is never torn down.
  function foregrounded() {
    if (!ctx || !running) return;
    if (interrupted && document.visibilityState === "visible") { interrupted = false; restart(); }
    else resume();
  }

  // Rebuild the whole audio graph from scratch, keeping the current frequency,
  // mood, and ambient. Used to recover cleanly after a phone-call interruption
  // (the same thing a page refresh did, but automatic and gapless-ish).
  async function restart() {
    if (recovering || !ctx) return;
    recovering = true;
    try { clearTimeout(bellTimer); } catch (_) {}
    stopAmbient(0);
    const prev = ctx;
    try { prev.onstatechange = null; } catch (_) {}
    ctx = null; drones = []; running = false;
    try { await prev.close(); } catch (_) {}
    recovering = false;
    await start(); // rebuilds at the same root / mood / ambient
  }

  // slow ~11s breath, 0..1, for the visuals to ride
  function getBreath() {
    if (!ctx) return 0.5;
    return 0.5 + 0.5 * Math.sin((ctx.currentTime * 2 * Math.PI) / 11);
  }

  return { start, stop, fadeOut, resume, foregrounded, setFrequency, setMood, setAmbient, setEbb, setVoicing, setVolume, getBreath,
    isRunning: () => running,
    getVoices: () => drones.map((d) => ({ ratio: d.ratio, hz: +(root * d.ratio).toFixed(2), extra: !!d.extra })) };
}
