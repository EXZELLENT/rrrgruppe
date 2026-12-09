// Layout for the still solar system (SVG): today's true planet angles (JPL elements), compressed distances,
// and label positions that never overlap a body, the Sun or another label. Runs at build time and in the browser.
import { longitudes, PLANETS, type PlanetId } from './ephemeris';

export const W = 1600, H = 900, CX = 900, CY = 520, K = 13, TILT = 0.34;
export const RADII: Record<PlanetId, number> = { mercury: 6, venus: 9, earth: 12.5, mars: 16.5, jupiter: 30, saturn: 38, uranus: 45, neptune: 51 };
export const SIZES: Record<PlanetId, number> = { mercury: 4, venus: 7, earth: 7.5, mars: 6.5, jupiter: 17, saturn: 14, uranus: 9, neptune: 9 };
export const PROX = { x: 1390, y: 130 };
const CHAR_W = 11.8, TEXT_H = 20, PAD = 10; // DM Mono 17px with 1.5 letter-spacing, measured approximately

type Rect = { x: number; y: number; w: number; h: number };
type Circle = { x: number; y: number; r: number };
const hitsRect = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const hitsCircle = (a: Rect, c: Circle) => {
  const nx = Math.max(a.x, Math.min(c.x, a.x + a.w)), ny = Math.max(a.y, Math.min(c.y, a.y + a.h));
  return (nx - c.x) ** 2 + (ny - c.y) ** 2 < c.r * c.r;
};

/** Screen position of each planet for a date. North up, counter-clockwise, seen slightly from above. */
export function planetPoints(date: Date) {
  const lon = longitudes(date);
  return Object.fromEntries(PLANETS.map((id) => {
    const a = (lon[id] * Math.PI) / 180;
    return [id, { x: CX + RADII[id] * K * Math.cos(a), y: CY - RADII[id] * K * TILT * Math.sin(a) }];
  })) as Record<PlanetId, { x: number; y: number }>;
}

export interface Label { text: string; x: number; y: number; anchor: 'start' | 'end'; lx1: number; ly1: number; lx2: number; ly2: number; rect: Rect }

/** Labels for the Sun, Mars and Earth placed around their bodies, plus the fixed Proxima label and the distance note. */
export function layout(date: Date, text: { sun: string; mars: string; earth: string; prox: string; dist: string }) {
  const pts = planetPoints(date);
  const rectFor = (t: string, x: number, baseline: number, anchor: 'start' | 'end'): Rect => {
    const w = t.length * CHAR_W;
    return { x: (anchor === 'start' ? x : x - w) - PAD, y: baseline - TEXT_H + 4 - PAD / 2, w: w + 2 * PAD, h: TEXT_H + PAD };
  };
  const obstacles: Circle[] = [{ x: CX, y: CY, r: 40 }, ...PLANETS.map((id) => ({ ...pts[id], r: SIZES[id] * (id === 'saturn' ? 2.4 : 1) + 4 }))];
  const prox: Label = { text: text.prox, x: PROX.x - 72, y: PROX.y + 62, anchor: 'end', lx1: PROX.x - 30, ly1: PROX.y + 10, lx2: PROX.x - 66, ly2: PROX.y + 46, rect: rectFor(text.prox, PROX.x - 72, PROX.y + 62, 'end') };
  const placed: Rect[] = [prox.rect];
  const leaderDots: Circle[] = [];
  const addLeader = (l: { lx1: number; ly1: number; lx2: number; ly2: number }) => {
    for (let i = 0; i <= 8; i++) leaderDots.push({ x: l.lx1 + ((l.lx2 - l.lx1) * i) / 8, y: l.ly1 + ((l.ly2 - l.ly1) * i) / 8, r: 4 });
  };
  addLeader(prox);
  const inBounds = (r: Rect) => r.x >= 8 && r.x + r.w <= W - 8 && r.y >= 8 && r.y + r.h <= H - 8;
  const clear = (r: Rect) => inBounds(r) && !placed.some((q) => hitsRect(r, q)) && !obstacles.some((o) => hitsCircle(r, o)) && !leaderDots.some((o) => hitsCircle(r, o));

  const dirs = [-45, 45, -135, 135, 0, 180, -90, 90].map((d) => (d * Math.PI) / 180);
  const out = {} as Record<'sun' | 'mars' | 'earth', Label>;
  for (const id of ['sun', 'mars', 'earth'] as const) {
    const p = id === 'sun' ? { x: CX, y: CY } : pts[id];
    const r = id === 'sun' ? 30 : SIZES[id], t = text[id];
    let best: Label | null = null;
    search: for (const gap of id === 'sun' ? [50, 80, 120] : [14, 40, 70]) for (const d of dirs) {
      const ux = Math.cos(d), uy = Math.sin(d);
      const px = p.x + ux * (r + gap), py = p.y + uy * (r + gap);
      const anchor = ux < -0.2 ? 'end' : 'start';
      const baseline = uy > 0.2 ? py + TEXT_H - 4 : uy < -0.2 ? py : py + TEXT_H / 2 - 4;
      const x = anchor === 'end' ? px - 4 : px + 4;
      const rect = rectFor(t, x, baseline, anchor);
      const cand = { text: t, x, y: baseline, anchor, lx1: p.x + ux * (r + 2), ly1: p.y + uy * (r + 2), lx2: px, ly2: py, rect } as Label;
      if (!clear(rect)) continue;
      // the leader itself must not cross a label already placed
      let crosses = false;
      for (let i = 1; i < 8 && !crosses; i++) {
        const q = { x: cand.lx1 + ((px - cand.lx1) * i) / 8, y: cand.ly1 + ((py - cand.ly1) * i) / 8, r: 1 };
        crosses = placed.some((pr) => hitsCircle(pr, q)) || leaderDots.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 3);
      }
      if (crosses) continue;
      best = cand;
      break search;
    }
    if (!best) {
      const rect = rectFor(t, p.x + r + 14, p.y + 6, 'start');
      best = { text: t, x: p.x + r + 14, y: p.y + 6, anchor: 'start', lx1: p.x + r + 2, ly1: p.y, lx2: p.x + r + 12, ly2: p.y, rect };
    }
    placed.push(best.rect);
    addLeader(best);
    out[id] = best;
  }
  // Distance note: somewhere along the dashed Sun–Proxima line, clear of planets and labels
  let dist = { x: CX + (PROX.x - CX) * 0.5 + 16, y: CY + (PROX.y - CY) * 0.5 + 22 };
  for (const f of [0.5, 0.6, 0.4, 0.7, 0.35, 0.75, 0.3]) {
    for (const [dx, dy] of [[16, 22], [-16 - text.dist.length * CHAR_W, -8]]) {
      const c = { x: CX + (PROX.x - CX) * f + dx, y: CY + (PROX.y - CY) * f + dy };
      if (clear(rectFor(text.dist, c.x, c.y, 'start'))) { dist = c; break; }
    }
    if (dist.x !== CX + (PROX.x - CX) * 0.5 + 16 || clear(rectFor(text.dist, dist.x, dist.y, 'start'))) break;
  }
  placed.push(rectFor(text.dist, dist.x, dist.y, 'start'));
  return { pts, prox, sun: out.sun, mars: out.mars, earth: out.earth, dist, rects: placed };
}
