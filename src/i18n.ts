export type Lang = 'de' | 'en';

const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + '/';

/** Build an internal link that respects the GitHub Pages base path. */
export const href = (path = '') => base + path.replace(/^\//, '');

export const routes = {
  home: { de: href(''), en: href('en/') },
  vision: { de: href('vision/'), en: href('en/vision/') },
  programmes: { de: href('programme/'), en: href('en/programmes/') },
  research: { de: href('forschung/'), en: href('en/research/') },
  team: { de: href('team/'), en: href('en/team/') },
  join: { de: href('mitmachen/'), en: href('en/join/') },
  contact: { de: href('kontakt/'), en: href('en/contact/') },
} as const;

/** Order of the main navigation */
export const navKeys = ['vision', 'programmes', 'research', 'team', 'join', 'contact'] as const;

/** Link to a research post */
export const postHref = (lang: Lang, slug: string) => href(lang === 'de' ? `forschung/${slug}/` : `en/research/${slug}/`);

export type RouteKey = keyof typeof routes;

export const ui = {
  de: {
    skip: 'Zum Inhalt springen',
    nav: 'Hauptnavigation',
    home: 'Start',
    vision: 'Vision',
    programmes: 'Programme',
    research: 'Forschung',
    team: 'Team & Partner',
    join: 'Mitmachen',
    contact: 'Kontakt',
    menu: 'Menü',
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
    vision: 'Vision',
    programmes: 'Programmes',
    research: 'Research',
    team: 'Team & partners',
    join: 'Join',
    contact: 'Contact',
    menu: 'Menu',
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
