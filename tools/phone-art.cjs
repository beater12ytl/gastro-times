'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

// Installed WebViews accept at most 10,000 image records. Pack a small part
// of the catalogue into SVG views without re-encoding the original WebPs.
// Both phones and the web keep the same 424px images. The Android 1.1 art
// bundle is built independently and keeps its lower transfer budget.
module.exports = async function phoneArt(files, images, dir, web) {
  const all = Object.keys(images);
  if (all.length <= 10000) return;
  const groupSize = 16, side = 424;
  const count = Math.ceil((all.length - 9950) / (groupSize - 1));
  const names = all.filter(k => /^site\/assets\/venues\/[a-zA-Z0-9_-]+\.webp$/.test(k)).sort();
  assert(names.length >= count * groupSize);
  const folder = 'assets/phone-art', dest = path.join(web, folder);
  await fs.mkdir(dest, {recursive:true});
  const media = {};
  for (let group = 0; group < count; group++) {
    const members = names.slice(group * groupSize, (group + 1) * groupSize);
    const parts = await Promise.all(members.map(async (key, i) => {
      const bytes = await fs.readFile(path.join(dir, key));
      const x = (i % 4) * side, y = Math.floor(i / 4) * side;
      return `<view id="v${i}" viewBox="${x} ${y} ${side} ${side}"/>` +
        `<image x="${x}" y="${y}" width="${side}" height="${side}" xlink:href="data:image/webp;base64,${bytes.toString('base64')}"/>`;
    }));
    const bytes = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">${parts.join('')}</svg>`);
    assert(bytes.length < 1024 * 1024);
    const digest = crypto.createHash('sha256').update(bytes).digest('hex');
    const file = folder + '/sheet-' + digest.slice(0, 24) + '.svg';
    await fs.writeFile(path.join(web, file), bytes);
    images['site/' + file] = digest;
    members.forEach((key, i) => {
      delete images[key];
      media[key.slice(5)] = file + '#v' + i;
    });
  }
  files['site/js/mobile.js'] += '\nObject.assign(window.MEDIA,' + JSON.stringify(media) + ');\n';
  console.log('Android v2 art', Object.keys(media).length, 'covers in', count, 'sheets');
};
