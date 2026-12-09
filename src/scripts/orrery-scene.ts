// 3D solar system for the home page hero. Loaded lazily, only when WebGL works and motion is allowed.
// Schematic: orbits are compressed and sizes exaggerated so everything fits on one screen.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, RingGeometry, MeshStandardMaterial,
  MeshBasicMaterial, PointLight, AmbientLight, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  LineLoop, LineBasicMaterial, LineDashedMaterial, Line, Sprite, SpriteMaterial, CanvasTexture, AdditiveBlending,
  Vector3, Spherical, Raycaster, Vector2, Color, DoubleSide, SRGBColorSpace, type Object3D,
} from 'three';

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

  // Planets: [name, orbit radius, size, colour, period in Earth years]
  const defs: [string, number, number, number, number][] = [
    ['mercury', 6, 0.35, 0x8a93a6, 0.241],
    ['venus', 9, 0.62, 0xc9c2b4, 0.615],
    ['earth', 12.5, 0.66, 0x9db4d0, 1],
    ['mars', 16.5, 0.52, ACCENT, 1.881],
    ['jupiter', 30, 1.7, 0xb9a48c, 11.86],
    ['saturn', 38, 1.4, 0xcdbf9f, 29.46],
    ['uranus', 45, 0.95, 0x9fc3c8, 84.0],
    ['neptune', 51, 0.92, 0x7f95c4, 164.8],
  ];
  const start: Record<string, number> = { mercury: 0.7, venus: 3.6, earth: 2.2, mars: 5.85, jupiter: 4.0, saturn: 0.3, uranus: 2.6, neptune: 5.1 };
  const planets = defs.map(([name, r, size, color, period]) => {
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
    pivot.rotation.y = start[name] ?? 0;
    scene.add(pivot);
    return { name, pivot, mesh, speed: TAU / (period * 140) }; // one Earth year = 140 s
  });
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

  // Labels (HTML, projected each frame)
  const labelEls: Record<string, HTMLElement> = {};
  const labelTargets: Record<string, Object3D> = { sun, mars: byName.mars.mesh, earth: byName.earth.mesh, proxima: proxB };
  for (const id of Object.keys(labelTargets)) {
    const el = document.createElement('div');
    el.className = 'olabel' + (id === 'earth' ? ' is-minor' : '') + (id === 'mars' ? ' is-mars' : '');
    el.dataset.id = id;
    el.innerHTML = `<i></i><span>${opts.labels[id as TargetId | 'earth']}</span>`;
    if (id !== 'earth') el.addEventListener('click', () => opts.onPick(id as TargetId));
    labelLayer.appendChild(el);
    labelEls[id] = el;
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
    for (const [k, el] of Object.entries(labelEls)) el.classList.toggle('is-active', k === id);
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
  const ro = new ResizeObserver(resize);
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
    for (const p of planets) p.pivot.rotation.y += p.speed * dt;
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

    // Project labels
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const [id, obj] of Object.entries(labelTargets)) {
      obj.getWorldPosition(tmp);
      const dist = tmp.distanceTo(camera.position);
      tmp.project(camera);
      const el = labelEls[id];
      const onScreen = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      el.style.opacity = onScreen ? (id === 'earth' && dist < 12 ? '0' : '1') : '0';
      const sx = ((tmp.x + 1) / 2) * w, sy = ((1 - tmp.y) / 2) * h;
      const flip = sx > w - el.offsetWidth - 8;
      el.classList.toggle('is-flip', flip);
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0)${flip ? ' translateX(calc(-100% + 12px))' : ''}`;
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
