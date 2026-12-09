# TODO for the owner (rrrgruppe.de, full site)

Everything below is missing or needs your confirmation. Nothing here was invented on the site; where a fact was missing, the page says so plainly or leaves it out.

## Must supply
- **Web3Forms access key.** Three forms (home, Kontakt, Mitmachen) stay disabled until `web3formsAccessKey` in `src/data/site.json` holds the real key (it now reads `TODO-WEB3FORMS-ACCESS-KEY`). The forms then post to Web3Forms directly.
- **Datenschutz must cover Web3Forms.** The forms say messages are sent through Web3Forms and link to exzellentgruppe.de/datenschutz. That privacy notice must name Web3Forms as a processor before the key goes live.
- **Legal details.** Impressum and Datenschutz link to exzellentgruppe.de. Representative, HRB and VAT ID are still missing there (see `src/family/footer.json`).
- **Contact email or address** for RRR Gruppe, if you want one shown next to the form on /kontakt/.
- **Official programme names.** The site uses "Energy", "Mars" and "Extraterrestrial" in both languages. Confirm, or give German names.
- **Custom domain.** When rrrgruppe.de points to GitHub Pages: add `public/CNAME`, set `PAGES_SITE=https://rrrgruppe.de` and remove `PAGES_BASE` in `.github/workflows/deploy.yml`. Sitemap, robots.txt, canonical and Open Graph URLs follow automatically. HTTPS: enable "Enforce HTTPS" in the Pages settings.

## Fill in when it is real (data files, empty on purpose)
- `src/data/team.json`: people who have joined **and agreed** to be named. Empty = the Team page says no one is listed yet.
- `src/data/partners.json`: partners with a real, agreed collaboration. Empty = "there are no partners yet".
- `src/data/openings.json`: open student projects, theses, internships. Empty = "nothing is open right now".

## Please confirm (wording that reflects the brief, not a known fact)
- **Vision page:** "why" text, five principles (goal is a goal; every number has a source; real names only; no dates without a reason; explain in the open), and the four-stage road (Vision, Studies, Partners, Projects) with "what it means" and "before moving on" for each stage. Only stage 0 is marked as current.
- **Join page:** what we "aim to offer" (student projects, theses supervised at the student's university, internships only once there is real supervision). Goals, not promises. Edit or drop.
- **Home, "Was es heute gibt":** now lists *a vision, a first outline of each programme, explainers on public research, this website*.
- **Programmes page:** maturity model and programme aims as before.
- Hero tagline: "Der weite Weg hinaus." / "The long way out."
- Subdomains energy./mars./extraterrestrial.rrrgruppe.de are shown as "geplant / planned" and not linked.

## Research posts (src/content/research/)
- Two explainers in DE and EN: "Warum Mars? Die Zahlen hinter dem Startfenster" and "Wie man Leben auf Exoplaneten suchen würde". Every figure links to a source opened on 9 Dec 2026 or is marked "berechnet / calculated".
- Time-sensitive figures to refresh: confirmed exoplanets **6,476** (NASA Exoplanet Archive, data as of 3 Dec 2026), the Earth–Mars distance example for 9 Dec 2026 (165.7 million km), and the Habitable Worlds Observatory status (a mission concept, no launch date on NASA's page).
- New posts: add a Markdown file per language with the same `key`; the schema requires at least one source.

## Science figures to keep fresh
- Home readout "Über 6.000 bestätigte Exoplaneten" (NASA milestone, Sept 2025) could be updated to the archive's current count, or pulled at build time from the NASA Exoplanet Archive TAP API.
- **Planet positions are live.** The orrery and the still image place planets at today's true heliocentric longitude from JPL's approximate Keplerian elements (Table 1, valid 1800–2050), and show today's Earth–Mars distance and light time. Distances are compressed and labelled. Check against JPL Horizons any time with `npm run check:ephemeris` (needs network). On 9 Dec 2026 the largest difference was 0.07° (Saturn). **Before 2050**, switch to JPL Table 2a/2b elements.
- Corrected in this round: Mars mean surface gravity is 3.73 m/s² and mean distance from the Sun 228.0 million km, as on the cited NSSDC fact sheet.

## Technical notes
- Font workaround removed: `src/family/` on main now names the variable fonts, so the local override in `src/styles/site.css` was redundant.
- Search engines: `@astrojs/sitemap` (respects `PAGES_BASE`), `robots.txt` generated with the sitemap URL, canonical, hreflang, Open Graph and Twitter meta on every page. Social image: `public/og-orrery.png` (a still of the orrery with the German labels; replace if you want one per language).
- Proxima Centauri's direction in the orrery is schematic, not its real direction in the sky.
