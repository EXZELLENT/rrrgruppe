import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Until the custom domain is connected, the site is served at exzellent.github.io/<repo>.
// The deploy workflow sets PAGES_BASE; locally it is '/'. Always build links with import.meta.env.BASE_URL.
export default defineConfig({
  site: process.env.PAGES_SITE ?? 'https://exzellent.github.io',
  base: process.env.PAGES_BASE ?? '/',
  trailingSlash: 'always',
  i18n: { defaultLocale: 'de', locales: ['de', 'en'], routing: { prefixDefaultLocale: false } },
  integrations: [
    // Sitemap URLs include the base path. German and English versions are linked as alternates.
    sitemap({ i18n: { defaultLocale: 'de', locales: { de: 'de-DE', en: 'en-GB' } }, filter: (page) => !page.endsWith('/404/') }),
  ],
});
