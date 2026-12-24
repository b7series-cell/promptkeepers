// Sprite stacking on a plain canvas: an object is a pile of flat pixel slices, drawn from the ground up.
// The rules (0.75 squash, 1 pixel per slice, one outline at the end) follow the sprite-stacking skill's instructions.
const SQUASH = 0.75;
const shade = (hex, k) => "#" + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("");
const canvasOf = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

// at(x, y, z) gives a color or nothing. The front points down (+y).
function makeStack(w, l, h, at) {
  const slices = [];
  for (let z = 0; z < h; z++) {
    const c = canvasOf(w, l), g = c.getContext("2d");
    for (let y = 0; y < l; y++) for (let x = 0; x < w; x++) {
      const color = at(x, y, z);
      if (!color) continue;
      // Sides are darker near the ground; the top of the pile keeps its full color.
      g.fillStyle = shade(color, at(x, y, z + 1) ? 0.76 + 0.16 * (z / h) : 1);
      g.fillRect(x, y, 1, 1);
    }
    slices.push(c);
  }
  return { w, l, h, slices };
}

const buffers = new Map();
function drawStack(g, stack, x, y, turn, gap = 1, outline = "#1d1a26") {
  const r = Math.ceil(Math.hypot(stack.w, stack.l) / 2) + 2, H = Math.ceil(r * 2 * SQUASH + stack.h * gap) + 4, key = r + ":" + H;
  if (!buffers.has(key)) buffers.set(key, [canvasOf(r * 2, H), canvasOf(r * 2, H)]);
  const [a, b] = buffers.get(key), p = a.getContext("2d"), q = b.getContext("2d");
  const foot = H - 2 - Math.round(r * SQUASH);
  p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, a.width, H); p.imageSmoothingEnabled = false;
  stack.slices.forEach((s, z) => {
    p.setTransform(1, 0, 0, 1, r, foot - Math.round(z * gap));
    p.scale(1, SQUASH); p.rotate(turn);
    p.drawImage(s, -stack.w / 2, -stack.l / 2);
  });
  q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, b.width, H);
  q.drawImage(a, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = outline; q.fillRect(0, 0, b.width, H);
  const px = Math.round(x) - r, py = Math.round(y) - foot;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(b, px + dx, py + dy);
  g.drawImage(a, px, py);
}

const inBox = (x, y, z, [x0, x1, y0, y1, z0, z1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
const inDisc = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

const MODELS = {
  tractor: () => makeStack(18, 28, 17, (x, y, z) => {
    const m = x < 9 ? x : 17 - x; // both sides are the same
    const wheel = (cy, r, depth) => m < depth && (y - cy) ** 2 + (z - r) ** 2 <= r * r ? ((y - cy) ** 2 + (z - r) ** 2 < (r * 0.45) ** 2 ? "#f2c230" : "#34323c") : null;
    const w = wheel(7, 5.2, 4) || (m > 0 && wheel(22, 3.2, 4));
    if (w) return w;
    if (m >= 5 && inBox(x, y, z, [0, 17, 13, 26, 3, 9])) return y === 26 ? (z > 5 && m < 7 ? "#fff3b0" : "#8b2a22") : m === 8 && z === 9 ? "#f3efe4" : "#d8402f";
    if (m >= 7 && inBox(x, y, z, [0, 17, 20, 21, 10, 13]) && x > 9) return "#55525e";
    if (m >= 4 && inBox(x, y, z, [0, 17, 3, 12, 3, 6])) return "#b93427";
    if (m >= 4 && inBox(x, y, z, [0, 17, 3, 12, 7, 13])) return (m === 4 && (y === 3 || y === 12)) ? "#d8402f" : "#9fd6e8";
    if (m >= 3 && inBox(x, y, z, [0, 17, 2, 13, 14, 15])) return "#f3efe4";
  }),
  cake: () => makeStack(27, 27, 24, (x, y, z) => {
    const c = 13, d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c);
    if (z < 2) return d <= 13 ? "#dfe5ec" : null;
    if (z < 11) return d > 11.4 ? null : z === 10 ? (d > 8 && Math.floor(a * 5) % 2 ? "#c93a55" : "#fff4f6") : z > 7 ? "#fff4f6" : z === 5 ? "#c93a55" : "#f2a0b5";
    if (z < 18) return d > 6.6 ? null : z === 17 ? "#fff4f6" : z > 14 ? "#fff4f6" : z === 13 ? "#c93a55" : "#f2a0b5";
    for (let i = 0; i < 5; i++) {
      const t = 0.3 + i * 1.257, cx = c + Math.round(4 * Math.cos(t)), cy = c + Math.round(4 * Math.sin(t));
      if (x >= cx && x <= cx + 1 && y >= cy && y <= cy + 1) return z < 21 ? ["#4aa3c7", "#f2c230", "#7bbf6a", "#b586d6", "#ef7d57"][i] : z < 23 ? "#ffb52e" : null;
    }
  }),
  lighthouse: () => makeStack(24, 24, 46, (x, y, z) => {
    const c = 11.5, d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c);
    if (z < 5) return d <= 11.5 - z * 0.7 + Math.sin(a * 5) * 0.8 ? (z === 4 || z === 3 ? "#7fae5a" : "#8b8791") : null;
    if (z < 33) {
      if (d > 7 - (z - 5) * 0.085) return null;
      if (z < 11 && Math.abs(x - c) < 2 && y > c) return "#6b4630";
      if ((z === 19 || z === 20 || z === 27 || z === 28) && Math.abs(x - c) < 1 && y > c) return "#2f3d55";
      return Math.floor((z - 5) / 6) % 2 ? "#d8402f" : "#fbf6ea";
    }
    if (z < 35) return d <= 6.6 ? "#3b3a48" : null;
    if (z < 40) return d <= 3.6 ? (Math.abs(x - c) < 1 || Math.abs(y - c) < 1 ? "#fff9d2" : "#ffd84d") : null;
    if (z < 45) return d <= 4.8 - (z - 40) ? "#d8402f" : null;
    return d < 1 ? "#3b3a48" : null;
  }),
  tree: () => makeStack(15, 15, 22, (x, y, z) => {
    const d = Math.hypot(x - 7, y - 7);
    if (z < 6) return d < 2 ? "#7a5136" : null;
    const r = 7 * Math.sqrt(Math.max(0, 1 - ((z - 13) / 8.5) ** 2)) + Math.sin(x * 2.1 + z) * 0.6;
    return d <= r ? ((x * 7 + y * 3 + z * 5) % 11 < 3 ? "#6fae4c" : "#4f9142") : null;
  }),
  hay: () => makeStack(12, 12, 9, (x, y, z) => ((x - 5.5) ** 2 + (z - 4.2) ** 2 <= 20 && y > 0 && y < 11 ? ((x - 5.5) ** 2 + (z - 4.2) ** 2 < 5 ? "#c99b3b" : "#e8c25a") : null)),
};
