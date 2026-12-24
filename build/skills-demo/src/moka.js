// A moka pot, cut open. The water level comes from a small pressure model, not from a drawing.
import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const stage = $("stage");

// Pressure of water vapor in kPa at t °C (Antoine equation).
const vapor = (t) => 0.133322 * 10 ** (8.07131 - 1730.63 / (233.426 + t));
const WATER = 150; // ml in the bottom at the start
const AIR = 60; // ml of air above it
const REACH = 140; // ml the funnel can reach; the rest stays behind
const PUSH = 8; // kPa needed to push water through the coffee. This one is our guess.
const moved = (t) => {
  const air = (101.3 - vapor(20)) * ((t + 273) / 293); // the trapped air, if it could not expand
  const room = 101.3 + PUSH - vapor(t);
  const volume = room > 0 ? (AIR * air) / room : Infinity;
  return Math.max(0, Math.min(REACH, volume - AIR));
};

const STEPS = [
  [20, "Cold", "Cold water sits in the bottom. There is air above it, and the air can’t get out."],
  [60, "Warm", "The air and the water vapor push harder as they get hot. They push down on the water, so it goes up the funnel."],
  [80, "Hot", "The water goes through the ground coffee and up the middle pipe. It isn’t boiling yet."],
  [90, "Almost done", "Most of the water is now coffee in the top. It got there below 100 degrees."],
  [95, "Take it off", "The water is below the end of the funnel. Now steam comes through, and that is the noise you hear. Take the pot off the heat."],
];

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  stage.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("role", "img");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const pot = new THREE.Group();
  scene.add(pot);
  const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide, ...more });
  const metal = mat(0xc9ccd0, { metalness: 0.35, roughness: 0.38 });
  const inner = mat(0xe39a4f, { metalness: 0.2 });
  const black = mat(0x26262a);
  const OPEN = Math.PI * 0.62; // the part we cut away
  const lathe = (points, material, cut = true) => {
    const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 72, cut ? OPEN / 2 : 0, cut ? Math.PI * 2 - OPEN : Math.PI * 2);
    const m = new THREE.Mesh(g, material);
    pot.add(m);
    return m;
  };
  // Walls are closed outlines, so the cut shows their thickness.
  lathe([[0.01, 0], [1.25, 0], [1.02, 1.75], [0.94, 1.75], [1.15, 0.08], [0.01, 0.08], [0.01, 0]], metal);
  lathe([[0.94, 1.75], [1.08, 1.75], [1.08, 2.0], [0.94, 2.0], [0.94, 1.75]], metal);
  lathe([[0.2, 2.02], [0.9, 2.0], [1.22, 3.7], [1.14, 3.7], [0.84, 2.1], [0.2, 2.12], [0.2, 2.02]], metal);
  lathe([[0.13, 0.2], [0.17, 0.2], [0.17, 1.3], [0.8, 1.42], [0.8, 1.92], [0.75, 1.92], [0.75, 1.47], [0.13, 1.35], [0.13, 0.2]], inner);
  lathe([[0.1, 2.0], [0.2, 2.0], [0.15, 3.25], [0.1, 3.25], [0.1, 2.0]], inner);
  const lid = lathe([[0.01, 3.98], [1.24, 3.74], [1.24, 3.68], [0.01, 3.92], [0.01, 3.98]], metal);
  lid.renderOrder = 1;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), black);
  knob.position.y = 4.08;
  pot.add(knob);
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.12, 3.5, 0], [-1.75, 3.55, 0], [-1.9, 3.1, 0], [-1.8, 2.3, 0]].map((p) => new THREE.Vector3(...p))), 40, 0.12, 14),
    black,
  );
  pot.add(handle);
  const grounds = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.4, 48, 1, false, OPEN / 2, Math.PI * 2 - OPEN), mat(0x4a2c1a, { roughness: 1 }));
  grounds.position.y = 1.69;
  pot.add(grounds);

  // Liquids: a full ring of slices would hide the funnel, so they are cut open too.
  const liquid = (color, bottom, r0, r1, hole) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), mat(color, { transparent: true, opacity: 0.82, roughness: 0.15 }));
    pot.add(m);
    return (h) => {
      m.visible = h > 0.01;
      if (!m.visible) return;
      const top = r0 + (r1 - r0) * h;
      m.geometry.dispose();
      m.geometry = new THREE.LatheGeometry([[hole, bottom], [r0, bottom], [top, bottom + h], [hole, bottom + h], [hole, bottom]].map(([x, y]) => new THREE.Vector2(x, y)), 72, OPEN / 2, Math.PI * 2 - OPEN);
    };
  };
  const setWater = liquid(0x4f9fe0, 0.09, 1.14, 1.02, 0.18);
  const setCoffee = liquid(0x3b1f10, 2.13, 0.84, 1.03, 0.2);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 1, 20), mat(0x4f9fe0));
  pot.add(pipe);
  const drops = Array.from({ length: 9 }, () => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), mat(0x5a3018, { roughness: 0.2 }));
    pot.add(d);
    return d;
  });

  let turn = -0.35;
  let clock = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const draw = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.set(0, 3.6, Math.max(10.6, 8.2 / camera.aspect));
    camera.lookAt(0, 2.05, 0);
    camera.updateProjectionMatrix();
    pot.rotation.y = turn;
    const t = +$("temp").value;
    const flows = moved(t) > 4 && moved(t) < REACH;
    drops.forEach((d, i) => {
      const k = (clock * 0.45 + i / drops.length) % 1;
      const side = i % 2 ? 1 : -1;
      d.visible = flows;
      // Out of the top of the pipe, then down its side.
      d.position.set(side * (0.12 + Math.min(k * 3, 1) * 0.16), 3.28 + Math.sin(Math.min(k * 3, 1) * Math.PI) * 0.12 - Math.max(0, k - 0.33) * 1.4, 0.1);
    });
    renderer.render(scene, camera);
  };
  const update = () => {
    const t = +$("temp").value;
    const ml = moved(t);
    setWater(1.3 * ((WATER - ml) / WATER));
    setCoffee(1.02 * (ml / REACH));
    const up = Math.min(1, Math.max(0, (t - 20) / 25));
    const height = 0.3 + up * 1.05;
    pipe.scale.y = height;
    pipe.position.y = 0.2 + height / 2;
    $("to").textContent = `${t} °C (${Math.round(t * 1.8 + 32)} °F)`;
    $("ml").textContent = `${Math.round(ml)} ml`;
    $("left").textContent = `${Math.round(WATER - ml)} ml`;
    let n = 0;
    STEPS.forEach(([at], i) => t >= at && (n = i));
    $("say").textContent = STEPS[n][2];
    document.querySelectorAll("#steps button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
    canvas.setAttribute("aria-label", `A moka pot cut open. ${Math.round(WATER - ml)} ml of water at the bottom and ${Math.round(ml)} ml of coffee at the top.`);
    draw();
  };

  let going = 0;
  const go = (to) => {
    cancelAnimationFrame(going);
    const from = +$("temp").value;
    const began = performance.now();
    const step = (now) => {
      const k = still ? 1 : Math.min(1, (now - began) / 1100);
      $("temp").value = Math.round(from + (to - from) * k * k * (3 - 2 * k));
      update();
      if (k < 1) going = requestAnimationFrame(step);
    };
    going = requestAnimationFrame(step);
  };
  STEPS.forEach(([at, name], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `${i + 1}. ${name}`;
    b.addEventListener("click", () => go(at));
    $("steps").append(b);
  });
  $("temp").addEventListener("input", () => (cancelAnimationFrame(going), update()));
  if ("speechSynthesis" in window) {
    $("voice").addEventListener("click", () => {
      speechSynthesis.cancel();
      speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance($("say").textContent), { lang: "en-US", rate: 0.95 }));
    });
  } else $("voice").hidden = true;

  let last = null;
  canvas.addEventListener("pointerdown", (e) => ((last = e.clientX), canvas.setPointerCapture(e.pointerId)));
  canvas.addEventListener("pointermove", (e) => {
    if (last === null) return;
    turn += (e.clientX - last) / 120;
    last = e.clientX;
    draw();
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => (last = null));
  $("tl").addEventListener("click", () => ((turn -= Math.PI / 8), draw()));
  $("tr").addEventListener("click", () => ((turn += Math.PI / 8), draw()));
  new ResizeObserver(draw).observe(stage);
  update();

  if (still) return;
  let seen = true;
  new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe(stage);
  let before = 0;
  const loop = (now) => {
    const ml = moved(+$("temp").value);
    if (seen && ml > 4 && ml < REACH && now - before > 32) {
      clock += Math.min(0.05, (now - before) / 1000);
      before = now;
      draw();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

try {
  start();
} catch (error) {
  console.warn(error);
  stage.style.cssText = "display:grid;place-items:center;padding:24px;text-align:center";
  stage.textContent = "Your browser can’t show 3D here. Try Chrome, Edge or Safari on another device.";
}
