// Compares src/lib/ephemeris.ts (JPL approximate elements) with JPL Horizons for a moment.
// Usage: node scripts/check-ephemeris.ts [ISO date] (Node 24, needs network). Prints longitude error per planet.
import { longitude, earthMars, PLANETS, type PlanetId } from '../src/lib/ephemeris.ts';

const when = new Date(process.argv[2] ?? new Date().toISOString().slice(0, 16) + 'Z');
const codes: Record<PlanetId, string> = { mercury: '199', venus: '299', earth: '399', mars: '499', jupiter: '599', saturn: '699', uranus: '799', neptune: '899' };
const t = when.toISOString().slice(0, 16).replace('T', ' ');
const t2 = new Date(when.getTime() + 60000).toISOString().slice(0, 16).replace('T', ' ');

async function horizons(code: string) {
  const q = new URLSearchParams({ format: 'text', COMMAND: `'${code}'`, EPHEM_TYPE: "'VECTORS'", CENTER: "'500@10'", START_TIME: `'${t} UT'`, STOP_TIME: `'${t2}'`, STEP_SIZE: "'1'", REF_PLANE: "'ECLIPTIC'", REF_SYSTEM: "'J2000'", OUT_UNITS: "'AU-D'", VEC_TABLE: "'1'" });
  for (let i = 0; i < 5; i++) {
    try {
      const txt = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`)).text();
      const m = txt.split('$$SOE')[1]?.match(/X\s*=\s*(\S+)\s+Y\s*=\s*(\S+)\s+Z\s*=\s*(\S+)/);
      if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    } catch { /* retry */ }
  }
  throw new Error('Horizons unreachable');
}

console.log(`Moment: ${when.toISOString()}`);
const vec: Record<string, number[]> = {};
for (const id of PLANETS) {
  const h = await horizons(codes[id]);
  vec[id] = h;
  const lonH = ((Math.atan2(h[1], h[0]) * 180) / Math.PI + 360) % 360;
  const lonA = longitude(id, when);
  let d = lonA - lonH; if (d > 180) d -= 360; if (d < -180) d += 360;
  console.log(`${id.padEnd(8)} approx ${lonA.toFixed(3).padStart(8)}°  Horizons ${lonH.toFixed(3).padStart(8)}°  diff ${d.toFixed(3)}°`);
}
const e = vec.earth, m = vec.mars;
const auH = Math.hypot(e[0] - m[0], e[1] - m[1], e[2] - m[2]);
const em = earthMars(when);
console.log(`Earth–Mars: approx ${em.au.toFixed(4)} au (${(em.km / 1e6).toFixed(2)} Mkm, ${(em.lightSeconds / 60).toFixed(2)} min light) · Horizons ${auH.toFixed(4)} au`);
console.log('Note: Horizons "399" is Earth itself; JPL Table 1 is the Earth–Moon barycentre (differs by < 0.00004 au).');
