'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

// Android 1.1 fetches each asset serially. A <view> fragment makes each cell
// of one local, self-contained SVG usable as an independent <img> source.
// The 1.1 client downloads all covers on first sync, within a 64 MiB limit.
const side = 188;
const maxGroups = 40;
const mobile = 'site/js/mobile.js';
const source = /^site\/assets\/venues\/[A-Za-z0-9_-]+\.webp$/;

async function sheet(sharp, names, dir, quality) {
  const cells = [];
  const columns = Math.ceil(Math.sqrt(names.length));
  for (let start = 0; start < names.length; start += 8) {
    const cellsInRow = await Promise.all(names.slice(start, start + 8).map(async (name, offset) => {
      const i = start + offset;
      const x = (i % columns) * side;
      const y = Math.floor(i / columns) * side;
      const image = await sharp(path.join(dir, name))
        .resize(side, side, {fit: 'contain', background: {r: 0, g: 0, b: 0, alpha: 0}})
        .webp({quality}).toBuffer();
      return '<view id="v' + i + '" viewBox="' + x + ' ' + y + ' ' + side + ' ' + side + '"/>' +
        '<image x="' + x + '" y="' + y + '" width="' + side + '" height="' + side +
        '" xlink:href="data:image/webp;base64,' + image.toString('base64') + '"/>';
    }));
    cells.push(...cellsInRow);
  }
  return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"' +
    ' width="' + side + '" height="' + side + '" viewBox="0 0 ' + side + ' ' + side + '">' +
    cells.join('') + '</svg>');
}

async function legacyArt(files, images, dir, web) {
  const names = Object.keys(images).filter(k => source.test(k)).sort();
  if (!names.length) return;
  if (typeof files[mobile] !== 'string') throw new Error('Missing Android mobile.js');
  const sharp = require('sharp');

  // Catalogue neighbours tend to appear together. Appending new cards then
  // leaves previous full sheets byte-identical for the APK's snapshot cache.
  const ordered = new Set();
  for (const line of (files['search.tsv'] || '').split('\n')) {
    const k = 'site/assets/venues/' + line.split('\t', 1)[0] + '.webp';
    if (source.test(k) && Object.hasOwn(images, k)) ordered.add(k);
  }
  const covers = [...new Set([...ordered, ...names])];
  const count = Math.max(64, Math.ceil(covers.length / maxGroups));
  const destination = path.join(web, 'assets', 'legacy-art');
  await fs.mkdir(destination, {recursive: true});
  const sprites = {}, media = {};
  let total = 0;
  for (let start = 0; start < covers.length; start += count) {
    const group = covers.slice(start, start + count);
    // Reserve room for the rest of the artwork below the client's 64 MiB cap.
    const limit = Math.min(5_900_000, Math.floor(43_000_000 * group.length / covers.length));
    let bytes;
    for (const quality of [63, 48, 36, 27, 21, 16]) {
      bytes = await sheet(sharp, group, dir, quality);
      if (bytes.length <= limit) break;
    }
    if (bytes.length > limit) throw new Error('Android art sheet exceeds byte budget at ' + group[0]);
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    const filename = 'art-' + hash.slice(0, 24) + '.svg';
    const relative = 'assets/legacy-art/' + filename;
    await fs.writeFile(path.join(destination, filename), bytes);
    sprites['site/' + relative] = hash;
    total += bytes.length;
    group.forEach((name, i) => { media[name.slice(5)] = relative + '#v' + i; });
  }
  for (const name of names) delete images[name];
  Object.assign(images, sprites);
  files[mobile] += '\nObject.assign(window.MEDIA,' + JSON.stringify(media) + ');\n';
  console.log('Android v1 art:', covers.length, 'covers,', Object.keys(sprites).length, 'SVGs,', total, 'bytes');
}

module.exports = legacyArt;
