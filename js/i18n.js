"use strict";
window.GTEN = window.GTPrefs?.lang === 'en';
window.GTLocale = GTEN ? 'en-GB' : 'ru-RU';
function gtL(ru, en) { return GTEN ? en : ru; }

// Keep identifiers, geographic data, author text and saved visits independent of language.
(() => {
  const dict = window.GTEnglish;
  const guide = window.GUIDE;
  if (!dict) return;
  for (const p of window.PLACES) {
    const en = dict.places[p.id];
    if (!en) continue;
    const other = GTEN ? p : en;
    p.also = [other.name,other.address,other.dish,other.cuisine,...other.features].join(' ');
    p.alsoCuisine = other.cuisine;
    p.alsoFeatures = other.features;
    if (GTEN) Object.assign(p, en);
  }
  for (const c of guide.cities) {
    const en = dict.cities[c.key];
    c.also = GTEN ? c.name : en.name;
    if (GTEN) Object.assign(c, en);
  }
  if (!GTEN) return;
  for (const key of ['categories','categoryIntro','occasions']) guide[key] = dict[key];
  for (const s of guide.selections) Object.assign(s, dict.selections[s.id]);
  for (const r of window.EDITORIAL.routes) Object.assign(r, dict.routes[r.id]);
  const kinds = {'Блюдо':'Dish','Интерьер':'Interior','Фасад':'Exterior','Заведение':'Venue'};
  for (const photos of Object.values(window.PHOTOS || {})) {
    for (const p of photos) p.kind = kinds[p.kind] || 'Venue';
  }
  if(!document.getElementById('gt-seo-json'))document.querySelector('meta[name=description]')?.setAttribute('content',
    'Gastro Times restaurant guide. Find a café, explore local dishes and plan a food walk through the city.');
})();
