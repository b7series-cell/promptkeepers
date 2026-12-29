// A rainy ride home in six steps, from boxes to film. Drawn with three.js by Claude.
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const stage = $("stage");
const LOOP = 120; // meters of road before the land repeats

const STEPS = [
  ["First version", "Boxes on a flat plate. The wheels are blocks and the rider sits like a statue.", "“Make it look cool.”"],
  ["Subdivision surfaces", "Each box is cut into smaller faces and rounded, three times over. The frame gets real tubes and the wheels get spokes.", "“Rebuild the bike and the rider with subdivision surfaces.”"],
  ["Reflections", "The sky now shows in the paint, and the wet road mirrors the bike. Film tools do this with ray tracing. A web page uses a lighter trick.", "“Use ray traced reflections, or the closest thing that runs live in a browser.”"],
  ["Procedural terrain", "A formula pushes hills out of the flat ground, and a few houses stand on the slopes.", "“Make the land with procedural terrain: ridged noise, low near the road.”"],
  ["Inverse kinematics", "Pick where the feet and hands must be, and the knees and elbows follow. Now the rider pedals and leans into each turn.", "“Use inverse kinematics to keep the feet on the pedals and the hands on the bars.”"],
  ["Particle systems", "Hundreds of small drops: rain from above, and spray that leaves each tire.", "“Add particle systems for the rain and for the spray behind the tires.”"],
  ["HDR lighting", "Lamps, windows and the last daylight may now be far brighter than white, so they glow and light up the road.", "“Light it in HDR, with bloom only on the lamps and a filmic tone curve.”"],
];

// ---- Shapes: a rough cage of four-sided rings, then Catmull-Clark subdivision ----
function cage(rings) {
  const points = [], faces = [];
  for (const [y, rx, rz, dz = 0] of rings) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) points.push(V(a * rx, y, b * rz + dz));
  faces.push([0, 1, 2, 3]);
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < 4; i++) {
    const a = r * 4 + i, b = r * 4 + ((i + 1) % 4);
    faces.push([a, a + 4, b + 4, b]);
  }
  const t = (rings.length - 1) * 4;
  faces.push([t + 3, t + 2, t + 1, t]);
  return { points, faces };
}
function subdivide({ points, faces }) {
  const out = points.map(() => V(0, 0, 0));
  const mids = faces.map((f) => f.reduce((s, i) => s.add(points[i]), V(0, 0, 0)).divideScalar(f.length));
  const edges = new Map(), touch = points.map(() => ({ f: [], e: [] }));
  faces.forEach((f, k) => f.forEach((a, i) => {
    const b = f[(i + 1) % f.length], key = Math.min(a, b) + "_" + Math.max(a, b);
    if (!edges.has(key)) { const e = { a, b, f: [] }; edges.set(key, e); touch[a].e.push(e); touch[b].e.push(e); }
    edges.get(key).f.push(k);
    touch[a].f.push(k);
  }));
  points.forEach((p, i) => {
    const n = touch[i].f.length;
    const F = touch[i].f.reduce((s, k) => s.add(mids[k]), V(0, 0, 0)).divideScalar(n);
    const E = touch[i].e.reduce((s, e) => s.addScaledVector(points[e.a], 0.5).addScaledVector(points[e.b], 0.5), V(0, 0, 0)).divideScalar(touch[i].e.length);
    out[i].copy(F).addScaledVector(E, 2).addScaledVector(p, n - 3).divideScalar(n);
  });
  const faceAt = mids.map((m) => out.push(m) - 1);
  for (const e of edges.values()) e.at = out.push(points[e.a].clone().add(points[e.b]).add(mids[e.f[0]]).add(mids[e.f[1]]).divideScalar(4)) - 1;
  const at = (a, b) => edges.get(Math.min(a, b) + "_" + Math.max(a, b)).at;
  const next = [];
  faces.forEach((f, k) => f.forEach((a, i) => next.push([a, at(a, f[(i + 1) % f.length]), faceAt[k], at(f[(i + f.length - 1) % f.length], a)])));
  return { points: out, faces: next };
}
function solid(rings, level) {
  let c = cage(rings);
  for (let i = 0; i < level; i++) c = subdivide(c);
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(c.points.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setIndex(c.faces.flatMap(([a, b, d, e]) => [a, b, d, a, d, e]));
  if (!level) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

const UP = V(0, 1, 0), dir = V(0, 0, 0);
function between(mesh, a, b) {
  dir.subVectors(b, a);
  mesh.position.copy(a);
  mesh.scale.y = dir.length();
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
}
// Two bones from a to b. The joint bends toward "pole".
function joint(a, b, l1, l2, pole) {
  const d = b.clone().sub(a), far = clamp(d.length(), 0.05, l1 + l2 - 0.002);
  d.normalize();
  const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far);
  const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, along).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
}

