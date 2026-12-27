// A small seaplane over a fjord, drawn by one shader. Each step adds one named graphics technique.
// The mountains come from terrain.png (made by build/flight-demo/terrain.mjs).

const STEPS = [
  ["First version", "Cones, one flat blue and no light to speak of. The game works, but it looks like a toy.", "“Make it look better.” That gives Claude nothing to aim at."],
  ["Erosion noise", "The cones become one map of mountains. A million drops of water ran down it and cut the gullies.", "“Replace the cones with one height map. Use ridged noise, then run hydraulic erosion on it.”"],
  ["PBR materials", "PBR means physically based rendering: each surface gets its own color, roughness and metal. Rock on the cliffs, grass where it’s flat, snow up high, and paint on the plane.", "“Give the land and the plane physically based materials. Put grass only on gentle slopes and snow only up high.”"],
  ["Wave shader", "The blue floor becomes water: 36 waves that each move at their own speed, reflections, foam at the shore and a wake when you fly low.", "“Replace the flat water with a sea shader. Sum many waves, and add Fresnel reflection and foam.”"],
  ["Atmospheric scattering", "Now there is air. The sun sits low, far mountains fade into the sky, and the peaks throw shafts of shadow.", "“Compute the sky with Rayleigh and Mie scattering. Put the sun ten degrees up and add height fog with light shafts.”"],
  ["Volumetric clouds", "Clouds with a real inside. Some hang over the water, so you can fly through them.", "“Add ray-marched clouds from 3D noise: a broken layer above the peaks and a few on the flight path.”"],
  ["Motion blur and color", "The film finish, always last: blur from speed, glow on bright spots, warm light, blue shadows and a little grain.", "“As the last step, add motion blur, bloom only on bright things, a filmic tone curve and light color grading.”"],
];

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const MW = 384, MH = 768, LOW = -2, HIGH = 15; // same numbers as terrain.mjs
const SUN_HIGH = norm([-0.6, 0.75, -0.35]), SUN_LOW = norm([0.3, 0.185, 1]);
function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const middle = (z) => { const v = (z / 128) * Math.PI; return 32 + 5 * Math.sin(v * 4) + 2 * Math.sin(v * 10 + 1); };

/* ---------- Maps, made once ---------- */

let seed = 11;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

async function readHeights() {
  const res = await fetch("terrain.png");
  if (!res.ok) throw new Error("terrain.png: " + res.status);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const c = new OffscreenCanvas(MW, MH).getContext("2d", { willReadFrequently: true });
  c.drawImage(bmp, 0, 0);
  const px = c.getImageData(0, 0, MW, MH).data, h = new Float32Array(MW * MH);
  for (let p = 0; p < h.length; p++) h[p] = LOW + ((px[p * 4] * 256 + px[p * 4 + 1]) / 65535) * (HIGH - LOW);
  return h;
}

function toyHeights() {
  const h = new Float32Array(MW * MH), part = new Float32Array(MW * MH);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const off = Math.abs((i / MW) * 64 - middle((j / MH) * 128));
    h[j * MW + i] = clamp((off - 4) * 1.5, -1, 0.35);
  }
  for (let n = 0; n < 190; n++) {
    const x = rnd() * 64, z = rnd() * 128, off = Math.abs(x - middle(z));
    const size = 2.6 + rnd() * 3, tall = size * (1.3 + rnd() * 0.7), turn = rnd() * 6.3;
    if (off < size + 4.2) continue;
    const r = Math.ceil(size * 6), ci = Math.round(x * 6), cj = Math.round(z * 6);
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      const ang = mod(Math.atan2(b, a) + turn, Math.PI / 3) - Math.PI / 6;
      const y = 1 - (Math.hypot(a, b) / 6 / size) * (Math.cos(ang) / Math.cos(Math.PI / 6));
      const p = mod(cj + b, MH) * MW + mod(ci + a, MW);
      if (y > 0 && y * tall > h[p]) { h[p] = y * tall; part[p] = y; }
    }
  }
  return [h, part];
}

// Under this height, a point is in the shadow of a mountain. One lookup then lights land, air and clouds.
function shadowHeights(h, sun) {
  const flat = Math.hypot(sun[0], sun[2]), drop = sun[1] / flat;
  let s = Float32Array.from(h);
  for (let far = 1 / 6; far < 90; far *= 2) {
    const next = new Float32Array(s.length), di = (sun[0] / flat) * far * 6, dj = (sun[2] / flat) * far * 6;
    const i0 = Math.floor(di), j0 = Math.floor(dj), u = di - i0, v = dj - j0;
    for (let j = 0; j < MH; j++) {
      const a = mod(j + j0, MH) * MW, b = mod(j + j0 + 1, MH) * MW;
      for (let i = 0; i < MW; i++) {
        const k = mod(i + i0, MW), l = k + 1 === MW ? 0 : k + 1;
        const there = (s[a + k] * (1 - u) + s[a + l] * u) * (1 - v) + (s[b + k] * (1 - u) + s[b + l] * u) * v;
        next[j * MW + i] = Math.max(s[j * MW + i], there - far * drop);
      }
    }
    s = next;
  }
  return s;
}

