(() => {
  "use strict";

  const G = globalThis.FootballSim;
  const tones = {
    prepare: [77, 84],
    base: [330, 440],
    five: [392, 494, 587],
    featured: [392, 494, 587, 784],
    epic: [392, 523, 659, 784, 1047]
  };
  let context = null,
    voices = new Set();
  function stop() {
    for (const v of [...voices]) {
      try {
        if (v.pause) v.pause();else v.stop();
      } catch {}
      voices.delete(v);
    }
  }
  async function unlock() {
    try {
      context ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
      if (context.state === "suspended") await context.resume();
    } catch {}
  }
  // A deterministic filtered swell suggests the stands opening into the stadium.
  function stands() {
    const samples = Math.round(context.sampleRate * 1.15);
    const buffer = context.createBuffer(1, samples, context.sampleRate);
    const wave = buffer.getChannelData(0);
    let seed = 19455, smooth = 0;
    for (let i = 0; i < samples; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      smooth = .84 * smooth + .16 * (seed / 2147483648 - 1);
      wave[i] = smooth * .28 * Math.sin(Math.PI * i / samples);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    voices.add(source);
    source.onended = () => { voices.delete(source); source.disconnect(); };
    source.start();
  }
  function play(name, muted) {
    stop();
    if (muted) return;
    try {
      const path = G.config.sounds[name];
      if (path) {
        const a = new Audio(path);
        voices.add(a);
        a.onended = () => voices.delete(a);
        a.play().catch(() => voices.delete(a));
        return;
      }
      if (!context || context.state !== "running") return;
      if (name === "prepare") stands();
      (tones[name] || []).forEach((freq, i) => {
        const osc = context.createOscillator(),
          gain = context.createGain(),
          t = context.currentTime + i * 0.095;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.065, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.connect(gain);
        gain.connect(context.destination);
        voices.add(osc);
        osc.onended = () => {
          voices.delete(osc);
          osc.disconnect();
          gain.disconnect();
        };
        osc.start(t);
        osc.stop(t + 0.23);
      });
    } catch {
      stop();
    }
  }
  G.audio = {
    unlock,
    play,
    stop
  };
})();