const HUB = 0.34, BB = V(0, 0.29, 0.06), CRANK = 0.165;
function makeBike(level) {
  const toy = !level, root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const make = (color, rough, metal, more) => {
    const m = toy ? new THREE.MeshLambertMaterial({ color, flatShading: true }) : new THREE.MeshPhysicalMaterial({ color, ...more });
    m.userData = { rough, metal };
    return m;
  };
  const M = {
    paint: make(0xd2451e, 0.16, 0.35, { clearcoat: 1, clearcoatRoughness: 0.05 }), steel: make(0xb9c0c6, 0.18, 1), rubber: make(0x1f2022, 0.75, 0),
    coat: make(0x1f8a86, 0.42, 0, { clearcoat: 0.35, clearcoatRoughness: 0.4 }), pants: make(0x2c3550, 0.85, 0), skin: make(0xc98f6b, 0.6, 0),
    helmet: make(0xf2efe6, 0.14, 0, { clearcoat: 1 }), dark: make(0x26282c, 0.5, 0.1), crate: make(0x9c6b3c, 0.8, 0),
  };
  const mesh = (to, g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const tube = (to, a, b, r, m) => { const o = mesh(to, new THREE.CylinderGeometry(r, r, 1, toy ? 4 : 18).translate(0, 0.5, 0), m); if (toy) o.scale.x = o.scale.z = 1.7; between(o, a, b); return o; };
  const limb = (r1, r2, m, fat = 1) => mesh(body, toy ? new THREE.BoxGeometry(r1 * 1.9, 1, r1 * 1.9).translate(0, 0.5, 0) : solid([[-0.09, r1 * 1.05, r1 * 1.05], [0.1, r1 * 1.4, r1 * 1.4 * fat], [0.45, r1 * 1.4, r1 * 1.45 * fat], [0.85, r2 * 1.35, r2 * 1.35], [1.07, r2, r2]], level), m);

  const wheel = (to, z) => {
    const w = new THREE.Group();
    w.position.set(0, HUB, z);
    to.add(w);
    if (toy) { mesh(w, new THREE.BoxGeometry(0.09, 0.62, 0.62), M.rubber); return w; }
    mesh(w, new THREE.TorusGeometry(HUB - 0.022, 0.022, 14, 64).rotateY(Math.PI / 2), M.rubber);
    mesh(w, new THREE.TorusGeometry(HUB - 0.05, 0.012, 10, 64).rotateY(Math.PI / 2), M.steel);
    mesh(w, new THREE.CylinderGeometry(0.022, 0.022, 0.1, 16).rotateZ(Math.PI / 2), M.steel);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, s = i % 2 ? 0.035 : -0.035;
      tube(w, V(s, Math.sin(a + 0.35) * 0.02, Math.cos(a + 0.35) * 0.02), V(0, Math.sin(a) * 0.29, Math.cos(a) * 0.29), 0.0016, M.steel);
    }
    return w;
  };

  const rear = V(0, HUB, 0.5), seat = V(0, 0.86, 0.2), neck = V(0, 0.84, -0.33), low = V(0, 0.7, -0.36);
  const wheels = [wheel(body, 0.5)];
  tube(body, BB, seat, 0.017, M.paint); tube(body, V(0, 0.78, 0.183), neck, 0.017, M.paint); tube(body, BB, low, 0.021, M.paint); tube(body, V(0, 0.66, -0.366), V(0, 0.88, -0.32), 0.021, M.paint);
  for (const s of [-1, 1]) {
    tube(body, BB.clone().setX(s * 0.03), rear.clone().setX(s * 0.06), 0.01, M.paint);
    tube(body, V(s * 0.02, 0.76, 0.18), rear.clone().setX(s * 0.06), 0.009, M.paint);
  }
  tube(body, seat, V(0, 0.9, 0.208), 0.013, M.steel);
  mesh(body, toy ? new THREE.BoxGeometry(0.15, 0.06, 0.28) : solid([[-0.17, 0.02, 0.03], [-0.08, 0.035, 0.035], [0.06, 0.1, 0.04], [0.13, 0.1, 0.04]], level).rotateX(Math.PI / 2), M.dark).position.set(0, 0.93, 0.22);
  // A crate for the shopping.
  const crate = new THREE.Group();
  crate.position.set(0, 0.8, 0.56);
  body.add(crate);
  if (toy) mesh(crate, new THREE.BoxGeometry(0.34, 0.2, 0.3), M.crate).position.y = 0.05;
  else {
    for (let i = 0; i < 3; i++) {
      for (const s of [-1, 1]) {
        mesh(crate, new THREE.BoxGeometry(0.36, 0.05, 0.012), M.crate).position.set(0, -0.02 + i * 0.065, s * 0.15);
        mesh(crate, new THREE.BoxGeometry(0.012, 0.05, 0.3), M.crate).position.set(s * 0.175, -0.02 + i * 0.065, 0);
      }
    }
    mesh(crate, new THREE.BoxGeometry(0.35, 0.012, 0.3), M.crate).position.y = -0.045;
    for (const [x, z, r] of [[-0.09, 0.05, 0.075], [0.08, 0.06, 0.07], [0, -0.07, 0.078], [0.11, -0.07, 0.06], [-0.11, -0.08, 0.055]]) mesh(crate, new THREE.SphereGeometry(r, 24, 18), z > 0 ? M.paint : M.crate).position.set(x, 0.07, z);
    for (const s of [-1, 1]) tube(body, V(s * 0.06, HUB, 0.5), V(s * 0.13, 0.75, 0.6), 0.006, M.steel);
  }
  // The part that steers.
  const steer = new THREE.Group();
  steer.position.set(0, 0, -0.42);
  body.add(steer);
  wheels.push(wheel(steer, -0.1));
  for (const s of [-1, 1]) tube(steer, V(s * 0.055, HUB, -0.1), V(s * 0.045, 0.66, 0.05), 0.011, M.paint);
  tube(steer, V(-0.055, 0.66, 0.05), V(0.055, 0.66, 0.05), 0.014, M.paint);
  tube(steer, V(0, 0.86, 0.1), V(0, 1.0, 0.07), 0.013, M.steel);
  tube(steer, V(-0.27, 1.0, 0.07), V(0.27, 1.0, 0.07), 0.012, M.steel);
  for (const s of [-1, 1]) tube(steer, V(s * 0.17, 1.0, 0.07), V(s * 0.28, 1.0, 0.07), 0.018, M.dark);
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lamp = mesh(steer, toy ? new THREE.BoxGeometry(0.08, 0.08, 0.06) : new THREE.SphereGeometry(0.042, 24, 18), bulb);
  lamp.position.set(0, 0.84, 0.0);
  const tail = new THREE.MeshBasicMaterial({ color: 0xaa2211 });
  mesh(body, new THREE.BoxGeometry(0.06, 0.035, 0.02), tail).position.set(0, 0.71, 0.72);

  const crank = new THREE.Group();
  crank.position.copy(BB);
  body.add(crank);
  if (!toy) {
    mesh(crank, new THREE.TorusGeometry(0.085, 0.006, 8, 48).rotateY(Math.PI / 2), M.steel).position.x = 0.05;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; tube(crank, V(0.05, 0, 0), V(0.05, Math.sin(a) * 0.085, Math.cos(a) * 0.085), 0.005, M.steel); }
  }
  tube(crank, V(0.07, 0, 0), V(0.07, 0, -CRANK), 0.01, M.steel); tube(crank, V(-0.07, 0, 0), V(-0.07, 0, CRANK), 0.01, M.steel);
  const pedals = [1, -1].map((s) => mesh(body, new THREE.BoxGeometry(0.1, 0.018, 0.08), M.dark));

  // The rider.
  const hip = V(0, 0.99, 0.2), chest = V(0, 1.42, -0.06);
  const torso = mesh(body, toy ? new THREE.BoxGeometry(0.34, 1, 0.22).translate(0, 0.5, 0) : solid([[-0.16, 0.13, 0.09], [0, 0.2, 0.14], [0.35, 0.2, 0.14], [0.75, 0.25, 0.155, 0.01], [1.02, 0.23, 0.12, 0.01], [1.16, 0.07, 0.07]], level), M.coat);
  between(torso, hip, chest);
  const neckBit = tube(body, V(0, 1.42, -0.07), V(0, 1.54, -0.12), 0.045, M.skin);
  neckBit.castShadow = false;
  const head = new THREE.Group();
  head.position.set(0, 1.6, -0.14);
  body.add(head);
  if (toy) { mesh(head, new THREE.BoxGeometry(0.19, 0.19, 0.2), M.skin); mesh(head, new THREE.BoxGeometry(0.24, 0.12, 0.28), M.helmet).position.y = 0.11; }
  else {
    mesh(head, solid([[-0.12, 0.06, 0.07, -0.03], [-0.07, 0.09, 0.11, -0.01], [0.05, 0.11, 0.13], [0.14, 0.08, 0.09]], level), M.skin);
    mesh(head, solid([[0.02, 0.135, 0.17, 0.01], [0.05, 0.15, 0.19, 0.01], [0.13, 0.14, 0.17, 0.015], [0.2, 0.07, 0.1, 0.03]], level), M.helmet);
    for (const s of [-1, 1]) mesh(head, new THREE.SphereGeometry(0.011, 12, 10), M.dark).position.set(s * 0.034, 0.005, -0.098);
    mesh(head, solid([[-0.025, 0.014, 0.018], [0.02, 0.01, 0.01, 0.008]], level), M.skin).position.set(0, -0.015, -0.106);
  }
  const legs = [1, -1].map((s) => ({ s, hip: V(s * 0.085, 0.97, 0.18), thigh: limb(0.078, 0.055, M.pants, 1.1), shin: limb(0.055, 0.036, M.pants), foot: mesh(body, toy ? new THREE.BoxGeometry(0.09, 0.08, 0.25).translate(0, -0.03, -0.06) : solid([[-0.21, 0.035, 0.022, -0.012], [-0.15, 0.056, 0.035, -0.008], [0, 0.05, 0.05, 0.005], [0.07, 0.045, 0.055, 0.005], [0.1, 0.03, 0.03, 0.005]], level).rotateX(Math.PI / 2).translate(0, -0.035, 0), M.dark) }));
  const arms = [1, -1].map((s) => ({ s, shoulder: V(s * 0.175, 1.39, -0.05), upper: limb(0.052, 0.042, M.coat), fore: limb(0.043, 0.032, M.coat), hand: mesh(body, toy ? new THREE.BoxGeometry(0.08, 0.08, 0.09) : new THREE.SphereGeometry(0.036, 18, 14), M.skin) }));

  // Joints on show: dots and lines on top of everything.
  const bones = new THREE.Group();
  bones.visible = false;
  body.add(bones);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffb02e, depthTest: false, transparent: true, toneMapped: false });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, toneMapped: false });
  const dots = Array.from({ length: 12 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), dotMat); d.renderOrder = 11; bones.add(d); return d; });
  const lineGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.renderOrder = 10; lines.frustumCulled = false;
  bones.add(lines);

  const turnY = V(0, 1, 0);
  const pose = (s, alive) => {
    root.position.x = s.x;
    body.rotation.z = alive ? s.lean : 0;
    root.rotation.y = s.yaw;
    steer.rotation.y = alive ? s.turn : 0;
    if (!toy) wheels.forEach((w) => (w.rotation.x = -s.d / HUB));
    crank.rotation.x = toy ? 0 : -s.pedal;
    let k = 0, q = 0;
    const show = (...p) => { p.forEach((v) => dots[k++].position.copy(v)); for (let i = 0; i < 2; i++) { p[i].toArray(lineGeo.attributes.position.array, q); p[i + 1].toArray(lineGeo.attributes.position.array, q + 3); q += 6; } };
    head.rotation.y = alive ? s.turn * 1.2 : 0;
    legs.forEach((l, i) => {
      const at = (a) => V(l.s * 0.125, BB.y - Math.sin(a) * -CRANK * 1, BB.z - Math.cos(a) * CRANK);
      const real = at(-s.pedal + (i ? Math.PI : 0)), foot = alive ? real : at(i ? Math.PI : 0);
      pedals[i].position.copy(toy ? foot : real);
      const ankle = foot.clone().add(V(0, 0.098, 0.075));
      const knee = joint(l.hip, ankle, 0.43, 0.42, V(l.s * 0.12, 0.2, -1));
      between(l.thigh, l.hip, knee); between(l.shin, knee, ankle);
      l.foot.position.copy(ankle);
      l.foot.rotation.x = alive ? Math.sin(-s.pedal + (i ? Math.PI : 0) + 0.6) * 0.16 : 0;
      show(l.hip, knee, ankle);
    });
    arms.forEach((a) => {
      const grip = V(a.s * 0.225, 1.02, 0.075).applyAxisAngle(turnY, steer.rotation.y).add(steer.position);
      const elbow = joint(a.shoulder, grip, 0.29, 0.28, V(a.s * 0.9, -0.6, 0.3));
      between(a.upper, a.shoulder, elbow); between(a.fore, elbow, grip);
      a.hand.position.copy(grip);
      show(a.shoulder, elbow, grip);
    });
    lineGeo.attributes.position.needsUpdate = true;
  };
  const shiny = (on) => { for (const m of Object.values(M)) { m.roughness = on ? m.userData.rough : 0.95; m.metalness = on ? m.userData.metal : 0; if ("clearcoat" in m) { m.userData.cc ??= m.clearcoat; m.clearcoat = on ? m.userData.cc : 0; } } };
  return { root, pose, bones, bulb, tail, shiny, lampAt: lamp };
}