function blurred(h, r) {
  const a = new Float32Array(h.length), b = new Float32Array(h.length), n = 2 * r + 1;
  for (let j = 0; j < MH; j++) { let t = 0; for (let i = -r; i <= r; i++) t += h[j * MW + mod(i, MW)]; for (let i = 0; i < MW; i++) { a[j * MW + i] = t / n; t += h[j * MW + ((i + r + 1) % MW)] - h[j * MW + mod(i - r, MW)]; } }
  for (let i = 0; i < MW; i++) { let t = 0; for (let j = -r; j <= r; j++) t += a[mod(j, MH) * MW + i]; for (let j = 0; j < MH; j++) { b[j * MW + i] = t / n; t += a[((j + r + 1) % MH) * MW + i] - a[mod(j - r, MH) * MW + i]; } }
  return b;
}

const withSlopes = (h, last) => {
  const out = new Float32Array(h.length * 4);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const p = j * MW + i, k = p * 4;
    out[k] = h[p];
    out[k + 1] = (h[j * MW + ((i + 1) % MW)] - h[j * MW + mod(i - 1, MW)]) * 3;
    out[k + 2] = (h[((j + 1) % MH) * MW + i] - h[mod(j - 1, MH) * MW + i]) * 3;
    out[k + 3] = last(p);
  }
  return out;
};

// Fine noise for rock and foam: value, two slopes, and a second value. It repeats.
function grainMap(n = 256) {
  const v = [new Float32Array(n * n), new Float32Array(n * n)];
  for (const [m, map] of v.entries()) for (let f = 4, amp = 0.5; f <= 128; f *= 2, amp *= 0.55) {
    const g = Float32Array.from({ length: f * f }, rnd);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i * f) / n, y = (j * f) / n, a = x | 0, b = y | 0;
      let s = x - a, t = y - b;
      s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t);
      const c = (a + 1) % f, d = (b + 1) % f;
      const w = (g[b * f + a] * (1 - s) + g[b * f + c] * s) * (1 - t) + (g[d * f + a] * (1 - s) + g[d * f + c] * s) * t;
      map[j * n + i] += (m ? w : 1 - Math.abs(2 * w - 1)) * amp;
    }
  }
  const out = new Uint8Array(n * n * 4), a = v[0];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = j * n + i;
    out[p * 4] = clamp(a[p] * 230, 0, 255);
    out[p * 4 + 1] = clamp(128 + (a[j * n + ((i + 1) % n)] - a[j * n + mod(i - 1, n)]) * 420, 0, 255);
    out[p * 4 + 2] = clamp(128 + (a[((j + 1) % n) * n + i] - a[mod(j - 1, n) * n + i]) * 420, 0, 255);
    out[p * 4 + 3] = clamp(v[1][p] * 230, 0, 255);
  }
  return out;
}

// Cloud noise in 3D: soft noise, with round cells cut into it.
function cloudMap(n = 48) {
  const out = new Float32Array(n * n * n);
  for (const [f, amp] of [[4, 0.55], [8, 0.3], [16, 0.15]]) {
    const pts = Float32Array.from({ length: f * f * f * 4 }, rnd), size = n / f;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = x / size, Y = y / size, Z = z / size, a = X | 0, b = Y | 0, c = Z | 0;
      let best = 9;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const q = (mod(c + k, f) * f * f + mod(b + j, f) * f + mod(a + i, f)) * 4;
        const dx = a + i + pts[q] - X, dy = b + j + pts[q + 1] - Y, dz = c + k + pts[q + 2] - Z;
        best = Math.min(best, dx * dx + dy * dy + dz * dz);
      }
      out[(z * n + y) * n + x] += (1 - Math.min(1, Math.sqrt(best))) * amp;
    }
  }
  return Uint8Array.from(out, (v) => clamp((v - 0.1) * 330, 0, 255));
}

/* ---------- Shaders ---------- */

const VERT = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;

