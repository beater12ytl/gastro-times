/* Load before CSS so the first painted frame uses the saved palette. */
(() => {
  'use strict';
  const root = document.documentElement;
  const keys = {theme: 'gt.theme', lang: 'gt.lang'};
  function read(name) {
    const key = keys[name];
    try { return history.state?.[key] || localStorage.getItem(key); }
    catch { return null; }
  }
  function save(name, value) {
    const key = keys[name];
    try { localStorage.setItem(key, value); }
    catch {
      // Private browsing can block storage. Keep this page usable across reloads.
      try { history.replaceState({...history.state, [key]: value}, ''); }
      catch { return false; }
    }
    return true;
  }
  let theme = read('theme') === 'dark' ? 'dark' : 'light';
  // A shared deep link selects its own locale. Keep the saved choice on first
  // launch from the app icon and when opening the service worker's fallback.
  const web=/^https?:$/.test(location.protocol)&&location.hostname!=='appassets.androidplatform.net'&&!!document.querySelector('base');
  const onEnglishPath=/^\/en(?:\/|$)/.test(location.pathname);
  const home=/^\/(?:index\.html)?$/.test(location.pathname);
  let lang=web?(onEnglishPath||(home&&read('lang')==='en')?'en':'ru'):(read('lang')==='en'?'en':'ru');
  function localizedURL(language){
    const u=new URL(location.href);
    const plain=u.pathname.replace(/^\/en(?=\/|$)/,'')||'/';
    u.pathname=(language==='en'?'/en':'')+plain;
    return u.href;
  }
  if(web&&home&&lang==='en')history.replaceState(history.state,'',localizedURL('en'));
  function paint() {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#1d1b19' : '#fbf8ef');
    const radio = document.querySelector('dialog.gt-prefs input[name="gt-theme"][value="' + theme + '"]');
    if (radio) radio.checked = true;
  }
  root.lang = lang;
  paint();
  function setTheme(value) {
    if (value !== 'light' && value !== 'dark') return;
    theme = value;
    save('theme', theme);
    paint();
  }
  function setLang(value) {
    if ((value !== 'en' && value !== 'ru') || value === lang) return;
    const saved=save('lang', value);
    if(web){
      if(value==='en'&&/^\/paper\/[a-f0-9-]+\/?$/i.test(location.pathname)&&!Paper.hasEdition(location.pathname.split('/')[2])){
        const u=new URL(localizedURL(value));u.searchParams.set('page',location.pathname.slice(1).replace(/\/$/,''));u.pathname='/en/';
        location.replace(u.href);
      }else location.replace(localizedURL(value));
    }else if(saved){lang=value;location.reload()}
  }
  addEventListener('storage', event => {
    if (event.key === keys.theme) {
      theme = event.newValue === 'dark' ? 'dark' : 'light';
      paint();
    }
  });

  const text = lang === 'en' ? {
    title: 'Settings', theme: 'Theme', light: 'Light', dark: 'Dark',
    language: 'Language', done: 'Done', close: 'Close'
  } : {
    title: 'Настройки', theme: 'Тема оформления', light: 'Светлая', dark: 'Тёмная',
    language: 'Язык интерфейса', done: 'Готово', close: 'Закрыть'
  };
  const art = {
    settings: '<path d="M4 7h3m5 0h8M4 17h8m5 0h3"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
    light: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    dark: '<path d="M21 13A9 9 0 0 1 11 3a9.1 9.1 0 1 0 10 10Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>'
  };
  function glyph(name, size = 21) {
    return `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${art[name]}</svg>`;
  }
  function button(where) {
    const style = where === 'mast' ? 'ico' : where === 'phone' ? 'textlink' : '';
    const label = where === 'mast' ? glyph('settings', 24) : (where === 'phone' ? glyph('settings') : '') + text.title;
    return `<button type="button" class="gt-prefs-link ${style}" data-action="prefs" aria-haspopup="dialog" translate="no" title="${text.title}" aria-label="${text.title}">${label}</button>`;
  }
  function choice(key, value, label) {
    const selected = (key === 'theme' ? theme : lang) === value;
    const mark = key === 'theme' ? glyph(value) : `<b aria-hidden="true">${value.toUpperCase()}</b>`;
    return `<label><input type="radio" name="gt-${key}" value="${value}" ${selected ? 'checked' : ''}>
      <span ${key === 'lang' ? 'lang="' + value + '"' : ''}>${mark}${label}${glyph('check', 17)}</span></label>`;
  }
  function open() {
    popup(`<section class="prefs-sheet" translate="no">
      <div class="eyebrow">Gastro Times</div>
      <h2 id="gt-prefs-title">${text.title}</h2>
      <fieldset><legend>${text.theme}</legend>
        <div>${choice('theme', 'light', text.light)}${choice('theme', 'dark', text.dark)}</div>
      </fieldset>
      <fieldset><legend>${text.language}</legend>
        <div>${choice('lang', 'ru', 'Русский')}${choice('lang', 'en', 'English')}</div>
      </fieldset>
      <button type="button" data-action="close" class="btn primary">${text.done}</button>
    </section>`, 'gt-prefs');
    const panel = document.querySelector('dialog.gt-prefs');
    const x = panel.querySelector('.x');
    x.setAttribute('aria-label', text.close);
    x.title = text.close;
    panel.setAttribute('aria-labelledby', 'gt-prefs-title');
    panel.addEventListener('close', () => panel.removeAttribute('aria-labelledby'), {once: true});
    panel.querySelector('.prefs-sheet').addEventListener('change', ({target}) => {
      if (target.name === 'gt-theme') setTheme(target.value);
      if (target.name === 'gt-lang') setLang(target.value);
    });
  }
  function close() { document.querySelector('dialog.gt-prefs[open]')?.close(); }
  window.GTPrefs = Object.freeze({get lang() { return lang; }, get theme() { return theme; }, setTheme, setLang, button, open, close});
})();
