// The 3D examples in assets/demos/sketchup-connector/: house.html, treehouse.html (feet) and counter.html (inches).
import {
  AmbientLight, BoxGeometry, BufferGeometry, CylinderGeometry, DirectionalLight, EdgesGeometry, Float32BufferAttribute,
  Group, IcosahedronGeometry, LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial, OrthographicCamera, Scene, WebGLRenderer,
} from "three";

const stage = document.getElementById("stage");
const $ = (id) => document.getElementById(id);
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const edge = new LineBasicMaterial({ color: "#3a3833" });

const solid = (geometry, color) => {
  const g = new Group();
  g.add(new Mesh(geometry, new MeshLambertMaterial({ color })), new LineSegments(new EdgesGeometry(geometry), edge));
  return g;
};
// A box from its near corner (x, y, z) and its size. y is up.
const box = (x, y, z, w, h, d, color) => {
  const b = solid(new BoxGeometry(w, h, d), color);
  b.position.set(x + w / 2, y + h / 2, z + d / 2);
  return b;
};

const WALL = "#efe9dd";
const DOOR = { from: 0, to: 6.7 };
const WINDOW = { from: 3, to: 6.7 };
const TALL = 8;
const THICK = 0.5;

// A straight wall with openings: [start, width, DOOR or WINDOW], measured along the wall.
function wall(group, x, z, length, along, openings = []) {
  const piece = (start, len, y, h) => {
    if (len <= 0 || h <= 0) return;
    group.add(along === "x" ? box(x + start, y, z, len, h, THICK, WALL) : box(x, y, z + start, THICK, h, len, WALL));
  };
  let at = 0;
  for (const [start, width, kind] of openings) {
    piece(at, start - at, 0, TALL);
    piece(start, width, 0, kind.from);
    piece(start, width, kind.to, TALL - kind.to);
    at = start + width;
  }
  piece(at, length - at, 0, TALL);
}

function house() {
  const all = new Group();
  const roof = new Group();
  all.add(box(-3, -0.8, -3, 42, 0.3, 32, "#a9bf8f"), box(0, -0.5, 0, 36, 0.5, 26, "#cdb795"));
  wall(all, 0, 25.5, 36, "x", [[5, 6, WINDOW], [15, 3.2, DOOR], [24, 6, WINDOW]]);
  wall(all, 0, 0, 36, "x", [[4, 5, WINDOW], [16.5, 2.5, WINDOW], [25, 6, WINDOW]]);
  wall(all, 0, 0.5, 25, "z", [[4, 5, WINDOW], [16, 5, WINDOW]]);
  wall(all, 35.5, 0.5, 25, "z", [[5, 5, WINDOW], [16, 5, WINDOW]]);
  wall(all, 0.5, 12, 35, "x", [[9, 2.8, DOOR], [15.8, 2.6, DOOR], [22, 2.8, DOOR]]);
  wall(all, 14, 0.5, 11.5, "z");
  wall(all, 21, 0.5, 11.5, "z");
  // Bedrooms, bathroom, living room and kitchen
  all.add(box(1.2, 0, 2, 6.5, 1.8, 5, "#7f9db8"), box(1.2, 1.8, 2.4, 1.5, 0.5, 4.2, "#ffffff"));
  all.add(box(28.4, 0, 2, 6.5, 1.8, 5, "#c98f6b"), box(33.4, 1.8, 2.4, 1.5, 0.5, 4.2, "#ffffff"));
  all.add(box(14.8, 0, 1, 2.6, 1.8, 5, "#f7f7f4"), box(18.6, 0, 1, 2.1, 2.6, 1.8, "#f7f7f4"));
  all.add(box(2, 0, 16, 2.8, 1.5, 7, "#6b8f7a"), box(1.6, 0, 16, 1, 2.8, 7, "#6b8f7a"), box(7, 0, 18, 2.4, 1.2, 3.6, "#9a7149"));
  all.add(box(33.2, 0, 13, 2.2, 3, 12, "#dcd3c2"), box(26, 0, 13, 7.2, 3, 2.2, "#dcd3c2"), box(24.5, 2, 18.5, 5, 0.4, 3.4, "#9a7149"));
  for (const [x, z] of [[24.8, 18.8], [28.8, 18.8], [24.8, 21.2], [28.8, 21.2]]) all.add(box(x, 0, z, 0.35, 2, 0.35, "#9a7149"));
  // The roof: two slopes and two ends
  const [l, r, f, b, y, top] = [-1.5, 37.5, -1.5, 27.5, TALL, 15.5];
  const m = 13;
  const v = [[l, y, f], [r, y, f], [l, top, m], [r, top, m], [l, y, b], [r, y, b]];
  const faces = [0, 2, 3, 0, 3, 1, 4, 5, 3, 4, 3, 2, 0, 4, 2, 1, 3, 5, 0, 1, 5, 0, 5, 4];
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(faces.flatMap((i) => v[i]), 3));
  g.computeVertexNormals();
  roof.add(solid(g, "#a35a44"));
  all.add(roof);
  all.position.set(-18, 0, -13);
  return { all, roof };
}

