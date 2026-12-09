import { defineConfig } from 'astro/config';

// Until the custom domain is connected, the site is served at exzellent.github.io/<repo>.
// The deploy workflow sets PAGES_BASE; locally it is '/'. Always build links with import.meta.env.BASE_URL.
export default defineConfig({
  site: process.env.PAGES_SITE ?? 'https://exzellent.github.io',
  base: process.env.PAGES_BASE ?? '/',
  i18n: { defaultLocale: 'de', locales: ['de', 'en'], routing: { prefixDefaultLocale: false } },
});
