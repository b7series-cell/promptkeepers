// The four 3D objects on tools/img2threejs/: a radio, a camera, a lamp and a duck. All shapes are made here in code.
// The page says which one with <div id="stage" data-model="radio">.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...more });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 5, r);
const tube = (r, h, r2 = r) => new THREE.CylinderGeometry(r, r2, h, 48);
const facing = (m) => ((m.rotation.x = Math.PI / 2), m); // a round thing that looks to the front
const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 48, 32).scale(sx, sy, sz);
const picture = (w, h, paint) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
stage.append(renderer.domElement);
renderer.domElement.setAttribute("role", "img");
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(3.5, 6, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
sun.shadow.radius = 6;
scene.add(sun);
const floor = mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.22 }));
floor.rotation.x = -Math.PI / 2;
floor.castShadow = false;
scene.add(floor);
const thing = new THREE.Group();
scene.add(thing);

let turn = -0.5;
let view = { wide: 4.6, y: 1.2, up: 1.2, tick: null };
const draw = () => {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  const far = view.wide / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect);
  camera.position.set(0, view.y + view.up, far);
  camera.lookAt(0, view.y, 0);
  camera.updateProjectionMatrix();
  thing.rotation.y = turn;
  renderer.render(scene, camera);
};
const buttons = (id, names, pick, first) => {
  const all = names.map((n, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = n;
    b.onclick = () => go(i);
    $(id).append(b);
    return b;
  });
  const go = (i) => {
    all.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    pick(i);
    draw();
  };
  go(first);
};