function counter(length, height) {
  const all = new Group();
  const depth = 24;
  const wood = "#b98a5a";
  const front = "#8a6440";
  const under = height - 1.5;
  all.add(box(0, under, 0, length, 1.5, depth, wood));
  for (const x of [1, length - 1.75]) all.add(box(x, 0, 1, 0.75, under, depth - 2, front));
  all.add(box(1.75, 4, depth - 2, length - 3.5, under - 4, 0.75, front));
  all.add(box(1.75, under / 2, 1, length - 3.5, 0.75, depth - 3, wood));
  all.position.set(-length / 2, -height / 2, -depth / 2);
  return all;
}

function treehouse(up) {
  const all = new Group();
  const wood = "#c09462";
  const dark = "#8a6440";
  const add = (geometry, color, x, y, z) => {
    const g = new Mesh(geometry, new MeshLambertMaterial({ color, flatShading: true }));
    g.position.set(x, y, z);
    all.add(g);
  };
  all.add(box(-11, -0.4, -11, 22, 0.4, 22, "#a9bf8f"));
  const top = up + 13;
  add(new CylinderGeometry(0.9, 1.6, top, 9), "#7a5a40", 0, top / 2, 0);
  for (const [x, y, z, r] of [[0, 3, 0, 5.2], [-4.6, 1, 1.5, 3.8], [4.4, 1.2, -2, 4], [0.5, 1.4, -4.8, 3.6], [-1, 6, 1, 3.6]]) {
    add(new IcosahedronGeometry(r, 1), y > 2 ? "#6f9a5b" : "#5f8a4e", x, top + y, z);
  }
  // Floor on four posts, a house on the back half, a rail around the front
  all.add(box(-6, up, -5, 12, 0.5, 12, wood));
  for (const x of [-5.6, 5]) for (const z of [-4.6, 6]) all.add(box(x, 0, z, 0.6, up, 0.6, dark));
  const y = up + 0.5;
  all.add(box(-5.5, y, -4.6, 0.3, 6, 6.6, wood), box(5.2, y, -4.6, 0.3, 6, 6.6, wood), box(-5.2, y, -4.6, 10.4, 6, 0.3, wood));
  all.add(box(-5.2, y, 1.7, 3.6, 6, 0.3, wood), box(1, y, 1.7, 1.2, 6, 0.3, wood), box(4, y, 1.7, 1.2, 6, 0.3, wood));
  all.add(box(2.2, y, 1.7, 1.8, 2.4, 0.3, wood), box(2.2, y + 4.6, 1.7, 1.8, 1.4, 0.3, wood), box(-1.6, y + 5, 1.7, 2.6, 1, 0.3, wood));
  all.add(box(-6.3, y + 6, -5.4, 12.6, 0.4, 8.6, "#a35a44"));
  for (let x = -5.8; x <= 5.6; x += 1.27) if (x < 2 || x > 4.6) all.add(box(x, y, 6.6, 0.2, 3, 0.2, dark));
  for (const x of [-5.9, 5.7]) for (let z = 2.6; z < 6.6; z += 1.2) all.add(box(x, y, z, 0.2, 3, 0.2, dark));
  all.add(box(-5.9, y + 3, 6.55, 7.9, 0.25, 0.35, dark), box(4.7, y + 3, 6.55, 1.2, 0.25, 0.35, dark));
  for (const x of [-5.95, 5.65]) all.add(box(x, y + 3, 2, 0.35, 0.25, 4.9, dark));
  for (const x of [2.2, 4.2]) all.add(box(x, 0, 7.1, 0.25, up + 3.4, 0.25, dark));
  for (let h = 1; h <= up; h++) all.add(box(2.2, h - 0.1, 7.1, 2.25, 0.2, 0.25, dark));
  all.position.y = -(up + 21) / 2 + 1;
  return all;
}

