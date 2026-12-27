# rrrgruppe.de: build brief

RRR Gruppe is the space-exploration company of Exzellent Gruppe. It presents a long-term vision with three programmes, each with its own subdomain later: **extraterrestrial.rrrgruppe.de** (the search for life: exoplanets, signals, habitable zones), **mars.rrrgruppe.de** (getting to Mars and living there: transport, habitat, food, timeline) and **energy.rrrgruppe.de** (power for space and Earth: space solar, storage, nuclear options).

**Honesty rule, stricter here:** RRR Gruppe is at the vision stage. The site states plainly what is a goal and what exists today. Never claim a mission, launch, partner, funding, patent or result. Use "we aim to", "our programme will" and real public science with sources.

**Temperament:** dark, cinematic, precise, like mission control. Space black #07080B, starlight #E9ECF2, one Mars orange accent #E4572E. Display Archivo Expanded (font-stretch 125%), text Hanken Grotesk, data labels DM Mono. Motion: slow camera moves, data ticking in.

**Signature moment:** a 3D solar system on the home page you can orbit; the three programmes are places in it (Mars for mars, the Sun for energy, a distant exoplanet for extraterrestrial). WebGL (e.g. three.js as an island), with a still image fallback when motion is reduced or WebGL is missing. Keep the bundle lean.

**Home page since 27 Dec 2026:** the owner asked for a scroll-driven flight. One particle cloud (`src/scripts/journey-scene.ts`) becomes Earth, the Sun with today's planet positions, Mars, open space, Proxima Centauri and an eclipse. The orbitable solar system moved to the Programmes page. Same rules: real data or marked as schematic, still image and plain text without WebGL or with reduced motion.

**Pages (full site, later):** Home · Vision · Programmes · Research (Markdown posts) · Team and partners (only real people) · Join · Kontakt.

**For the bake-off build:** Home + **Programmes** page. Live data idea for later: NASA Exoplanet Archive, NASA open APIs (cite the source on the page).

## Bake-off rules (both models build from this same brief)
- Two sessions build this site at the same time: Fable 5.2 on branch `design/fable`, Opus 5.5 on `design/opus`. Work only on your own branch, never on main. The owner compares the two home pages and picks one; the winner then finishes the whole site.
- Deliver for the comparison: the **home page** and **one inner page** (named below), each in German (`/`) and English (`/en/`), fully designed, responsive (375 px to 1440 px), with the signature moment working.
- Shared base: `src/family/` (tokens, footer) comes from EXZELLENT/web-family. Use its tokens; do not fork the grid, spacing or footer. Brand colours and the display face are already set in the brand CSS.
- Hosting is GitHub Pages (static). Dynamic = data files in `src/data/*.json`, client-side islands, public APIs, forms via Web3Forms (key comes later: leave a clearly marked placeholder). Links must use `import.meta.env.BASE_URL`.
- Never invent facts: no made-up numbers, partners, customers, missions, testimonials, team members or legal details. Where content is missing, write honest placeholder copy and list it in `TODO-OWNER.md`.
- Original work only: no templates, no stock "team laughing" photos. No pill labels over headings, no rows of identical cards, no marquees, no gradient blobs. Self-hosted fonts only.
- Accessibility WCAG 2.2 AA; everything animated stops under prefers-reduced-motion; Lighthouse performance 90+ on mobile.
- When done: commit and push your branch, open a draft PR into main titled "Bake-off: <model> design", and put screenshots of both pages (mobile + desktop) and how to preview (`npm install && npm run dev`) in the PR description.
- Full spec: https://claude.ai/artifact/1rQBk8wyij4QMfCviStxtp
