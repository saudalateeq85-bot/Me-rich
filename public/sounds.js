// Little game sounds, synthesized with Web Audio (no sound files to download).
// Sounds.play(name) · Sounds.muted / Sounds.setMuted(bool)
(function (root) {
  let ctx = null;
  let muted = false;
  try { muted = localStorage.getItem('lg_muted') === '1'; } catch { /* ignore */ }

  // Browsers only allow sound after the person has tapped something.
  function audio() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  ['pointerdown', 'keydown'].forEach((ev) => root.addEventListener(ev, () => { if (!muted) audio(); }, { passive: true }));

  function tone(freq, start, dur, { type = 'sine', vol = 0.18, slide = 0 } = {}) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + start;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(start, dur, vol = 0.12) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + start, n = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, n, a.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 1800;
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  }

  const SOUNDS = {
    capture: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.16, { type: 'triangle' })),
    bigCapture: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.06, 0.22, { type: 'triangle', vol: 0.22 })),
    steal: () => { tone(880, 0, 0.12, { type: 'square', vol: 0.08, slide: -500 }); noise(0.02, 0.15, 0.08); tone(660, 0.12, 0.2, { type: 'triangle' }); },
    lost: () => [440, 370, 311].forEach((f, i) => tone(f, i * 0.11, 0.2, { type: 'sawtooth', vol: 0.07 })),
    cut: () => { noise(0, 0.08, 0.14); noise(0.1, 0.08, 0.14); },
    powerup: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.05, 0.14, { type: 'sine', vol: 0.15 })),
    pop: () => tone(660, 0, 0.09, { type: 'sine', vol: 0.12, slide: 300 }),
    error: () => tone(220, 0, 0.18, { type: 'square', vol: 0.06 }),
    tick: () => tone(1000, 0, 0.05, { type: 'square', vol: 0.05 }),
    start: () => [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.12, i === 3 ? 0.4 : 0.14, { type: 'triangle', vol: 0.2 })),
    win: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, { type: 'triangle', vol: 0.2 })),
    end: () => [784, 659, 523].forEach((f, i) => tone(f, i * 0.15, 0.25, { type: 'triangle', vol: 0.16 })),
  };

  function play(name) {
    if (muted || !SOUNDS[name]) return;
    try { SOUNDS[name](); } catch { /* audio not available */ }
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem('lg_muted', muted ? '1' : '0'); } catch { /* ignore */ }
    if (!muted) play('pop');
  }

  root.Sounds = { play, setMuted, get muted() { return muted; } };
})(this);
