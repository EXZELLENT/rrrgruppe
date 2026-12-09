// Copies the shared family files from EXZELLENT/web-family (main) into src/family/.
import { writeFile } from 'node:fs/promises';
const brand = process.argv[2];
const raw = 'https://raw.githubusercontent.com/EXZELLENT/web-family/main/';
for (const [src, dst] of [['tokens/family.css', 'family.css'], [`tokens/${brand}.css`, `${brand}.css`], ['content/footer.json', 'footer.json']]) {
  const res = await fetch(raw + src);
  if (!res.ok) throw new Error(`${src}: ${res.status}`);
  await writeFile(new URL(`../src/family/${dst}`, import.meta.url), await res.text());
  console.log('synced', dst);
}
