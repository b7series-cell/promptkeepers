// Runs one moving picture on a canvas, with a button to stop it. It stands still when the visitor asks for less motion.
// stage({ w, h, poster, draw: (c, t) => {} }) t = seconds
const $ = (i) => document.getElementById(i), TAU = Math.PI * 2, rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, sheet = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); return c; };
const line = (c, p, close) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); close && c.closePath(); };
const stage = ({ w, h, poster = 0, draw }) => {
  const cv = $("v"), c = cv.getContext("2d"), b = $("go"); cv.width = w; cv.height = h; let t = poster, last = 0, on = !matchMedia("(prefers-reduced-motion:reduce)").matches;
  const paint = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; draw(c, t); }, loop = (n) => { if (!on) return; t += Math.min(.1, Math.max(0, n - last) / 1000); last = n; paint(); requestAnimationFrame(loop); }, name = () => (b.textContent = on ? "Stop" : "Play");
  b.onclick = () => { on = !on; name(); if (on) { last = performance.now(); requestAnimationFrame(loop); } }; name(); paint(); if (on) { last = performance.now(); requestAnimationFrame(loop); } return { paint, get on() { return on; } };
};
