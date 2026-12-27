// Reads text with the voice that the browser already has. Without one, the words still light up in time.
const Voice = (() => {
  let timer = 0, run = 0, wake = null;
  const S = window.speechSynthesis, list = () => (S ? S.getVoices().filter((v) => /^en/i.test(v.lang)) : []);
  S?.addEventListener?.("voiceschanged", list); list();
  const stop = () => { run++; clearTimeout(timer); S?.cancel(); wake?.(); wake = null; };
  const wait = (ms) => new Promise((r) => { wake = r; timer = setTimeout(r, ms); });
  const one = (p) => new Promise((done) => {
    const v = list(), long = p.text.length * 70 / (p.rate || 1) + 250;
    if (!v.length || p.mute) { wake = done; timer = setTimeout(done, long); return; }
    const u = new SpeechSynthesisUtterance(p.text); u.voice = v.find((x) => x.localService) || v[0]; u.lang = u.voice.lang;
    u.rate = p.rate || 1; u.pitch = p.pitch ?? 1; u.volume = p.volume ?? 1; wake = done; u.onend = u.onerror = done; timer = setTimeout(done, long * 3 + 3000); S.speak(u);
  });
  // parts: [{text, rate, pitch, volume, pause (seconds after it)}]
  const play = async (parts, on, end) => {
    stop(); const me = run;
    for (let i = 0; i < parts.length; i++) { on?.(i); await one(parts[i]); clearTimeout(timer); if (me !== run) return; if (parts[i].pause) { on?.(-1 - i); await wait(parts[i].pause * 1000); if (me !== run) return; } }
    end?.();
  };
  addEventListener("pagehide", stop); return { play, stop, has: () => list().length > 0 };
})();
