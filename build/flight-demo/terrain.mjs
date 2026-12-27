// Makes the mountains of the flight example: ridged noise with domain warping, then water erosion.
// Run: node build/flight-demo/terrain.mjs   (a few seconds)
// Writes assets/demos/flight-prompts/terrain.png. Height = red * 256 + green. The map repeats in both directions.
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const W = 384, H = 768; // 64 x 128 units in the game
const DROPS = 1_000_000;
const LOW = -2, HIGH = 15; // the range of heights that the picture can hold
let seed = 7;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Gradient noise that repeats after (px, py) cells.
const GRAD = Array.from({ length: 4096 }, () => rnd() * Math.PI * 2).map((a) => [Math.cos(a), Math.sin(a)]);
const hash = (x, y, s) => (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + s * 1274126177) >>> 0;
const grad = (x, y, s) => {
  let h = hash(x, y, s);
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return GRAD[(h ^ (h >>> 16)) & 4095];
};
function noise(x, y, px, py, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const dot = (i, j) => {
    const g = grad(mod(x0 + i, px), mod(y0 + j, py), s);
    return g[0] * (fx - i) + g[1] * (fy - j);
  };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = dot(0, 0) + (dot(1, 0) - dot(0, 0)) * u, b = dot(0, 1) + (dot(1, 1) - dot(0, 1)) * u;
  return (a + (b - a) * v) * 1.5;
}

const h = new Float32Array(W * H);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const u = i / W, v = j / H;
    const wx = noise(u * 4, v * 8, 4, 8, 1) * 0.055, wy = noise(u * 4, v * 8, 4, 8, 2) * 0.03;
    let sum = 0, amp = 1, carry = 1, total = 0;
    for (let o = 0, f = 5; o < 6; o++, f *= 2) {
      const n = Math.max(0, 1 - Math.abs(noise((u + wx) * f, (v + wy) * f * 2, f, f * 2, 10 + o))) ** 2.2;
      sum += n * amp * carry;
      total += amp;
      carry = Math.min(1, n * 1.3);
      amp *= 0.5;
    }
    // The flight path stays free of rock. The same curve is in flight.js.
    const mid = 32 + 5 * Math.sin(v * Math.PI * 4) + 2 * Math.sin(v * Math.PI * 10 + 1);
    const off = Math.abs(u * 64 - mid) + noise(u * 12, v * 24, 12, 24, 3) * 1.6;
    const wall = smooth(3.4, 13, off) * 0.8 + smooth(6, 30, off) * 0.35;
    h[j * W + i] = -1.6 + 2.2 * smooth(2.6, 5, off) + wall * (1.2 + 10.5 * (sum / total) ** 1.3 * 1.25) * (0.75 + 0.5 * noise(u * 3, v * 6, 3, 6, 4) + 0.15);
  }

const before = h.slice();

// Water erosion: each drop runs downhill, takes rock where it is fast and leaves it where it is slow.
// A drop never moves more than one cell at a time, so one step back is enough to wrap around.
const at = (x, y) => (y < 0 ? y + H : y >= H ? y - H : y) * W + (x < 0 ? x + W : x >= W ? x - W : x);
let gx = 0, gy = 0;
const slope = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = h[at(i, j)], b = h[at(i + 1, j)], c = h[at(i, j + 1)], d = h[at(i + 1, j + 1)];
  gx = (b - a) * (1 - v) + (d - c) * v;
  gy = (c - a) * (1 - u) + (d - b) * u;
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
};
const BRUSH = [];
for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const w = 2.5 - Math.hypot(x, y); if (w > 0) BRUSH.push([x, y, w]); }
const brushSum = BRUSH.reduce((a, b) => a + b[2], 0);
const BX = Int32Array.from(BRUSH, (b) => b[0]), BY = Int32Array.from(BRUSH, (b) => b[1]), BW = Float64Array.from(BRUSH, (b) => b[2] / brushSum);
for (let n = 0; n < DROPS; n++) {
  let x = rnd() * W, y = rnd() * H, dx = 0, dy = 0, speed = 1, water = 1, load = 0;
  for (let life = 0; life < 36; life++) {
    const here = slope(x, y);
    if (here < 0) break;
    dx = dx * 0.08 - gx * 0.92;
    dy = dy * 0.08 - gy * 0.92;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) break;
    dx /= len; dy /= len;
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    x += dx; y += dy;
    if (x < 0) x += W; else if (x >= W) x -= W;
    if (y < 0) y += H; else if (y >= H) y -= H;
    const fall = slope(x, y) - here;
    const room = Math.max(-fall, 0.01) * speed * water * 2;
    if (load > room || fall > 0) {
      const drop = fall > 0 ? Math.min(fall, load) : (load - room) * 0.12;
      load -= drop;
      h[at(i, j)] += drop * (1 - u) * (1 - v); h[at(i + 1, j)] += drop * u * (1 - v);
      h[at(i, j + 1)] += drop * (1 - u) * v; h[at(i + 1, j + 1)] += drop * u * v;
    } else {
      const take = Math.min((room - load) * 0.16, -fall);
      for (let k = 0; k < BW.length; k++) h[at(i + BX[k], j + BY[k])] -= take * BW[k];
      load += take;
    }
    speed = Math.sqrt(Math.max(0, speed * speed - fall * 4));
    water *= 0.98;
  }
}
// Keep part of the first shape, or the high valleys fill up and turn flat.
for (let p = 0; p < h.length; p++) h[p] = h[p] * 0.7 + before[p] * 0.3;
// Slopes that are too steep slide down.
const cell = 64 / W, most = Math.tan((66 * Math.PI) / 180) * cell;
for (let pass = 0; pass < 12; pass++)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const p = j * W + i, q = at(i + a, j + b), over = h[p] - h[q] - most;
    if (over > 0) { h[p] -= over * 0.25; h[q] += over * 0.25; }
  }

let lo = 99, hi = -99;
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const y = h[j * W + i];
  lo = Math.min(lo, y); hi = Math.max(hi, y);
  const q = Math.round(Math.min(1, Math.max(0, (y - LOW) / (HIGH - LOW))) * 65535), p = j * (W * 3 + 1) + 1 + i * 3;
  raw[p] = q >> 8; raw[p + 1] = q & 255;
}
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
const head = Buffer.alloc(13);
head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
writeFileSync(new URL("../../assets/demos/flight-prompts/terrain.png", import.meta.url), Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
]));
console.log("heights from", lo.toFixed(2), "to", hi.toFixed(2));
