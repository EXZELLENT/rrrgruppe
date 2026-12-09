export type Lang = 'de' | 'en';

const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + '/';

/** Build an internal link that respects the GitHub Pages base path. */
export const href = (path = '') => base + path.replace(/^\//, '');

export const routes = {
  home: { de: href(''), en: href('en/') },
  programmes: { de: href('programme/'), en: href('en/programmes/') },
} as const;

export type RouteKey = keyof typeof routes;

export const ui = {
  de: {
    skip: 'Zum Inhalt springen',
    nav: 'Hauptnavigation',
    home: 'Start',
    programmes: 'Programme',
    status: 'Status',
    statusValue: 'Visionsphase',
    switchLabel: 'English version',
    switchShort: 'EN',
    utc: 'UTC',
  },
  en: {
    skip: 'Skip to content',
    nav: 'Main navigation',
    home: 'Home',
    programmes: 'Programmes',
    status: 'Status',
    statusValue: 'Vision stage',
    switchLabel: 'Deutsche Version',
    switchShort: 'DE',
    utc: 'UTC',
  },
} as const;

/** Format a number the way each language writes it. */
export const fmt = (lang: Lang, n: number, digits = 0) =>
  new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
