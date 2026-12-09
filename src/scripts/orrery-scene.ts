// 3D solar system for the home page hero. Loaded lazily, only when WebGL works and motion is allowed.
// Planet angles are true for today (JPL approximate Keplerian elements, see src/lib/ephemeris.ts).
// Distances are compressed and sizes exaggerated so everything fits on one screen.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, RingGeometry, MeshStandardMaterial,
  MeshBasicMaterial, PointLight, AmbientLight, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  LineLoop, LineBasicMaterial, LineDashedMaterial, Line, Sprite, SpriteMaterial, CanvasTexture, AdditiveBlending,
  Vector3, Spherical, Raycaster, Vector2, Color, DoubleSide, SRGBColorSpace, type Object3D,
} from 'three';
import { longitudes, type PlanetId } from '../lib/ephemeris';

export type TargetId = 'sun' | 'mars' | 'proxima';
export interface OrreryOptions {
  labels: Record<TargetId | 'earth', string>;
  onPick: (id: TargetId) => void;
}

const ACCENT = 0xe4572e;
const TAU = Math.PI * 2;

function glowTexture(inner: string, mid: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.2, mid);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function orbitLine(r: number, color: number, opacity: number) {
  const pts: number[] = [];
  const n = 160;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pts.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pts, 3));
  return new LineLoop(geo, new LineBasicMaterial({ color, transparent: true, opacity }));
}

