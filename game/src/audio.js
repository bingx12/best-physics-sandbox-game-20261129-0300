// Tiny synthesized sound effects (WebAudio, no audio files, no network): a thud on hard
// impacts, a pop on scoring, a boom on detonation, a click on tool picks. Created lazily on
// the first user gesture so browsers allow it; silent when AudioContext is unavailable.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
      g.gain.setValueAtTime(gain, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(g).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch {
      // Sound is decoration: never break the game for it.
    }
  }

  function noise(dur, gain, lowpass) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const g = c.createGain();
      g.gain.value = gain;
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
    } catch {
      // ignore
    }
  }

  return {
    unlock() { ensure(); },
    thud(speed) { tone(90 + Math.min(60, speed / 12), 0.12, 'sine', Math.min(0.25, speed / 2400)); },
    pop() { tone(660, 0.12, 'sine', 0.2, 990); },
    boom() { noise(0.7, 0.5, 900); tone(70, 0.6, 'sine', 0.4, 32); },
    click() { tone(880, 0.05, 'square', 0.08); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
}
