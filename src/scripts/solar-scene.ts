// The orbitable solar system. Loaded on demand, only when WebGL is there and motion is welcome
// (or the visitor asks for it). Everything it shows is computed in src/lib/ephemeris.ts.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Vector3, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  LineLoop, Line, LineBasicMaterial, LineDashedMaterial, Mesh, SphereGeometry, ShaderMaterial, RingGeometry,
  MeshBasicMaterial, Sprite, SpriteMaterial, CanvasTexture, AdditiveBlending, DoubleSide, Color, Group,
} from 'three';
import { planets, position, orbit, toChart, squash, K, mulberry, type Vec } from '../lib/ephemeris';

export type Place = 'sun' | 'mars' | 'exo';
export interface Sim { t: number; rate: number }
interface Options {
  canvas: HTMLCanvasElement; stage: HTMLElement; tags: Record<string, HTMLElement>;
  sim: Sim; reduced: boolean; onReady: () => void;
}

const INK = 0xe9ecf2, ACCENT = 0xe4572e;
const TINT: Record<string, number> = { mercury: 0x8d919b, venus: 0xcfc9bb, earth: 0x9fb6d2, mars: ACCENT, jupiter: 0xc9c2b6, saturn: 0xd6cfbf, uranus: 0xaab9c2, neptune: 0x8fa0b8 };
// ecliptic (x, y, z up) -> three (x, y up, z)
const v3 = (c: Vec, out = new Vector3()) => out.set(c[0], c[2], -c[1]);
const EXO = new Vector3(-44, 1.5, -30);