export function createOrrery(canvas: HTMLCanvasElement, labelLayer: HTMLElement, opts: OrreryOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setClearColor(0x07080b, 1);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 2000);

  // Light: the Sun is the only real light source, plus a faint fill so night sides are not pure black.
  scene.add(new AmbientLight(0xffffff, 0.08));
  const sunLight = new PointLight(0xfff1d6, 2.6, 0, 0);
  scene.add(sunLight);

  // Stars on a distant shell
  {
    const n = 2600, pos: number[] = [], col: number[] = [];
    const c = new Color();
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * TAU, r = 600 + Math.random() * 300;
      const s = Math.sqrt(1 - u * u);
      pos.push(r * s * Math.cos(th), r * u, r * s * Math.sin(th));
      const warm = Math.random();
      c.setRGB(0.75 + warm * 0.25, 0.8 + warm * 0.15, 0.9 + (1 - warm) * 0.1).multiplyScalar(0.35 + Math.random() * 0.65);
      col.push(c.r, c.g, c.b);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    scene.add(new Points(geo, new PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9 })));
  }

  // Sun
  const sun = new Mesh(new SphereGeometry(2.6, 48, 32), new MeshBasicMaterial({ color: 0xfff1d6 }));
  scene.add(sun);
  const sunGlow = new Sprite(new SpriteMaterial({ map: glowTexture('rgba(255,241,214,1)', 'rgba(255,190,130,0.35)'), blending: AdditiveBlending, depthWrite: false, transparent: true }));
  sunGlow.scale.set(26, 26, 1);
  scene.add(sunGlow);
  const sunHalo = new Sprite(new SpriteMaterial({ map: glowTexture('rgba(228,87,46,0.35)', 'rgba(228,87,46,0.08)'), blending: AdditiveBlending, depthWrite: false, transparent: true }));
  sunHalo.scale.set(70, 70, 1);
  scene.add(sunHalo);

  // Planets: [name, compressed orbit radius, exaggerated size, colour]
  const defs: [PlanetId, number, number, number][] = [
    ['mercury', 6, 0.35, 0x8a93a6],
    ['venus', 9, 0.62, 0xc9c2b4],
    ['earth', 12.5, 0.66, 0x9db4d0],
    ['mars', 16.5, 0.52, ACCENT],
    ['jupiter', 30, 1.7, 0xb9a48c],
    ['saturn', 38, 1.4, 0xcdbf9f],
    ['uranus', 45, 0.95, 0x9fc3c8],
    ['neptune', 51, 0.92, 0x7f95c4],
  ];
  const planets = defs.map(([name, r, size, color]) => {
    const orbit = orbitLine(r, name === 'mars' ? ACCENT : 0x2a303c, name === 'mars' ? 0.6 : 1);
    scene.add(orbit);
    const pivot = new Group();
    const mesh = new Mesh(new SphereGeometry(size, 32, 24), new MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 }));
    mesh.position.x = r;
    mesh.name = name;
    pivot.add(mesh);
    if (name === 'saturn') {
      const ring = new Mesh(new RingGeometry(size * 1.45, size * 2.4, 64), new MeshBasicMaterial({ color: 0xcdbf9f, side: DoubleSide, transparent: true, opacity: 0.45 }));
      ring.rotation.x = -Math.PI / 2 + 0.45;
      mesh.add(ring);
    }
    scene.add(pivot);
    return { name, pivot, mesh, size };
  });
  // Ecliptic (x, y, z) maps to scene (x, z, -y): ecliptic north is scene up, so a rotation about y by the
  // heliocentric longitude puts each planet at its true angle, counter-clockwise seen from the north.
  const placeAll = (date: Date) => {
    const lon = longitudes(date);
    for (const p of planets) p.pivot.rotation.y = (lon[p.name] * Math.PI) / 180;
  };
  placeAll(new Date());
  let lastPlaced = performance.now();
  const byName = Object.fromEntries(planets.map((p) => [p.name, p]));

  // Asteroid belt
  {
    const pos: number[] = [];
    for (let i = 0; i < 1400; i++) {
      const a = Math.random() * TAU, r = 20 + Math.random() * 3.4, y = (Math.random() - 0.5) * 0.6;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    scene.add(new Points(geo, new PointsMaterial({ color: 0x8a93a6, size: 1.2, sizeAttenuation: false, transparent: true, opacity: 0.45 })));
  }

  // Proxima Centauri system, placed far out in one direction. Real distance is ~268,000 times Earth–Sun.
  const proximaPos = new Vector3(-23, -6, -96);
  const proxima = new Group();
  proxima.position.copy(proximaPos);
  scene.add(proxima);
  const proxStar = new Mesh(new SphereGeometry(0.9, 32, 24), new MeshBasicMaterial({ color: 0xffb089 }));
  proxima.add(proxStar);
  const proxGlow = new Sprite(new SpriteMaterial({ map: glowTexture('rgba(255,176,137,1)', 'rgba(228,87,46,0.35)'), blending: AdditiveBlending, depthWrite: false, transparent: true }));
  proxGlow.scale.set(12, 12, 1);
  proxima.add(proxGlow);
  const proxLight = new PointLight(0xffb089, 2.2, 0, 0);
  proxima.add(proxLight);
  proxima.add(orbitLine(3.2, 0x4a5163, 1));
  const proxPivot = new Group();
  proxima.add(proxPivot);
  const proxB = new Mesh(new SphereGeometry(0.42, 32, 24), new MeshStandardMaterial({ color: 0xb8c3d6, roughness: 0.85 }));
  proxB.position.x = 3.2;
  proxB.name = 'proxima';
  proxPivot.add(proxB);
  {
    const geo = new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), proximaPos]);
    const line = new Line(geo, new LineDashedMaterial({ color: 0x4a5163, dashSize: 1.2, gapSize: 3.2, transparent: true, opacity: 0.9 }));
    line.computeLineDistances();
    scene.add(line);
  }

  // Labels (HTML, projected each frame): a ring around the body, a leader line and a text tag.
  // Each tag goes to the first free spot around its body, so tags never sit on the Sun, on a body or on each other.
  type LabelId = TargetId | 'earth';
  const order: LabelId[] = ['sun', 'mars', 'proxima', 'earth'];
  const labelTargets: Record<LabelId, { obj: Object3D; radius: number }> = {
    sun: { obj: sun, radius: 2.6 * 1.35 },
    mars: { obj: byName.mars.mesh, radius: byName.mars.size },
    earth: { obj: byName.earth.mesh, radius: byName.earth.size },
    proxima: { obj: proxB, radius: 0.42 },
  };
  const labels = {} as Record<LabelId, { root: HTMLElement; ring: HTMLElement; lead: HTMLElement; tag: HTMLElement; w: number; h: number; pick: number }>;
  for (const id of order) {
    const root = document.createElement('div');
    root.className = 'olabel' + (id === 'earth' ? ' is-minor' : '') + (id === 'mars' ? ' is-mars' : '') + (id === 'sun' ? ' is-sun' : '');
    root.dataset.id = id;
    root.innerHTML = `<i></i><b></b><span>${opts.labels[id]}</span>`;
    const tag = root.querySelector('span')!;
    if (id !== 'earth') tag.addEventListener('click', () => opts.onPick(id as TargetId));
    labelLayer.appendChild(root);
    labels[id] = { root, ring: root.querySelector('i')!, lead: root.querySelector('b')!, tag, w: 0, h: 0, pick: 0 };
  }
  const measure = () => { for (const l of Object.values(labels)) { l.w = l.tag.offsetWidth; l.h = l.tag.offsetHeight; } };
  measure();
  document.fonts?.ready.then(measure);

  // Candidate directions (screen radians, y down) and gaps from the body's edge, tried in order
  const DIRS = [-40, 40, -140, 140, 0, 180, -90, 90].map((d) => (d * Math.PI) / 180);
  const GAPS = [10, 30, 56];
  type Rect = { x: number; y: number; w: number; h: number };
  type Circle = { x: number; y: number; r: number };
  const hitsRect = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const hitsCircle = (a: Rect, c: Circle) => {
    const nx = Math.max(a.x, Math.min(c.x, a.x + a.w)), ny = Math.max(a.y, Math.min(c.y, a.y + a.h));
    return (nx - c.x) ** 2 + (ny - c.y) ** 2 < c.r * c.r;
  };
  function candidate(c: Circle, k: number, w: number, h: number) {
    const dir = DIRS[k % DIRS.length], gap = GAPS[Math.floor(k / DIRS.length)];
    const ux = Math.cos(dir), uy = Math.sin(dir);
    const px = c.x + ux * (c.r + gap), py = c.y + uy * (c.r + gap);
    const x = ux > 0.2 ? px : ux < -0.2 ? px - w : px - w / 2;
    const y = uy > 0.2 ? py : uy < -0.2 ? py - h : py - h / 2;
    return { rect: { x, y, w, h }, px, py, ex: c.x + ux * (c.r + 2), ey: c.y + uy * (c.r + 2) };
  }

  // Camera rig: spherical coordinates around a moving focus point
  const focus = new Vector3();
  const focusTo = new Vector3();
  const sph = new Spherical(78, 1.12, 0.65);
  const sphTo = new Spherical(78, 1.12, 0.65);
  let current: TargetId | null = null;
  let homeRadius = 78;

  function fitHome() {
    const aspect = camera.aspect;
    homeRadius = aspect < 1 ? 78 / Math.max(aspect, 0.55) * 0.92 : aspect < 1.4 ? 84 : 78;
    if (!current) sphTo.radius = homeRadius;
  }

  function targetPoint(id: TargetId | null, out: Vector3) {
    if (id === 'mars') return byName.mars.mesh.getWorldPosition(out);
    if (id === 'proxima') return proxB.getWorldPosition(out).lerp(proximaPos, 0.5);
    return out.set(0, 0, 0);
  }

  function focusOn(id: TargetId | null) {
    current = id;
    for (const [k, l] of Object.entries(labels)) l.root.classList.toggle('is-active', k === id);
    if (id === 'sun') { sphTo.radius = 22; sphTo.phi = 1.2; }
    else if (id === 'mars') { sphTo.radius = 9; sphTo.phi = 1.25; }
    else if (id === 'proxima') { sphTo.radius = 14; sphTo.phi = 1.15; }
    else { sphTo.radius = homeRadius; sphTo.phi = 1.12; }
  }

  // Pointer: drag to orbit. On touch, only horizontal drags orbit so vertical swipes still scroll the page.
  let dragging = false, moved = 0, lastX = 0, lastY = 0, idleUntil = 0;
  const onDown = (e: PointerEvent) => { dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    sphTo.theta -= dx * 0.005;
    if (e.pointerType === 'mouse') sphTo.phi = Math.min(1.5, Math.max(0.25, sphTo.phi - dy * 0.004));
    idleUntil = performance.now() + 6000;
  };
  const ray = new Raycaster();
  const ndc = new Vector2();
  const pickables = [sun, byName.mars.mesh, proxB, proxStar];
  const halfFov = Math.tan((camera.fov * Math.PI) / 360);
  const onUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (moved > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    if (hit) opts.onPick(hit.object === sun ? 'sun' : hit.object === byName.mars.mesh ? 'mars' : 'proxima');
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', () => { dragging = false; });

  // Sizing
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 700 ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // On wide screens the headline sits on the left, so shift the scene's centre to the right.
    if (w / h > 1.2) camera.setViewOffset(w, h, -w * 0.14, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    fitHome();
  }
  const ro = new ResizeObserver(() => { resize(); measure(); });
  ro.observe(canvas);
  resize();
  sph.radius = homeRadius * 1.9; // opening move: drift in from far away
  sph.phi = 0.9;

  // Loop: runs only while visible
  const tmp = new Vector3();
  let raf = 0, last = performance.now(), visible = true;
  const ease = (k: number, dt: number) => 1 - Math.pow(1 - k, dt * 60);

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (now - lastPlaced > 60000) { placeAll(new Date()); lastPlaced = now; } // real motion, far too slow to see
    proxPivot.rotation.y += dt * 0.35;
    sun.rotation.y += dt * 0.05;

    if (!dragging && now > idleUntil) sphTo.theta += dt * 0.018; // slow camera drift

    targetPoint(current, focusTo);
    focus.lerp(focusTo, ease(0.045, dt));
    sph.radius += (sphTo.radius - sph.radius) * ease(0.03, dt);
    sph.phi += (sphTo.phi - sph.phi) * ease(0.05, dt);
    sph.theta += (sphTo.theta - sph.theta) * ease(0.08, dt);
    camera.position.setFromSpherical(sph).add(focus);
    camera.lookAt(focus);
    renderer.render(scene, camera);

    placeLabels();
  }

  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const bodies = {} as Record<LabelId, Circle & { on: boolean; near: boolean }>;
    for (const id of order) {
      const { obj, radius } = labelTargets[id];
      obj.getWorldPosition(tmp);
      const d = tmp.distanceTo(camera.position);
      tmp.project(camera);
      const r = Math.max(4, (radius / (d * halfFov)) * (h / 2));
      bodies[id] = { x: ((tmp.x + 1) / 2) * w, y: ((1 - tmp.y) / 2) * h, r, on: tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05, near: d < 12 };
    }
    const obstacles = order.filter((id) => bodies[id].on).map((id) => ({ x: bodies[id].x, y: bodies[id].y, r: bodies[id].r + 3 }));
    const placed: Rect[] = [];
    const total = DIRS.length * GAPS.length;
    for (const id of order) {
      const l = labels[id], b = bodies[id];
      if (!b.on || (id === 'earth' && b.near)) { l.root.style.opacity = '0'; continue; }
      const free = (k: number) => {
        const c = candidate(b, k, l.w, l.h), r = c.rect;
        if (r.x < 4 || r.y < 4 || r.x + r.w > w - 4 || r.y + r.h > h - 4) return null;
        if (placed.some((p) => hitsRect(r, p)) || obstacles.some((o) => hitsCircle(r, o))) return null;
        return c;
      };
      // Keep last frame's spot while it stays free, so tags do not jump around.
      let k = l.pick, c = free(k);
      for (let i = 0; !c && i < total; i++) { k = i; c = free(i); }
      if (!c) {
        if (id === 'earth') { l.root.style.opacity = '0'; continue; } // minor label: hide rather than overlap
        k = 0; c = candidate(b, 0, l.w, l.h);
      }
      l.pick = k;
      placed.push(c.rect);
      l.root.style.opacity = '1';
      const ring = Math.max(12, b.r * 2 + 8);
      l.ring.style.width = l.ring.style.height = `${ring}px`;
      l.ring.style.transform = `translate3d(${b.x - ring / 2}px, ${b.y - ring / 2}px, 0)`;
      const dx = c.px - c.ex, dy = c.py - c.ey;
      l.lead.style.width = `${Math.hypot(dx, dy)}px`;
      l.lead.style.transform = `translate3d(${c.ex}px, ${c.ey}px, 0) rotate(${Math.atan2(dy, dx)}rad)`;
      l.tag.style.transform = `translate3d(${c.rect.x}px, ${c.rect.y}px, 0)`;
    }
  }

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; }
  });
  io.observe(canvas);
  const onVis = () => {
    if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
    else if (!document.hidden && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  document.addEventListener('visibilitychange', onVis);

  return {
    focus: focusOn,
    /** For automated checks: on-screen rectangles of the label tags. */
    labelRects: () => Object.fromEntries(order.map((id) => [id, labels[id].tag.getBoundingClientRect()])),
    dispose() {
      cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      labelLayer.replaceChildren();
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as { dispose?: () => void; map?: { dispose: () => void } } | undefined;
        mat?.map?.dispose(); mat?.dispose?.();
      });
      renderer.dispose();
    },
  };
}