const SCENE = `#version 300 es
precision highp float;precision highp sampler3D;
uniform sampler2D landT,toyT,shadeT,grainT;uniform sampler3D cloudT;
uniform vec2 size;uniform float time,split,lens;uniform int step_;
uniform vec3 eye,plane,sunHigh,sunLow;uniform mat3 view,body;
out vec4 color;
const vec2 MAP=vec2(64,128);
int S;vec3 sun,sunCol;

float sq(float x){return x*x;}
vec4 land(vec2 p){return textureLod(landT,p/MAP,0.);}
vec4 ground(vec2 p){return S==0?textureLod(toyT,p/MAP,0.):land(p);}
float lit(vec3 p,float soft){vec4 s=textureLod(shadeT,p.xz/MAP,0.);float h=S==0?s.z:S<4?s.x:s.y;return smoothstep(h-soft*.3,h+soft,p.y);}
float middle(float z){float v=z/128.*3.14159265;return 32.+5.*sin(v*4.)+2.*sin(v*10.+1.);}

// The sky. From step 4 on: blue light scatters most (Rayleigh), haze glows around the sun (Mie).
vec3 sky(vec3 d){
  float y=max(d.y,0.);
  if(S<4){
    vec3 c=mix(vec3(.36,.62,.82),vec3(.1,.3,.62),pow(y,.6));
    if(S<1&&d.y>.02){vec2 q=d.xz/d.y*.09+vec2(0,time*.004);float n=textureLod(grainT,q,4.).a;c=mix(c,vec3(.93),smoothstep(.6,.612,n)*smoothstep(.02,.1,d.y));}
    return c;
  }
  const vec3 R=vec3(.058,.135,.331);const float M=.055;
  float mu=dot(d,sun),air=1./(y+.055),sunAir=1./(sun.y+.09);
  vec3 ext=R+M;
  vec3 in_=exp(-ext*sunAir*.72)*(1.-exp(-ext*air*.55));
  float pr=.0597*(1.+mu*mu),pm=.1194*.4224/pow(1.5776-1.52*mu,1.5);
  vec3 c=in_*(R*pr*2.2+M*pm*2.1)/ext*4.6;
  c+=vec3(.07,.1,.2)*(.45+y);
  return c+sunCol*smoothstep(.9992,.9997,mu)*5.;
}

float trace(vec3 o,vec3 d,float far,int steps,float least){
  float t=.15,was=0.;
  for(int i=0;i<steps;i++){
    vec3 p=o+d*t;
    if(t>far||(p.y>15.&&d.y>0.))return -1.;
    float gap=p.y-ground(p.xz).x;
    if(gap<0.){float a=was,b=t;for(int k=0;k<6;k++){float m=(a+b)*.5;vec3 q=o+d*m;if(q.y<ground(q.xz).x)b=m;else a=m;}return b;}
    was=t;t+=max(gap*.36,least*(1.+t*.09));
  }
  return -1.;
}

// The same rock picture from three sides, in three sizes.
vec4 rock(vec3 p,vec3 n,float t){
  vec3 w=pow(abs(n),vec3(4));w/=w.x+w.y+w.z;
  float v=0.,g=0.;vec2 b=vec2(0);vec3 bump=vec3(0);float amp=.5,f=.06,l=log2(t+1.);
  for(int i=0;i<3;i++){
    float lod=max(0.,l+log2(f*.35)+1.);
    vec4 x=textureLod(grainT,p.zy*f,lod),y=textureLod(grainT,p.xz*f,lod),z=textureLod(grainT,p.xy*f,lod);
    v+=(x.x*w.x+y.x*w.y+z.x*w.z)*amp;
    bump+=amp*(vec3(0,x.z-.5,x.y-.5)*w.x+vec3(y.y-.5,0,y.z-.5)*w.y+vec3(z.y-.5,z.z-.5,0)*w.z);
    amp*=.62;f*=4.3;
  }
  return vec4(bump,v);
}
float ggx(vec3 n,vec3 d,float rough){
  vec3 h=normalize(sun-d);float a=sq(rough*rough),nh=max(dot(n,h),0.);
  return a/(3.14*sq(nh*nh*(a-1.)+1.))*(.04+.96*pow(1.-max(dot(h,-d),0.),5.));
}

vec3 landColor(vec3 p,vec3 d,float t){
  vec4 g=ground(p.xz);vec3 n=normalize(vec3(-g.y,1,-g.z));
  if(S==0){
    float part=textureLod(shadeT,p.xz/MAP,0.).w;
    vec3 c=part>.7?vec3(.85):part>.001?vec3(.03,.27,.05):vec3(.12,.42,.09);
    return c*(.45+.75*max(dot(n,sun),0.));
  }
  vec3 up=S<4?vec3(.36,.46,.58):vec3(.3,.29,.42);
  float ao=g.w,sh=lit(p,.35);
  if(S==1){vec3 c=mix(vec3(.4),vec3(.78),smoothstep(5.5,7.,p.y));return c*(sunCol*max(dot(n,sun),0.)*sh+up*ao);}
  vec4 r=rock(p,n,t);vec3 m=normalize(n-r.xyz*3.4);
  float layers=.5+.5*sin(p.y*4.+r.w*16.+(p.x+p.z)*.35);
  vec3 c=mix(vec3(.07,.062,.055),vec3(.44,.4,.35),smoothstep(.15,.85,r.w))*mix(.84,1.08,layers);
  float flat_=n.y+(r.w-.45)*.25;
  c=mix(c,mix(vec3(.055,.085,.022),vec3(.13,.14,.045),r.w),smoothstep(.55,.7,flat_)*(1.-smoothstep(4.,6.2,p.y+r.w*2.)));
  float snow=smoothstep(.36,.5,flat_)*smoothstep(4.6,6.4,p.y+r.w*2.4);
  c=mix(c,vec3(.8,.84,.9),snow);
  float wet=1.-smoothstep(.08,.35,p.y+r.w*.2);c*=1.-.6*wet;
  float rough=mix(.85,.35,max(wet,snow*.4));
  vec3 bounce=sunCol*.05*ao;
  return c*(sunCol*max(dot(m,sun),0.)*sh+up*ao*(.6+.4*m.y)+bounce)+sunCol*ggx(m,d,rough)*max(dot(m,sun),0.)*sh*.6;
}

/* The seaplane, from simple shapes. x = right, y = up, z = forward. */
float cap(vec3 p,float a,float b,float r){p.z-=clamp(p.z,a,b);return length(p)-r;}
float slab(vec3 p,vec3 b,float r){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
vec2 craft(vec3 p){
  float thin=mix(.035,.13,smoothstep(-.85,-.05,p.z))*(1.-.35*smoothstep(.2,.6,p.z));
  vec3 q=p;q.y-=.05*smoothstep(-.1,-.8,p.z);
  float d=cap(q,-.8,.5,thin)*.8,m=1.;
  float glass=length((p-vec3(0,.1,.2))/vec3(.095,.1,.24))*.095-.095;if(glass<d){d=glass;m=2.;}
  float side=abs(p.x);vec3 s=vec3(side,p.yz);
  float w=slab(s-vec3(.45,.2+side*.03,.16),vec3(.46,.004,.1-.03*side),.014);if(w<d){d=w;m=3.;}
  w=min(slab(s-vec3(.15,.06,-.76),vec3(.16,.003,.055),.01),slab(p-vec3(0,.17,-.78+.25*max(0.,.0)),vec3(.004,.11,.07),.011));if(w<d){d=w;m=3.;}
  w=cap(s-vec3(.24,-.25-.05*smoothstep(-.1,-.5,p.z)*-1.,0),-.42,.42,.05)*.9;if(w<d){d=w;m=4.;}
  vec3 k=s-vec3(.16,-.13,.0);k.x-=-.55*k.y;k.z=abs(k.z-.05)-.17;w=slab(k,vec3(.006,.13,.009),.004)*.8;if(w<d){d=w;m=5.;}
  w=length((p-vec3(0,0,.63))/vec3(.04,.04,.07))*.04-.04;if(w<d){d=w;m=5.;}
  return vec2(d,m);
}
// Returns the distance, or -1. "spin" is how much of the turning propeller covers this pixel.
float seePlane(vec3 o,vec3 d,out float spin,out float mat){
  spin=0.;mat=0.;
  o=(o-plane)*body;d=d*body;
  float b=dot(o,d),c=dot(o,o)-1.1,e=b*b-c;
  if(e<0.||-b+sqrt(e)<0.)return -1.;
  float t=max(0.,-b-sqrt(e)),end=-b+sqrt(e),near=9.;
  float tp=(.66-o.z)/d.z;vec2 q=(o+d*tp).xy;float r=length(q);
  if(tp>0.&&r<.27)spin=S==0?step(abs(q.x*sin(time*9.)+q.y*cos(time*9.)),.018):(.13+.3*pow(.5+.5*cos(2.*(atan(q.y,q.x)-time*23.)),6.))*smoothstep(.27,.25,r);
  for(int i=0;i<64;i++){vec2 h=craft(o+d*t);near=h.x;mat=h.y;if(near<.0012)return t;t+=near;if(t>end)break;}
  return -1.;
}
vec3 planeColor(vec3 p,vec3 d,float m){
  vec3 q=(p-plane)*body;vec2 e=vec2(.002,0);
  vec3 n=normalize(vec3(craft(q+e.xyy).x-craft(q-e.xyy).x,craft(q+e.yxy).x-craft(q-e.yxy).x,craft(q+e.yyx).x-craft(q-e.yyx).x));
  vec3 red=vec3(.62,.05,.03),cream=vec3(.8,.74,.6),yellow=vec3(.85,.5,.03),c;
  float stripe=smoothstep(.022,.016,abs(q.y-.0));
  float tip=step(.66,abs(q.x));
  c=m<1.5?mix(cream,red,stripe):m<2.5?vec3(.03,.05,.07):m<3.5?mix(red,cream,tip):m<4.5?yellow:vec3(.25);
  vec3 N=body*n;float sh=lit(p,.3);
  if(S<2)return c*(.4+.8*max(dot(N,sun),0.)*(S==0?1.:sh));
  float rough=m>1.5&&m<2.5?.08:.34,metal=0.;
  if(m<2.||m>2.5){
    vec2 g=m<1.5?vec2(q.z,atan(q.y,q.x)*.13):m<3.5?q.xz:q.zy;
    float worn=textureLod(grainT,g*1.7,0.).a,fine=textureLod(grainT,g*5.,0.).x;
    vec2 cell=abs(fract(g*vec2(6.,5.))-.5);
    float seam=smoothstep(.47,.49,max(cell.x,cell.y));
    c*=mix(1.,.45,seam*.8)*mix(.82,1.08,fine);
    float bare=smoothstep(.6,.68,worn+(m>3.5&&m<4.5?.06*smoothstep(-.2,-.3,q.y):0.));
    c=mix(c,vec3(.52,.5,.47),bare);metal=bare;rough=mix(rough+.2*fine,.3,bare);
    if(m<1.5)c=mix(c,vec3(.03),smoothstep(.62,.8,textureLod(grainT,q.zy*vec2(.8,2.),0.).x+.35*smoothstep(.1,.45,q.z)*smoothstep(.02,-.08,q.y))*.7);
  }else metal=0.;
  vec3 R=reflect(d,N);float f=.04+.96*pow(1.-max(dot(N,-d),0.),5.);
  vec3 env=R.y>0.?sky(R):mix(sky(vec3(R.x,-R.y,R.z))*.35,vec3(.02,.05,.06),.4);env=min(env,vec3(3));
  vec3 up=S<4?vec3(.3,.4,.52):vec3(.26,.26,.4);
  float nl=max(dot(N,sun),0.)*sh;
  return c*(1.-metal)*(sunCol*nl+up*(.65+.35*N.y))+env*mix(vec3(f)*(1.-rough*.6),c,metal)+sunCol*ggx(N,d,rough)*nl*mix(1.,3.,metal);
}

vec3 sea(vec3 p,vec3 d,float t){
  // Long waves first. Short ones are left out where they are too far away to see.
  vec2 g=vec2(0);float crest=0.,k=.9,amp=.021;
  for(int i=0;i<36;i++){
    if(k*t>260.)break;
    float a=float(i)*2.39996+1.;a=1.2+sin(a)*1.5;
    vec2 w=vec2(cos(a),sin(a));
    float ph=dot(w,p.xz)*k-sqrt(2.6*k)*time+float(i*i)*1.7,q=amp*(1.-smoothstep(120.,260.,k*t));
    g+=w*k*q*cos(ph);crest+=q*sin(ph);k*=1.135;amp*=.865;
  }
  vec3 local=(p-plane)*mat3(vec3(body[0].x,0,body[0].z),vec3(0,1,0),vec3(body[2].x,0,body[2].z));
  float low=1.-smoothstep(.5,1.5,plane.y),back=-local.z,wake=0.;
  vec4 mix_=texture(grainT,p.xz*.21+vec2(0,time*.01)),fine=texture(grainT,p.xz*.9);
  if(low>0.&&back>-.3){
    float arm=abs(abs(local.x)-.24-back*.2),fade=low*exp(-back*.13);
    wake=fade*smoothstep(-.3,.6,back)*(smoothstep(.1+back*.06,0.,arm)+.75*smoothstep(.26+back*.06,0.,abs(local.x)));
    g+=vec2(sin(back*5.-time*9.+abs(local.x)*8.),cos(local.x*9.))*.12*wake;
  }
  vec3 n=normalize(vec3(-g.x,1,-g.y));
  float depth=max(0.,-land(p.xz).x);
  float sh=lit(p,.4);
  float f=.02+.98*pow(1.-max(dot(n,-d),0.),5.);
  vec3 r=reflect(d,n);r.y=abs(r.y)+.01;
  float hit=trace(p+vec3(0,.02,0),r,60.,34,.16);
  vec3 seen;
  if(hit>0.){vec3 q=p+r*hit;seen=landColor(q,r,hit+t);if(S>3)seen=mix(sky(normalize(vec3(r.x,.04,r.z))),seen,exp(-hit*.035));}
  else seen=min(sky(normalize(r)),vec3(4.));
  float spin,m;float pt=seePlane(p,r,spin,m);if(pt>0.)seen=planeColor(p+r*pt,r,m);
  vec3 up=S<4?vec3(.5,.62,.75):vec3(.3,.28,.36);
  vec3 deep=mix(vec3(.05,.3,.3),vec3(.006,.045,.075),1.-exp(-depth*1.5));
  vec3 c=deep*(sunCol*.55*(.35+.65*sh)+up*.7)+vec3(0,.05,.045)*max(0.,crest*6.)*sunCol;
  c=mix(c,seen,f);
  c+=sunCol*min(ggx(n,d,.09+t*.002),40.)*sh*.35;
  float shore=smoothstep(.3,.0,depth+.1*sin(time*1.1+p.x*1.7+p.z)*.8);
  float foam=clamp(max(shore*smoothstep(.35,.7,mix_.a+fine.a*.3),wake*smoothstep(.36,.72,fine.a*.6+mix_.x*.35))+smoothstep(.115,.16,crest)*smoothstep(.45,.7,fine.a)*.6,0.,1.);
  return mix(c,vec3(.75)*(sunCol*.5*(.3+.7*sh)+up),foam*.85);
}

float cloud(vec3 p){
  float body_=0.;
  if(p.y>9.6&&p.y<13.6){
    float cover=textureLod(grainT,p.xz*.011+.3,2.).a;
    body_=smoothstep(.42,.62,cover)*smoothstep(9.6,10.6,p.y)*smoothstep(13.6,11.4,p.y);
  }
  // One cloud every 22 units, close to the flight path.
  float id=floor(p.z/22.),z=(id+.5)*22.;
  float a=fract(sin(id*12.99)*43758.5),b=fract(sin(id*78.23)*12543.1);
  vec3 q=p-vec3(middle(z)+(a-.5)*7.,2.3+b*1.8,z);
  float puff=1.-length(q/vec3(3.6,1.5,4.4));
  puff=max(puff,.9-length((q-vec3(1.1,.45,.6))/vec3(1.5,1.,1.8)));
  body_=max(body_,smoothstep(0.,.9,puff));
  if(body_<=0.)return 0.;
  float n=textureLod(cloudT,p*vec3(.11,.14,.11)+vec3(0,0,time*.002),0.).x*.68+textureLod(cloudT,p*.43,0.).x*.32;
  float v=clamp((body_*1.05+n-1.02)*1.9,0.,1.);
  // The plane pushes the cloud aside.
  vec3 l=(p-plane)*body;l.z-=clamp(l.z,-5.,.6);
  return v*smoothstep(.35,1.1,length(l));
}

// Walks through the air between the eye and what it sees. Adds haze, shafts of light and clouds.
vec3 air(vec3 c,vec3 d,float t,bool open){
  float far=min(t,S>4?85.:60.),mu=dot(d,sun),keep=1.;
  int N=S>4?72:36;
  float shake=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+time*7.3);
  float glow=.1194*.4224/pow(1.5776-1.52*mu,1.5)*2.6+.08;
  float rim=.1194*.51/pow(1.49-1.4*mu,1.5)*4.+.16;
  vec3 amb=vec3(.2,.2,.3),sum=vec3(0);
  for(int i=0;i<N;i++){
    float a=(float(i)+shake)/float(N),s=far*a*mix(a,1.,.35),ds=far*(2.*a*.65+.35)/float(N);
    vec3 p=eye+d*s;
    float haze=.008+.034*exp(-max(p.y,0.)*.55);
    float sh=lit(p,.5);
    vec3 e=(sunCol*glow*sh*.42+amb)*haze;float x=haze;
    if(S>4){
      float v=cloud(p);
      if(v>.01){
        float thick=(cloud(p+sun*.35)+cloud(p+sun*1.)*1.6)*1.5;
        vec3 l=sunCol*(exp(-thick*1.3)*rim+.13*exp(-thick*.3))*max(sh,p.y>9.?1.:0.)+amb*1.1*(.6+.4*v);
        x+=v*1.7;e+=l*v*1.7;
      }
    }
    float pass=exp(-x*ds);sum+=keep*e*(1.-pass)/x;keep*=pass;if(keep<.01)break;
  }
  if(open){keep=mix(keep,1.,S>4?0.:.55);}
  return c*keep+sum*(open&&S<5?.45:1.);
}

void main(){
  S=gl_FragCoord.x<split*size.x?0:step_;
  sun=S<4?sunHigh:sunLow;sunCol=S<4?vec3(1.25,1.18,1.05):vec3(3.6,1.6,.6);
  vec2 uv=(gl_FragCoord.xy*2.-size)/size.y;
  vec3 d=normalize(view*vec3(uv*lens,1));
  float spin,m,pt=seePlane(eye,d,spin,m);
  float water=d.y<-.0005?-eye.y/d.y:1e4;
  float t=trace(eye,d,min(water,95.),150,.02);
  vec3 c;bool open=false;float tag=1.;
  if(pt>0.){t=pt;c=planeColor(eye+d*t,d,m);tag=-1.;}
  else if(t>0.)c=landColor(eye+d*t,d,t);
  else if(water<200.){t=water;c=S<3?vec3(.05,.42,.72):sea(eye+d*t,d,t);}
  else{t=200.;c=sky(d);open=true;}
  if(S<4&&S>0&&!open)c=mix(c,sky(vec3(d.x,.02,d.z)),1.-exp(-sq(t*.011)));
  if(S>3)c=air(c,d,t,open);
  if(spin>0.)c=mix(c,S==0?vec3(.15):vec3(.1,.09,.08)*sunCol,spin);
  color=vec4(max(c,0.),t*tag);
}`;

