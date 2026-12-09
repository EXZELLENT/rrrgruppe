// Approximate heliocentric positions from JPL's Keplerian elements (see src/data/bodies.json).
// Shared by the build-time chart and the client island, so both show the same sky.
import data from '../data/bodies.json';

export type Planet = (typeof data.planets)[number];
export type Vec = [number, number, number];
export const planets = data.planets;
export const K = data.constants;

const D = Math.PI / 180;

/** Julian centuries since J2000.0 */
export const centuries = (date: Date) => (date.getTime() / 86400000 + 2440587.5 - 2451545.0) / 36525;

function fromMeanAnomaly(p: Planet, Mdeg: number): Vec {
  const M = ((((Mdeg + 180) % 360) + 360) % 360 - 180) * D;
  let E = M + p.e * Math.sin(M);
  for (let i = 0; i < 6; i++) E -= (E - p.e * Math.sin(E) - M) / (1 - p.e * Math.cos(E));
  const xp = p.a * (Math.cos(E) - p.e);
  const yp = p.a * Math.sqrt(1 - p.e * p.e) * Math.sin(E);
  const w = (p.peri - p.node) * D, O = p.node * D, I = p.I * D;
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp,
  ];
}

/** Heliocentric ecliptic position in au. */
export function position(p: Planet, date: Date): Vec {
  return fromMeanAnomaly(p, p.L + p.rate * centuries(date) - p.peri);
}

/** n points along the whole orbit, in au. */
export function orbit(p: Planet, n = 180): Vec[] {
  return Array.from({ length: n }, (_, i) => fromMeanAnomaly(p, (i / n) * 360));
}

export const len = (v: Vec) => Math.hypot(v[0], v[1], v[2]);
export const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Scene scale: distance from the Sun is compressed with a square root so inner and outer planets fit one view. Angles stay true. */
export const SCALE = 10;
export const squash = (au: number) => SCALE * Math.sqrt(au);
export function toChart(v: Vec): Vec {
  const r = len(v) || 1;
  const k = squash(r) / r;
  return [v[0] * k, v[1] * k, v[2] * k];
}

/** Figures the HUD shows. All computed, none measured. */
export function readouts(date: Date) {
  const byId = (id: string) => planets.find((p) => p.id === id)!;
  const e = position(byId('earth'), date), m = position(byId('mars'), date);
  const d = dist(e, m), rE = len(e), rM = len(m);
  return {
    earthMarsAu: d,
    earthMarsMkm: (d * K.auKm) / 1e6,
    lightSeconds: d * K.auLightSeconds,
    earthSunAu: rE,
    marsSunAu: rM,
    irrEarth: K.solarConstant / (rE * rE),
    irrMars: K.solarConstant / (rM * rM),
  };
}

/** Small deterministic random generator, so the star field is the same on every build and device. */
export function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
