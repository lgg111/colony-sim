// EMBERHOLD — small WebAudio synth sounds. No audio files.

export function createAudio() {
  let ctx = null;
  const ensure = () => {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type, gain) => {
    const ac = ensure();
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.05, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  };
  return {
    chop() { tone(180, 0.08, 'triangle', 0.04); },
    harvest() { tone(520, 0.1, 'sine', 0.04); },
    build() { tone(240, 0.06, 'square', 0.03); },
    deposit() { tone(660, 0.08, 'sine', 0.04); },
    finish() { tone(523, 0.12, 'sine', 0.05); setTimeout(() => tone(784, 0.15, 'sine', 0.05), 90); },
    day() { tone(392, 0.15, 'sine', 0.03); },
    click() { tone(440, 0.05, 'sine', 0.03); },
  };
}

export const SILENT = {
  chop() {}, harvest() {}, build() {}, deposit() {}, finish() {}, day() {}, click() {},
};
