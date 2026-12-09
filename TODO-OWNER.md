# TODO for the owner (Fable 5.2 build)

Everything below is missing or unconfirmed. Nothing on the site invents these facts; where one is missing the page says so or leaves it out.

## Facts the site needs from you
- **Company details** for Impressum and Datenschutz (legal name, address, representative, register number, VAT ID). The footer links to exzellentgruppe.de/impressum and /datenschutz, as set in `src/family/footer.json`. Please confirm these pages exist.
- **Contact address** for RRR Gruppe (email or form recipient). There is no contact link on the site yet.
- **Web3Forms access key.** No form is built in this bake-off round (Join and Kontakt come later). When the form is added, the key goes in as `PUBLIC_WEB3FORMS_KEY`; it is not in the repo.
- **People.** No team member, founder or advisor is named anywhere. Send real names, roles and photos for the Team page.
- **Mars timeline.** The Programmes page says a timeline will be published only when it can bear weight. Tell us if you want dates or phases shown, and which ones.
- **What "RRR" stands for**, if it should be explained on the site.
- **Status statements to confirm.** The home page says under "We do not claim": no mission, no launch, no partners, no funding, no patents, no results. It also lists as goals: own research in all three programmes, a site per programme, published results. Please confirm both lists are accurate for RRR Gruppe today, or correct them in `src/lib/ui.ts` (`home.status`).
- **Programme names.** The programmes are called Extraterrestrial, Mars and Energy in both languages, following the planned subdomains. Say if you want German names.
- **Programme aims.** The "what we aim to do" sentences in `src/data/programmes.json` are written from the brief's keywords (exoplanets, signals, habitable zones; transport, habitat, food, timeline; space solar, storage, nuclear options). Please read them and correct anything that is not your intention.

## Public science on the site: please keep current
All figures come from public sources linked on the pages (`src/data/sources.json`). Two will age:
- "More than 6,000 confirmed exoplanets (as of 2025)", NASA Exoplanet Archive. A live count from the archive's API is the planned next step.
- Planet positions, Earth to Mars distance, light time and irradiance are computed in the browser from JPL's approximate orbital elements (`src/data/bodies.json`). They are approximations and are labelled as such.

## Not verified in this build
- Lighthouse was not run (no local server was allowed in this session). The 3D code loads only after the page is idle and is skipped for reduced motion or missing WebGL.
- The pages were checked in headless Chrome at 375 px and 1440 px only. Real phones, Safari and Firefox are untested.
- No screen-reader test was done. Keyboard: the canvas takes arrow keys, plus, minus and 0; all three places can also be chosen with the buttons beside it.
- The source links were checked for a response on 2026-12-09. Three DOI links (Wiley, Science, Nature) block automated checks and were not opened by hand.

## Later (outside this round)
- Pages Vision, Research (Markdown posts), Team and partners, Join, Kontakt.
- Subdomains extraterrestrial., mars., energy.rrrgruppe.de are shown as "planned" and are not linked.
- Custom domain: add `public/CNAME` and remove `PAGES_BASE` in `.github/workflows/deploy.yml`.
