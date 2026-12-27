// Shared by the paintings: paints a picture in stages, keeps each stage, and lets you step through them.
// painting({ label, stages: [[name, (c, R) => {}], ...], again: "button text", font: ["40px Name", "letters"] }) with c = 2D context (1200 x 800), R = random numbers from a seed.
const W = 1200, H = 800;
const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Smooth random hills: a few waves of random height added together.
const hills = (R, n = 5) => { const w = Array.from({ length: n }, (_, i) => [R() * 6.28, (1.1 + R() * .9) * 2 ** i, .5 ** i]); return (x) => w.reduce((s, [p, f, a]) => s + Math.sin(x / W * 6.28 * f * .5 + p) * a, 0) / 1.6; };
const canvas = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
const grain = (c, R, amount, n = 26000) => { for (let i = 0; i < n; i++) { c.fillStyle = R() < .5 ? `rgba(0,0,0,${amount * R()})` : `rgba(255,255,255,${amount * 1.6 * R()})`; c.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2); } };
const painting = async ({ label, stages, again, font }) => {
  await Promise.race([font ? document.fonts.load(font[0], font[1]).catch(() => {}) : 0, new Promise((r) => setTimeout(r, 1500))]);
  const main = document.querySelector("main"), view = canvas(), v = view.getContext("2d"), bar = document.createElement("div"), steps = document.createElement("div");
  view.setAttribute("role", "img"); view.setAttribute("aria-label", label); bar.className = "bar go"; steps.className = "steps"; main.append(view, bar, steps);
  let shots = [], seed = 7, raf = 0, at = 0;
  const make = () => { const c = canvas(), x = c.getContext("2d"), R = seeded(seed); shots = stages.map(([, f]) => { x.save(); f(x, R); x.restore(); const s = canvas(); s.getContext("2d").drawImage(c, 0, 0); return s; }); };
  const mark = (i) => { at = i; [...steps.children].forEach((b, j) => b.setAttribute("aria-pressed", String(i === j))); };
  const show = (i) => { cancelAnimationFrame(raf); v.globalAlpha = 1; v.drawImage(shots[i], 0, 0); mark(i); };
  const button = (t, f, to) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = f; to.append(b); return b; };
  button("Watch it being painted", () => {
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return show((at + 1) % stages.length);
    cancelAnimationFrame(raf); const t0 = performance.now(), each = 1500; let was = -1;
    const step = (now) => {
      const t = Math.max(0, now - t0) / each, i = Math.floor(t);
      if (i >= stages.length) return show(stages.length - 1);
      if (i !== was) { was = i; mark(i); }
      v.globalAlpha = 1; if (i) v.drawImage(shots[i - 1], 0, 0); else { v.fillStyle = "#fff"; v.fillRect(0, 0, W, H); }
      v.globalAlpha = Math.min(1, (t - i) * 1.5); v.drawImage(shots[i], 0, 0); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }, bar);
  if (again) button(again, () => { seed++; make(); show(stages.length - 1); }, bar);
  stages.forEach(([n], i) => button(`${i + 1}. ${n}`, () => show(i), steps));
  make(); show(stages.length - 1);
};
