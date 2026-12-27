// Web worker: works out where every particle of the home page flight goes, so the page itself never waits for it.
import { LAND_DOTS } from '../data/land-dots';

const TAU = Math.PI * 2;
const D = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- Repeatable randomness and a small value noise ---------------------------------------------------------------
let seed = 20261;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(TAU * rnd());
const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
function noise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), l(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    l(l(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), l(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.29 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.16;
function onSphere(): [number, number, number] {
  const y = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - y * y);
  return [s * Math.cos(a), y, s * Math.sin(a)];
}

// ---- Shapes: xyz + a tone 0..1 that picks the colour from the stage's palette --------------------------------------
function earth(n: number) {
  const bytes = Uint8Array.from(atob(LAND_DOTS), (c) => c.charCodeAt(0));
  const ll = new Int16Array(bytes.buffer);
  const out = new Float32Array(n * 4), dots = ll.length / 2;
  for (let i = 0; i < n; i++) {
    let p: [number, number, number], tone: number, r = 1;
    const kind = rnd();
    if (kind < 0.76) {
      const k = Math.floor(rnd() * dots) * 2;
      const la = (ll[k] / 100 + gauss() * 0.55) * D, lo = (ll[k + 1] / 100 + gauss() * 0.55 / Math.max(0.25, Math.cos(la))) * D;
      p = [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)];
      tone = 0.62 + rnd() * 0.38;
      r = 1 + rnd() * 0.012;
    } else if (kind < 0.94) { p = onSphere(); tone = 0.12 + rnd() * 0.22; }
    else { p = onSphere(); tone = 0.3 + rnd() * 0.2; r = 1.015 + Math.abs(gauss()) * 0.05; } // thin air
    out.set([p[0] * r, p[1] * r, p[2] * r, tone], i * 4);
  }
  return out;
}
function star(n: number, cell: number, corona: number) {
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = onSphere();
    const g = fbm(p[0] * cell + 9, p[1] * cell, p[2] * cell);
    let r = 0.9 + g * 0.16, tone = clamp((g - 0.25) * 1.9);
    if (rnd() < corona) {
      const arch = fbm(p[0] * 3.2, p[1] * 3.2 + 40, p[2] * 3.2);
      r = 1 + Math.pow(rnd(), 2.2) * (0.25 + 1.5 * smooth(0.45, 0.75, arch));
      tone = clamp(0.62 - (r - 1) * 0.55);
    }
    out.set([p[0] * r, p[1] * r, p[2] * r, tone], i * 4);
  }
  return out;
}
function mars(n: number) {
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = onSphere();
    const broad = fbm(p[0] * 1.7 + 3, p[1] * 2.3 + 7, p[2] * 1.7), fine = fbm(p[0] * 7, p[1] * 7 + 20, p[2] * 7);
    let tone = clamp(0.1 + smooth(0.34, 0.62, broad) * 0.62 + (fine - 0.5) * 0.45, 0, 0.84);
    const cap = p[1] > 0 ? 0.93 : 0.955;
    if (Math.abs(p[1]) + (fine - 0.5) * 0.06 > cap) tone = 1;
    let r = 1 + (fine - 0.5) * 0.02;
    if (rnd() < 0.05) { r = 1.01 + Math.abs(gauss()) * 0.03; tone = 0.45; } // dust haze
    out.set([p[0] * r, p[1] * r, p[2] * r, tone], i * 4);
  }
  return out;
}
function field(n: number) {
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) out.set([(rnd() - 0.5) * 34, (rnd() - 0.5) * 22, rnd() * 36, Math.pow(rnd(), 2)], i * 4);
  return out;
}
function ring(n: number) {
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, c = Math.cos(a), s = Math.sin(a);
    // Streamers: some directions throw the corona far out, most keep it close to the limb
    const st = Math.pow(fbm(c * 5 + 11, s * 5 + 3, 1.5), 2.2) * 2.6 + 0.16;
    const fine = 0.6 + 0.8 * noise(c * 26 + 40, s * 26 + 40, 4);
    const d = Math.pow(rnd(), 2.4) * st * fine;
    const r = 1 + d + gauss() * 0.004;
    out.set([c * r, s * r, gauss() * 0.05, clamp(1 - d * 1.5)], i * 4);
  }
  return out;
}

self.onmessage = (ev: MessageEvent<number>) => {
  const n = ev.data;
  const all = [earth(n), star(n, 5.5, 0.3), mars(n), field(n), star(n, 3.4, 0.24), ring(n)];
  (self as unknown as Worker).postMessage(all, all.map((x) => x.buffer));
};
