// Reads parts aloud with the voices that the browser already has (from the Pipecat examples), and shares its sound context for effects.
// Without a voice, the words still light up in time.
const Call = (() => {
  const S = window.speechSynthesis;
  let run = 0, timer = 0, wake = null, A = null;
  const voices = () => (S ? S.getVoices().filter((v) => /^en/i.test(v.lang)) : []);
  S?.addEventListener?.("voiceschanged", voices); voices();
  const pick = (names) => { const L = voices(); for (const n of names) { const v = L.find((x) => x.name.includes(n)); if (v) return v; } return null; };
  const pair = () => {
    const L = voices(), bot = pick(["Samantha", "Aria", "Google US English", "Zira", "Karen"]) || L.find((v) => v.default) || L[0];
    const man = pick(["Daniel", "Google UK English Male", "Guy", "David", "Arthur", "Fred"]) || L.find((v) => v !== bot) || bot;
    const woman = pick(["Karen", "Moira", "Google UK English Female", "Tessa", "Jenny", "Hazel"]) || L.find((v) => v !== bot) || bot;
    return { bot, man, woman };
  };
  const stop = () => { run++; clearTimeout(timer); S?.cancel(); wake?.(); wake = null; };
  const wait = (s) => new Promise((r) => { wake = r; timer = setTimeout(r, s * 1000); });
  const say = (p) => new Promise((done) => {
    const v = pair()[p.who], rate = p.rate || 1, long = p.text.length * 68 / rate + 250;
    if (!v) { wake = done; timer = setTimeout(done, long); return; }
    const u = new SpeechSynthesisUtterance(p.text);
    u.voice = v; u.lang = v.lang; u.rate = rate; u.pitch = p.pitch ?? 1;
    wake = done; u.onend = u.onerror = done; timer = setTimeout(done, long * 3 + 3000);
    Call.now = u; // keeps the sentence alive until it ends
    S.speak(u);
  });
  const sound = () => { A ||= new (window.AudioContext || window.webkitAudioContext)(); A.resume(); return A; };
  const beep = (f, len, at = 0, vol = .12) => { const a = sound(), t = a.currentTime + at, g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.setValueAtTime(vol, t + len - .03); g.gain.linearRampToValueAtTime(0, t + len); g.connect(a.destination); for (const x of [].concat(f)) { const o = a.createOscillator(); o.frequency.value = x; o.connect(g); o.start(t); o.stop(t + len); } };
  // parts: {who, text, rate, pitch} or {wait: seconds} or {ring: true} or {end: true}. on(i) runs before each part.
  const play = async (parts, on, end) => {
    stop();
    const me = run;
    sound();
    if (S && parts[0].who === undefined) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; S.speak(u); } // phones allow a voice only after a tap
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      on?.(i, p);
      if (p.ring) { beep([440, 480], .9); beep([440, 480], .9, 1.5); await wait(2.7); }
      else if (p.end) { [0, .35, .7].forEach((x) => beep(425, .2, x)); await wait(1.1); }
      else if (p.wait !== undefined) await wait(p.wait);
      else await say(p);
      if (me !== run) return;
      clearTimeout(timer);
    }
    end?.();
  };
  addEventListener("pagehide", stop);
  return { play, stop, sound, has: () => voices().length > 0, none: "This browser has no English voice, so you only see the words in time." };
})();
