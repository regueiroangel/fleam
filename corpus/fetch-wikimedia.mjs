// node fetch-wikimedia.mjs folder
// Downloads a varied sample of Wikimedia Commons SVGs (<= 1.5 MB each).
import fs from 'node:fs';
const out = process.argv[2];
const cats = [
  'SVG_maps_of_France',
  'SVG_diagrams',
  'SVG_flags',
  'SVG_coats_of_arms_of_Germany',
  'SVG_chemical_structures',
  'SVG_physics_diagrams',
  'SVG_logos',
  'SVG_road_signs',
  'SVG_charts',
  'SVG_musical_instruments',
  'SVG_anatomy',
  'SVG_mathematics',
  'SVG_circuit_diagrams',
  'Animated_SVG_files',
  'SVG_maps_of_Spain',
  'SVG_chess',
  'SVG_biology_diagrams',
  'SVG_electrical_diagrams',
  'SVG_astronomy',
  'SVG_locator_maps',
  'Inkscape-SVG',
  'Adobe_Illustrator-SVG',
  'Created_with_Gnuplot',
  'Created_with_Matplotlib',
  'SVG_geometry',
  'SVG_symbols',
  'SVG_cartoons',
  'SVG_vehicles',
  'SVG_buildings',
  'SVG_animals',
];
const ua = { 'User-Agent': 'svg-corpus-fetcher/1.0' };
let total = 0;
for (const c of cats) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers&gcmtitle=Category:${c}&gcmtype=file&gcmlimit=60&prop=imageinfo&iiprop=url|size|mime`;
  let j;
  try {
    j = await (await fetch(u, { headers: ua })).json();
  } catch (e) {
    console.log(c, 'ERR', e.message);
    continue;
  }
  const p = Object.values(j.query?.pages ?? {})
    .map((x) => x.imageinfo?.[0])
    .filter((i) => i && i.mime === 'image/svg+xml' && i.size < 1.5e6)
    .slice(0, 9);
  let n = 0;
  for (const i of p) {
    const f = `${out}/${decodeURIComponent(i.url.split('/').pop()).replace(/[^\w.-]/g, '_')}`;
    if (fs.existsSync(f)) continue;
    const r = await fetch(i.url, { headers: ua });
    if (!r.ok) {
      const w = Number(r.headers.get('retry-after')) || 15;
      await new Promise((r) => setTimeout(r, Math.min(w, 60) * 1000));
      continue;
    }
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    n++;
    total++;
    await new Promise((r) => setTimeout(r, 2500));
  }
  console.log(c, p.length, n);
}
console.log('total', total);
