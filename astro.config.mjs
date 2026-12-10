// @ts-check
import { defineConfig } from 'astro/config';
import trustKit from './src/integrations/trust-kit.mjs';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://lonkalkylator.se',
  /*
   * Pages consolidees le 2026-09-22 : vingt-deux communes dont le texte ne
   * differait que par un nom et un taux, 555 paires relevees trop proches.
   * Leur taux et leur net figurent dans le tableau de /kommun/, qui permet
   * en plus de les comparer entre elles.
   */
  redirects: {
    '/guides/skattesatser-2025/': '/guides/skattesatser-2026/',
    '/nyheter/skattesatser-2025-uppdatering/': '/nyheter/skattesatser-2026-uppdatering/',
    '/kommun/boras/': '/kommun/',
    '/kommun/eskilstuna/': '/kommun/',
    '/kommun/falun/': '/kommun/',
    '/kommun/gavle/': '/kommun/',
    '/kommun/halmstad/': '/kommun/',
    '/kommun/huddinge/': '/kommun/',
    '/kommun/jonkoping/': '/kommun/',
    '/kommun/kalmar/': '/kommun/',
    '/kommun/karlstad/': '/kommun/',
    '/kommun/kristianstad/': '/kommun/',
    '/kommun/lulea/': '/kommun/',
    '/kommun/lund/': '/kommun/',
    '/kommun/nacka/': '/kommun/',
    '/kommun/norrkoping/': '/kommun/',
    '/kommun/ostersund/': '/kommun/',
    '/kommun/sodertalje/': '/kommun/',
    '/kommun/solna/': '/kommun/',
    '/kommun/sundsvall/': '/kommun/',
    '/kommun/taby/': '/kommun/',
    '/kommun/trollhattan/': '/kommun/',
    '/kommun/umea/': '/kommun/',
    '/kommun/vaxjo/': '/kommun/',
  },

  trailingSlash: 'always',
  i18n: {
    defaultLocale: 'sv',
    locales: ['sv', 'en'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    trustKit({ lang: 'sv', siteUrl: 'https://lonkalkylator.se', siteName: 'Lönkalkylator', founded: '2026-06-27', about: '/om-oss/', method: '/metod/',
      // Pages anglaises : date et mentions en anglais (2026-10-12).
      i18n: [{ prefix: '/en/', lang: 'en', about: '/om-oss/', method: '/metod/' }] }), react(),
    // /embed/ : page d'iframe en noindex, hors sitemap
    sitemap({ filter: (page) => !new URL(page).pathname.startsWith('/embed/'),
      // lastmod = dateModified posé par trust-kit (date git de CETTE page), lu dans le HTML construit :
      // trust-kit passe avant sitemap (ordre des intégrations). Pas de date trouvée → pas de lastmod (IV.8.2).
      serialize(item) {
        try {
          const html = readFileSync(`dist${new URL(item.url).pathname}index.html`, 'utf8');
          const m = html.match(/data-trust-kit>[^<]*"dateModified":"(\d{4}-\d\d-\d\d)"/);
          if (m) item.lastmod = m[1];
        } catch {}
        return item;
      } })],
  vite: {
    plugins: [tailwindcss()],
  },
});
