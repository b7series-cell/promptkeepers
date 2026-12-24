// A small pottery studio, twice: as the plain boxes a room scan gives, and rebuilt as editable shapes.
import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const W = 4.2; // meters, left to right
const D = 3.4; // front to back
const H = 2.6;
const EYE = 1.55;

const SAY = {
  dollhouse: "The walls nearest to you disappear, so you can look in. Drag to turn the room.",
  walk: "You stand inside, with your eyes at 1.55 meters. Drag to look around, and use the buttons or the arrow keys to walk.",
  overhead: "Straight down, like a floor plan. Drag to turn it.",
  wireframe: "Every shape without its surface. This shows how much was built. Drag to turn it.",
};

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  stage.append(canvas);
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8f80, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(3, 7, 4);
  scene.add(sun);

  const mats = new Map();
  const mat = (color, more = {}) => {
    const key = color + JSON.stringify(more);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...more }));
    return mats.get(key);
  };
  const box = (to, w, h, d, x, y, z, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y + h / 2, z);
    to.add(b);
    return b;
  };
  const round = (to, r1, r2, h, x, y, z, m) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 32), m);
    c.position.set(x, y + h / 2, z);
    to.add(c);
    return c;
  };
  const SHAPES = [
    [[0, 0], [0.5, 0], [0.8, 0.35], [0.75, 0.75], [0.4, 1], [0.5, 1.15]],
    [[0, 0], [0.45, 0], [0.95, 0.6], [1, 0.75]],
    [[0, 0], [0.6, 0], [0.65, 1], [0.6, 1]],
    [[0, 0], [0.4, 0], [0.9, 0.5], [0.3, 1], [0.28, 1.5], [0.42, 1.6]],
  ];
  const pot = (to, kind, size, x, y, z, color) => {
    const g = new THREE.LatheGeometry(SHAPES[kind].map(([a, b]) => new THREE.Vector2(a * size, b * size)), 28);
    const p = new THREE.Mesh(g, mat(color, { side: THREE.DoubleSide, roughness: 0.45 }));
    p.position.set(x, y, z);
    to.add(p);
  };

  // Walls, each with the direction that points out of the room.
  const plaster = mat(0xe9e2d5);
  const shell = new THREE.Group();
  scene.add(shell);
  box(shell, W + 0.2, 0.08, D + 0.2, 0, -0.08, 0, mat(0xb98f66));
  for (let i = 1; i < 14; i++) box(shell, 0.012, 0.004, D, -W / 2 + i * 0.3, 0, 0, mat(0x96704d));
  const ceiling = box(shell, W, 0.05, D, 0, H, 0, mat(0xf4f0e8));
  const wall = (nx, nz) => {
    const g = new THREE.Group();
    g.userData.out = new THREE.Vector3(nx, 0, nz);
    shell.add(g);
    return g;
  };
  const [back, front, left, right] = [wall(0, -1), wall(0, 1), wall(-1, 0), wall(1, 0)];
  const T = 0.1;
  // Back wall with a window, 1.5 by 1.1 m.
  box(back, 0.7, H, T, -1.75, 0, -D / 2 - T / 2, plaster);
  box(back, 2.0, H, T, 1.1, 0, -D / 2 - T / 2, plaster);
  box(back, 1.5, 0.95, T, -0.65, 0, -D / 2 - T / 2, plaster);
  box(back, 1.5, 0.55, T, -0.65, 2.05, -D / 2 - T / 2, plaster);
  box(back, 1.5, 1.1, 0.02, -0.65, 0.95, -D / 2 - 0.06, mat(0xbfe0ee, { transparent: true, opacity: 0.45, roughness: 0.1 }));
  const white = mat(0xfaf8f3);
  for (const x of [-1.38, -0.65, 0.08]) box(back, 0.05, 1.1, 0.07, x, 0.95, -D / 2 - 0.03, white);
  for (const y of [0.93, 2.02]) box(back, 1.56, 0.05, 0.14, -0.65, y, -D / 2 + 0.01, white);
  box(left, T, H, D, -W / 2 - T / 2, 0, 0, plaster);
  box(right, T, H, D, W / 2 + T / 2, 0, 0, plaster);
  // Front wall with a door, 0.9 by 2.05 m.
  box(front, 2.95, H, T, -0.625, 0, D / 2 + T / 2, plaster);
  box(front, 0.35, H, T, 1.925, 0, D / 2 + T / 2, plaster);
  box(front, 0.9, H - 2.05, T, 1.3, 2.05, D / 2 + T / 2, plaster);
  box(front, 0.88, 2.04, 0.05, 1.3, 0, D / 2 + 0.03, mat(0x2f6f73));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), mat(0xd9b45b, { metalness: 0.5 }));
  knob.position.set(0.98, 1, D / 2 - 0.02);
  front.add(knob);

  // Furniture. Each group becomes one box in the "What the scan gives" view.
  const things = [];
  const thing = (name) => {
    const g = new THREE.Group();
    scene.add(g);
    things.push({ name, g });
    return g;
  };
  const oak = mat(0xc79a62);
  const steel = mat(0xb9bdc2, { metalness: 0.4, roughness: 0.4 });
  const dark = mat(0x34363b);
  const COLORS = [0xd8c3a0, 0x3f7f86, 0xb5583a, 0xefe8da, 0x5b6b8c, 0xc98f3c];

  const table = thing("Work table");
  box(table, 1.4, 0.06, 0.7, -0.65, 0.8, -1.3, oak);
  for (const x of [-1.29, -0.01]) for (const z of [-1.59, -1.01]) box(table, 0.07, 0.8, 0.07, x, 0, z, oak);
  box(table, 1.26, 0.03, 0.56, -0.65, 0.22, -1.3, oak);
  box(table, 0.34, 0.12, 0.24, -1.05, 0.86, -1.3, mat(0x9a7b66));
  pot(table, 1, 0.13, -0.55, 0.86, -1.35, 0x3f7f86);
  pot(table, 0, 0.12, -0.2, 0.86, -1.25, 0xb5583a);
  round(table, 0.05, 0.05, 0.13, 0, 0.86, -1.48, mat(0xefe8da));
  for (const [dx, tilt] of [[-0.02, 0.18], [0.02, -0.15], [0, 0.05]]) round(table, 0.007, 0.007, 0.26, dx, 0.88, -1.48, oak).rotation.z = tilt;

  const shelf = thing("Shelf");
  for (const z of [-0.75, 0.75]) box(shelf, 0.34, 2, 0.04, -1.92, 0, z, oak);
  for (let r = 0; r < 5; r++) {
    const y = 0.08 + r * 0.46;
    box(shelf, 0.34, 0.035, 1.5, -1.92, y, 0, oak);
    if (r < 4) for (let i = 0; i < 5; i++) pot(shelf, (i * 2 + r) % 4, 0.105 + ((i + r) % 3) * 0.015, -1.92, y + 0.035, -0.56 + i * 0.28, COLORS[(i + r * 2) % 6]);
  }

  const wheel = thing("Pottery wheel");
  box(wheel, 0.6, 0.42, 0.62, 0.15, 0.08, 0.35, mat(0x4d7f9e));
  box(wheel, 0.66, 0.05, 0.68, 0.15, 0.5, 0.35, mat(0xdfe3e6));
  for (const x of [-0.1, 0.4]) for (const z of [0.1, 0.6]) box(wheel, 0.05, 0.08, 0.05, x, 0, z, dark);
  round(wheel, 0.17, 0.17, 0.03, 0.15, 0.57, 0.35, steel);
  round(wheel, 0.03, 0.03, 0.03, 0.15, 0.55, 0.35, steel);
  pot(wheel, 1, 0.13, 0.15, 0.6, 0.35, 0x9a7b66);

  const stool = thing("Stool");
  round(stool, 0.17, 0.17, 0.04, 0.15, 0.46, 1.0, oak);
  for (const a of [0.8, 2.37, 3.94, 5.5]) round(stool, 0.017, 0.02, 0.46, 0.15 + Math.cos(a) * 0.12, 0, 1 + Math.sin(a) * 0.12, dark);

  const kiln = thing("Kiln");
  round(kiln, 0.37, 0.37, 0.68, 1.6, 0.2, -1.2, steel);
  for (const y of [0.26, 0.5, 0.78]) round(kiln, 0.377, 0.377, 0.03, 1.6, y, -1.2, dark);
  round(kiln, 0.38, 0.38, 0.09, 1.6, 0.88, -1.2, mat(0xe2d9c8));
  for (const a of [0.8, 2.37, 3.94, 5.5]) round(kiln, 0.025, 0.025, 0.2, 1.6 + Math.cos(a) * 0.28, 0, -1.2 + Math.sin(a) * 0.28, dark);
  box(kiln, 0.1, 0.32, 0.18, 1.19, 0.38, -1.2, dark);

  const sink = thing("Sink");
  box(sink, 0.5, 0.82, 0.6, 1.83, 0, 0.1, mat(0xe7ebe8));
  box(sink, 0.52, 0.04, 0.12, 1.83, 0.82, -0.16, steel);
  box(sink, 0.52, 0.04, 0.12, 1.83, 0.82, 0.36, steel);
  box(sink, 0.08, 0.04, 0.64, 1.61, 0.82, 0.1, steel);
  box(sink, 0.12, 0.04, 0.64, 2.03, 0.82, 0.1, steel);
  round(sink, 0.018, 0.018, 0.26, 2.03, 0.86, 0.1, steel);
  box(sink, 0.2, 0.025, 0.03, 1.94, 1.1, 0.1, steel);

  // What the scan gives: one box per thing, with its size.
  const boxes = new THREE.Group();
  scene.add(boxes);
  const clay = new THREE.MeshStandardMaterial({ color: 0xe08a4a, transparent: true, opacity: 0.55, roughness: 1 });
  const lines = new THREE.LineBasicMaterial({ color: 0x8a3f12 });
  const solid = [];
  const m = (n) => n.toFixed(2);
  for (const { name, g } of things) {
    const b = new THREE.Box3().setFromObject(g);
    const s = b.getSize(new THREE.Vector3());
    solid.push(b);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), clay);
    b.getCenter(cube.position);
    cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(cube.geometry), lines));
    boxes.add(cube);
    const row = $("sizes").insertRow();
    row.insertCell().textContent = name;
    const c = row.insertCell();
    c.className = "num";
    c.textContent = `${m(s.x)} × ${m(s.z)} × ${m(s.y)}`;
  }

  const wire = new THREE.MeshBasicMaterial({ wireframe: true });
  let built = true;
  let view = "dollhouse";
  let turn = 0.62;
  let tilt = 0.56;
  const me = { x: 0.95, z: 1.25, yaw: 0.55, pitch: -0.12 };
  const dir = new THREE.Vector3();

  const draw = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    const walking = view === "walk";
    camera.fov = walking ? 68 : 30;
    camera.up.set(0, 1, 0);
    if (walking) {
      camera.position.set(me.x, EYE, me.z);
      camera.rotation.set(me.pitch, me.yaw, 0, "YXZ");
    } else {
      const far = Math.max(1, 1.25 / camera.aspect);
      if (view === "overhead") {
        camera.up.set(-Math.sin(turn - 0.62), 0, -Math.cos(turn - 0.62));
        camera.position.set(0, 9.6 * far, 0);
        camera.lookAt(0, 0, 0);
      } else {
        const r = 10.6 * far;
        camera.position.set(Math.sin(turn) * Math.cos(tilt) * r, 1 + Math.sin(tilt) * r, Math.cos(turn) * Math.cos(tilt) * r);
        camera.lookAt(0, 1, 0);
      }
    }
    camera.updateProjectionMatrix();
    ceiling.visible = walking;
    for (const g of [back, front, left, right]) g.visible = walking || view === "overhead" || g.userData.out.dot(dir.copy(camera.position).setY(0)) < 0.4;
    for (const { g } of things) g.visible = built;
    boxes.visible = !built;
    wire.color.set(document.documentElement.dataset.theme === "dark" ? 0x93c3ee : 0x1c5a94);
    scene.overrideMaterial = view === "wireframe" ? wire : null;
    renderer.render(scene, camera);
  };

  const update = () => {
    for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === view));
    $("scan").setAttribute("aria-pressed", String(!built));
    $("built").setAttribute("aria-pressed", String(built));
    $("say").textContent = SAY[view];
    $("turns").hidden = view === "walk";
    $("walks").hidden = view !== "walk";
    canvas.setAttribute("aria-label", `A small pottery studio, ${built ? "rebuilt with a table, shelf, wheel, stool, kiln and sink" : "with one plain box for each piece of furniture"}. View: ${view}.`);
    draw();
  };

  const free = (x, z) => Math.abs(x) < W / 2 - 0.2 && Math.abs(z) < D / 2 - 0.2 && !solid.some((b) => x > b.min.x - 0.15 && x < b.max.x + 0.15 && z > b.min.z - 0.15 && z < b.max.z + 0.15);
  const step = (k) => {
    const x = me.x - Math.sin(me.yaw) * k;
    const z = me.z - Math.cos(me.yaw) * k;
    // Slide along furniture instead of stopping dead.
    if (free(x, z)) Object.assign(me, { x, z });
    else if (free(x, me.z)) me.x = x;
    else if (free(me.x, z)) me.z = z;
    draw();
  };
  const spin = (k) => {
    if (view === "walk") me.yaw -= k;
    else turn += k;
    draw();
  };

  for (const b of document.querySelectorAll("[data-view]")) b.addEventListener("click", () => ((view = b.dataset.view), update()));
  $("scan").addEventListener("click", () => ((built = false), update()));
  $("built").addEventListener("click", () => ((built = true), update()));
  $("tl").addEventListener("click", () => spin(-Math.PI / 8));
  $("tr").addEventListener("click", () => spin(Math.PI / 8));
  $("fw").addEventListener("click", () => step(0.3));
  $("bk").addEventListener("click", () => step(-0.3));
  $("wl").addEventListener("click", () => spin(-Math.PI / 10));
  $("wr").addEventListener("click", () => spin(Math.PI / 10));
  canvas.addEventListener("keydown", (e) => {
    const walking = view === "walk";
    const act = { ArrowLeft: () => spin(-0.15), ArrowRight: () => spin(0.15), ArrowUp: walking && (() => step(0.2)), ArrowDown: walking && (() => step(-0.2)) }[e.key];
    if (!act) return;
    e.preventDefault();
    act();
  });

  let last = null;
  canvas.addEventListener("pointerdown", (e) => ((last = [e.clientX, e.clientY]), canvas.setPointerCapture(e.pointerId)));
  canvas.addEventListener("pointermove", (e) => {
    if (!last) return;
    const dx = e.clientX - last[0];
    const dy = e.clientY - last[1];
    last = [e.clientX, e.clientY];
    if (view === "walk") {
      me.yaw += dx / 220;
      me.pitch = Math.max(-0.9, Math.min(0.6, me.pitch + dy / 260));
    } else {
      turn -= dx / 140;
      if (e.pointerType !== "touch") tilt = Math.max(0.15, Math.min(1.35, tilt + dy / 200));
    }
    draw();
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => (last = null));
  addEventListener("themechange", draw);
  new ResizeObserver(draw).observe(stage);
  update();
}

try {
  start();
} catch (error) {
  console.warn(error);
  stage.style.cssText = "display:grid;place-items:center;padding:24px;text-align:center";
  stage.textContent = "Your browser can’t show 3D here. Try Chrome, Edge or Safari on another device.";
}
