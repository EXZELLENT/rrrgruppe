// The home page flight: one cloud of particles that becomes Earth, the Sun, Mars, open space, Proxima Centauri and
// finally an eclipse, driven by scroll. Loaded lazily, only when WebGL works and motion is allowed.
// True: Earth's continents (Natural Earth) and the planets' directions today (JPL approximate elements).
// Schematic: sizes, distances, surface patterns of the Sun, Mars and Proxima Centauri.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Euler, Group, LineSegments, Matrix4, Mesh,
  PerspectiveCamera, PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial,
  TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { PLANETS, longitudes, type PlanetId } from '../lib/ephemeris';
import ShapeWorker from './journey-shapes?worker';

/** Stages of the cloud: 0 Earth, 1 Sun, 2 Mars, 3 open space, 4 Proxima Centauri, 5 eclipse ring. */
export interface JourneyState {
  stage: number;
  /** Progress 0..1 inside each pinned section. */
  statement: number; energy: number; mars: number; crossing: number; proxima: number; finale: number;
}

const TAU = Math.PI * 2;
const D = Math.PI / 180;
const STAGES = 6;
const VIEW_H = 7.28; // world units visible at z = 0, camera at z = 10 with a 40° lens
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- Looks: palettes (dark, middle, bright), background and glow per stage -----------------------------------------
const PALETTE = [
  ['#1b3f8f', '#6fa8ff', '#f4f9ff'], // Earth
  ['#b8420f', '#ffb347', '#fff6dc'], // Sun
  ['#5e2412', '#e4572e', '#ffe3cf'], // Mars
  ['#5b6c96', '#b9c8ec', '#ffffff'], // open space
  ['#6d1608', '#ff6a3d', '#ffd9b8'], // Proxima Centauri, a red dwarf
  ['#7a2a14', '#ff9a66', '#fff3e4'], // eclipse
];
const SKY = ['#081a55', '#1d1206', '#170a07', '#04060d', '#170605', '#07080b'];
const GLOW = ['#3f7dff', '#ffb45c', '#e4572e', '#20305c', '#ff4a22', '#ff8a55'];
/** glow strength, particle opacity, light from the side (0..1), back side visible (0..1) */
const LOOK = [
  [0.7, 1.0, 0.8, 0.04],
  [1.05, 0.62, 0, 0.7],
  [0.62, 1.0, 0.9, 0.02],
  [0.0, 1.0, 0, 1],
  [0.85, 0.6, 0, 0.6],
  [0.6, 0.62, 0, 1],
];
const rnd = Math.random;
const rgb = (hex: string) => { const c = new Color().setStyle(hex, ''); return new Vector3(c.r, c.g, c.b); };

/** Particle positions for all six stages, from the worker. */
function loadShapes(n: number) {
  return new Promise<Float32Array<ArrayBuffer>[]>((done, fail) => {
    const w = new ShapeWorker();
    w.onmessage = (ev) => { done(ev.data); w.terminate(); };
    w.onerror = (ev) => { fail(new Error(ev.message || 'worker failed')); w.terminate(); };
    w.postMessage(n);
  });
}

