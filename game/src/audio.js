// Tiny WebAudio sound: an engine hum pitched by speed, countdown beeps and
// a finish chime. Created on the first user gesture; M mutes. No files.

export function createAudio() {
  let ctx = null;
  let osc = null;
  let gain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
  }

  function beep(freq, seconds, delay = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    const t = ctx.currentTime + delay;
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + seconds + 0.02);
  }

  return {
    ensure,
    toggleMute() { muted = !muted; if (gain) gain.gain.value = 0; return muted; },
    engine(speedRatio, racing) {
      if (!ctx || !osc) return;
      osc.frequency.value = 52 + speedRatio * 165;
      gain.gain.value = muted || !racing ? 0 : 0.028 + speedRatio * 0.03;
    },
    countdown(final) { beep(final ? 880 : 440, final ? 0.5 : 0.18); },
    lap() { beep(660, 0.14); beep(990, 0.2, 0.13); },
    finish() { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.32, i * 0.16)); },
  };
}
