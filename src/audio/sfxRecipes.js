// PURE — no WebAudio, no THREE, no DOM. Maps an SFX/ambience id to a
// deterministic synthesis recipe so audio/manager.js can fall back to
// oscillator-synthesized sound when ./audio/<id>.mp3 is missing.
//
// An SFX recipe describes a short one-shot blip:
//   { type, freq, freqEnd?, dur, gain, sweep? }   ('triangle'|'sine'|'square'|'sawtooth')
// An ambience recipe describes a sustained soft pad (looped while a district
// is active): { kind:'pad', notes:[hz...], gain, lfo:{rate,depth} }.

// One-shot SFX. Anything not listed falls back to DEFAULT_SFX.
export const SFX = {
  stamp:    { type: 'triangle', freq: 520, freqEnd: 180, dur: 0.18, gain: 0.35, sweep: true },
  ui:       { type: 'sine',     freq: 660, dur: 0.06, gain: 0.18 },
  tap:      { type: 'sine',     freq: 740, dur: 0.05, gain: 0.16 },
  success:  { type: 'triangle', freq: 660, freqEnd: 990, dur: 0.22, gain: 0.3, sweep: true },
  fail:     { type: 'square',   freq: 220, freqEnd: 110, dur: 0.2, gain: 0.22, sweep: true },
  beat:     { type: 'square',   freq: 160, dur: 0.07, gain: 0.28 },
  cheer:    { type: 'sawtooth', freq: 440, freqEnd: 880, dur: 0.3, gain: 0.24, sweep: true },
  snap:     { type: 'sine',     freq: 1200, freqEnd: 300, dur: 0.12, gain: 0.3, sweep: true },
  coin:     { type: 'square',   freq: 880, freqEnd: 1320, dur: 0.14, gain: 0.22, sweep: true },
  pop:      { type: 'triangle', freq: 600, dur: 0.08, gain: 0.22 },
};

export const DEFAULT_SFX = { type: 'sine', freq: 480, dur: 0.1, gain: 0.18 };

// Sustained soft ambience pads keyed by district id (and a few moods).
// `notes` are concurrent oscillator frequencies (a chord drone), `lfo` gives
// the pad a slow breathing motion.
export const AMBIENCE = {
  gwanghwamun: { kind: 'pad', notes: [130.81, 196.00, 261.63], gain: 0.06, lfo: { rate: 0.08, depth: 0.5 } },
  citycenter:  { kind: 'pad', notes: [146.83, 220.00, 293.66], gain: 0.06, lfo: { rate: 0.10, depth: 0.5 } },
  palace:      { kind: 'pad', notes: [110.00, 164.81, 220.00], gain: 0.055, lfo: { rate: 0.06, depth: 0.45 } },
  hongdae:     { kind: 'pad', notes: [164.81, 246.94, 329.63], gain: 0.07, lfo: { rate: 0.14, depth: 0.6 } },
  itaewon:     { kind: 'pad', notes: [138.59, 207.65, 277.18], gain: 0.06, lfo: { rate: 0.11, depth: 0.5 } },
  dongdaemun:  { kind: 'pad', notes: [155.56, 233.08, 311.13], gain: 0.065, lfo: { rate: 0.12, depth: 0.55 } },
  gangnam:     { kind: 'pad', notes: [174.61, 261.63, 349.23], gain: 0.06, lfo: { rate: 0.10, depth: 0.5 } },
  lofi:        { kind: 'pad', notes: [130.81, 174.61, 220.00], gain: 0.07, lfo: { rate: 0.05, depth: 0.6 } },
};

export const DEFAULT_AMBIENCE = {
  kind: 'pad', notes: [130.81, 196.00, 261.63], gain: 0.05, lfo: { rate: 0.08, depth: 0.5 },
};

// PURE lookups. Always return a usable recipe — never undefined, never throw.
export function sfxRecipe(id) {
  return (typeof id === 'string' && SFX[id]) ? SFX[id] : DEFAULT_SFX;
}

export function ambienceRecipe(id) {
  return (typeof id === 'string' && AMBIENCE[id]) ? AMBIENCE[id] : DEFAULT_AMBIENCE;
}

// PURE: where a given id's audio file would live, relative to index.html.
export function assetUrl(id) {
  return `./audio/${id}.mp3`;
}