export async function createJourney(canvas: HTMLCanvasElement, labelLayer: HTMLElement, names: Partial<Record<PlanetId, string>>) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const N = small ? 24000 : 58000;
  const shapes = await loadShapes(N);
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75);
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // checking makes the page wait for the graphics driver
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.z = 10;
  let W = VIEW_H, portrait = false;
  const px = { value: 1 }, time = { value: 0 };

  // Sky: a dark wash with a drifting nebula and the glow around whatever is on stage
  const sky = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { uTime: time, uSky: { value: new Vector3() }, uGlow: { value: new Vector3() }, uC: { value: new Vector2() }, uR: { value: 1 }, uAspect: { value: 1 }, uK: { value: 1 }, uNeb: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `
      precision highp float;
      varying vec2 v; uniform float uTime, uR, uAspect, uK, uNeb; uniform vec3 uSky, uGlow; uniform vec2 uC;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 p = vec2(v.x * uAspect, v.y);
        vec2 q = mat2(.8, .6, -.6, .8) * p * .9 + vec2(uTime * .008, 0.);
        vec2 warp = vec2(n(q * 1.6 + 4.), n(q * 1.6 + 19.)) * 1.5;
        float neb = n(q + warp) * .5 + n(q * 2.1 + warp * 1.6 + 7.) * .28 + n(q * 4.4 + warp * 2.2) * .14 + n(mat2(.6, .8, -.8, .6) * q * 9.) * .08;
        float band = exp(-pow(dot(p, normalize(vec2(.55, 1.))) * 1.15 + .25, 2.) * 1.6);
        vec3 c = vec3(.012, .015, .026) + uSky * (.28 + uNeb * (neb * 1.25 - .3) * (.35 + band)) ;
        c *= 1. - .45 * smoothstep(.6, 1.9, length(p));
        float d = max(length(p - vec2(uC.x * uAspect, uC.y)) / uR, 0.);
        float g = exp(-max(d - .8, 0.) * 2.1) * .55 + .28 / (1. + d * d * 1.6) ;
        c += uGlow * g * uK * .5;
        c += (h(gl_FragCoord.xy * .37 + fract(uTime)) - .5) / 200.;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const skyMesh = new Mesh(new PlaneGeometry(2, 2), sky);
  skyMesh.frustumCulled = false; skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  // Far stars, drawn as short lines so they can stretch while we travel
  const SN = small ? 700 : 1500, DEPTH = 46;
  const sp = new Float32Array(SN * 6), se = new Float32Array(SN * 2), sb = new Float32Array(SN * 2);
  for (let i = 0; i < SN; i++) {
    const a = rnd() * TAU, r = 1.6 + Math.pow(rnd(), 0.7) * 19, z = rnd() * DEPTH, b = 0.26 + Math.pow(rnd(), 2.4) * 0.74;
    for (let k = 0; k < 2; k++) { sp.set([Math.cos(a) * r, Math.sin(a) * r * 0.75, z], (i * 2 + k) * 3); se[i * 2 + k] = k; sb[i * 2 + k] = b; }
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new BufferAttribute(sp, 3));
  starGeo.setAttribute('end', new BufferAttribute(se, 1));
  starGeo.setAttribute('b', new BufferAttribute(sb, 1));
  const starMat = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: { uTravel: { value: 0 }, uLen: { value: 0.03 }, uTime: time },
    vertexShader: `attribute float end, b; uniform float uTravel, uLen, uTime; varying float a;
      void main(){ float z = mod(position.z + uTravel, ${DEPTH}.0); vec3 p = vec3(position.xy, z - ${DEPTH - 8}.0 - end * uLen);
        a = b * smoothstep(0., 9., z) * (1. - smoothstep(${DEPTH - 5}., ${DEPTH}., z)) * (1. - end * smoothstep(.2, 2., uLen)) * (.8 + .2 * sin(uTime * 1.3 + b * 90.));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(vec3(.8,.87,1.), a); }',
  });
  const stars = new LineSegments(starGeo, starMat);
  stars.frustumCulled = false; stars.renderOrder = -5;
  scene.add(stars);

  // A dark body that hides what lies behind Earth and Mars; later it is the planet Proxima b
  const body = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { uCol: { value: new Vector3(0.01, 0.015, 0.03) }, uRim: { value: new Vector3() }, uA: { value: 1 }, uL: { value: new Vector3(-0.6, 0.5, 0.6) } },
    vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 n; uniform vec3 uCol, uRim, uL; uniform float uA;
      void main(){ vec3 m = normalize(n); float r = pow(1. - max(m.z, 0.), 2.6) * smoothstep(-.15, .8, dot(m, normalize(uL)));
        gl_FragColor = vec4(uCol + uRim * r, uA * smoothstep(0., .12, m.z)); }`,
  });
  const ball = new Mesh(new SphereGeometry(1, 64, 48), body);
  ball.renderOrder = 0;
  scene.add(ball);

  // The cloud
  const geo = new BufferGeometry();
  shapes.forEach((a, i) => geo.setAttribute(`a${i}`, new BufferAttribute(a, 4)));
  geo.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3));
  const r4 = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) r4[i] = rnd();
  geo.setAttribute('r', new BufferAttribute(r4, 4));
  const mats = Array.from({ length: STAGES }, () => new Matrix4());
  const cloudMat = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: {
      uS: { value: 0 }, uM: { value: mats }, uPal: { value: PALETTE.flat().map(rgb) }, uLook: { value: LOOK.map((l) => new Vector3(l[1], l[2], l[3])) },
      uTime: time, uPx: px, uTravel: { value: 0 }, uLoose: { value: 0 }, uFade: { value: 1 }, uSize: { value: small ? 1.25 : 1 },
    },
    vertexShader: `
      attribute vec4 a0, a1, a2, a3, a4, a5, r;
      uniform mat4 uM[${STAGES}]; uniform vec3 uPal[${STAGES * 3}]; uniform vec3 uLook[${STAGES}];
      uniform float uS, uTime, uPx, uTravel, uLoose, uFade, uSize;
      varying vec3 vC; varying float vA;
      const vec3 L = vec3(-.5, .42, .757);
      float go(float k){ float d = r.x * .5; return smoothstep(d, d + .5, clamp(uS - k, 0., 1.)); }
      vec3 tone(int i, float w){ return mix(mix(uPal[i*3], uPal[i*3+1], min(w * 2., 1.)), uPal[i*3+2], max(w * 2. - 1., 0.)); }
      float shade(int i, vec3 n){ vec3 k = uLook[i]; float lit = mix(1., .08 + .92 * smoothstep(-.2, .7, dot(n, L)), k.y); return k.x * lit * mix(k.z, 1., smoothstep(-.12, .22, n.z)); }
      vec3 swirl(vec3 p){ return vec3(sin(p.y * 1.3 + uTime * .22) + cos(p.z * 1.9), sin(p.z * 1.1 - uTime * .18) + cos(p.x * 1.7), sin(p.x * 1.4 + uTime * .2) + cos(p.y * 1.6)); }
      void step1(int i, vec4 a, float e, inout vec3 p, inout vec3 c, inout float s, inout float loose){
        if (e <= 0.) return;
        vec3 q = (uM[i] * vec4(a.xyz, 1.)).xyz; vec3 n = normalize(mat3(uM[i]) * a.xyz);
        p = mix(p, q, e); c = mix(c, tone(i, a.w), e); s = mix(s, shade(i, n), e); loose = max(loose * (1. - step(1., e)), 4. * e * (1. - e));
      }
      void main(){
        vec3 n0 = normalize(mat3(uM[0]) * a0.xyz);
        vec3 p = (uM[0] * vec4(a0.xyz, 1.)).xyz; vec3 c = tone(0, a0.w); float s = shade(0, n0), loose = 0.;
        float lift = uLoose * smoothstep(r.y * .7, 1., uLoose) * step(uS, 1.);
        p += (n0 * (.5 + r.z * 2.4) + swirl(p) * .35) * lift; s = mix(s, max(s, .3) * .8, min(lift * 2., 1.));
        step1(1, a1, go(0.), p, c, s, loose);
        step1(2, a2, go(1.), p, c, s, loose);
        vec4 f = a3; f.z = mod(f.z + uTravel, 36.) - 28.;
        step1(3, f, go(2.), p, c, s, loose);
        step1(4, a4, go(3.), p, c, s, loose);
        step1(5, a5, go(4.), p, c, s, loose);
        p += swirl(p * .8 + r.xyz * 1.5) * loose * (.35 + r.z * .5);
        p += (r.xyz - .5) * .012 * sin(uTime * (1. + r.w * 2.) + r.x * 40.);
        vec4 mv = viewMatrix * vec4(p, 1.);
        float big = pow(r.w, 14.);
        float size = (1.5 + r.y * 1.35 + big * 7.) * uPx * uSize * (10. / max(-mv.z, .6));
        gl_PointSize = clamp(size, 1., 46. * uPx);
        gl_Position = projectionMatrix * mv;
        vC = mix(c, vec3(1.), big * .35);
        vA = s * uFade * (.55 + .45 * sin(uTime * (.4 + r.w) + r.y * 60.)) * (1. - big * .45) * smoothstep(.4, 2.4, -mv.z) * min(1., 9. / size + .25);
      }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 3.6) - .027; if (a <= 0.) discard; gl_FragColor = vec4(vC, a * vA); }`,
  });
  const cloud = new Points(geo, cloudMat);
  cloud.frustumCulled = false; cloud.renderOrder = 2;
  scene.add(cloud);

  // Orbits: thin tubes of light, each with a trail behind its planet's true position today
  const system = new Group();
  system.rotation.set(0.46, 0, -0.1);
  scene.add(system);
  const radii: Record<PlanetId, number> = { mercury: 1.25, venus: 1.65, earth: 2.15, mars: 2.75, jupiter: 3.75, saturn: 4.75, uranus: 5.7, neptune: 6.6 };
  const tint: Record<PlanetId, string> = { mercury: '#cfc6ba', venus: '#ffe2b0', earth: '#8fbaff', mars: '#ff6a3d', jupiter: '#ffd2a1', saturn: '#ffe0a8', uranus: '#a9e4ec', neptune: '#86a4ff' };
  const lon = longitudes(new Date());
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, k = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.16, 'rgba(255,255,255,.95)'); k.addColorStop(0.3, 'rgba(255,255,255,.28)'); k.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = k; g.fillRect(0, 0, 64, 64);
    return new CanvasTexture(c);
  })();
  const orbitMats: ShaderMaterial[] = [];
  const marks: { id: PlanetId; at: Vector3; sprite: Sprite; el?: HTMLElement }[] = [];
  for (const id of PLANETS) {
    const r = radii[id], a = lon[id] * D;
    for (const [tube, k] of [[0.0065, 1], [0.03, 0.13]] as const) {
      const g = new TorusGeometry(r, tube, 6, 240);
      const m = new ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending,
        uniforms: { uA: { value: 0 }, uK: { value: k }, uP: { value: ((a / TAU) % 1 + 1) % 1 }, uC: { value: rgb(tint[id]) } },
        vertexShader: 'varying float u; void main(){ u = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying float u; uniform float uA, uK, uP; uniform vec3 uC;
          void main(){ float b = fract(uP - u + 1.); float t = exp(-b * 4.2); gl_FragColor = vec4(mix(vec3(1., .74, .42), uC, t), (.16 + .84 * t) * uK * uA); }`,
      });
      const o = new Mesh(g, m);
      o.rotation.x = -Math.PI / 2; // counter-clockwise seen from the north, like the real orbits
      o.renderOrder = 1;
      system.add(o); orbitMats.push(m);
    }
    const at = new Vector3(Math.cos(a) * r, 0, -Math.sin(a) * r);
    const sprite = new Sprite(new SpriteMaterial({ map: dot, color: tint[id], transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending }));
    sprite.position.copy(at); sprite.scale.setScalar(id === 'jupiter' || id === 'saturn' ? 0.5 : 0.34); sprite.renderOrder = 3;
    system.add(sprite);
    let el: HTMLElement | undefined;
    if (names[id]) { el = document.createElement('span'); el.className = 'jl'; el.textContent = names[id]!; labelLayer.append(el); }
    marks.push({ id, at, sprite, el });
  }

  // ---- Frame ----------------------------------------------------------------------------------------------------
  const target: JourneyState = { stage: 0, statement: 0, energy: 0, mars: 0, crossing: 0, proxima: 0, finale: 0 };
  const now = { ...target };
  const keys = Object.keys(target) as (keyof JourneyState)[];
  const pointer = new Vector2(), lean = new Vector2();
  const q = new Quaternion(), e = new Euler(), scl = new Vector3(), pos = new Vector3(), tmp = new Vector3(), tmp2 = new Vector3();
  const sky3 = SKY.map(rgb), glow3 = GLOW.map(rgb);
  let travel = 0, speed = 0, raf = 0, last = 0, clock = 0, slow = 0, first = true, dead = false;

  const put = (i: number, x: number, y: number, z: number, r: number, rx: number, ry: number, rz: number) => {
    e.set(rx, ry, rz, 'ZXY'); q.setFromEuler(e);
    mats[i].compose(pos.set(x, y, z), q, scl.setScalar(r));
  };
  const lerp3 = (arr: Vector3[], s: number, out: Vector3) => { const i = Math.min(STAGES - 2, Math.floor(s)); return out.copy(arr[i]).lerp(arr[i + 1], smooth(0.1, 0.9, s - i)); };

  function layout() {
    const t = clock, s = now.stage, p = portrait;
    const near = Math.min(1, W / 9);
    // Earth: beside the headline, then towards the middle and closer
    const c = smooth(0, 0.75, now.statement);
    const eR = p ? mix(W * 0.38, W * 0.5, c) : mix(Math.min(2.3, W * 0.19), 2.8, c);
    const eX = p ? mix(W * 0.1, 0, c) : mix(W * 0.21, 0, c), eY = p ? mix(1.45, 0.8, c) : mix(0.62, 0, c);
    put(0, eX, eY, 0, eR, 0.5, -Math.PI / 2 - 14 * D + t * 0.03 + now.statement * 0.4, -0.1);
    // The Sun and the orbits: grow out of Earth's centre, then we fly through them
    const dive = Math.pow(smooth(0.72, 1, now.energy), 1.6) + smooth(1.02, 1.5, s) * 1.2;
    const sR = (p ? 0.42 : 0.6) * (1 + dive * 2.6), sY = p ? 1.5 : 0.55, sX = p ? 0 : W * 0.06;
    put(1, sX, sY, 0, sR, 0.1, t * 0.06, 0.12);
    const born = smooth(0.35, 1, s), gone = smooth(1.05, 1.5, s);
    system.visible = born > 0.001 && gone < 0.999;
    system.position.set(sX, sY, 0);
    system.rotation.y = mix(0.7, 0, born) + now.energy * 0.22;
    system.scale.setScalar((p ? 0.42 : Math.min(0.86, W / 14.5)) * mix(0.25, 1, born) * (1 + dive * 2.6));
    const oa = born * born * (1 - gone);
    orbitMats.forEach((m) => { m.uniforms.uA.value = oa; });
    marks.forEach((m) => { m.sprite.material.opacity = oa; });
    // Mars
    const mR = p ? W * 0.29 : 1.7 * near, mY = p ? 1.55 : 0.85;
    put(2, 0, mY, mix(-6, 0, smooth(1.2, 2, s)) + smooth(0.8, 1, now.mars) * 1.2, mR, 0.2, t * 0.07 + now.mars * 0.9, -0.42);
    put(3, 0, 0, 0, 1, 0, 0, 0);
    // Proxima Centauri and its planet, then the planet slides in front: an eclipse
    const xX = p ? 0 : W * 0.17, xY = p ? 1.75 : 0.5, xR = (p ? 0.72 : 1.12) * mix(0.55, 1, smooth(3.1, 4, s));
    put(4, xX, xY, 0, xR, 0.2, t * 0.05, 0.2);
    const rR = p ? W * 0.31 : 1.62, rY = p ? 0.2 : 0, rX = p ? 0 : W * 0.09;
    put(5, rX, rY, 0, rR, 0, 0, t * 0.012);
    const orbit = -2.3 + now.proxima * 2.5 + t * 0.03, near4 = smooth(4.02, 4.75, s);
    const bx = xX + Math.cos(orbit) * xR * 2.5, by = xY - Math.sin(orbit) * xR * 0.55 * -1, front = Math.sin(orbit) > 0 ? 1 : 0;

    // The dark body: Earth, then Mars, then the planet
    const eA = 1 - smooth(0.02, 0.45, s) - smooth(0.35, 0.8, now.statement), mA = smooth(1.55, 1.95, s) * (1 - smooth(2.02, 2.4, s)), pA = smooth(3.55, 3.95, s);
    if (pA > 0) {
      ball.position.set(mix(bx, rX, near4), mix(by, rY, near4), front || near4 > 0 ? 0.01 : -0.01);
      ball.scale.setScalar(mix(xR * 0.17, rR * 0.992, near4));
      body.uniforms.uA.value = pA;
      (body.uniforms.uCol.value as Vector3).set(0.012, 0.012, 0.018);
      (body.uniforms.uRim.value as Vector3).copy(glow3[4]).multiplyScalar(1.1 * (1 - near4 * 0.96));
      (body.uniforms.uL.value as Vector3).set(xX - ball.position.x + 0.001, xY - ball.position.y, 0.35);
      ball.renderOrder = front || near4 > 0 ? 4 : 0;
    } else if (mA > 0) {
      ball.position.setFromMatrixPosition(mats[2]); ball.scale.setScalar(mR * 0.985); ball.renderOrder = 0;
      body.uniforms.uA.value = mA; (body.uniforms.uCol.value as Vector3).set(0.05, 0.018, 0.01);
      (body.uniforms.uRim.value as Vector3).set(0.75, 0.28, 0.14); (body.uniforms.uL.value as Vector3).set(-0.5, 0.42, 0.757);
    } else {
      ball.position.set(eX, eY, 0); ball.scale.setScalar(eR * 0.985); ball.renderOrder = 0;
      body.uniforms.uA.value = Math.max(0, eA); (body.uniforms.uCol.value as Vector3).set(0.012, 0.03, 0.09);
      (body.uniforms.uRim.value as Vector3).set(0.2, 0.42, 1); (body.uniforms.uL.value as Vector3).set(-0.5, 0.42, 0.757);
    }
    ball.visible = body.uniforms.uA.value > 0.002;

    // Sky glow follows the body on stage
    const i = Math.min(STAGES - 2, Math.floor(s)), k = smooth(0.1, 0.9, s - i);
    const C = [[eX, eY, eR], [sX, sY, sR * 1.25], [0, mY, mR], [0, 0, 3], [xX, xY, xR * 1.1], [rX, rY, rR * 1.05]];
    const m = (j: number) => mix(C[i][j], C[i + 1][j], k);
    (sky.uniforms.uC.value as Vector2).set(m(0) / (W / 2), m(1) / (VIEW_H / 2));
    sky.uniforms.uR.value = m(2) / (VIEW_H / 2);
    sky.uniforms.uK.value = mix(LOOK[i][0], LOOK[i + 1][0], k) * (1 + now.statement * 0.5 * (1 - smooth(0, 1, s)));
    sky.uniforms.uNeb.value = 1 - 0.4 * smooth(0.5, 2, s);
    lerp3(sky3, s, sky.uniforms.uSky.value as Vector3);
    lerp3(glow3, s, sky.uniforms.uGlow.value as Vector3);
  }

  function labels() {
    const on = system.visible && now.stage > 0.82 && now.stage < 1.12 && now.energy < 0.8;
    labelLayer.style.opacity = on ? '1' : '0';
    if (!on) return;
    system.updateMatrixWorld();
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const sun = tmp2.setFromMatrixPosition(mats[1]).project(camera), sx = (sun.x + 1) / 2 * cw, sy = (1 - sun.y) / 2 * ch;
    const sr = (mats[1].getMaxScaleOnAxis() / VIEW_H) * ch * 1.15;
    for (const m of marks) {
      if (!m.el) continue;
      tmp.copy(m.at).applyMatrix4(system.matrixWorld).project(camera);
      const x = (tmp.x + 1) / 2 * cw + 12;
      let y = (1 - tmp.y) / 2 * ch - 8;
      if (x + 40 > sx - sr && x < sx + sr && Math.abs(y + 8 - sy) < sr + 8) y = sy - sr - 24; // keep the name off the bright Sun
      m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  function frame(ms: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); 
    // On slow devices, lower the resolution instead of dropping frames
    if (last && ms - last > 34 && ms - last < 400) { if (++slow > 40 && dpr > 1) { dpr = Math.max(1, dpr * 0.8); slow = 0; size(); } } else if (slow > 0) slow -= 0.5;
    last = ms; clock += dt; time.value = clock;
    const f = first ? 1 : 1 - Math.exp(-dt * 6.5); first = false;
    const before = now.stage + now.crossing * 1.4;
    for (const k of keys) now[k] += (target[k] - now[k]) * f;
    const v = (now.stage + now.crossing * 1.4 - before) / dt;
    const inSpace = smooth(2.2, 2.9, now.stage) * (1 - smooth(3.3, 3.9, now.stage));
    speed += (Math.min(Math.abs(v), 3) * (6 + inSpace * 20) + inSpace * (0.6 + 7 * smooth(0.02, 0.2, now.crossing)) - speed) * (1 - Math.exp(-dt * 5));
    travel += dt * (0.06 + speed) * (v < -0.02 ? -1 : 1);
    lean.lerp(pointer, 1 - Math.exp(-dt * 3));
    camera.position.set(lean.x * 0.34, lean.y * 0.22, 10); camera.lookAt(0, 0, 0);
    layout();
    cloudMat.uniforms.uS.value = now.stage;
    cloudMat.uniforms.uLoose.value = smooth(0.45, 1, now.statement) * (1 - smooth(0.6, 1, now.stage));
    cloudMat.uniforms.uTravel.value = travel * 0.7;
    starMat.uniforms.uTravel.value = travel;
    starMat.uniforms.uLen.value = 0.035 + Math.min(5, speed * 0.16);
    renderer.render(scene, camera);
    labels();
  }

  function size() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    W = VIEW_H * camera.aspect; portrait = camera.aspect < 0.85;
    px.value = dpr * clamp(h / 820, 0.8, 1.35);
    sky.uniforms.uAspect.value = camera.aspect;
  }
  const onMove = (ev: PointerEvent) => { if (ev.pointerType === 'mouse') pointer.set((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2); };
  const run = (on: boolean) => { cancelAnimationFrame(raf); if (on && !dead) { last = 0; raf = requestAnimationFrame(frame); } };
  const onVis = () => run(!document.hidden);
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  size();
  layout();
  await renderer.compileAsync(scene, camera);
  run(!document.hidden);

  return {
    set(s: JourneyState) { Object.assign(target, s); },
    dispose() {
      dead = true; run(false); ro.disconnect();
      removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis);
      labelLayer.replaceChildren(); geo.dispose(); renderer.dispose();
    },
  };
}
