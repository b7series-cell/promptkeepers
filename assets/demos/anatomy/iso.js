// Small kit for the machines: solids seen from one corner. x goes right and down, y goes left and down, z goes up.
const X = .866, P = (x, y, z) => [(x - y) * X, (x + y) * .5 - z];
const tone = (c, k) => "#" + [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))).toString(16).padStart(2, "0"); }).join("");
const poly = (p, c, more = "") => `<path d="M${p.map((q) => P(...q).map((v) => v.toFixed(1)).join(" ")).join("L")}z" fill="${c}" ${more}/>`;
const box = (x, y, z, w, d, h, c, more = "") => poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], tone(c, .25), more) + poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], c, more) + poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], tone(c, -.28), more);
const cyl = (x, y, z, r, h, c, more = "") => { const [a, b] = P(x, y, z), R = r * 1.2247, Q = R * .5774; return `<path d="M${a - R} ${b - h}V${b}A${R} ${Q} 0 0 0 ${a + R} ${b}V${b - h}z" fill="${c}" ${more}/><path d="M${a + R * .35} ${b - h}V${b + Q * .93}A${R} ${Q} 0 0 0 ${a + R} ${b}V${b - h}z" fill="${tone(c, -.25)}" ${more}/><ellipse cx="${a}" cy="${b - h}" rx="${R}" ry="${Q}" fill="${tone(c, .28)}" ${more}/>`; };
// Puts flat drawings and words on the front of a solid (its left side as you look at it). Inside, x goes along the solid and y goes down.
const front = (x, y, z, inner) => { const [a, b] = P(x, y, z); return `<g transform="matrix(.866 .5 0 1 ${a.toFixed(1)} ${b.toFixed(1)})">${inner}</g>`; };
const shade = (x, y, w, d) => poly([[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]], "#000000", 'opacity=".13"');
const $ = (i) => document.getElementById(i), ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
// Runs f(k) with k from 0 to 1. With reduced motion, it goes to the end at once.
let job = 0; const glide = (ms, f, end) => { const me = ++job, s = performance.now(); if (matchMedia("(prefers-reduced-motion:reduce)").matches) { f(1); end?.(); return; } const go = (n) => { if (me !== job) return; const k = Math.min(1, Math.max(0, n - s) / ms); f(k); k < 1 ? requestAnimationFrame(go) : end?.(); }; requestAnimationFrame(go); };
