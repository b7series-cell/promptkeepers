// A 16-second cartoon: flat drawn characters in a small 3D world. Every frame is a function of the time t.
import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const INK = "#2a2030";
const LENGTH = 16;
const LINES = [
  [0.2, 3.0, "Every morning, Bruno puts one loaf in the window."],
  [3.3, 6.2, "Every morning, the same gull comes to look."],
  [6.5, 9.4, "Today it takes the loaf. The loaf is too heavy."],
  [9.7, 12.4, "Bruno isn’t angry. He cuts the loaf in two."],
  [12.7, 15.6, "Now he puts two loaves in the window."],
];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t, a, b) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a, b, k) => a + (b - a) * k;

// ---- drawing the flat characters on canvases
const card = (w, h, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry((height * w) / h, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide }));
  const g = canvas.getContext("2d");
  g.lineJoin = g.lineCap = "round";
  return { mesh, paint: (f) => (g.clearRect(0, 0, w, h), g.save(), f(g), g.restore(), (texture.needsUpdate = true)) };
};
const shape = (g, fill, path, line = 9) => {
  g.beginPath();
  path(g);
  if (fill) (g.fillStyle = fill), g.fill();
  if (line) (g.strokeStyle = INK), (g.lineWidth = line), g.stroke();
};
const eye = (g, x, y, r, look, shut) => {
  if (shut) return shape(g, null, () => (g.moveTo(x - r, y), g.quadraticCurveTo(x, y + r * 0.7, x + r, y)), 8);
  shape(g, "#fff", () => g.arc(x, y, r, 0, 7), 7);
  shape(g, INK, () => g.arc(x + look[0] * r * 0.4, y + look[1] * r * 0.4, r * 0.46, 0, 7), 0);
};
const loaf = (g, x, y, s, half) => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  shape(g, "#d98b3c", () => (g.moveTo(-90, 30), g.bezierCurveTo(-110, -50, half ? 0 : 110, -50, half ? 0 : 90, 30), g.closePath()));
  for (const cx of half ? [-48] : [-45, 0, 45]) shape(g, null, () => (g.moveTo(cx - 12, -22), g.lineTo(cx + 10, 4)), 7);
  if (half) shape(g, "#fbe6bd", () => g.ellipse(0, 2, 15, 30, 0, 0, 7), 7);
  g.restore();
};

function baker(g, t) {
  const blink = t % 3.1 < 0.12;
  const breathe = Math.sin(t * 2.4) * 4;
  const shock = ease(t, 6.9, 7.2) * (1 - ease(t, 9.3, 9.8));
  const smile = ease(t, 10.2, 10.8);
  const reach = ease(t, 0.5, 1.2) * (1 - ease(t, 1.9, 2.5)) + ease(t, 10.0, 10.4) * (1 - ease(t, 12.0, 12.5)) + ease(t, 12.9, 13.4) * (1 - ease(t, 14.0, 14.6));
  g.translate(200, 0);
  // body and apron
  shape(g, "#3c6e91", () => (g.moveTo(-105, 600), g.bezierCurveTo(-130, 360 + breathe, -90, 300 + breathe, 0, 300 + breathe), g.bezierCurveTo(90, 300 + breathe, 130, 360 + breathe, 105, 600), g.closePath()));
  shape(g, "#fdf3df", () => g.roundRect(-66, 385 + breathe, 132, 230, 22));
  // arms
  for (const s of [-1, 1]) {
    const hx = s * mix(118, 62, reach) , hy = mix(520, 452, reach) - shock * 210;
    shape(g, null, () => (g.moveTo(s * 98, 372 + breathe), g.quadraticCurveTo(s * 160, 440 - shock * 60, hx + s * shock * 40, hy)), 50);
    g.strokeStyle = "#3c6e91"; g.lineWidth = 34; g.stroke();
    shape(g, "#f2b98e", () => g.arc(hx + s * shock * 40, hy, 27, 0, 7));
  }
  // head
  g.translate(0, breathe * 1.4 - shock * 12);
  shape(g, "#f2b98e", () => g.ellipse(0, 210, 92, 96, 0, 0, 7));
  shape(g, "#fff", () => (g.moveTo(-84, 140), g.lineTo(-84, 98), g.bezierCurveTo(-150, 60, -90, -10, -40, 26), g.bezierCurveTo(-20, -30, 60, -20, 50, 26), g.bezierCurveTo(110, 0, 140, 70, 84, 98), g.lineTo(84, 140), g.closePath()));
  const look = t < 3.2 ? [0.3, 0.8] : t < 9.6 ? [1, -0.1] : [0.5, 0.7];
  eye(g, -34, 196, 20 + shock * 6, look, blink);
  eye(g, 36, 196, 20 + shock * 6, look, blink);
  shape(g, "#e79a78", () => g.ellipse(4, 226, 19, 15, 0, 0, 7), 7);
  if (shock > 0.4) shape(g, "#7a2f35", () => g.ellipse(2, 280, 15, 18, 0, 0, 7), 7);
  else shape(g, null, () => (g.moveTo(-24, 272), g.quadraticCurveTo(2, 272 + 8 + smile * 20, 28, 272)), 8);
  shape(g, "#5d3a28", () => (g.moveTo(2, 246), g.bezierCurveTo(-20, 232, -64, 244, -72, 262), g.bezierCurveTo(-40, 274, -14, 268, 2, 254), g.bezierCurveTo(18, 268, 44, 274, 76, 262), g.bezierCurveTo(68, 244, 24, 232, 2, 246)), 6);
}