const VERT = `varying vec3 vN; varying vec3 vW;
void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `uniform vec3 uColor; uniform vec3 uLight; varying vec3 vN; varying vec3 vW;
void main(){ float d = dot(normalize(vN), normalize(uLight - vW)); float lit = smoothstep(-0.1, 0.55, d);
gl_FragColor = vec4(uColor * (0.04 + 0.96 * lit), 1.0); }`;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!; const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,250,240,1)'); grd.addColorStop(0.12, 'rgba(255,246,230,.55)');
  grd.addColorStop(0.4, 'rgba(233,236,242,.09)'); grd.addColorStop(1, 'rgba(233,236,242,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export function mount(o: Options) {
  let renderer: WebGLRenderer;
  try { renderer = new WebGLRenderer({ canvas: o.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); }
  catch { return null; }
  renderer.setClearColor(0x07080b, 1);
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 3000);

  // stars
  {
    const rnd = mulberry(11), n = 1500, pos: number[] = [], col: number[] = [];
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 700 + rnd() * 500, s = Math.sqrt(1 - u * u);
      pos.push(r * s * Math.cos(a), r * u, r * s * Math.sin(a));
      const b = 0.25 + rnd() ** 3 * 0.75; col.push(b * 0.95, b * 0.97, b);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3));
    scene.add(new Points(g, new PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9 })));
  }

  // sun
  const glow = glowTexture();
  scene.add(new Mesh(new SphereGeometry(1.5, 40, 24), new MeshBasicMaterial({ color: 0xfff6e6 })));
  const sunGlow = new Sprite(new SpriteMaterial({ map: glow, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  sunGlow.scale.setScalar(17); scene.add(sunGlow);

  // habitable zone of the Sun (Kopparapu et al. 2013), same square-root scale
  const hz = new Mesh(new RingGeometry(squash(K.hzInnerAu), squash(K.hzOuterAu), 160), new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.05, side: DoubleSide, depthWrite: false }));
  hz.rotation.x = -Math.PI / 2; scene.add(hz);

  // planets and orbits
  const sunPos = new Vector3();
  const sphere = new SphereGeometry(1, 40, 24);
  const bodies = planets.map((p) => {
    const pts: number[] = [];
    for (const q of orbit(p, 256)) { const v = v3(toChart(q)); pts.push(v.x, v.y, v.z); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts, 3));
    const isMars = p.id === 'mars';
    scene.add(new LineLoop(g, new LineBasicMaterial({ color: isMars ? ACCENT : INK, transparent: true, opacity: isMars ? 0.6 : 0.17 })));
    const mesh = new Mesh(sphere, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uColor: { value: new Color(TINT[p.id]) }, uLight: { value: sunPos } } }));
    mesh.scale.setScalar(p.size);
    if (p.id === 'saturn') {
      const ring = new Mesh(new RingGeometry(1.35, 2.15, 72), new MeshBasicMaterial({ color: 0xd6cfbf, transparent: true, opacity: 0.32, side: DoubleSide, depthWrite: false }));
      ring.rotation.x = Math.PI / 2 - 0.47; mesh.add(ring);
    }
    scene.add(mesh);
    return { p, mesh };
  });
  const mars = bodies.find((b) => b.p.id === 'mars')!.mesh, earth = bodies.find((b) => b.p.id === 'earth')!.mesh;

  // the distant system: a symbol, not a specific world
  const exo = new Group(); exo.position.copy(EXO); exo.rotation.set(0.5, 0, 0.32); scene.add(exo);
  exo.add(new Mesh(new SphereGeometry(0.62, 32, 20), new MeshBasicMaterial({ color: 0xf2f4fa })));
  const exoGlow = new Sprite(new SpriteMaterial({ map: glow, blending: AdditiveBlending, depthWrite: false, transparent: true })); exoGlow.scale.setScalar(7.5); exo.add(exoGlow);
  const exoHz = new Mesh(new RingGeometry(2.5, 4.3, 96), new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.06, side: DoubleSide, depthWrite: false })); exoHz.rotation.x = -Math.PI / 2; exo.add(exoHz);
  {
    const pts: number[] = []; for (let i = 0; i < 128; i++) { const a = (i / 128) * Math.PI * 2; pts.push(3.3 * Math.cos(a), 0, 3.3 * Math.sin(a)); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts, 3));
    exo.add(new LineLoop(g, new LineBasicMaterial({ color: INK, transparent: true, opacity: 0.3 })));
  }
  const exoPlanet = new Mesh(sphere, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uColor: { value: new Color(0xb9c4d6) }, uLight: { value: EXO } } }));
  exoPlanet.scale.setScalar(0.3); exo.add(exoPlanet);
  {
    const g = new BufferGeometry().setFromPoints([new Vector3(), EXO.clone()]);
    const link = new Line(g, new LineDashedMaterial({ color: INK, transparent: true, opacity: 0.22, dashSize: 0.7, gapSize: 1.3 }));
    link.computeLineDistances(); scene.add(link);
  }

  // camera rig: spherical coordinates around a target, eased toward goals
  const wide = () => o.stage.clientWidth / Math.max(1, o.stage.clientHeight) >= 1.2;
  const away = Math.atan2(-EXO.x, -EXO.z); // the side of the Sun that faces away from the distant system
  const home = () => ({ theta: away - (wide() ? 0.3 : 0.07), phi: 0.3, dist: wide() ? 34 : 50 });
  const cur = { theta: away - 0.9, phi: 0.9, dist: 110, target: new Vector3() };
  const goal = { ...home(), target: new Vector3() };
  if (o.reduced) Object.assign(cur, home());
  let follow: Place | null = null, idle = true, lastTouch = 0;
  const placePos = (id: Place) => (id === 'sun' ? sunPos : id === 'mars' ? mars.position : EXO);

  function focus(id: Place | null) {
    follow = id; idle = id === null; lastTouch = performance.now();
    let theta: number, phi: number, dist: number;
    if (id === null) ({ theta, phi, dist } = home());
    else if (id === 'sun') { theta = cur.theta + 0.5; phi = 0.34; dist = 20; }
    else if (id === 'mars') { theta = Math.atan2(mars.position.x, mars.position.z) + 1.3; phi = 0.2; dist = 8; } // from outside the orbit, side-on to the sunlight
    else { theta = Math.atan2(EXO.x, EXO.z) + 0.42; phi = 0.36; dist = 27; }
    // take the short way round
    while (theta - cur.theta > Math.PI) theta -= Math.PI * 2;
    while (theta - cur.theta < -Math.PI) theta += Math.PI * 2;
    Object.assign(goal, { theta, phi, dist });
  }

  const clampGoal = () => { goal.phi = Math.min(1.45, Math.max(-0.35, goal.phi)); goal.dist = Math.min(150, Math.max(3.5, goal.dist)); };
  const touch = () => { idle = false; lastTouch = performance.now(); };
  const zoom = (f: number) => { goal.dist *= f; clampGoal(); touch(); };

  // pointer and keyboard
  let drag: { x: number; y: number } | null = null;
  const cv = o.canvas;
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.dataset.drag = '1'; touch(); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    goal.theta -= (e.clientX - drag.x) * 0.005; goal.phi += (e.clientY - drag.y) * 0.004;
    drag = { x: e.clientX, y: e.clientY }; clampGoal(); touch();
  });
  const end = () => { drag = null; delete cv.dataset.drag; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft') goal.theta -= 0.14; else if (k === 'ArrowRight') goal.theta += 0.14;
    else if (k === 'ArrowUp') goal.phi += 0.1; else if (k === 'ArrowDown') goal.phi -= 0.1;
    else if (k === '+' || k === '=') goal.dist *= 0.85; else if (k === '-') goal.dist *= 1.18;
    else if (k === '0') { focus(null); e.preventDefault(); return; } else return;
    e.preventDefault(); clampGoal(); touch();
  });

  // size
  let w = 1, h = 1;
  // where the look-at point sits on screen (fraction of the stage, from the centre): free of the text columns
  let shiftHome = [0, 0], shiftFocus = [0, 0];
  const shift = [0, 0];
  let shiftSet = false;
  function resize() {
    w = o.stage.clientWidth; h = o.stage.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const css = getComputedStyle(o.stage), v = (n: string) => parseFloat(css.getPropertyValue(n)) || 0;
    shiftHome = [v('--shift-x'), v('--shift-y')]; shiftFocus = [v('--focus-x'), v('--focus-y')];
    if (idle && !follow) goal.dist = home().dist;
  }
  new ResizeObserver(resize).observe(o.stage); resize();

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0.02 }).observe(o.stage);

  const tmp = new Vector3();
  const tagTargets: [HTMLElement | undefined, () => Vector3][] = [
    [o.tags.sun, () => sunPos], [o.tags.mars, () => mars.position], [o.tags.exo, () => EXO], [o.tags.earth, () => earth.position],
  ];
  function placeTags() {
    for (const [el, get] of tagTargets) {
      if (!el) continue;
      tmp.copy(get()).project(camera);
      const on = tmp.z < 1 && Math.abs(tmp.x) < 1.02 && tmp.y > -1.02 && (-tmp.y * 0.5 + 0.5) * h > 70; // keep clear of the header
      el.style.visibility = on ? 'visible' : 'hidden';
      if (on) el.style.transform = `translate3d(${((tmp.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * h).toFixed(1)}px,0)`;
    }
  }

  let last = performance.now(), first = true, raf = 0;
  const date = new Date();
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    // real time when rate is 0, otherwise rate days per second
    o.sim.t = o.sim.rate ? o.sim.t + dt * o.sim.rate * 86400000 : Date.now();
    date.setTime(o.sim.t);
    for (const b of bodies) v3(toChart(position(b.p, date)), b.mesh.position);
    const a = (o.sim.t / 86400000 / 11.2) * Math.PI * 2; // symbolic orbit
    exoPlanet.position.set(3.3 * Math.cos(a), 0, 3.3 * Math.sin(a));

    if (!o.reduced && idle && !drag && now - lastTouch > 2500) goal.theta += dt * 0.018; // slow drift until someone takes over
    goal.target.copy(follow ? placePos(follow) : sunPos);
    const k = o.reduced ? 1 : 1 - Math.exp(-dt * (drag ? 9 : 1.5));
    cur.theta += (goal.theta - cur.theta) * k; cur.phi += (goal.phi - cur.phi) * k; cur.dist += (goal.dist - cur.dist) * k;
    cur.target.lerp(goal.target, k);
    const cp = Math.cos(cur.phi);
    camera.position.set(cur.target.x + cur.dist * cp * Math.sin(cur.theta), cur.target.y + cur.dist * Math.sin(cur.phi), cur.target.z + cur.dist * cp * Math.cos(cur.theta));
    camera.lookAt(cur.target);
    const sg = follow ? shiftFocus : shiftHome;
    if (!shiftSet) { shift[0] = sg[0]; shift[1] = sg[1]; shiftSet = true; }
    shift[0] += (sg[0] - shift[0]) * k; shift[1] += (sg[1] - shift[1]) * k;
    camera.setViewOffset(w, h, -shift[0] * w, shift[1] * h, w, h);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    placeTags();
    if (first) { first = false; o.onReady(); }
  }
  raf = requestAnimationFrame(frame);
  o.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); });

  return { focus, zoom, reset: () => focus(null) };
}
