// Where the planets stand today, from JPL's approximate Keplerian elements (src/data/planets.json).
// Method: JPL SSD, "Approximate Positions of the Planets", https://ssd.jpl.nasa.gov/planets/approx_pos.html
// Used at build time (still image, fallback numbers) and in the browser (3D scene, live readout).
// Accuracy for 1800–2050 per JPL: a fraction of a degree for the inner planets, well within what the schematic can show.
import data from '../data/planets.json' with { type: 'json' };

export type PlanetId = 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';
export type Vec = [number, number, number];
export const AU_KM = data.constants.auKm;
export const C_KM_S = data.constants.cKmS;

const D = Math.PI / 180;
const byId = Object.fromEntries(data.planets.map((p) => [p.id, p])) as Record<PlanetId, (typeof data.planets)[number]>;

/** Julian centuries since J2000.0 (JD 2451545.0). UTC is used for TT; the ~69 s difference is far below the method's accuracy. */
export const centuries = (date: Date) => (date.getTime() / 86400000 + 2440587.5 - 2451545.0) / 36525;

/** Heliocentric ecliptic J2000 coordinates in au, following JPL's steps 1–5. */
export function position(id: PlanetId, date: Date): Vec {
  const p = byId[id];
  const T = centuries(date);
  const el = (k: [number, number]) => k[0] + k[1] * T;
  const a = el(p.a as [number, number]), e = el(p.e as [number, number]), I = el(p.I as [number, number]);
  const L = el(p.L as [number, number]), varpi = el(p.peri as [number, number]), node = el(p.node as [number, number]);
  const w = varpi - node; // argument of perihelion
  let M = (L - varpi) % 360; // mean anomaly, reduced to -180..180
  if (M > 180) M -= 360; if (M < -180) M += 360;
  // Kepler's equation, Newton iteration as in JPL's text (degrees, e* = e in degrees)
  const eStar = e / D;
  let E = M + eStar * Math.sin(M * D);
  for (let i = 0; i < 20; i++) {
    const dM = M - (E - eStar * Math.sin(E * D));
    const dE = dM / (1 - e * Math.cos(E * D));
    E += dE;
    if (Math.abs(dE) < 1e-6) break;
  }
  const xp = a * (Math.cos(E * D) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E * D);
  const cw = Math.cos(w * D), sw = Math.sin(w * D), cO = Math.cos(node * D), sO = Math.sin(node * D), cI = Math.cos(I * D), sI = Math.sin(I * D);
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp,
  ];
}

/** Heliocentric ecliptic longitude in degrees, 0..360. */
export function longitude(id: PlanetId, date: Date) {
  const [x, y] = position(id, date);
  return ((Math.atan2(y, x) / D) % 360 + 360) % 360;
}

const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Earth–Mars distance and one-way light time for a moment. */
export function earthMars(date: Date) {
  const au = dist(position('earth', date), position('mars', date));
  const km = au * AU_KM;
  return { au, km, lightSeconds: km / C_KM_S };
}

export const PLANETS: PlanetId[] = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];

/** All longitudes (degrees) for a moment. */
export const longitudes = (date: Date) => Object.fromEntries(PLANETS.map((id) => [id, longitude(id, date)])) as Record<PlanetId, number>;

/** "12 min 34 s" */
export const lightTime = (s: number) => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')} s`;