function gull(g, t) {
  const pull = ease(t, 7.2, 7.6) * (1 - ease(t, 9.2, 9.6));
  const flying = t < 4.3 || pull > 0.2;
  const flap = flying ? Math.sin(t * (pull > 0.2 ? 34 : 15)) : 0;
  const tilt = !flying ? Math.sin(t * 2.1) * 0.05 + ease(t, 5, 5.3) * (1 - ease(t, 5.8, 6.1)) * 0.22 : 0;
  g.translate(200, 200);
  g.rotate(tilt);
  if (!flying) for (const x of [-14, 20]) shape(g, null, () => (g.moveTo(x, 70), g.lineTo(x, 118), g.lineTo(x - 18, 122)), 9);
  shape(g, "#b9c3cf", () => (g.moveTo(80, 10), g.lineTo(150, -4), g.lineTo(138, 34), g.closePath()));
  shape(g, "#fff", () => g.ellipse(14, 24, 96, 58, -0.12, 0, 7));
  shape(g, "#fff", () => g.ellipse(-62, -44, 50, 48, 0, 0, 7));
  shape(g, "#fff", () => (g.moveTo(-88, -10), g.quadraticCurveTo(-40, -4, -24, -26)), 0);
  shape(g, "#f3a73b", () => (g.moveTo(-104, -52), g.lineTo(-160, -32), g.lineTo(-102, -22), g.closePath()));
  eye(g, -74, -54, 14, pull > 0.2 ? [-0.6, 0.9] : [-1, 0.3], pull > 0.5 || t % 2.7 < 0.1);
  if (flying) shape(g, "#9eabba", () => (g.moveTo(-24, 14), g.quadraticCurveTo(20, 14 - flap * 170, 116, -flap * 130), g.quadraticCurveTo(70, 34, 40, 38), g.closePath()));
  else shape(g, "#9eabba", () => (g.moveTo(-22, 8), g.bezierCurveTo(20, -20, 90, -4, 118, 30), g.bezierCurveTo(60, 62, 0, 54, -22, 8)));
}

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  stage.prepend(renderer.domElement);
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "A cartoon about a baker and a gull. The captions tell the story.");
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#8fd0ea");
  scene.fog = new THREE.Fog("#bfe3ee", 16, 46);
  const camera = new THREE.PerspectiveCamera(36, 9 / 16, 0.1, 90);
  scene.add(new THREE.HemisphereLight(0xf2f6ff, 0xd9b68c, 2.7));
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.9);
  sun.position.set(6, 9, 8);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const lines = new THREE.LineBasicMaterial({ color: INK });
  const add = (geometry, color, [x, y, z], ink = true) => {
    const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (ink) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), lines));
    scene.add(m);
    return m;
  };
  const box = (w, h, d, color, at, ink) => add(new THREE.BoxGeometry(w, h, d), color, at, ink);
  // street, sea and the row of houses
  box(60, 0.2, 9, "#e6cfa4", [0, -0.1, 2], false);
  for (let i = 0; i < 40; i++) box(0.9, 0.05, 0.5, i % 3 ? "#d9bd8c" : "#efdcb6", [-9 + ((i * 2.37) % 18), 0.02, 0.9 + ((i * 1.31) % 5)], false);
  const house = (x, w, h, wall, roof) => {
    box(w, h, 3, wall, [x, h / 2, -2], true);
    const r = add(new THREE.ConeGeometry(w * 0.78, 1.7, 4), roof, [x, h + 0.85, -2]);
    r.rotation.y = Math.PI / 4;
    r.scale.z = 0.8;
    for (const dx of [-w / 4, w / 4]) box(0.7, 0.9, 0.1, "#5f7f94", [x + dx, h - 1.1, -0.46]);
  };
  house(-5.4, 3.4, 5.6, "#e8836b", "#7b4a56");
  house(5.3, 3.2, 6.2, "#7fb7a4", "#4e6a77");
  house(9.2, 3.4, 5, "#f0c05e", "#a5533f");
  house(-9.4, 3.6, 6.4, "#9c8fc4", "#5a4a78");
  // the bakery, with a real opening
  const WALL = "#f6d9a8";
  box(1.5, 5.2, 3, WALL, [-2.55, 2.6, -2]);
  box(1.5, 5.2, 3, WALL, [2.55, 2.6, -2]);
  box(3.6, 1.2, 3, WALL, [0, 0.6, -2]);
  box(3.6, 1.3, 3, WALL, [0, 4.55, -2]);
  box(3.6, 3.2, 0.1, "#8a5a3c", [0, 2.7, -3.4], false);
  for (const y of [2.5, 3.1]) box(3.2, 0.08, 0.5, "#5f3b28", [0, y, -3.1]);
  for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.2, 14, 10), "#d98b3c", [-1.3 + i * 0.62, 2.68, -3.05], false);
  const roof = add(new THREE.ConeGeometry(5.1, 2, 4), "#b5503c", [0, 6.2, -2]);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.75;
  roof.castShadow = false;
  box(4.1, 0.16, 1.1, "#a86c42", [0, 1.26, -0.2]);
  for (let i = 0; i < 8; i++) {
    const a = box(0.52, 0.08, 1.3, i % 2 ? "#fff6e6" : "#d8483c", [-1.82 + i * 0.52, 4.1, 0.05]);
    a.rotation.x = 0.5;
  }
  for (const x of [-2.6, 2.6]) {
    box(1, 0.5, 0.6, "#8c5a3a", [x, 0.25, 0]);
    for (let i = 0; i < 3; i++) add(new THREE.IcosahedronGeometry(0.27, 1), ["#5d9a52", "#e76f7a", "#6fae5c"][i], [x - 0.3 + i * 0.3, 0.68, 0], false);
  }
  const clouds = [[-5, 11, -18, 1.3], [4, 13, -20, 1.7], [11, 10, -16, 1]].map(([x, y, z, s]) => {
    const g = new THREE.Group();
    for (const [dx, r] of [[-1.2, 0.8], [0, 1.2], [1.3, 0.9]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshBasicMaterial({ color: "#fff", fog: false }));
      m.position.x = dx;
      m.scale.y = 0.7;
      g.add(m);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    scene.add(g);
    return g;
  });

  const bruno = card(400, 620, 3.2);
  bruno.mesh.position.set(-0.45, 1.98, -1.25);
  scene.add(bruno.mesh);
  const bird = card(400, 400, 1.5);
  scene.add(bird.mesh);
  const breads = [0, 1].map(() => {
    const b = card(240, 140, 0.62);
    scene.add(b.mesh);
    return b;
  });

  const SHOTS = [
    // from, camera start, camera end, look at start, look at end
    [0, [2.6, 3.4, 11.5], [1.0, 2.8, 7.6], [0, 2.7, -1], [0, 2.4, -1]],
    [3.2, [3.8, 3.0, 7.4], [2.7, 2.5, 5.9], [0.9, 2.3, -0.4], [0.8, 2.2, -0.4]],
    [6.4, [-0.8, 2.0, 6.6], [0.2, 2.9, 7.6], [0.5, 2.4, -0.3], [0.7, 3.0, -0.2]],
    [9.6, [-1.0, 2.8, 7.2], [0.2, 2.6, 6.6], [0.3, 2.4, -0.7], [0.4, 2.3, -0.7]],
    [12.6, [0.4, 2.4, 5.8], [2.8, 4.4, 12.5], [0.2, 2.2, -0.6], [0, 3.1, -1]],
  ];
  const frame = (t) => {
    const n = SHOTS.findLastIndex((s) => t >= s[0]);
    const [from, a, b, c, d] = SHOTS[n];
    const k = ease(t, from, SHOTS[n + 1]?.[0] ?? LENGTH);
    camera.position.set(...a.map((v, i) => mix(v, b[i], k)));
    camera.lookAt(...c.map((v, i) => mix(v, d[i], k)));
    bruno.paint((g) => baker(g, t));
    bird.paint((g) => gull(g, t));
    // the gull: lands, lifts the loaf a little, comes back down
    const land = ease(t, 2.9, 4.3);
    const pull = ease(t, 7.2, 7.8) * (1 - ease(t, 8.9, 9.4));
    const shake = pull * Math.sin(t * 40) * 0.03;
    bird.mesh.position.set(mix(6, 1.35, land) - ease(t, 6.6, 7.0) * 0.1 + shake, mix(6, 1.98, land) + pull * 0.75, 0.22);
    bird.mesh.visible = t > 2.7;
    const cut = ease(t, 10.6, 11.0);
    const whole = t < 10.6;
    const second = ease(t, 13.0, 13.6);
    breads[0].paint((g) => loaf(g, 120, 82, 1, !whole && t < 12.6));
    breads[1].paint((g) => (g.translate(120, 0), t < 12.6 && g.scale(-1, 1), loaf(g, 0, 82, 1, t < 12.6)));
    const put = ease(t, 0.6, 1.5);
    breads[0].mesh.position.set((t < 12.6 ? 0.55 : -0.05) - cut * (t < 12.6 ? 0.12 : 0) + shake, mix(2.3, 1.62, put) + pull * 0.42, mix(-1, 0.16, put));
    breads[0].mesh.rotation.z = pull * -0.16;
    breads[1].mesh.visible = !whole;
    breads[1].mesh.position.set(t < 12.6 ? 0.6 + cut * 0.35 : 0.72, t < 12.6 ? 1.62 : mix(2.2, 1.62, second), t < 12.6 ? 0.17 : mix(-1, 0.17, second));
    clouds.forEach((g, i) => (g.position.x = [-5, 4, 11][i] + t * 0.12));
    renderer.render(scene, camera);

    const line = LINES.find(([s, e]) => t >= s && t <= e + 0.25);
    const box = $("cap");
    if (!line) return void box.replaceChildren();
    const words = line[2].split(" ");
    // Longer words take longer to say.
    const total = words.reduce((sum, w) => sum + w.length + 2, 0);
    let sum = 0;
    box.replaceChildren(
      ...words.flatMap((w) => {
        const at = line[0] + ((line[1] - line[0]) * sum) / total;
        sum += w.length + 2;
        const till = line[0] + ((line[1] - line[0]) * sum) / total;
        return [Object.assign(document.createElement("span"), { textContent: w, className: t >= at && t < till ? "on" : "" }), " "];
      }),
    );
  };

  let t = 0;
  let playing = false;
  let before = 0;
  const size = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    frame(t);
  };
  const seek = (to) => {
    t = clamp(to, 0, LENGTH);
    $("time").value = t;
    $("clock").textContent = `${Math.floor(t)} of ${LENGTH} seconds`;
    frame(t);
  };
  const play = (on) => {
    playing = on;
    $("play").textContent = on ? "Pause" : t >= LENGTH ? "Play again" : "Play";
    if (!on) return;
    if (t >= LENGTH) seek(0);
    before = performance.now();
    requestAnimationFrame(tick);
  };
  const tick = (now) => {
    if (!playing) return;
    seek(t + Math.min(0.1, (now - before) / 1000));
    before = now;
    if (t >= LENGTH) return play(false);
    requestAnimationFrame(tick);
  };
  $("play").addEventListener("click", () => play(!playing));
  $("time").addEventListener("input", (e) => (play(false), seek(+e.target.value)));
  window.seekTo = seek;
  new ResizeObserver(size).observe(stage);
  seek(1.6);
}

try {
  start();
} catch (error) {
  console.warn(error);
  stage.style.cssText += ";display:grid;place-items:center;padding:24px;text-align:center";
  stage.textContent = "Your browser can’t show 3D here. Try Chrome, Edge or Safari on another device.";
}