const inches = (n) => (Number.isInteger(n) ? n : n.toFixed(2).replace(/0$/, "")) + " in";

function start() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("role", "img");
  canvas.style.touchAction = "pan-y";

  const scene = new Scene();
  scene.add(new AmbientLight("#ffffff", 2));
  const sun = new DirectionalLight("#ffffff", 2.2);
  sun.position.set(-30, 60, 45);
  scene.add(sun);
  const camera = new OrthographicCamera();
  const isHouse = !$("len") && !$("up");
  let turn = 0.6;
  let tilt = isHouse ? 0.75 : $("up") ? 0.3 : 0.42;
  let size = isHouse ? 27 : 60;

  const draw = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    renderer.setSize(w, h);
    const half = Math.max(size, (size * 1.05 * h) / w);
    const wide = (half * w) / h;
    Object.assign(camera, { left: -wide, right: wide, top: half, bottom: -half, near: 0.1, far: 500 });
    camera.position.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(200);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, isHouse ? 3 : 0, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  if (isHouse) {
    const { all, roof } = house();
    scene.add(all);
    const names = { plan: "The floor plan from above", open: "The house without its roof", roof: "The house with its roof" };
    const buttons = document.querySelectorAll("[data-view]");
    const show = (view) => {
      for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.view === view));
      roof.visible = view === "roof";
      tilt = view === "plan" ? Math.PI / 2 - 0.001 : view === "roof" ? 0.45 : 0.8;
      turn = view === "plan" ? 0 : 0.6;
      size = view === "plan" ? 19 : 24;
      canvas.setAttribute("aria-label", names[view]);
      draw();
    };
    for (const b of buttons) b.addEventListener("click", () => show(b.dataset.view));
    show("open");
  } else if ($("up")) {
    let model;
    const build = () => {
      const up = +$("up").value;
      if (model) scene.remove(model);
      scene.add((model = treehouse(up)));
      size = 17.5;
      $("uo").textContent = `${up} feet`;
      $("steps").textContent = `The ladder needs ${up} steps, one every foot. The rail is 3 feet high.`;
      canvas.setAttribute("aria-label", `A tree house with its floor ${up} feet above the ground`);
      draw();
    };
    $("up").addEventListener("input", build);
    build();
  } else {
    let model;
    const build = () => {
      const length = +$("len").value;
      const height = +$("hei").value;
      if (model) scene.remove(model);
      scene.add((model = counter(length, height)));
      size = 44;
      $("lo").textContent = inches(length);
      $("ho").textContent = inches(height);
      const parts = [
        ["Top", 1, [length, 24, 1.5]],
        ["Side", 2, [height - 1.5, 22, 0.75]],
        ["Front", 1, [length - 3.5, height - 5.5, 0.75]],
        ["Shelf", 1, [length - 3.5, 21, 0.75]],
      ];
      $("cut").replaceChildren(
        ...parts.map(([name, count, sizes]) => {
          const tr = document.createElement("tr");
          for (const text of [`${count} × ${name}`, sizes.map(inches).join(" × ")]) tr.append(Object.assign(document.createElement("td"), { textContent: text }));
          return tr;
        }),
      );
      canvas.setAttribute("aria-label", `A shop counter, ${length} inches long and ${height} inches high`);
      draw();
    };
    $("len").addEventListener("input", build);
    $("hei").addEventListener("input", build);
    build();
  }

  let last = null;
  canvas.addEventListener("pointerdown", (e) => {
    last = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (last === null) return;
    turn -= (e.clientX - last) / 120;
    last = e.clientX;
    draw();
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => (last = null));
  $("left").addEventListener("click", () => ((turn -= Math.PI / 8), draw()));
  $("right").addEventListener("click", () => ((turn += Math.PI / 8), draw()));
  new ResizeObserver(draw).observe(stage);
}

try {
  start();
} catch (error) {
  console.warn(error);
  stage.style.cssText = "display:grid;place-items:center;padding:24px;text-align:center";
  stage.textContent = "Your browser can’t show 3D here. Try Chrome, Edge or Safari on another device.";
}
