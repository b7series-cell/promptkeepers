// A tiny band made of browser sounds: kick, clap, hat, bass and a bell. Times are in seconds from now.
const Band = (() => {
  let A = null, out = null, noise = null;
  const on = () => {
    A ||= new (window.AudioContext || window.webkitAudioContext)(); A.resume();
    noise ||= (() => { const b = A.createBuffer(1, A.sampleRate * .4, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    if (!out) { out = A.createGain(); out.gain.value = .7; out.connect(A.destination); }
    return A;
  };
  const env = (t, v, len) => { const g = A.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); g.connect(out); return g; };
  const tone = (t, f, len, v, type = "sine", to = f) => { const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len * .6); o.connect(env(t, v, len)); o.start(t); o.stop(t + len); };
  const hiss = (t, len, v, f, type) => { const s = A.createBufferSource(), q = A.createBiquadFilter(); s.buffer = noise; q.type = type; q.frequency.value = f; s.connect(q).connect(env(t, v, len)); s.start(t); s.stop(t + len); };
  const play = { kick: (t) => tone(t, 150, .32, .9, "sine", 45), clap: (t) => hiss(t, .16, .5, 1500, "bandpass"), hat: (t) => hiss(t, .05, .22, 7000, "highpass"), bass: (t, f = 55) => tone(t, f, .34, .42, "triangle"), bell: (t, f = 660) => { tone(t, f, .9, .2); tone(t, f * 2.01, .5, .07); }, ding: (t) => { tone(t, 1175, 1.1, .3); tone(t + .16, 880, 1.3, .3); } };
  // silence everything that is still planned
  const stop = () => { if (out) { out.disconnect(); out = null; } };
  addEventListener("pagehide", stop);
  return { on, stop, now: () => A.currentTime, hit: (name, at, f) => { on(); play[name](Math.max(A.currentTime, at), f); } };
})();
