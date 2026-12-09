# TODO for the owner (Opus bake-off build)

Everything below is missing or needs your confirmation. Nothing here was invented on the site; where a fact was missing, the page says so plainly or leaves it out.

## Must supply
- **Web3Forms access key.** The contact form on the home page stays disabled until `web3formsAccessKey` in `src/data/site.json` holds the real key (it now reads `TODO-WEB3FORMS-ACCESS-KEY`). The form then posts to Web3Forms directly.
- **Legal details.** Impressum and Datenschutz link to exzellentgruppe.de. Representative, HRB and VAT ID are still missing there (see `src/family/footer.json`).
- **Contact email or address** for RRR Gruppe, if you want one shown next to the form.
- **Official programme names.** The site uses the subdomain names "Energy", "Mars" and "Extraterrestrial" in both languages. Confirm, or give German names.

## Please confirm (wording that reflects the brief, not a known fact)
- Home, "Was es heute gibt": *a vision for three programmes, a first outline of each programme, this website.* Change if more (or less) exists.
- Home, "Wie wir arbeiten": three principles (goal is a goal; every number has a source; real names only). They come from the brief's honesty rule. Keep, edit or drop.
- Programmes page, "Wie ein Programm reifen soll": a four-stage model (Vision, Studies, Partners, Projects) with no dates, only stage 0 marked as current. Is this how you want to describe the path?
- Programme aims ("Was wir anstreben") are written from the brief's topic lists (space solar, storage, nuclear options / transport, habitat, food, timeline / exoplanets, signals, habitable zones). Check the wording.
- Hero tagline: "Der weite Weg hinaus." / "The long way out."

## Science figures to keep fresh
- "Über 6.000 bestätigte Exoplaneten" is NASA's milestone figure from September 2025. Later: pull the live count from the NASA Exoplanet Archive (TAP API) at build time into `src/data/`, and cite it on the page.
- All other figures cite NASA NSSDC fact sheets, ESO (eso1629), NASA Science and the NASA Exoplanet Archive. Values marked "berechnet / calculated" were derived from those (inverse-square irradiance, Hohmann transfer time, light travel times).

## Technical notes
- **Font token names.** `family.css` / `rrr.css` name the fonts "Hanken Grotesk" and "Archivo", but the installed `@fontsource-variable` packages register "Hanken Grotesk Variable" and "Archivo Variable". Without a fix the site fell back to system fonts. `src/styles/site.css` overrides the two tokens locally. Better fix upstream in EXZELLENT/web-family.
- Pages not built yet (Vision, Research, Team and partners, Join, Kontakt) are not linked from the navigation, so there are no dead links.
- Subdomains (energy./mars./extraterrestrial.rrrgruppe.de) are shown as "to follow" and not linked.
- No social preview image (og:image) yet.
