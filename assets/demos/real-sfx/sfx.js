// Small sounds made in the browser, and a player that puts each one at its time in a moving picture.
// scene({ dur, poster, draw: (t) => {}, modes: ["On time", ...], cues: (mode) => [[seconds, "name", (o, t) => sound, loudness], ...], say: [text per mode] })
let AC;
const noiseBuf = () => { if (!AC.nb) { AC.nb = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate); const d = AC.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return AC.nb; };
const env = (o, t, dur, g, rise = .003) => { const n = AC.createGain(); n.gain.setValueAtTime(.0001, t); n.gain.exponentialRampToValueAtTime(g, t + rise); n.gain.exponentialRampToValueAtTime(.0001, t + dur); n.connect(o); return n; };
const tone = (o, t, dur, f, f2 = f, g = .4, type = "sine", rise) => { const s = AC.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(f2, t + dur); s.connect(env(o, t, dur, g, rise)); s.start(t); s.stop(t + dur + .05); };
const hiss = (o, t, dur, f, f2 = f, g = .4, q = 1, type = "bandpass", rise) => { const s = AC.createBufferSource(), b = AC.createBiquadFilter(); s.buffer = noiseBuf(); s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); s.connect(b); b.connect(env(o, t, dur, g, rise)); s.start(t, Math.random()); s.stop(t + dur + .05); };
const SFX = {
  thump: (o, t) => { tone(o, t, .2, 170, 55, .9); hiss(o, t, .05, 900, 300, .5); },
  tick: (o, t) => { hiss(o, t, .03, 2600, 1800, .9, 2); tone(o, t, .03, 420, 300, .3); },
  tap: (o, t) => { tone(o, t, .07, 900, 520, .35); hiss(o, t, .02, 3000, 3000, .4, 1.5); },
  key: (o, t) => hiss(o, t, .035, 1700 + Math.random() * 900, 1200, .8, 2.5),
  swoosh: (o, t) => hiss(o, t, .32, 400, 3200, .6, 1.4, "bandpass", .16),
  done: (o, t) => { tone(o, t, .35, 784, 784, .28); tone(o, t + .11, .6, 1175, 1175, .28); },
  boil: (o, t) => { hiss(o, t, 1.9, 260, 900, .5, .8, "bandpass", 1.5); for (let i = 0; i < 26; i++) { const a = t + .5 + Math.sqrt(Math.random()) * 1.3; tone(o, a, .07, 220 + Math.random() * 240, 520, .1); } },
  pour: (o, t) => { hiss(o, t, 1.6, 700, 1900, .45, 1.6, "bandpass", .12); for (let i = 0; i < 22; i++) tone(o, t + .1 + Math.random() * 1.4, .06, 500 + i * 26, 900 + i * 40, .06); },
  clink: (o, t) => [3150, 4720, 6900].forEach((f, i) => tone(o, t, .4 - i * .1, f, f, .16 / (i + 1))),
  snap: (o, t) => { hiss(o, t, .05, 2200, 900, 1, .8); for (let i = 0; i < 5; i++) hiss(o, t + .04 + Math.random() * .16, .02, 3000 + Math.random() * 2500, 2500, .35, 2); },
  creak: (o, t) => { for (let i = 0; i < 34; i++) { const k = i / 34; tone(o, t + k * 1.5 + Math.random() * .015, .06, 150 + Math.sin(k * 5) * 70, 120, .22, "sawtooth"); } },
  wind: (o, t) => { hiss(o, t, 4.6, 260, 420, .5, 2.2, "bandpass", 1.6); hiss(o, t + .8, 3.6, 620, 340, .16, 6, "bandpass", 1.4); },
  low: (o, t) => { tone(o, t, 2.2, 55, 49, .7, "sine", .1); tone(o, t, 2.2, 58.5, 52, .5, "sine", .1); },
  whistle: (o, t) => tone(o, t, 1.4, 380, 1500, .22, "sine", .08),
  boing: (o, t) => { for (let i = 0; i < 7; i++) tone(o, t + i * .06, .09, 300 + (i % 2) * 180, 420 - i * 20, .3 / (1 + i * .3), "triangle"); },
  pop: (o, t) => tone(o, t, .09, 380, 1100, .6),
  fire: (o, t) => { hiss(o, t, 4.8, 180, 200, .35, .6, "lowpass", .6); for (let i = 0; i < 40; i++) hiss(o, t + Math.random() * 4.6, .015 + Math.random() * .02, 1500 + Math.random() * 3000, 1200, Math.random() * .5, 2); },
  latch: (o, t) => { hiss(o, t, .03, 1400, 900, .8, 2); hiss(o, t + .09, .04, 800, 500, .8, 2); },
  bell: (o, t) => [659, 988, 1319].forEach((f, i) => tone(o, t + i * .09, 1.2, f, f, .16)),
  purr: (o, t) => { for (let i = 0; i < 26; i++) hiss(o, t + i * .042, .035, 170, 120, .7, 1, "lowpass"); },
};
const scene = ({ dur, poster = 0, draw, modes = ["With sound"], cues, say = [] }) => {
  const main = document.querySelector("main"), panel = document.createElement("div"); panel.className = "panel";
  panel.innerHTML = `<div class="ctl"><button type="button" class="play"></button><div class="line"><i></i></div><span class="now" aria-hidden="true"></span></div><div class="modes"></div><p class="say2" aria-live="polite"></p><ol class="cues"></ol>`; main.append(panel);
  const q = (s) => panel.querySelector(s), play = q(".play"), line = q(".line"), head = q(".line i"), now = q(".now");
  let mode = 0, on = false, bus = null, t0 = 0, raf = 0;
  const time = () => (AC && AC.state === "running" ? AC.currentTime : performance.now() / 1000);
  const paint = (t) => {
    draw(t); head.style.left = t / dur * 100 + "%"; let name = "";
    [...q(".cues").children].forEach((li, i) => { const c = list[i][0], hit = t >= c && t < c + .5; li.classList.toggle("hit", hit && on); if (hit) name = list[i][1]; });
    now.textContent = on ? name : ""; play.textContent = on ? "Stop" : "Play with sound";
  };
  let list = [];
  const stop = () => { on = false; cancelAnimationFrame(raf); if (bus) { bus.gain.setTargetAtTime(0, AC.currentTime, .02); const b = bus; setTimeout(() => b.disconnect(), 200); bus = null; } };
  const pick = (m) => { stop(); mode = m; list = cues(m); [...q(".modes").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === m))); q(".say2").textContent = say[m] || ""; line.querySelectorAll("u").forEach((u) => u.remove()); q(".cues").innerHTML = ""; for (const [t, n] of list) { const u = document.createElement("u"), li = document.createElement("li"); u.style.left = t / dur * 100 + "%"; line.append(u); li.innerHTML = `<b>${t.toFixed(2)}</b>`; li.append(n); q(".cues").append(li); } paint(poster); };
  const go = async () => {
    try { AC ??= new AudioContext(); await AC.resume(); } catch (_) {}
    on = true; t0 = time() + .12;
    if (AC?.state === "running") { bus = AC.createGain(); bus.gain.value = .8; const c = AC.createDynamicsCompressor(); bus.connect(c); c.connect(AC.destination); for (const [t, , f, g = 1] of list) { const n = AC.createGain(); n.gain.value = g; n.connect(bus); f(n, t0 + t); } }
    const step = () => { if (!on) return; const t = time() - t0; if (t >= dur) { stop(); paint(dur - .001); return; } paint(Math.max(0, t)); raf = requestAnimationFrame(step); };
    step();
  };
  play.onclick = () => { if (on) { stop(); paint(poster); } else go(); };
  if (modes.length > 1) modes.forEach((n, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.onclick = () => { pick(i); go(); }; q(".modes").append(b); });
  pick(0);
};
const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, span = (t, a, b) => ease((t - a) / (b - a));
const set = (id, v) => document.getElementById(id).setAttribute("transform", v), alpha = (id, v) => document.getElementById(id).setAttribute("opacity", v);
