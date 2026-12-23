// Builds corpus/svg (everyday files) and corpus/large from the downloaded sources.
// The sample is fixed: files are ordered by the hash of source and path, then the first N are kept.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const here = path.dirname(new URL(import.meta.url).pathname),
  raw = path.join(here, 'raw');
const npm = (p) => path.join(raw, 'npm/node_modules', p),
  suite = (p) => path.join(raw, 'suite', p);
const sources = [
  ['w3c', suite('W3C_SVG_11_TestSuite'), 1e9],
  ['oxygen', suite('oxygen-icons-5.116.0'), 200],
  ['charm', suite('charm-icons-0.18.0'), 40],
  ['flag', npm('flag-icons'), 60],
  ['simple', npm('simple-icons'), 40],
  ['bootstrap', npm('bootstrap-icons'), 40],
  ['openmoji', npm('openmoji'), 60, /\/color\//],
  ['devicon', npm('devicon'), 80],
  ['twemoji', npm('@twemoji/svg'), 40],
  ['weather', npm('weather-icons-svg'), 20],
  ['payment', npm('payment-icons'), 40],
  ['tabler', npm('@tabler/icons'), 20],
  ['adwaita', '/usr/share/icons/Adwaita', 40],
  ['gnomehelp', '/usr/share/help', 60],
  ['wikimedia', path.join(raw, 'wm'), 1e9],
];
const walk = (d) =>
  fs.existsSync(d)
    ? fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) =>
          e.isDirectory()
            ? walk(path.join(d, e.name))
            : e.isFile() && e.name.endsWith('.svg')
              ? [path.join(d, e.name)]
              : [],
        )
    : [];
const out = path.join(here, 'svg'),
  large = path.join(here, 'large');
for (const d of [out, large]) {
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(d);
}
const seen = new Set(),
  manifest = [];
for (const [tag, dir, n, only] of sources) {
  let k = 0;
  const files = walk(dir)
    .filter((f) => !only || only.test(f))
    .map((f) => [
      createHash('sha256')
        .update(tag + '/' + path.relative(dir, f))
        .digest('hex'),
      f,
    ])
    .sort();
  for (const [, f] of files) {
    if (k >= n) break;
    const b = fs.readFileSync(f),
      h = createHash('sha256').update(b).digest('hex');
    if (seen.has(h) || b.length === 0) continue;
    seen.add(h);
    k++;
    const base = path
      .basename(f, '.svg')
      .replace(/[^\w.-]/g, '_')
      .slice(0, 60);
    const name = `${tag}-${base}-${h.slice(0, 6)}.svg`;
    fs.writeFileSync(path.join(out, name), b);
    manifest.push([name, b.length, h, f.startsWith(raw) ? path.relative(raw, f) : f].join('\t'));
  }
  console.log(tag, k);
}
for (const f of [
  'Italy_-_Regions_and_provinces.svg',
  'Germany___districts__municipalities__location_map_current.svg',
  'Aegean_sea_Anatolia_and_Armenian_highlands_regions_large_topographic_basemap.svg',
])
  fs.copyFileSync(suite('wikimedia-commons/' + f), path.join(large, f));
fs.writeFileSync(path.join(here, 'manifest.tsv'), manifest.join('\n') + '\n');
console.log('total', manifest.length);
