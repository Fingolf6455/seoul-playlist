// Audio manager — contract §2.
//   createAudio() -> { play(id), setAmbience(districtId), toggleMute(), muted, unlock() }
// Lazy WebAudio: the AudioContext is created on first use / unlock(). play()
// and setAmbience() try ./audio/<id>.mp3 and FALL BACK to synthesized
// oscillator SFX / a soft synth pad when the file is missing — never throw.
// unlock() resumes the AudioContext on a user gesture (title Start, first tap).

import { sfxRecipe, ambienceRecipe, assetUrl } from './sfxRecipes.js';

export function createAudio() {
  let ctx = null;          // AudioContext (lazy)
  let master = null;       // master GainNode (mute = gain 0)
  let muted = false;

  // mp3 decode cache: id -> AudioBuffer | null (null = known-missing → synth)
  const bufferCache = new Map();
  const pendingLoads = new Map(); // id -> Promise, de-dupes concurrent fetches

  // active ambience voices, so setAmbience can cross-fade / replace
  let ambienceId = null;
  let ambienceNodes = null; // { gain, src? , oscs?, lfo?, lfoGain? }

  const AC = typeof window !== 'undefined'
    ? (window.AudioContext || window.webkitAudioContext)
    : null;

  function ensureCtx() {
    if (ctx) return ctx;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
    } catch {
      ctx = null; master = null;
    }
    return ctx;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  // ---- mp3 loading (best-effort, no network failure ever propagates) ----
  function loadBuffer(id) {
    if (bufferCache.has(id)) return Promise.resolve(bufferCache.get(id));
    if (pendingLoads.has(id)) return pendingLoads.get(id);
    if (typeof fetch !== 'function') {
      bufferCache.set(id, null);
      return Promise.resolve(null);
    }
    const p = fetch(assetUrl(id))
      .then((res) => {
        if (!res || !res.ok) throw new Error('missing');
        return res.arrayBuffer();
      })
      .then((data) => new Promise((resolve, reject) => {
        // decodeAudioData supports both promise + callback forms; cover both.
        const c = ensureCtx();
        if (!c) { reject(new Error('no-ctx')); return; }
        let settled = false;
        const ok = (buf) => { if (!settled) { settled = true; resolve(buf); } };
        const bad = (e) => { if (!settled) { settled = true; reject(e || new Error('decode')); } };
        try {
          const maybe = c.decodeAudioData(data, ok, bad);
          if (maybe && typeof maybe.then === 'function') maybe.then(ok, bad);
        } catch (e) { bad(e); }
      }))
      .then((buf) => { bufferCache.set(id, buf); return buf; })
      .catch(() => { bufferCache.set(id, null); return null; })
      .finally(() => { pendingLoads.delete(id); });
    pendingLoads.set(id, p);
    return p;
  }

  // ---- synthesized one-shot SFX (fallback) ----
  function synthSfx(id) {
    const c = ensureCtx();
    if (!c || !master) return;
    const r = sfxRecipe(id);
    const t0 = now();
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = r.type;
    osc.frequency.setValueAtTime(r.freq, t0);
    if (r.sweep && typeof r.freqEnd === 'number') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, r.freqEnd), t0 + r.dur);
    }
    // quick attack, exponential decay envelope
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(r.gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + r.dur);
    osc.connect(g); g.connect(master);
    osc.start(t0);
    osc.stop(t0 + r.dur + 0.02);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch {} };
  }

  // ---- play a decoded mp3 buffer as a one-shot ----
  function playBuffer(buf) {
    const c = ensureCtx();
    if (!c || !master || !buf) return false;
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = 0.9;
    src.connect(g); g.connect(master);
    src.start();
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch {} };
    return true;
  }

  // ---- soft synth pad (ambience fallback) ----
  function startSynthPad(id) {
    const c = ensureCtx();
    if (!c || !master) return null;
    const r = ambienceRecipe(id);
    const t0 = now();
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(r.gain, t0 + 1.5); // gentle fade-in
    gain.connect(master);

    const oscs = (r.notes || []).map((hz) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = hz;
      o.connect(gain);
      o.start(t0);
      return o;
    });

    // slow LFO breathing on the pad gain
    let lfo = null, lfoGain = null;
    if (r.lfo) {
      lfo = c.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = r.lfo.rate;
      lfoGain = c.createGain();
      lfoGain.gain.value = r.gain * (r.lfo.depth ?? 0.5);
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start(t0);
    }
    return { kind: 'synth', gain, oscs, lfo, lfoGain };
  }

  function startBufferAmbience(buf) {
    const c = ensureCtx();
    if (!c || !master || !buf) return null;
    const t0 = now();
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.6, t0 + 1.5);
    gain.connect(master);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gain);
    src.start(t0);
    return { kind: 'buffer', gain, src };
  }

  function stopAmbience(nodes) {
    if (!nodes || !ctx) return;
    const t0 = now();
    const tEnd = t0 + 1.0;
    try {
      nodes.gain.gain.cancelScheduledValues(t0);
      const cur = Math.max(0.0001, nodes.gain.gain.value);
      nodes.gain.gain.setValueAtTime(cur, t0);
      nodes.gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);
    } catch {}
    const kill = () => {
      try {
        if (nodes.src) { nodes.src.stop(); nodes.src.disconnect(); }
        if (nodes.oscs) nodes.oscs.forEach((o) => { try { o.stop(); o.disconnect(); } catch {} });
        if (nodes.lfo) { nodes.lfo.stop(); nodes.lfo.disconnect(); }
        if (nodes.lfoGain) nodes.lfoGain.disconnect();
        nodes.gain.disconnect();
      } catch {}
    };
    // schedule teardown after fade
    if (typeof setTimeout === 'function') setTimeout(kill, 1100);
    else kill();
  }

  // ---------------------------------------------------------------- API
  function play(id) {
    if (typeof id !== 'string' || !id) return;
    if (!ensureCtx()) return;       // no WebAudio support → silently no-op
    if (muted) return;
    const cached = bufferCache.get(id);
    if (cached) { playBuffer(cached); return; }
    if (cached === null) { synthSfx(id); return; } // known-missing → synth now
    // unknown: synth immediately for responsiveness, warm the cache for next time
    synthSfx(id);
    loadBuffer(id).catch(() => {});
  }

  function setAmbience(districtId) {
    if (!ensureCtx()) return;
    if (districtId === ambienceId && ambienceNodes) return; // already playing
    // tear down whatever is playing
    if (ambienceNodes) { stopAmbience(ambienceNodes); ambienceNodes = null; }
    ambienceId = districtId || null;
    if (!ambienceId) return;

    const cached = bufferCache.get(ambienceId);
    if (cached) { ambienceNodes = startBufferAmbience(cached); return; }
    if (cached === null) { ambienceNodes = startSynthPad(ambienceId); return; }
    // unknown: start the synth pad now; if an mp3 turns out to exist, swap to it
    ambienceNodes = startSynthPad(ambienceId);
    const wanted = ambienceId;
    loadBuffer(ambienceId).then((buf) => {
      if (!buf || wanted !== ambienceId) return; // changed district meanwhile
      if (ambienceNodes) stopAmbience(ambienceNodes);
      ambienceNodes = startBufferAmbience(buf);
    }).catch(() => {});
  }

  function toggleMute() {
    muted = !muted;
    if (master) {
      const t0 = now();
      master.gain.cancelScheduledValues(t0);
      master.gain.setValueAtTime(master.gain.value, t0);
      master.gain.linearRampToValueAtTime(muted ? 0 : 1, t0 + 0.12);
    }
    api.muted = muted;
    return muted;
  }

  function unlock() {
    const c = ensureCtx();
    if (!c) return Promise.resolve();
    if (c.state === 'suspended' && typeof c.resume === 'function') {
      return c.resume().catch(() => {});
    }
    return Promise.resolve();
  }

  const api = {
    play,
    setAmbience,
    toggleMute,
    muted,
    unlock,
  };
  return api;
}