const BRIGHT = `#version 300 es
precision highp float;uniform sampler2D img;uniform vec2 size;out vec4 color;
void main(){vec2 u=gl_FragCoord.xy/size;vec3 c=textureLod(img,u,0.).rgb;float l=max(c.r,max(c.g,c.b));color=vec4(min(c,12.)*smoothstep(1.1,2.6,l),1);}`;

const FINISH = `#version 300 es
precision highp float;uniform sampler2D img,glow;uniform vec2 size;uniform float split,time,lens;uniform int step_;
uniform vec3 eye,eyeWas;uniform mat3 view,viewWas;out vec4 color;
vec3 soft(vec2 u,float l){vec2 e=exp2(l)*.75/vec2(textureSize(glow,0));return(textureLod(glow,u+e,l).rgb+textureLod(glow,u-e,l).rgb+textureLod(glow,u+vec2(e.x,-e.y),l).rgb+textureLod(glow,u+vec2(-e.x,e.y),l).rgb)*.25;}
void main(){
  vec2 u=gl_FragCoord.xy/size;vec4 s=textureLod(img,u,0.);vec3 c=s.rgb;
  if(step_<6||u.x<split){color=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);return;}
  // Where was this point a moment ago? Blur along that line. The plane flies with the camera, so it stays sharp.
  vec2 a=vec2(size.x/size.y,1),q=(u*2.-1.)*a,off=u-.5;
  if(s.a>0.){
    vec3 p=eye+normalize(view*vec3(q*lens,1))*s.a,w=(p-eyeWas)*viewWas;
    vec2 v=w.z>.1?(w.xy/w.z/lens-q)/a*.5:vec2(0);v*=min(1.,.07/max(length(v),1e-5));
    float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5,sum=1.;
    for(int i=0;i<12;i++){vec2 x=u+v*((float(i)+n)/11.-.5);vec4 k=textureLod(img,x,0.);if(k.a>0.&&x.x>split){c+=k.rgb;sum++;}}
    c/=sum;
  }
  float edge=dot(off,off);
  c.r=mix(c.r,textureLod(img,u-off*edge*.02,0.).r,.5);c.b=mix(c.b,textureLod(img,u+off*edge*.02,0.).b,.5);
  c+=(soft(u,1.)+soft(u,2.)+soft(u,3.)+soft(u,4.))*.085;
  c*=.92*(1.-edge*.75);
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  float l=dot(c,vec3(.3,.6,.1));
  c=mix(c*vec3(.9,.98,1.14),c*vec3(1.05,1.,.93),smoothstep(.08,.65,l));
  c=mix(vec3(l),c,1.2);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  c+=(fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.03;
  color=vec4(c,1);
}`;