// ---- Noise that repeats along the road ----
const seed = new Float32Array(4096).map((_, i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); });
function noise(x, z, turn) {
  const xi = Math.floor(x), zi = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - xi), v = f(z - zi);
  const h = (a, b) => seed[(((a * 57) & 4095) + (((b % turn) + turn) % turn) * 131) & 4095];
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(xi, zi), h(xi + 1, zi), u), THREE.MathUtils.lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v);
}
function land(x, z) {
  let sum = 0, amp = 1, n = 4, total = 0;
  for (let o = 0; o < 5; o++) {
    const r = 1 - Math.abs(noise((x * n) / LOOP + o * 17, (z * n) / LOOP, n) * 2 - 1);
    sum += r * r * amp; total += amp; amp *= 0.48; n *= 2;
  }
  const side = clamp((Math.abs(x) - 5) / 95, 0, 1);
  return Math.pow(sum / total, 1.25) * 40 * side * side * (3 - 2 * side) - 0.03;
}

const SKY = `
varying vec3 dirW; uniform float dusk; uniform float time;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
  vec3 d=normalize(dirW); float up=max(d.y,0.);
  vec2 p=d.xz/(up+.16)*1.1+time*.012;
  float c=fbm(p+fbm(p*1.7)*.8);
  vec3 day=mix(vec3(.50,.56,.60),vec3(.17,.22,.28),smoothstep(0.,.6,up));
  day=mix(day,mix(vec3(.10,.13,.17),vec3(.78,.82,.84),smoothstep(.35,.75,c)),.75*smoothstep(.02,.3,up));
  vec3 eve=mix(vec3(.050,.066,.115),vec3(.012,.018,.040),smoothstep(0.,.6,up));
  eve+=vec3(.05,.06,.10)*smoothstep(.45,.8,c)*smoothstep(.02,.3,up);
  float west=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(.62,0.,.78))),0.);
  float gap=exp(-pow((d.y-.17)*6.5,2.))*pow(west,3.);
  eve+=vec3(2.6,.75,.20)*gap*(.35+.9*smoothstep(.35,.65,fbm(vec2(d.x*4.,d.y*26.))));
  gl_FragColor=vec4(mix(day,eve,dusk),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const MIRROR = {
  name: "WetRoad",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, d: { value: 0 }, time: { value: 0 }, rain: { value: 0 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 w; void main(){vUv=textureMatrix*vec4(position,1.);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float d,time,rain; varying vec4 vUv; varying vec3 w;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
void main(){
  vec2 g=vec2(w.x,w.z-mod(d,${LOOP}.)); vec3 v=normalize(cameraPosition-w);
  float puddle=smoothstep(.42,.62,n2(g*vec2(.8,.35))*.65+n2(g*2.3)*.35);
  float rough=mix(.030,.006,puddle)*(1.+rain*.6);
  vec2 uv=vUv.xy/vUv.w; vec3 c=vec3(0.);
  float j=h2(gl_FragCoord.xy);
  uv+=(vec2(n2(g*22.+time*rain*3.),n2(g*22.+40.-time*rain*3.))-.5)*rough*.8;
  for(int i=0;i<8;i++){float a=(float(i)+j)*2.399,r=sqrt((float(i)+.5)/8.);c+=min(texture2D(tDiffuse,uv+vec2(cos(a)*.5,sin(a)*1.6)*r*rough).rgb,vec3(14.));}
  float f=pow(1.-max(v.y,0.),4.);
  gl_FragColor=vec4(c/8.,mix(.16,.42,puddle)+f*.5);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
};

function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "A person rides a bicycle on a road. Drag to look around. The left and right arrow keys steer.");
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);

  const sunFor = (scene, sky, ground, light, strength) => {
    const hemi = new THREE.HemisphereLight(sky, ground, light), sun = new THREE.DirectionalLight(0xffffff, strength);
    sun.position.set(-4, 7, -3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 18 });
    sun.shadow.normalBias = 0.012;
    scene.add(hemi, sun, sun.target);
    return { hemi, sun };
  };
  const plate = (scene, color, w, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color })); m.position.y = y; m.receiveShadow = true; scene.add(m); return m; };
  const FLAT = 0xb4c4cc;

  // Everything that stands beside the road, moved along as one group.
  const roadside = (scene, real) => {
    const g = new THREE.Group(), white = new THREE.MeshLambertMaterial({ color: 0xe8e8e2 }), pole = new THREE.MeshLambertMaterial({ color: 0x5a6066 });
    const glass = new THREE.MeshBasicMaterial({ color: 0xe9e4d4 }), bulbs = [];
    scene.add(g);
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.006, 1.6), white, 90), at = new THREE.Matrix4();
    for (let i = 0; i < 90; i++) dash.setMatrixAt(i, at.makeTranslation(-1.9, 0.003, -180 + i * 4));
    dash.receiveShadow = true; dash.frustumCulled = false;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.006, 380), white);
    edge.position.set(3.1, 0.003, 0);
    g.add(dash, edge);
    for (let z = -180; z < 180; z += 20) {
      const r = real ? 10 : 4;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.6, r), pole), a = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, r).rotateZ(Math.PI / 2), pole), b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.2), glass);
      p.position.set(3.6, 2.3, z); a.position.set(3, 4.58, z); b.position.set(2.5, 4.52, z);
      g.add(p, a, b); bulbs.push(b);
    }
    return { g, glass, white };
  };

  // Scene one: the first version.
  const toyScene = new THREE.Scene();
  toyScene.background = new THREE.Color(FLAT);
  toyScene.fog = new THREE.Fog(FLAT, 40, 150);
  sunFor(toyScene, 0xffffff, 0x9aa39a, 2.2, 1.6);
  plate(toyScene, 0x8fa083, 400, -0.02); plate(toyScene, 0x7d8286, 7, 0);
  const toyRoad = roadside(toyScene, false), toyBike = makeBike(0);
  toyScene.add(toyBike.root);

  // Scene two: the steps are switched on one by one.
  const scene = new THREE.Scene();
  const flat = new THREE.Color(FLAT);
  scene.fog = new THREE.Fog(FLAT, 40, 150);
  const lights = sunFor(scene, 0xffffff, 0x9aa39a, 2.2, 1.6);
  const field = plate(scene, 0x8fa083, 400, -0.05), road = plate(scene, 0x7d8286, 7, -0.004);
  const bike = makeBike(3), side = roadside(scene, true);
  scene.add(bike.root);

  const skyAt = { dusk: { value: 0 }, time: { value: 0 } };
  const dome = () => new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyAt, vertexShader: "varying vec3 dirW;void main(){dirW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: SKY }));
  const sky = dome();
  sky.renderOrder = -1;
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer), studio = new THREE.Scene();
  studio.add(dome(), new THREE.Mesh(new THREE.CircleGeometry(290, 32).rotateX(-Math.PI / 2).translate(0, -2, 0), new THREE.MeshBasicMaterial({ color: 0x14171a })));
  const envs = [0, 1].map((k) => { skyAt.dusk.value = k; return pmrem.fromScene(studio, 0, 1, 400).texture; });

  const wet = new Reflector(new THREE.PlaneGeometry(7, 300), { textureWidth: 768, textureHeight: 768, clipBias: 0.001, multisample: 0, shader: MIRROR });
  wet.rotation.x = -Math.PI / 2; wet.position.y = 0.007;
  wet.material.transparent = true; wet.material.depthWrite = false;
  scene.add(wet);

  // Hills: one mesh, three loops long.
  const hills = new THREE.Group();
  {
    const nx = 150, nz = 260, g = new THREE.PlaneGeometry(260, LOOP * 3, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      // More detail close to the road.
      const t = p.getX(i) / 130, x = Math.sign(t) * (3.4 + Math.pow(Math.abs(t), 1.7) * 126);
      p.setX(i, x); p.setY(i, land(x, p.getZ(i)));
    }
    g.computeVertexNormals();
    const c = new THREE.Color(), grass = new THREE.Color(0x4d5b34), rock = new THREE.Color(0x5b5650);
    for (let i = 0; i < p.count; i++) {
      const steep = clamp((0.86 - g.attributes.normal.getY(i)) * 5, 0, 1);
      c.copy(grass).lerp(rock, steep).multiplyScalar(0.75 + 0.5 * seed[(i * 7) & 4095]);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.receiveShadow = true;
    hills.add(m);
  }
  const windows = new THREE.MeshBasicMaterial({ color: 0x8d97a0 });
  {
    const wall = new THREE.MeshLambertMaterial({ color: 0xb9ada0 }), roof = new THREE.MeshLambertMaterial({ color: 0x4a3a36 });
    for (let k = -1; k < 2; k++) for (let i = 0; i < 9; i++) {
      const x = (i % 2 ? -1 : 1) * (12 + seed[i * 13] * 16), z = (i / 9) * LOOP - 60, h = new THREE.Group();
      h.position.set(x, land(x, z) - 0.4, z + k * LOOP);
      h.rotation.y = seed[i * 5 + 2] * 3;
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.4, 5.4).translate(0, 1.7, 0), wall);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.5, 1.9, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1.2).translate(0, 4.3, 0), roof);
      h.add(b, r);
      for (const s of [-1, 1]) for (const o of [-1.4, 1.4]) {
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.8), windows), w2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1, 0.06), windows);
        w1.position.set(s * 2.2, 2, o); w2.position.set(o * 0.8, 2, s * 2.7);
        h.add(w1, w2);
      }
      hills.add(h);
    }
  }
  scene.add(hills);

  // Light from the three nearest street lamps, the bicycle lamp and the tail light.
  const lampLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffb066, 0, 22, 1.7); scene.add(l); return l; });
  const beam = new THREE.SpotLight(0xfff0d6, 0, 26, 0.36, 0.7, 1.5);
  beam.position.set(0, 0.86, -0.5); beam.target.position.set(0, 0, -7);
  const red = new THREE.PointLight(0xff2a10, 0, 4, 1.8);
  red.position.set(0, 0.7, 0.95);
  bike.root.add(beam, beam.target, red);

  // Rain as short lines, spray as round drops.
  const RAIN = 700, SPRAY = 700;
  const rainGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(RAIN * 6), 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xc8d6e0, transparent: true, opacity: 0.38, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  const drops = Array.from({ length: RAIN }, () => V(Math.random() * 14 - 7, Math.random() * 6, Math.random() * 14 - 7));
  const sprayGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPRAY * 3).fill(-9), 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const pen = dot.getContext("2d"), fade = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, "#fff"); fade.addColorStop(0.4, "#ffffffaa"); fade.addColorStop(1, "#fff0");
  pen.fillStyle = fade; pen.fillRect(0, 0, 32, 32);
  const sprayMat = new THREE.PointsMaterial({ color: 0xd6e2ea, map: new THREE.CanvasTexture(dot), size: 0.034, transparent: true, opacity: 0.95, depthWrite: false });
  const spray = new THREE.Points(sprayGeo, sprayMat);
  rain.frustumCulled = spray.frustumCulled = false;
  scene.add(rain, spray);
  const bits = Array.from({ length: SPRAY }, () => ({ p: V(0, -9, 0), v: V(0, 0, 0), age: 9 }));

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const film = new EffectComposer(renderer, target);
  film.addPass(new RenderPass(scene, camera));
  film.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 1.0));
  film.addPass(new OutputPass());

  let step = 0, split = 0.45, seen = true, playing = !matchMedia("(prefers-reduced-motion: reduce)").matches, bonesOn = true;
  let angle = 0, tilt = 0, scale = 1, slow = 0;
  const s = { d: 0, x: 0, vx: 0, lean: 0, turn: 0, yaw: 0, pedal: 0.6, time: 0 }, keys = new Set();
  const SPEED = 6.5;

  const move = (dt) => {
    s.time += dt; s.d += SPEED * dt; s.pedal += dt * 7.2;
    const want = keys.has("left") ? -1.5 : keys.has("right") ? 1.5 : clamp((Math.sin(s.time * 0.8) * 1.15 - s.x) * 1.4, -1.5, 1.5);
    const push = clamp((want - s.vx) * 3, -4, 4);
    s.vx += push * dt; s.x += s.vx * dt;
    if (Math.abs(s.x) > 1.7) { s.x = clamp(s.x, -1.7, 1.7); s.vx *= 0.8; }
    const ease = Math.min(1, dt * 5);
    s.lean += (clamp(-push * 0.16, -0.4, 0.4) - s.lean) * ease;
    s.turn += (clamp(-push * 0.07, -0.25, 0.25) - s.turn) * ease;
    s.yaw += (-Math.atan2(s.vx, SPEED) - s.yaw) * ease;
    // Positions are measured from the bike, so the drops drift backward with the road.
    const r = rainGeo.attributes.position.array;
    drops.forEach((p, i) => {
      p.y -= 8.5 * dt; p.z += SPEED * dt;
      if (p.y < 0) { p.y += 6; p.x = Math.random() * 14 - 7; }
      if (p.z > 7) p.z -= 14;
      const x = p.x + s.x * 0.5;
      r.set([x, p.y, p.z, x, p.y + 0.17, p.z - 0.13], i * 6);
    });
    rainGeo.attributes.position.needsUpdate = true;
    let born = Math.floor(dt * 900 + Math.random());
    const q = sprayGeo.attributes.position.array;
    bits.forEach((b, i) => {
      b.age += dt;
      if (b.p.y < 0 || b.age > 1) {
        if (born-- > 0) {
          const back = Math.random() < 0.65, a = Math.random() * 1.1;
          b.age = 0;
          // Drops leave the tire along its turning direction.
          b.p.set(s.x + (Math.random() - 0.5) * 0.04 + s.lean * -0.05, HUB - Math.cos(a) * HUB + 0.01, (back ? 0.5 : -0.52) + Math.sin(a) * HUB);
          const go = 2.2 + Math.random() * 2.2;
          b.v.set((Math.random() - 0.5) * 0.9, Math.sin(a) * go + 0.5, Math.cos(a) * go * 0.6 + 1.2);
        } else b.p.y = -9;
      } else { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); }
      b.p.toArray(q, i * 3);
    });
    sprayGeo.attributes.position.needsUpdate = true;
  };

  const look = () => {
    const wide = stage.clientWidth / stage.clientHeight, far = wide < 1.3 ? 4.7 : 4.3;
    const a = -0.72 + angle, h = 0.18 + tilt;
    camera.aspect = wide;
    camera.position.set(s.x * 0.8 + Math.sin(a) * Math.cos(h) * far, 0.62 + Math.sin(h) * far * 0.75, -Math.cos(a) * Math.cos(h) * far);
    camera.lookAt(s.x * 0.86, 0.88, 0);
    camera.updateProjectionMatrix();
  };

  const apply = () => {
    const n = step, on = (k) => n >= k, eve = on(6);
    sky.visible = on(2); scene.background = on(2) ? null : flat;
    skyAt.dusk.value = eve ? 1 : 0;
    scene.environment = on(2) ? envs[eve ? 1 : 0] : null;
    scene.environmentIntensity = eve ? 2.2 : 1;
    const haze = eve ? 0x151a26 : on(2) ? 0x9aa5ab : FLAT;
    scene.fog.color.set(haze); scene.fog.near = on(3) ? 25 : 40; scene.fog.far = on(3) ? 175 : 150;
    bike.shiny(on(2));
    wet.visible = on(2);
    road.material.color.set(on(2) ? 0x35393d : 0x7d8286);
    hills.visible = on(3); field.visible = !on(3);
    rain.visible = spray.visible = on(5);
    lights.hemi.intensity = eve ? 0.4 : on(2) ? 1.1 : 2.2;
    lights.hemi.color.set(eve ? 0x8fa6d8 : 0xffffff);
    lights.sun.intensity = eve ? 0.9 : on(2) ? 1.1 : 1.6;
    lights.sun.color.set(eve ? 0x9db4e6 : 0xffffff);
    lampLights.forEach((l) => (l.intensity = eve ? 46 : 0));
    beam.intensity = eve ? 60 : 0; red.intensity = eve ? 1.6 : 0;
    side.glass.color.set(eve ? 0xffc37a : 0xe9e4d4).multiplyScalar(eve ? 5 : 1);
    windows.color.set(eve ? 0xffb35a : 0x8d97a0).multiplyScalar(eve ? 3.2 : 1);
    bike.bulb.color.set(0xfff4de).multiplyScalar(eve ? 6 : 1);
    bike.tail.color.set(0xff2410).multiplyScalar(eve ? 7 : 0.6);
    sprayMat.color.set(eve ? 0xffd9ae : 0xd6e2ea); rainMat.opacity = eve ? 0.2 : 0.38;
    bike.bones.visible = on(4) && bonesOn;
    $("bones").hidden = !on(4);
    $("bones").setAttribute("aria-pressed", String(bonesOn));
  };

  const draw = () => {
    const w = stage.clientWidth, h = stage.clientHeight, ratio = Math.min(devicePixelRatio, 1.75) * scale;
    if (renderer.getPixelRatio() !== ratio || draw.w !== w || draw.h !== h) {
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
      film.setPixelRatio(ratio); film.setSize(w, h);
      draw.w = w; draw.h = h;
    }
    look();
    const off = s.d % LOOP;
    hills.position.z = off; side.g.position.z = toyRoad.g.position.z = s.d % 20;
    lampLights.forEach((l, i) => l.position.set(2.5, 4.35, (s.d % 20) - 20 + i * 20));
    sky.position.copy(camera.position);
    skyAt.time.value = s.time;
    Object.assign(wet.material.uniforms.d, { value: s.d }); wet.material.uniforms.time.value = s.time; wet.material.uniforms.rain.value = step >= 5 ? 1 : 0;
    for (const o of [lights.sun, toyScene.children.find((c) => c.isDirectionalLight)]) { o.position.set(s.x - 4, 7, -3); o.target.position.set(s.x, 0.6, 0); }
    const cut = step ? split : 1;
    renderer.setScissorTest(false);
    if (cut < 0.99) {
      bike.pose(s, step >= 4);
      renderer.toneMapping = step === 6 ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
      step === 6 ? film.render() : renderer.render(scene, camera);
      renderer.toneMapping = THREE.NoToneMapping;
    }
    if (cut > 0.01) {
      toyBike.pose(s, false);
      renderer.setRenderTarget(null);
      renderer.setScissor(0, 0, Math.round(w * cut), h);
      renderer.setScissorTest(cut < 0.99);
      renderer.render(toyScene, camera);
      renderer.setScissorTest(false);
    }
  };

  let last = 0, waiting = 0;
  const ask = () => { waiting ||= requestAnimationFrame(frame); };
  function frame(now) {
    waiting = 0;
    const gap = last ? now - last : 16;
    if (playing) {
      move(Math.min(gap, 50) / 1000);
      // Too slow for this computer: draw fewer pixels.
      if (last && gap < 400) slow = slow * 0.9 + gap * 0.1;
      if (slow > 27 && scale > 0.4) { scale *= 0.84; slow = 18; }
    }
    draw();
    last = playing ? now : 0;
    if (playing && seen) ask();
  }

  // A good first moment, also for people who turned off motion.
  for (let i = 0; i < 171; i++) move(1 / 40);
  $("wait").remove();
  stage.prepend(canvas);

  const show = () => {
    [...$("steps").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === step)));
    const [name, what, say] = STEPS[step];
    $("name").textContent = (step ? step + " of 6: " : "") + name;
    $("what").textContent = what;
    $("ask").textContent = (step ? "Ask for it: " : "What people type: ") + say;
    const both = step > 0 && split > 0.02 && split < 0.98;
    $("line").hidden = !both;
    $("line").style.left = split * 100 + "%";
    $("was").hidden = !step || split < 0.25;
    $("now").hidden = step > 0 && split > 0.75;
    $("now").textContent = step ? "Step " + step : "First version";
    $("cut").hidden = !step;
    apply();
    ask();
  };
  STEPS.forEach(([name], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = (i ? i + ". " : "") + name;
    b.addEventListener("click", () => { bonesOn = i === 4; step = i; show(); });
    $("steps").append(b);
  });
  $("split").addEventListener("input", (e) => { split = e.target.value / 100; show(); });
  $("bones").addEventListener("click", () => { bonesOn = !bonesOn; show(); });
  const label = () => ($("pause").textContent = playing ? "Pause" : "Ride");
  const run = (on) => { playing = on; slow = 0; last = 0; label(); ask(); };
  $("pause").addEventListener("click", () => run(!playing));
  label();

  const NAMES = { ArrowLeft: "left", ArrowRight: "right" };
  canvas.addEventListener("keydown", (e) => { if (NAMES[e.key]) { keys.add(steerKey(NAMES[e.key])); e.preventDefault(); if (!playing) run(true); } });
  addEventListener("keyup", (e) => { if (NAMES[e.key]) keys.clear(); });
  addEventListener("blur", () => keys.clear());
  // Left means left on the picture, also when the camera looks at the rider's face.
  function steerKey(k) { return Math.cos(-0.72 + angle) > 0 ? (k === "left" ? "right" : "left") : k; }
  for (const b of document.querySelectorAll("[data-go]")) {
    const press = () => { keys.clear(); keys.add(steerKey(b.dataset.go)); if (!playing) run(true); }, off = () => keys.clear();
    b.addEventListener("pointerdown", (e) => { b.setPointerCapture(e.pointerId); press(); });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture", "keyup"]) b.addEventListener(type, off);
    b.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") press(); });
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  let from = null;
  canvas.addEventListener("pointerdown", (e) => { from = [e.clientX, e.clientY, angle, tilt]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!from) return; angle = from[2] + (e.clientX - from[0]) * 0.008; tilt = clamp(from[3] + (e.clientY - from[1]) * 0.005, -0.2, 0.75); ask(); });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => (from = null));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; slow = 0; if (seen) ask(); }).observe(stage);
  document.addEventListener("visibilitychange", () => { last = 0; slow = 0; });
  new ResizeObserver(() => ask()).observe(stage);
  canvas.addEventListener("webglcontextlost", () => location.reload());
  show();
}

try { start(); } catch (e) {
  console.error(e);
  if ($("wait")) $("wait").textContent = "This browser can’t draw the example. Try it on a computer or a newer phone.";
}
