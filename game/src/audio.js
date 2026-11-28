// Every sound Rimfall makes is synthesized here with WebAudio: no files, no network. The context is
// created on the first user gesture (Start), and every call is guarded so a browser without audio
// still plays the game silently.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;

  function ensure() {
    if (ctx !== null) return ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx === undefined) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.3;
    master.connect(ctx.destination);

    noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.7), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function resume() {
    try {
      const c = ensure();
      if (c !== null && c.state === 'suspended') void c.resume();
    } catch {
      // Audio is optional.
    }
  }

  /** A short pitched blip, optionally gliding from one frequency to another. */
  function tone(freq, duration, { type = 'sine', gain = 0.2, delay = 0, glide = null, attack = 0.005 } = {}) {
    try {
      const c = ensure();
      if (c === null) return;
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const amp = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (glide !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glide), t0 + duration);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + attack);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(amp).connect(master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch {
      // Audio is optional.
    }
  }

  /** A shaped burst of noise through a filter: the body of thocks and rumbles. */
  function burst(duration, { frequency = 800, gain = 0.3, type = 'lowpass', delay = 0, q = 1 } = {}) {
    try {
      const c = ensure();
      if (c === null || noiseBuffer === null) return;
      const t0 = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(frequency, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, frequency * 0.35), t0 + duration);
      filter.Q.value = q;
      const amp = c.createGain();
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      src.connect(filter).connect(amp).connect(master);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    } catch {
      // Audio is optional.
    }
  }

  function breakBlock() {
    burst(0.2, { frequency: 900, gain: 0.4, type: 'lowpass' });
    tone(150, 0.18, { gain: 0.24, glide: 60, type: 'sine' });
    tone(320, 0.06, { gain: 0.07, type: 'square', glide: 180 });
  }

  function place() {
    burst(0.06, { frequency: 2600, gain: 0.16, type: 'highpass' });
    tone(300, 0.07, { gain: 0.14, type: 'square', glide: 190 });
  }

  function pickup() {
    tone(880, 0.14, { gain: 0.16, type: 'sine' });
    tone(1320, 0.2, { gain: 0.14, type: 'sine', delay: 0.09 });
    tone(1760, 0.24, { gain: 0.09, type: 'sine', delay: 0.18 });
  }

  function crack() {
    burst(0.09, { frequency: 2200, gain: 0.1, type: 'bandpass', q: 3 });
    tone(220, 0.06, { gain: 0.05, type: 'triangle', glide: 140 });
  }

  function rumble() {
    burst(0.9, { frequency: 180, gain: 0.42, type: 'lowpass' });
    tone(58, 0.85, { gain: 0.22, glide: 34, type: 'sine' });
  }

  function land() {
    burst(0.12, { frequency: 500, gain: 0.2, type: 'lowpass' });
  }

  function fall() {
    tone(420, 1.1, { gain: 0.16, type: 'sawtooth', glide: 55 });
    burst(1.1, { frequency: 900, gain: 0.14, type: 'lowpass' });
  }

  function win() {
    tone(660, 0.18, { gain: 0.16 });
    tone(880, 0.18, { gain: 0.16, delay: 0.14 });
    tone(1320, 0.4, { gain: 0.18, delay: 0.28 });
  }

  return { resume, breakBlock, place, pickup, crack, rumble, land, fall, win };
}
