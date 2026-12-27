// Plays one drawn world (an SVG of 1600 x 900) with a camera that moves through it,.
// film({ dur, poster, cam: [[seconds, x, y, width], ...], draw: (t, camera) => {}, world: [x, y, width, height] })
const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clamp(x); return x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; }, span = (t, a, b) => ease((t - a) / (b - a)), out = (t, a, b) => 1 - (1 - clamp((t - a) / (b - a))) ** 4;
const $ = (i) => document.getElementById(i), at = (i, v) => $(i).setAttribute("transform", v), see = (i, v) => $(i).setAttribute("opacity", v);
const mix = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
const film = ({ dur, poster, cam, draw, world }) => {
  const svg = $("film"), bar = document.createElement("div"), box = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bar.className = "player"; bar.innerHTML = '<button type="button">Play</button><input type="range" min="0" step=".01" aria-label="Time in the video"><button type="button" aria-pressed="false">Show the camera</button>'; svg.after(bar);
  const [play, line, map] = bar.children; line.max = dur; box.setAttribute("fill", "none"); box.setAttribute("stroke", "#ff3b6b"); svg.append(box);
  let t = poster, on = false, last = 0, wide = false, fresh = true;
  const where = () => { let i = cam.findIndex(([a]) => a > t); if (i < 0) i = cam.length - 1; const a = cam[Math.max(0, i - 1)], b = cam[i], k = span(t, a[0], b[0]), w = Math.exp(Math.log(a[3]) * (1 - k) + Math.log(b[3]) * k); return [a[1] + (b[1] - a[1]) * k + Math.sin(t * .9) * w * .004, a[2] + (b[2] - a[2]) * k + Math.cos(t * .7) * w * .004, w]; };
  const paint = () => {
    const [x, y, w] = where(), h = w * 9 / 16; draw(t, [x, y, w]);
    svg.setAttribute("viewBox", wide ? world.join(" ") : `${x - w / 2} ${y - h / 2} ${w} ${h}`);
    box.setAttribute("visibility", wide ? "visible" : "hidden"); for (const [k, v] of [["x", x - w / 2], ["y", y - h / 2], ["width", w], ["height", h], ["stroke-width", world[2] / 160]]) box.setAttribute(k, v);
    line.value = t; play.textContent = on ? "Pause" : "Play";
  };
  const step = (now) => { if (!on) return; t += Math.min(.1, (now - last) / 1000); last = now; if (t >= dur) { t = dur - .01; on = false; } paint(); requestAnimationFrame(step); };
  play.onclick = () => { on = !on; if (on) { if (fresh || t > dur - .05) t = 0; fresh = false; last = performance.now(); requestAnimationFrame(step); } paint(); };
  line.oninput = () => { on = fresh = false; t = +line.value; paint(); };
  map.onclick = () => { wide = !wide; map.setAttribute("aria-pressed", String(wide)); map.textContent = wide ? "Back to the video" : "Show the camera"; paint(); };
  paint();
};

// Paper cutouts: every shape gets a white edge and a shadow, and moves in small steps like stop motion.
const PAPER = '<defs><pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><circle cx="6" cy="6" r="3.1" fill="#151515"/></pattern><pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#151515" stroke-width="2" opacity=".13"/></pattern></defs>';
const cut = (d, fill, dots = "") => `<path d="${d}" fill="#000" opacity=".2" transform="translate(9 13)" stroke="#000" stroke-width="18" stroke-linejoin="round"/><path d="${d}" fill="${fill}" stroke="#fff" stroke-width="18" stroke-linejoin="round" paint-order="stroke"/><path d="${d}" fill="${fill}"/>${dots ? `<path d="${dots === 1 ? d : dots}" fill="url(#dots)" opacity=".45"/>` : ""}`;
const jit = (t, n) => Math.sin(Math.floor(t * 8) * 12.9 + n * 7.3), drop = (id, t, a, x = 0, y = 0, n = 1) => { const k = out(t, a, a + .5); see(id, t >= a ? 1 : 0); at(id, `translate(${x} ${y - 160 * (1 - k)}) rotate(${(8 * (1 - k) + jit(t, n) * .5) * (n % 2 ? 1 : -1)})`); };
const mark = (id, t, a) => $(id).setAttribute("transform", `scale(${out(t, a, a + .6) || .001} 1)`);