const MODELS = {
  // A radio, built in six passes. Each part knows in which pass it comes, and in which pass it goes.
  radio() {
    view = { wide: 4.3, y: 1.6, up: 0.9 };
    const parts = [];
    const add = (m, from, to = 9) => (thing.add(m), parts.push([m, from, to, m.material]), m);
    const clay = mat(0xb9b6b0, { roughness: 0.9 });
    const mint = mat(0x6fb8a4, { roughness: 0.35 });
    const cream = mat(0xf6ead0, { roughness: 0.5 });
    const brass = mat(0xd9a441, { roughness: 0.25, metalness: 0.9 });
    const dark = mat(0x2b211d, { roughness: 0.8 });
    add(mesh(new THREE.BoxGeometry(3.1, 1.75, 1), mint, 0, 1.02), 0, 2);
    add(mesh(new THREE.BoxGeometry(2, 0.14, 0.2), brass, 0, 2.3), 0, 2);
    add(mesh(box(3.1, 1.75, 1, 0.3), mint, 0, 1.02), 2);
    const curve = new THREE.CatmullRomCurve3([[-1.05, 1.8], [-1.05, 2.2], [-0.8, 2.36], [0.8, 2.36], [1.05, 2.2], [1.05, 1.8]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    add(mesh(new THREE.TubeGeometry(curve, 80, 0.075, 16), brass), 2);
    add(facing(mesh(tube(0.62, 0.1), cream, -0.72, 1.02, 0.49)), 1);
    add(mesh(box(1.05, 0.5, 0.08, 0.03), cream, 0.78, 1.36, 0.49), 1);
    for (const x of [0.5, 1.06]) {
      add(facing(mesh(tube(0.19, 0.2), brass, x, 0.72, 0.56)), 1);
      add(mesh(box(0.03, 0.15, 0.03, 0.01), dark, x, 0.78, 0.67), 4);
    }
    const rod = add(mesh(tube(0.022, 1.7), brass, 1.55, 2.45, -0.3), 1);
    rod.rotation.z = -0.35;
    add(mesh(ball(0.05), brass, 1.85, 3.25, -0.3), 4);
    for (const x of [-1.1, 1.1]) for (const z of [-0.3, 0.3]) add(mesh(tube(0.1, 0.18), dark, x, 0.09, z), 1);
    for (let i = -4; i <= 4; i++) add(mesh(box(2 * Math.sqrt(0.3 - (i * 0.115) ** 2), 0.05, 0.06, 0.02), dark, -0.72, 1.02 + i * 0.115, 0.55), 4);
    const dial = picture(512, 244, (c) => {
      c.fillStyle = "#fff3d2";
      c.fillRect(0, 0, 512, 244);
      c.fillStyle = c.strokeStyle = "#2b211d";
      c.font = "700 44px Cabin,sans-serif";
      c.textAlign = "center";
      [88, 92, 96, 100, 104].forEach((n, i) => c.fillText(n, 66 + i * 95, 90));
      for (let i = 0; i <= 40; i++) c.fillRect(46 + i * 10.4, 130, 3, i % 5 ? 26 : 50);
      c.fillStyle = "#d8412f";
      c.fillRect(300, 24, 8, 196);
    });
    const face = add(mesh(new THREE.PlaneGeometry(0.95, 0.42), mat(0xffffff, { map: dial, roughness: 0.3, emissive: 0xffffff, emissiveMap: dial, emissiveIntensity: 0 }), 0.78, 1.36, 0.535), 4);
    const TEXT = ["Big boxes only. Is it the right size, and does it stand in the right place?", "The main parts arrive: speaker, dial, knobs, feet and antenna.", "The hard boxes become soft shapes. Round corners, and a handle that bends.", "Now it has color. The paint is soft, and the metal is shiny.", "Small things: the lines of the speaker, the numbers and the red needle.", "Light and shadow. The dial glows, and the radio stands on something."];
    buttons("steps", ["1. Boxes", "2. Parts", "3. Shape", "4. Color", "5. Details", "6. Light"], (n) => {
      for (const [m, from, to, own] of parts) {
        m.visible = n >= from && n < to;
        m.material = n < 3 ? clay : own;
      }
      floor.visible = n === 5;
      face.material.emissiveIntensity = n === 5 ? 0.45 : 0;
      sun.intensity = n === 5 ? 3 : 1.6;
      sun.castShadow = n === 5;
      $("say").textContent = TEXT[n];
      renderer.domElement.setAttribute("aria-label", "A 3D radio. " + TEXT[n]);
    }, 5);
  },

  // A camera that comes apart along one line.
  camera() {
    view = { wide: 4.5, y: 0.95, up: 1.3 };
    turn = -0.75;
    const black = mat(0x26262a, { roughness: 0.85 });
    const metal = mat(0xd5d8dc, { roughness: 0.28, metalness: 0.85 });
    const dark = mat(0x17171a, { roughness: 0.35 });
    const red = mat(0xd63a2b, { roughness: 0.4 });
    const parts = [];
    const add = (name, text, [x, y, z], ...ms) => {
      const g = new THREE.Group();
      g.add(...ms);
      thing.add(g);
      parts.push({ name, text, g, to: new THREE.Vector3(x, y, z) });
    };
    const ring = (r, d, z, m) => facing(mesh(tube(r, d), m, 0, 0.9, z));
    add("Body", "The dark box. No light may come in, except through the lens.", [0, 0, -0.3], mesh(box(2.7, 1.25, 0.6, 0.18), black, 0, 0.85), mesh(box(2.72, 0.12, 0.62, 0.05), metal, 0, 0.24));
    add("Top", "The metal top has the button, the dials and a small window for your eye.", [0, 1, -0.3], mesh(box(2.72, 0.26, 0.62, 0.1), metal, 0, 1.56), mesh(box(0.9, 0.34, 0.5, 0.08), metal, 0, 1.78), mesh(box(0.4, 0.2, 0.04, 0.02), dark, 0, 1.8, 0.25));
    add("Button", "Press it, and the shutter opens for a very short time.", [0, 1.55, -0.3], mesh(tube(0.11, 0.16), red, -0.95, 1.76, 0.02), mesh(tube(0.2, 0.14), metal, 0.85, 1.75), mesh(tube(0.17, 0.04), dark, 0.85, 1.83));
    add("Shutter", "Thin blades. They decide how long the light comes in.", [0, 0, 0.55], ...Array.from({ length: 6 }, (_, i) => { const b = mesh(new THREE.CircleGeometry(0.3, 3).scale(1, 0.8, 1), mat(0x6b6f78, { side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4 }), Math.cos(i * 1.047) * 0.2, 0.9 + Math.sin(i * 1.047) * 0.2, 0.3 + i * 0.004); b.rotation.z = i * 1.047; return b; }));
    add("Lens tube", "Turn it to make things near or far sharp.", [0, 0, 1.15], ring(0.56, 0.34, 0.45, metal), ring(0.5, 0.36, 0.72, dark), ...Array.from({ length: 30 }, (_, i) => { const a = i * 0.2094; const m = mesh(box(0.035, 0.035, 0.24, 0.01), black, Math.cos(a) * 0.5, 0.9 + Math.sin(a) * 0.5, 0.72); m.rotation.z = a; return m; }));
    add("Glass", "Curved glass bends the light, so the picture is small enough for the film.", [0, 0, 1.75], mesh(ball(0.4, 1, 1, 0.3), new THREE.MeshPhysicalMaterial({ color: 0x3d5f9e, roughness: 0.03, metalness: 0.2, clearcoat: 1 }), 0, 0.9, 0.84), facing(mesh(new THREE.TorusGeometry(0.43, 0.045, 16, 60).rotateX(Math.PI / 2), metal, 0, 0.9, 0.92)));
    add("Film", "The light draws the picture here. Then you wind to a new empty piece.", [0, 0, -0.95], mesh(tube(0.21, 0.95), mat(0xf0b323), -0.95, 0.85, -0.12), mesh(tube(0.07, 1.05), dark, -0.95, 0.85, -0.12), mesh(new THREE.BoxGeometry(1.7, 0.72, 0.02), mat(0x6d4326, { roughness: 0.3 }), 0.05, 0.85, -0.26), ...Array.from({ length: 9 }, (_, i) => [0.31, -0.31].map((y) => mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), mat(0xf6ead0), -0.62 + i * 0.17, 0.85 + y, -0.26))).flat());
    add("Back door", "Open it only when the film is finished. Light would spoil it.", [0, 0, -1.6], mesh(box(2.5, 1.1, 0.07, 0.03), black, 0, 0.85, -0.33), mesh(box(0.1, 0.4, 0.06, 0.02), metal, 1.2, 0.85, -0.38));
    const glow = new THREE.Color(0xff7a1a);
    const apart = () => {
      const k = +$("apart").value / 100;
      for (const p of parts) p.g.position.copy(p.to).multiplyScalar(k);
      view.wide = 4.1 + k * 1.3;
      view.y = 0.95 + k * 0.3;
      draw();
    };
    $("apart").oninput = apart;
    buttons("steps", parts.map((p) => p.name), (n) => {
      $("say").textContent = parts[n].text;
      parts.forEach((p, i) => p.g.traverse((o) => {
        if (!o.isMesh) return;
        o.own ??= o.material;
        o.material = i === n ? Object.assign(o.own.clone(), { emissive: glow, emissiveIntensity: 0.55 }) : o.own;
      }));
      renderer.domElement.setAttribute("aria-label", `A 3D film camera in eight parts. Selected: ${parts[n].name}.`);
    }, 4);
    apart();
  },

  // A desk lamp. Each joint is a group inside the one before, so moving one moves all that hangs on it.
  lamp() {
    view = { wide: 4.7, y: 1.55, up: 0.9 };
    turn = -0.25;
    scene.environmentIntensity = 0.35;
    sun.intensity = 0.5;
    floor.material = mat(0x3a4a78, { roughness: 0.9 });
    const teal = mat(0xffb020, { roughness: 0.35 });
    const steel = mat(0xd5d8dc, { roughness: 0.3, metalness: 0.8 });
    const joint = (x, y, up) => {
      const g = new THREE.Group();
      g.position.set(x, y, 0);
      up.add(g);
      const j = facing(mesh(tube(0.13, 0.26), steel));
      g.add(j);
      return g;
    };
    thing.add(mesh(tube(0.62, 0.14, 0.68), teal, -0.9, 0.07));
    const low = joint(-0.9, 0.24, thing);
    low.add(mesh(box(0.1, 1.5, 0.1, 0.04), teal, 0, 0.75));
    const high = joint(0, 1.5, low);
    high.add(mesh(box(0.1, 1.35, 0.1, 0.04), teal, 0, 0.67));
    const head = joint(0, 1.35, high);
    const shade = mesh(new THREE.LatheGeometry([[0.13, 0.12], [0.2, 0.02], [0.56, -0.56], [0.53, -0.56], [0.16, 0], [0.13, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 60), mat(0xffb020, { roughness: 0.35, side: THREE.DoubleSide }));
    const bulb = mesh(ball(0.17), new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xffd68a, emissiveIntensity: 3 }), 0, -0.3);
    bulb.castShadow = false;
    head.add(shade, bulb);
    const light = new THREE.SpotLight(0xffdca0, 90, 9, 0.72, 0.5, 1.6);
    light.position.y = -0.25;
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.target.position.y = -2;
    head.add(light, light.target);
    const page = picture(512, 360, (c) => {
      c.fillStyle = "#fffaf0";
      c.fillRect(0, 0, 512, 360);
      c.fillStyle = "#8a8478";
      for (const x of [36, 286]) for (let i = 0; i < 11; i++) c.fillRect(x, 40 + i * 26, i === 10 ? 90 : 190, 7);
      c.fillStyle = "#d8412f";
      c.fillRect(286, 170, 190, 110);
    });
    const book = mesh(new THREE.BoxGeometry(1.5, 0.1, 1.05), [1, 1, 0, 1, 1, 1].map((n) => (n ? mat(0xf2ead8) : mat(0xffffff, { map: page }))), 0.75, 0.06, 0.35);
    book.material[2] = mat(0xffffff, { map: page });
    book.rotation.y = -0.2;
    thing.add(book, mesh(tube(0.2, 0.42), mat(0xd8412f), 1.75, 0.21, -0.45), facing(mesh(new THREE.TorusGeometry(0.13, 0.035, 12, 30).rotateX(Math.PI / 2), mat(0xd8412f), 1.97, 0.22, -0.45)));
    const move = () => {
      low.rotation.z = (-+$("a").value * Math.PI) / 180;
      high.rotation.z = (-+$("b").value * Math.PI) / 180;
      head.rotation.z = (-+$("c").value * Math.PI) / 180;
      draw();
    };
    for (const id of ["a", "b", "c"]) $(id).oninput = move;
    let on = true;
    $("light").onclick = () => {
      on = !on;
      light.intensity = on ? 90 : 0;
      bulb.material.emissiveIntensity = on ? 3 : 0;
      $("light").textContent = on ? "Switch it off" : "Switch it on";
      draw();
    };
    const POSE = { Read: [-22, 92, -100], Stretch: [4, 14, -78], Sleep: [-48, 150, -92], "Look up": [-10, 62, -172] };
    let raf = 0;
    buttons("steps", Object.keys(POSE), (n) => {
      cancelAnimationFrame(raf);
      const to = Object.values(POSE)[n];
      const from = ["a", "b", "c"].map((i) => +$(i).value);
      const t0 = performance.now();
      const step = (now) => {
        const k = matchMedia("(prefers-reduced-motion:reduce)").matches ? 1 : Math.min(1, Math.max(0, now - t0) / 800);
        const e = k * k * (3 - 2 * k);
        ["a", "b", "c"].forEach((i, j) => ($(i).value = from[j] + (to[j] - from[j]) * e));
        move();
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, 0);
    renderer.domElement.setAttribute("aria-label", "A yellow 3D desk lamp with three joints shines on an open book.");
  },

  // A rubber duck for a shop page: colors and hats.
  duck() {
    view = { wide: 3.9, y: 1.45, up: 0.8 };
    turn = -0.6;
    const skin = new THREE.MeshPhysicalMaterial({ color: 0xffcf26, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const beak = mat(0xf2701d, { roughness: 0.35 });
    const dark = mat(0x17171a, { roughness: 0.1 });
    const white = mat(0xffffff, { roughness: 0.2 });
    const duck = new THREE.Group();
    thing.add(duck);
    // The body is a ball whose back end is pulled up into a tail.
    const body = new THREE.SphereGeometry(0.95, 64, 48);
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), back = Math.max(0, -x - 0.35);
      p.setXYZ(i, x * 1.2 - back * 0.25, Math.max(-0.62, y * 0.78) + back ** 2 * 1.5, z * (1 - back * 0.55));
    }
    body.computeVertexNormals();
    duck.add(mesh(body, skin, 0, 0.62));
    for (const s of [-1, 1]) {
      const wing = mesh(ball(0.5, 1.1, 0.62, 0.3), skin, -0.18, 0.78, s * 0.82);
      wing.rotation.set(s * 0.15, s * 0.12, -0.25);
      duck.add(wing, mesh(ball(0.115, 1, 1.15, 0.7), white, 0.92, 1.78, s * 0.36), mesh(ball(0.07, 1, 1.15, 0.7), dark, 0.985, 1.78, s * 0.385));
    }
    duck.add(mesh(ball(0.62), skin, 0.52, 1.66));
    const up = mesh(ball(0.3, 1.15, 0.3, 1), beak, 1.2, 1.6);
    up.rotation.z = 0.18;
    const under = mesh(ball(0.25, 1.05, 0.26, 0.9), beak, 1.13, 1.48);
    under.rotation.z = -0.1;
    duck.add(up, under);
    const hat = (...ms) => { const g = new THREE.Group(); g.add(...ms); g.position.set(0.48, 2.2, 0); g.rotation.z = 0.08; duck.add(g); return g; };
    const stripes = picture(256, 256, (c) => { for (let i = -8; i < 16; i++) { c.fillStyle = i % 2 ? "#ffffff" : "#e0307a"; c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 32, 0); c.lineTo(i * 32 + 160, 256); c.lineTo(i * 32 + 128, 256); c.fill(); } });
    const navy = mat(0x1d2b5b), gold = mat(0xe8b23a, { metalness: 0.8, roughness: 0.3 });
    const HATS = [null,
      hat(mesh(new THREE.ConeGeometry(0.34, 0.8, 48), mat(0xffffff, { map: stripes }), 0, 0.38), mesh(ball(0.1), gold, 0, 0.82)),
      hat(mesh(tube(0.5, 0.2, 0.4), white, 0, 0.24), mesh(tube(0.4, 0.16), navy, 0, 0.1), mesh(ball(0.4, 1, 0.12, 1), dark, 0.16, 0.03), mesh(ball(0.075), gold, 0.42, 0.13)),
      hat(mesh(tube(0.72, 0.05), mat(0xe2c078, { roughness: 1 }), 0, 0.02), mesh(ball(0.42, 1, 0.8, 1), mat(0xe2c078, { roughness: 1 }), 0, 0.04), mesh(tube(0.425, 0.1), mat(0xd8412f), 0, 0.1))];
    buttons("hats", ["No hat", "Party", "Captain", "Garden"], (n) => HATS.forEach((h, i) => h && (h.visible = i === n)), 2);
    const COLORS = [["Yellow", 0xffcf26], ["Mint", 0x6fd3b0], ["Coral", 0xff7d66], ["Night", 0x2c3c86], ["Snow", 0xf7f4ee]];
    buttons("steps", COLORS.map(([n]) => n), (n) => { skin.color.setHex(COLORS[n][1]); renderer.domElement.setAttribute("aria-label", `A ${COLORS[n][0].toLowerCase()} 3D rubber duck`); }, 0);
    let rock = 0;
    $("poke").onclick = () => {
      cancelAnimationFrame(rock);
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.max(0, now - t0) / 1000, k = Math.max(0, 1 - t / 2.2);
        duck.rotation.z = Math.sin(t * 9) * 0.2 * k * k;
        duck.position.y = Math.abs(Math.sin(t * 9)) * 0.08 * k;
        draw();
        if (k) rock = requestAnimationFrame(step);
      };
      rock = requestAnimationFrame(step);
    };
  },
};

try {
  MODELS[stage.dataset.model]();
} catch (e) {
  console.error(e);
}
let from = null;
const canvas = renderer.domElement;
canvas.addEventListener("pointerdown", (e) => { from = [e.clientX, turn]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", (e) => { if (from) { turn = from[1] + (e.clientX - from[0]) * 0.009; draw(); } });
for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => (from = null));
$("tl").onclick = () => { turn -= 0.4; draw(); };
$("tr").onclick = () => { turn += 0.4; draw(); };
const size = new ResizeObserver(draw);
size.observe(stage);