/* ---------- Drawing ---------- */

const canvas = document.createElement("canvas");
canvas.tabIndex = 0;
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", "A small seaplane flies over a fjord. Use the arrow keys to steer.");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });

function program(source) {
  const p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--; ) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
  return { p, at };
}
function texture(target, wrap, mip) {
  const t = gl.createTexture();
  gl.bindTexture(target, t);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(target, side, wrap);
  return t;
}

let step = 6, split = 0.38, playing = !calm, seen = true, scale = 1, slow = 0;
const keys = new Set();
const me = { x: middle(0), y: 1.5, z: 0, vx: 0, vy: 0, roll: 0, time: 0, hands: 9 };

function move(dt, heights) {
  const go = (k) => (keys.has(k) ? 1 : 0);
  // Seen from behind the plane, right is towards smaller x.
  const side = go("left") - go("right"), lift = go("up") - go("down");
  me.hands = side || lift ? 0 : me.hands + dt;
  me.time += dt;
  let wantX = side * 4.5, wantY = lift * 2.6;
  if (me.hands > 1.5) {
    // Nobody steers: follow the water.
    wantX = clamp((middle(me.z + 7) + 0.8 * Math.sin(me.z * 0.11) - me.x) * 0.6, -2.8, 2.8);
    wantY = clamp((1.7 + 1.15 * Math.sin(me.z * 0.075 + 4.4) - me.y) * 0.9, -2, 2);
  }
  me.vx += (wantX - me.vx) * Math.min(1, dt * 2.4);
  me.vy += (wantY - me.vy) * Math.min(1, dt * 2.4);
  me.x = clamp(me.x + me.vx * dt, middle(me.z) - 11, middle(me.z) + 11);
  me.z += 7 * dt;
  const ground = (x, z) => Math.max(0, heights[mod(Math.round(z * 6), MH) * MW + mod(Math.round(x * 6), MW)]);
  const floor = Math.max(ground(me.x, me.z), ground(me.x, me.z + 1.5), ground(me.x + me.vx * 0.3, me.z + 3)) + 0.5;
  if (me.y < floor) { me.y += (floor - me.y) * Math.min(1, dt * 6); me.vy = Math.max(me.vy, 0); }
  me.y = clamp(me.y + me.vy * dt, 0.42, 14);
  me.roll += (clamp(me.vx * 0.2, -0.9, 0.9) - me.roll) * Math.min(1, dt * 3);
}

