// Print the three deck labels from vector type and pips, with a separate wide layout.
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { boxCover, wideCover } from '../lib/games/box-covers.ts';
const path = 'lib/artwork-previews.json';
const previews = JSON.parse(await readFile(path, 'utf8'));
/** @type {[string, string, string, string, string[]][]} */
const labels = [
  ['durak', 'Durak', '#4b1023', '#c33738', ['6♠', 'K♠', 'A♥']],
  ['rummy500', '500 Rummy', '#093831', '#198866', ['7♦', '8♦', '9♦']],
  ['yaniv', 'Yaniv', '#112449', '#416ad5', ['A♣', '2♥', '3♠']],
];
for (const [id, title, ink, bright, faces] of labels) {
  for (const wide of [false, true]) {
    const w = wide ? 1536 : 1024,
      h = wide ? 512 : 1024;
    const cover = wide ? wideCover(id) : boxCover(id);
    const gold = '#f5cb77',
      paper = '#fff2cf';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
 <defs><radialGradient id="wash"><stop stop-color="${bright}"/><stop offset="1" stop-color="${ink}"/></radialGradient></defs>
 <rect width="100%" height="100%" fill="url(#wash)"/>
 <g transform="translate(${w / 2} ${h / 2})">${Array.from({ length: 72 }, (_, i) => `<path transform="rotate(${i * 5})" d="M0 0L-18 960H18Z" fill="${gold}" opacity=".085"/>`).join('')}</g>
 ${[20, 34, 48].map((n) => `<rect x="${n}" y="${n}" width="${w - 2 * n}" height="${h - 2 * n}" fill="none" stroke="${gold}" stroke-width="${n === 34 ? 7 : 2}" rx="28"/>`).join('')}
 <g text-anchor="middle" font-family="Georgia,serif" font-weight="bold">
 <g transform="translate(${wide ? 340 : 512} ${wide ? 403 : 622}) scale(${wide ? 0.57 : 1})">
 ${faces
   .map(
     (
       [rank, suit],
       i,
     ) => `<g transform="rotate(${(i - 1) * 25}) translate(0 ${i === 1 ? -55 : 0})" fill="${'♥♦'.includes(suit) ? '#c52e36' : '#132339'}">
 <rect x="-150" y="-444" width="316" height="460" rx="26" fill="#100718" opacity=".36"/>
 <rect x="-158" y="-460" width="316" height="460" rx="26" fill="${paper}" stroke="${ink}" stroke-width="5"/>
 <text x="-109" y="-382" font-size="75">${rank}</text>
 <text x="-109" y="-315" font-size="73">${suit}</text>
 <text y="-116" font-size="260">${suit}</text></g>`,
   )
   .join('')}</g>
 <g transform="translate(${wide ? 1040 : 512} ${wide ? 315 : 861})" font-size="${id === 'rummy500' ? 138 : 244}" letter-spacing="-6">
 <text y="12" stroke="${ink}" stroke-width="22" stroke-linejoin="round" fill="${ink}">${title}</text><text y="7" fill="${gold}">${title}</text><text fill="${paper}">${title}</text>
 <path d="M-284 54H-28M28 54H284" stroke="${gold}" stroke-width="5"/><path d="M0 35L19 54L0 73L-19 54Z" fill="${gold}"/>
 </g></g></svg>`;
    const source = () => sharp(Buffer.from(svg));
    const sizes = wide ? [768, w] : [320, 640, w];
    const src = [];
    for (const size of sizes) {
      const url =
        size === w ? cover : cover.replace('.webp', '-' + size + '.webp');
      await source()
        .resize(size)
        .webp({ quality: 90 })
        .toFile('public' + url);
      src.push(url + ' ' + size + 'w');
    }
    if (!wide)
      await source()
        .extract({ left: 0, top: 0, width: 64, height: 1024 })
        .webp()
        .toFile('public' + cover.replace('.webp', '-spine.webp'));
    previews[cover] = {
      preview:
        'data:image/webp;base64,' +
        (
          await source()
            .resize(wide ? 36 : 24)
            .webp()
            .toBuffer()
        ).toString('base64'),
      srcSet: src.join(', '),
    };
  }
}
await writeFile(path, JSON.stringify(previews, null, 2) + '\n');
