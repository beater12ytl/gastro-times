"use strict";
// Автономные профили остаются в текущем браузере. На сервере работает отдельный API.
window.LocalProfile = (() => {
  const prefix = 'gt.profile.v1.';
  const tabKey = 'gt.session.v1';
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const ids = new Set(window.PLACES.map(p => p.id));
  const fail = (status, message) => { throw Object.assign(new Error(message), {status}); };
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const unbase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  function base64(bytes) {
    let text = '';
    for (let i=0; i<bytes.length; i+=8192) text += String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(text);
  }
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
  const expired = () => fail(401, gtL('Сеанс завершён. Войдите в профиль снова.',"Session expired. Sign in again."));
  const denied = () => fail(401, gtL('Неверный логин или пароль. Проверьте, что профиль создан в этом браузере.',"Incorrect username or password. Check that you created the profile in this browser."));
  const unavailable = () => fail(503, gtL('Не удалось сохранить профиль. Проверьте, разрешено ли браузеру хранить данные и есть ли свободное место.',"Could not save your profile. Check your browser’s storage permissions and free space."));
  const changed = () => fail(409, gtL('Профиль изменился в другой вкладке. Повторите действие.',"Your profile has changed in another tab. Try again."));

  // В localStorage попадают только соль, одноразовый IV и шифротекст.
  // Секрет для повторного открытия профиля живёт в sessionStorage этой вкладки.
  async function derive(password, salt) {
    const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
      name:'PBKDF2', hash:'SHA-256', iterations:600000, salt:unbase64(salt)
    }, material, 256);
    return base64(new Uint8Array(bits));
  }
  async function crypt(mode, session, iv, input) {
    const key = await crypto.subtle.importKey('raw', unbase64(session.secret), 'AES-GCM', false, [mode]);
    const params = {name:'AES-GCM', iv:unbase64(iv), additionalData:encoder.encode(session.slot)};
    return new Uint8Array(await crypto.subtle[mode](params, key, input));
  }
  async function seal(session, salt, state) {
    const iv = base64(random(12));
    const encrypted = await crypt('encrypt', session, iv, encoder.encode(JSON.stringify(state)));
    return JSON.stringify({salt, iv, data:base64(encrypted)});
  }
  async function open(session, record) {
    const plain = await crypt('decrypt', session, record.iv, unbase64(record.data));
    const state = JSON.parse(decoder.decode(plain));
    for (const kind of ['saved','been']) state[kind] = state[kind].filter(id => ids.has(id));
    return state;
  }
  async function authenticate(action, {login,password}) {
    if (typeof login!=='string' || !/^[a-zA-Zа-яА-ЯёЁ0-9._-]{3,32}$/.test(login))
      fail(400, gtL('Логин должен содержать от 3 до 32 букв, цифр, точек, дефисов или подчёркиваний.',"Use 3–32 letters, numbers, periods, hyphens or underscores for your username."));
    const length = typeof password==='string' ? [...password].length : 0;
    if (length<8 || length>128 || !password.trim())
      fail(400, gtL('Введите от 8 до 128 символов. Одних пробелов недостаточно.',"Enter 8–128 characters, including at least one non-space character."));
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(prefix+login.toLowerCase()));
    const slot = prefix+hex(new Uint8Array(digest));
    const register = action==='register';
    const raw = localStorage.getItem(slot);
    if (register && raw!==null) fail(409, gtL('Такой логин уже есть в этом браузере. Войдите или выберите другой.',"This username already exists in this browser. Sign in or choose another."));
    if (!register && raw===null) denied();
    const record = register ? {salt:base64(random(16))} : JSON.parse(raw);
    const session = {slot, secret:await derive(password,record.salt)};
    if (!register) {
      let state;
      try { state = await open(session,record); } catch { denied(); }
      sessionStorage.setItem(tabKey, JSON.stringify(session));
      return state;
    }
    const state = {user:{id:hex(random(16)),login},saved:[],been:[]};
    const encrypted = await seal(session,record.salt,state);
    if (localStorage.getItem(slot)!==null) changed();
    localStorage.setItem(slot,encrypted);
    try { sessionStorage.setItem(tabKey,JSON.stringify(session)); }
    catch {
      if (localStorage.getItem(slot)===encrypted) localStorage.removeItem(slot);
      unavailable();
    }
    return state;
  }

  async function handle(action,body) {
    if (action==='logout') {
      sessionStorage.removeItem(tabKey);
      return {user:null};
    }
    if (!window.crypto?.subtle) fail(503,gtL('Для профиля откройте гид через HTTPS или в современном браузере с поддержкой Web Crypto.',"To use a profile, open the guide over HTTPS or use a modern browser that supports Web Crypto."));
    if (action==='login'||action==='register') return authenticate(action,body);
    if (!['session','marks','import'].includes(action)) fail(400,gtL('Неизвестное действие с профилем.',"Unknown profile action."));
    const tab = sessionStorage.getItem(tabKey);
    let session, raw, record, state;
    if (tab) {
      try {
        session = JSON.parse(tab);
        if (typeof session.slot==='string' && session.slot.startsWith(prefix)) {
          raw = localStorage.getItem(session.slot);
          record = JSON.parse(raw);
          if (record) state = await open(session,record);
        }
      } catch (e) {
        if (e.name==='SecurityError') unavailable();
      }
      if (!state) sessionStorage.removeItem(tabKey);
    }
    if (action==='session') return state || {user:null};
    if (!state || state.user.id!==body.userId) expired();
    if (action==='marks') {
      const {kind,id,active} = body;
      if (!['saved','been'].includes(kind) || !ids.has(id) || typeof active!=='boolean')
        fail(400,gtL('Проверьте заведение и тип отметки.',"Check the place and activity type."));
      const group = new Set(state[kind]);
      if (active) group.add(id); else group.delete(id);
      state[kind] = [...group];
    } else {
      for (const kind of ['saved','been']) {
        const values = body[kind];
        if (!Array.isArray(values) || !values.every(id => ids.has(id)))
          fail(400,gtL('В списке есть неизвестное заведение.',"The list contains an unknown place."));
        state[kind] = [...new Set([...state[kind], ...values])];
      }
    }
    const encrypted = await seal(session,record.salt,state);
    if (sessionStorage.getItem(tabKey)!==tab) expired();
    if (localStorage.getItem(session.slot)!==raw) changed();
    localStorage.setItem(session.slot,encrypted);
    return state;
  }

  // Упорядочиваем быстрые нажатия и записи из нескольких вкладок.
  let queue = Promise.resolve();
  function request(action,body={}) {
    const job = queue.then(async () => {
      try {
        const run = () => handle(action,body);
        return await (navigator.locks?.request ? navigator.locks.request(prefix,run) : run());
      } catch (e) {
        if (e.status) throw e;
        unavailable();
      }
    });
    queue = job.then(() => {}, () => {});
    return job;
  }
  return Object.freeze({request});
})();