// Three directions: right, up, forward.
function facing(ahead, roll) {
  const f = norm(ahead), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), c = Math.cos(roll), s = Math.sin(roll);
  return [r.map((v, i) => v * c + u[i] * s), u.map((v, i) => v * c - r[i] * s), f];
}
function pose(heights) {
  // Banks to the left when it goes left.
  const body = facing([me.vx, me.vy, 7], me.roll);
  const lens = Math.tan(0.47) * Math.max(1, Math.min(1.35, canvas.height / canvas.width));
  const eye = [me.x - me.vx * 0.32, me.y + 0.9 - me.vy * 0.05, me.z - 3.1];
  const under = heights[mod(Math.round(eye[2] * 6), MH) * MW + mod(Math.round(eye[0] * 6), MW)];
  eye[1] = Math.max(eye[1], under + 0.5);
  const view = facing([me.vx * 0.62, me.vy * 0.12 - 0.95, 7], me.roll * 0.35);
  const was = eye.map((v, i) => v - [me.vx, me.vy, 7][i] / 38);
  return { body, eye, view, was, lens };
}

async function start() {
  if (!gl) throw new Error("no WebGL 2");
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no HDR drawing");
  const land = await readHeights();
  const [toy, part] = toyHeights();
  const wide = blurred(land, 9), close = blurred(land, 2);
  const high = shadowHeights(land, SUN_HIGH), low = shadowHeights(land, SUN_LOW), toyShade = shadowHeights(toy, SUN_HIGH);
  const shade = new Float32Array(land.length * 4);
  for (let p = 0; p < land.length; p++) shade.set([high[p], low[p], toyShade[p], part[p]], p * 4);

  const rgba = (data) => { const t = texture(gl.TEXTURE_2D, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, MW, MH, 0, gl.RGBA, gl.FLOAT, data); return t; };
  const maps = [
    rgba(withSlopes(land, (p) => clamp(0.72 + (land[p] - wide[p]) * 0.28 + (land[p] - close[p]) * 0.9, 0.18, 1.1))),
    rgba(withSlopes(toy, () => 0)),
    rgba(shade),
  ];
  maps.push(texture(gl.TEXTURE_2D, gl.REPEAT, true));
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, grainMap());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const puffs = texture(gl.TEXTURE_3D, gl.REPEAT);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 48, 48, 48, 0, gl.RED, gl.UNSIGNED_BYTE, cloudMap());

  const scene = program(SCENE), bright = program(BRIGHT), finish = program(FINISH);
  gl.bindVertexArray(gl.createVertexArray());
  const target = (mip) => ({ mip, tex: texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, mip), box: gl.createFramebuffer(), w: 0, h: 0 });
  const full = target(false), small = target(true);
  const fit = (t, w, h) => {
    if (t.w === w && t.h === h) return;
    t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    if (t.mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.box);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  };
  const bind = (unit, kind, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, tex); };
  const pass = (to, prog, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(prog.p); gl.uniform2f(prog.at.size, w, h); };

  const draw = () => {
    const box = stage.getBoundingClientRect(), wide_ = Math.min(box.width * Math.min(devicePixelRatio, 1.5), 960) * scale;
    const w = Math.max(160, Math.round(wide_)), h = Math.max(90, Math.round((wide_ * box.height) / box.width));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.activeTexture(gl.TEXTURE0);
    fit(full, w, h);
    fit(small, Math.ceil(w / 3), Math.ceil(h / 3));
    const { body, eye, view, was, lens } = pose(land), cut = step ? split : 0;

    pass(full.box, scene, w, h);
    const a = scene.at;
    [a.landT, a.toyT, a.shadeT, a.grainT].forEach((u, i) => { bind(i, gl.TEXTURE_2D, maps[i]); gl.uniform1i(u, i); });
    bind(4, gl.TEXTURE_3D, puffs); gl.uniform1i(a.cloudT, 4);
    gl.uniform1f(a.time, me.time); gl.uniform1f(a.split, cut); gl.uniform1f(a.lens, lens); gl.uniform1i(a.step_, step);
    gl.uniform3fv(a.eye, eye); gl.uniform3f(a.plane, me.x, me.y, me.z); gl.uniform3fv(a.sunHigh, SUN_HIGH); gl.uniform3fv(a.sunLow, SUN_LOW);
    gl.uniformMatrix3fv(a.view, false, view.flat()); gl.uniformMatrix3fv(a.body, false, body.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    bind(0, gl.TEXTURE_2D, full.tex);
    if (step === 6) {
      pass(small.box, bright, small.w, small.h);
      gl.uniform1i(bright.at.img, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      bind(1, gl.TEXTURE_2D, small.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    pass(null, finish, w, h);
    const b = finish.at;
    gl.uniform1i(b.img, 0); gl.uniform1i(b.glow, 1); gl.uniform1i(b.step_, step);
    gl.uniform1f(b.split, cut); gl.uniform1f(b.time, me.time); gl.uniform1f(b.lens, lens);
    gl.uniform3fv(b.eye, eye); gl.uniform3fv(b.eyeWas, was);
    gl.uniformMatrix3fv(b.view, false, view.flat()); gl.uniformMatrix3fv(b.viewWas, false, view.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let last = 0, waiting = 0;
  const frame = (now) => {
    waiting = 0;
    if (gl.isContextLost()) return;
    const gap = last ? now - last : 16;
    if (playing) {
      move(Math.min(gap, 50) / 1000, land);
      // Too slow for this computer: draw fewer pixels.
      if (last && gap < 400) slow = slow * 0.9 + gap * 0.1;
      if (slow > 27 && scale > 0.34) { scale *= 0.84; slow = 18; }
    }
    draw();
    last = playing ? now : 0;
    if (playing && seen) ask();
  };
  const ask = () => { waiting ||= requestAnimationFrame(frame); };

  // A still picture for people who turned off motion: a good place, low over the water.
  for (let i = 0; i < 520; i++) move(1 / 40, land);
  $("wait").remove();
  stage.prepend(canvas);

  const show = () => {
    [...$("steps").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === step)));
    const [name, what, say] = STEPS[step];
    $("name").textContent = (step ? step + " of 6: " : "") + name;
    $("what").textContent = what;
    $("ask").textContent = (step ? "Ask for it: " : "What people type: ") + say;
    const both = step > 0 && split > 0.02;
    $("line").hidden = $("was").hidden = !both;
    $("line").style.left = split * 100 + "%";
    $("was").hidden = !both || split < 0.2;
    $("now").hidden = split > 0.75 && step > 0;
    $("now").textContent = step ? "Step " + step : "First version";
    ask();
  };
  STEPS.forEach(([name], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = (i ? i + ". " : "") + name;
    b.addEventListener("click", () => { step = i; show(); });
    $("steps").append(b);
  });
  $("split").addEventListener("input", (e) => { split = e.target.value / 100; show(); });
  const pause = $("pause"), label = () => (pause.textContent = playing ? "Pause" : "Fly");
  const run = (on) => { playing = on; slow = 0; last = 0; label(); ask(); };
  pause.addEventListener("click", () => run(!playing));
  label();

  const NAMES = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
  canvas.addEventListener("keydown", (e) => { if (NAMES[e.key]) { keys.add(NAMES[e.key]); e.preventDefault(); if (!playing) run(true); } });
  addEventListener("keyup", (e) => keys.delete(NAMES[e.key]));
  addEventListener("blur", () => keys.clear());
  for (const b of document.querySelectorAll("[data-go]")) {
    const k = b.dataset.go, off = () => keys.delete(k);
    b.addEventListener("pointerdown", (e) => { b.setPointerCapture(e.pointerId); keys.add(k); if (!playing) run(true); });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(type, off);
    b.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { keys.add(k); if (!playing) run(true); } });
    b.addEventListener("keyup", off);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  // Drag on the picture to steer.
  let from = null;
  const steer = (e) => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    for (const [k, on] of [["left", dx < -18], ["right", dx > 18], ["up", dy < -18], ["down", dy > 18]]) on ? keys.add(k) : keys.delete(k);
  };
  canvas.addEventListener("pointerdown", (e) => { from = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); if (!playing) run(true); });
  canvas.addEventListener("pointermove", steer);
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { from = null; keys.clear(); });

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; slow = 0; if (seen) ask(); }).observe(stage);
  document.addEventListener("visibilitychange", () => { last = 0; slow = 0; });
  new ResizeObserver(() => ask()).observe(stage);
  canvas.addEventListener("webglcontextlost", () => location.reload());
  show();
}

start().catch((e) => {
  console.error(e);
  $("wait") && ($("wait").textContent = "This browser can’t draw the example. Try it on a computer or a newer phone.");
});
