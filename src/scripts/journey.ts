// Home page: live numbers, words that light up, and the link between scrolling and the 3D flight (journey-scene.ts).
import { earthMars, lightTime } from '../lib/ephemeris';
import { ahead, nextApproach } from '../lib/mars-dates';
import type { JourneyState } from './journey-scene';

const root = document.querySelector<HTMLElement>('[data-journey]');
const sky = document.querySelector<HTMLElement>('[data-sky]');
if (root && sky) init(root, sky);

function init(root: HTMLElement, sky: HTMLElement) {
  const de = root.dataset.lang !== 'en', locale = de ? 'de-DE' : 'en-GB';
  const nf = (n: number, d: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const live = (k: string, v: string) => root.querySelectorAll<HTMLElement>(`[data-live="${k}"]`).forEach((el) => { el.textContent = v; });

  // ---- Numbers for today (the page is built with the build day's values)
  const now = new Date();
  const tick = () => { const em = earthMars(new Date()); live('mkm', nf(em.km / 1e6, 1)); live('light', lightTime(em.lightSeconds)); };
  tick(); setInterval(tick, 60000);
  const items = [...root.querySelectorAll<HTMLElement>('[data-col] li')];
  const short = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' });
  ahead(now, items.length).forEach((r, i) => {
    const t = items[i].querySelector('time')!;
    t.dateTime = r.date.toISOString().slice(0, 10); t.textContent = short.format(r.date);
    items[i].querySelector('b')!.textContent = nf(r.km / 1e6, 1);
  });
  const near = nextApproach(now);
  live('near', `${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(near.date)} · ${nf(near.km / 1e6, 1)} ${de ? 'Mio. km' : 'million km'}`);

  // ---- The flight
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = sky.querySelector<HTMLCanvasElement>('[data-canvas]')!;
  const layer = sky.querySelector<HTMLElement>('[data-labels]')!;
  const acts = [...root.querySelectorAll<HTMLElement>('[data-act]')].map((el) => ({
    el, id: el.dataset.act!, pin: el.querySelector<HTMLElement>('.pin'), top: 0, h: 0,
    lit: [...el.querySelectorAll<HTMLElement>('[data-lit]')].map((l) => ({ words: [...l.querySelectorAll<HTMLElement>('.w')], from: Number(l.dataset.from), to: Number(l.dataset.to), at: -1 })),
  }));
  const STAGE: Record<string, number> = { hero: 0, statement: 0, energy: 1, mars: 2, ledger: 3, crossing: 3, proxima: 4, finale: 5 };
  const cols = [...root.querySelectorAll<HTMLElement>('[data-col]')];
  const count = root.querySelector<HTMLElement>('[data-count]')!;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const state: JourneyState = { stage: 0, statement: 0, energy: 0, mars: 0, crossing: 0, proxima: 0, finale: 0 };
  let scene: { set(s: JourneyState): void; dispose(): void } | null = null;
  let on = false, vh = 1, queued = false;

  function measure() {
    vh = innerHeight;
    for (const a of acts) { const r = a.el.getBoundingClientRect(); a.top = r.top + scrollY; a.h = r.height; }
    update();
  }
  function update() {
    queued = false;
    if (!on) return;
    const y = scrollY;
    let stage = 0;
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i], p = a.h - vh > vh * 0.2 ? clamp((y - a.top) / (a.h - vh)) : clamp((y - a.top + vh * 0.7) / (vh * 0.7)), next = acts[i + 1];
      if (a.id in state) (state as unknown as Record<string, number>)[a.id] = p;
      // The cloud changes shape while one section leaves and the next one arrives
      if (next) { const end = next.top; stage += (STAGE[next.id] - STAGE[a.id]) * clamp((y - (end - vh * 1.05)) / (vh * 1.05)); }
      const visible = y > a.top - vh && y < a.top + a.h;
      if (a.pin) a.pin.style.setProperty('--out', String(clamp((y - (a.top + a.h - vh)) / (vh * 0.45))));
      if (!visible) continue;
      for (const l of a.lit) {
        const f = ((p - l.from) / (l.to - l.from)) * (l.words.length + 3);
        if (Math.abs(f - l.at) < 0.05) continue;
        l.at = f;
        l.words.forEach((w, k) => w.style.setProperty('--on', clamp((f - k) / 3).toFixed(3)));
      }
      if (a.id === 'mars') tables(p);
      if (a.id === 'crossing') count.textContent = nf(4.24 * clamp(p * 1.15), 2);
    }
    state.stage = stage;
    scene?.set(state);
  }
  // The two columns of dates run past the planet in opposite directions, on an arc
  function tables(p: number) {
    const bend = innerWidth < 861 ? 0.05 : 0.16;
    cols.forEach((col, c) => {
      const li = [...col.children] as HTMLElement[], H = col.clientHeight, gap = Math.max(34, H / 11);
      const mid = 1.5 + (c ? 1 - p : p) * (li.length - 4); // which row is level with the planet
      li.forEach((el, i) => {
        const y = H / 2 + (i - mid) * gap;
        const d = (y - H / 2) / (H / 2), o = clamp(1.05 - Math.abs(d) ** 1.6);
        el.style.transform = `translate(${((c ? -1 : 1) * d * d * bend * col.clientWidth).toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.style.opacity = o.toFixed(3);
      });
    });
  }
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };

  // The 3D view waits until the page itself is ready
  const calm = () => new Promise<void>((go) => {
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(() => go(), { timeout: 1200 }) : setTimeout(go, 200));
    if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
  });
  async function start() {
    if (on || reduce.matches || !('WebGL2RenderingContext' in window)) return;
    on = true;
    document.documentElement.classList.add('flight');
    measure();
    try {
      await calm();
      const { createJourney } = await import('./journey-scene');
      if (!on) return;
      const made = await createJourney(canvas, layer, JSON.parse(sky.dataset.names || '{}'));
      if (!on) return made.dispose();
      scene = made;
      canvas.addEventListener('webglcontextlost', stop, { once: true });
      measure();
      requestAnimationFrame(() => document.documentElement.classList.add('flight-on'));
    } catch (err) { console.warn('3D view unavailable', err); stop(); }
  }
  function stop() {
    on = false; scene?.dispose(); scene = null;
    document.documentElement.classList.remove('flight', 'flight-on');
    root.querySelectorAll<HTMLElement>('.w').forEach((w) => w.style.removeProperty('--on'));
    cols.forEach((c) => [...c.children].forEach((el) => (el as HTMLElement).removeAttribute('style')));
    count.textContent = nf(4.24, 2);
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  document.fonts?.ready.then(measure);
  reduce.addEventListener('change', () => (reduce.matches ? stop() : start()));
  start();
}
