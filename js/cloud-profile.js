"use strict";
// Only this site's publishable key is needed. No privileged credentials belong here.
window.GTCloud = (() => {
  const config = window.GT_CLOUD;
  if (!config || location.protocol !== 'https:') return null;
  const endpoint = config.base + '/rest/v1/rpc/';
  const sessionKey = 'gt.cloud.v1.'+config.base;
  const known = new Set(window.PLACES.map(p => p.id));
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2,'0')).join('');
  const from64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const to64 = b => {
    let s = '';
    for(let i=0;i<b.length;i+=8192) s+=String.fromCharCode(...b.subarray(i,i+8192));
    return btoa(s);
  };
  const fail = (status,message) => { throw Object.assign(new Error(message), {status}); };
  const expired = () => fail(401,'Сеанс завершён. Войдите в профиль снова.');
  const errors = {
    forbidden:[403,'У этого аккаунта нет прав на действие.'],
    missing:[404,'Публикация или комментарий уже удалены.'],
    invalid:[400,'Не удалось сохранить данные. Обновите страницу.'],
    taken:[409,'Этот логин уже занят. Выберите другой или войдите в свой аккаунт.'],
    denied:[401,'Неверный логин или пароль.'],
    visit:[409,'Сначала отметьте в карточке, что уже были здесь.'],
    author:[409,'Не удалось подтвердить имя автора. Обновите страницу и войдите в профиль снова.'],
    moderated:[409,'Этот отзыв скрыт модератором.'],
    rate:[429,'Много попыток входа. Попробуйте через 10 минут.'],
    expired:[401,'Сеанс завершён. Войдите в профиль снова.']
  };
  let session, cache;
  function forget(){
    session=null; cache=null;
    try {sessionStorage.removeItem(sessionKey)} catch {}
  }
  function currentSession(){
    if(session!==undefined) return session;
    try {session=JSON.parse(sessionStorage.getItem(sessionKey))} catch {session=null}
    if(!session || !/^[a-f0-9]{64}$/.test(session.account) || !/^[a-f0-9]{64}$/.test(session.token)
       || typeof session.secret!=='string') forget();
    return session;
  }
  async function rpc(p,method='gt_profile'){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),p.op==='read'?9000:20000);
    try {
      const res=await fetch(endpoint+method,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        referrerPolicy:'no-referrer',signal:controller.signal,
        headers:{'Content-Type':'application/json','apikey':config.key},body:JSON.stringify({p})});
      if(!res.ok) throw new Error();
      const data=await res.json();
      if(!data || typeof data!=='object') throw new Error();
      if(data.error){
        if(data.error==='expired') forget();
        fail(...(errors[data.error]||errors.invalid));
      }
      return data;
    } catch(e) {
      if(e.status)throw e;
      fail(503,method==='gt_paper'?'Для загрузки газеты нужен интернет. Попробуйте ещё раз.':method==='gt_reviews'?'Отзывы временно недоступны. Проверьте подключение.':'Синхронизация недоступна. Проверьте подключение и повторите попытку.');
    } finally {clearTimeout(timer)}
  }
  // Independent halves of PBKDF2 output for encryption and authentication.
  async function keys(login,password) {
    const name=encoder.encode('GastroTimes/profile/v1/'+login.toLowerCase());
    const account=hex(await crypto.subtle.digest('SHA-256',name));
    const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
    const bits=new Uint8Array(await crypto.subtle.deriveBits({
      name:'PBKDF2',hash:'SHA-256',salt:name,iterations:600000
    },key,512));
    return {account,secret:to64(bits.slice(0,32)),proof:hex(bits.slice(32))};
  }
  async function crypt(s,mode,rev,iv,input){
    const key=await crypto.subtle.importKey('raw',from64(s.secret),'AES-GCM',false,[mode]);
    return new Uint8Array(await crypto.subtle[mode]({
      name:'AES-GCM',iv,additionalData:encoder.encode(s.account+'/'+rev)
    },key,input));
  }
  async function seal(s,rev,profile){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const sealed=await crypt(s,'encrypt',rev,iv,encoder.encode(JSON.stringify(profile)));
    const bytes=new Uint8Array(12+sealed.length);
    bytes.set(iv);bytes.set(sealed,12);
    return to64(bytes);
  }
  async function unpack(s,result){
    try {
      if(!Number.isSafeInteger(result.revision)||result.revision<1)throw new Error();
      const bytes=from64(result.payload);
      const plain=await crypt(s,'decrypt',result.revision,bytes.slice(0,12),bytes.slice(12));
      const profile=JSON.parse(decoder.decode(plain));
      if(!/^[a-f0-9]{32}$/.test(profile.user.id)||
         !/^[a-zA-Zа-яА-ЯёЁ0-9._-]{3,32}$/.test(profile.user.login))throw new Error();
      // Older catalogs must preserve marks synced by a newer device. Account.apply filters the visible items.
      for (const k of ['saved','been']) profile[k]=[...new Set(profile[k].filter(id=>typeof id==='string'&&id.length>0&&id.length<=180))];
      return {revision:result.revision,profile};
    } catch {
      fail(409,'Не удалось открыть сохранённые отметки. Они не изменены. Войдите снова.');
    }
  }
  async function authenticate(op,{login,password}){
    if(!/^[a-zA-Zа-яА-ЯёЁ0-9._-]{3,32}$/.test(login)||[...password].length<8||
       [...password].length>128||!password.trim()) fail(400,'Проверьте логин и пароль.');
    const {account,proof,secret}=await keys(login,password);
    const auth={account,secret};
    const request={op,account,proof};
    if(op==='register'){
      const user={login,id:hex(crypto.getRandomValues(new Uint8Array(16)))};
      request.payload=await seal(auth,1,{user,saved:[],been:[]});
    }
    const reply=await rpc(request);
    if(!/^[a-f0-9]{64}$/.test(reply.token)) throw new Error('Войдите ещё раз.');
    const loaded=await unpack(auth,reply);
    session={...auth,token:reply.token};
    cache=loaded;
    try {sessionStorage.setItem(sessionKey,JSON.stringify(session))} catch {}
    return cache.profile;
  }
  async function sync(s) {
    const reply=await rpc({op:'read',token:s.token,revision:cache?.revision});
    if(!cache||reply.revision!==cache.revision)cache=await unpack(s,reply);
    return cache.profile;
  }
  // The key stays inside the encrypted profile. Reveal only the receipt for the place being reviewed.
  async function signingKey(profile) {
    return crypto.subtle.importKey('raw',from64(profile.reviewKey),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  }
  async function receipt(key,id) {
    return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(id)));
  }
  async function stamps(profile) {
    if(!profile.been.length)return [];
    const key=await signingKey(profile);
    return (await Promise.all(profile.been.map(async id=>{
      const token=await receipt(key,id);
      return hex(await crypto.subtle.digest('SHA-256',encoder.encode(id+':'+token)));
    }))).sort();
  }
  async function reviews(s,body) {
    const {op,venue}=body;
    if(op==='list'||op==='mine'){
      if(op==='mine'&&!s)expired();
      return rpc({op,venue,offset:body.offset||0,token:s?.token},'gt_reviews');
    }
    if(!s||!known.has(venue))expired();
    const q={op,venue,token:s.token};
    if(op==='save'){
      let profile=await sync(s);
      if(!profile.been.includes(venue))fail(...errors.visit);
      if(!profile.reviewKey)profile=await save(s,'initStamps',{userId:profile.user.id});
      if(!profile.been.includes(venue))fail(...errors.visit);
      q.receipt=await receipt(await signingKey(profile),venue);
      q.body=body.body;q.stars=body.stars;q.author=profile.user.login;
    }else if(op==='report')q.id=body.id;
    else if(op!=='delete') fail(...errors.invalid);
    return rpc(q,'gt_reviews');
  }
  async function save(s,action,body){
    if(!cache)await sync(s);
    for(let attempt=0;attempt<5;attempt++){
      const {revision,profile}=cache;
      if(profile.user.id!==body.userId)expired();
      const next={user:{...profile.user},saved:[...profile.saved],been:[...profile.been],
        reviewKey:profile.reviewKey||to64(crypto.getRandomValues(new Uint8Array(32)))};
      if(action==='avatar'){
        if(body.image && !/^(?:art:(?:[0-9]|1[0-7])|data:image\/jpeg;base64,[A-Za-z0-9+/=]{32,28500})$/.test(body.image))fail(...errors.invalid);
        if(body.image)next.user.avatar=body.image;
        else delete next.user.avatar;
      }else if(action==='import'){
        for(const k of ['saved','been'])next[k]=[...new Set([...next[k],...body[k].filter(id=>known.has(id))])];
      }else if(action==='marks' && ['saved','been'].includes(body.kind) && known.has(body.id)){
        const values=new Set(next[body.kind]);
        if(body.active)values.add(body.id);else values.delete(body.id);
        next[body.kind]=[...values];
      }else if(action!=='initStamps')fail(...errors.invalid);
      const payload=await seal(s,revision+1,next);
      const reply=await rpc({op:'write',token:s.token,revision,payload,stamps:await stamps(next)},'gt_write');
      if(reply.ok && reply.revision===revision+1){
        cache={revision:reply.revision,profile:next};
        return next;
      }
      if(!reply.conflict)fail(...errors.invalid);
      // Reapply this one operation over the newest version from the other device.
      cache=await unpack(s,reply);
    }
    fail(409,'Профиль обновляется на другом устройстве. Повторите действие.');
  }
  async function handle(action,body){
    if(action==='login'||action==='register')return authenticate(action,body);
    const s=currentSession();
    if(action==='paper'){
      const q={...body,token:s?.token};
      if(body.op==='comment'){
        if(!s)expired();
        q.author=(cache?.profile||await sync(s)).user.login;
      }
      return rpc(q,'gt_paper');
    }
    if(action==='reviews')return reviews(s,body);
    if(action==='logout'){
      forget();
      if(s)await rpc({op:'logout',token:s.token}).catch(()=>{});
      return {user:null};
    }
    if(action==='session'){
      if(!s)return {user:null};
      try{return await sync(s)}
      catch(e){if(e.status===401)return {user:null}; throw e}
    }
    if(!s)expired();
    return save(s,action,body);
  }
  let queue=Promise.resolve();
  function request(action,body={}){
    const run=()=>handle(action,body);
    const p=queue.then(run,run);
    queue=p.catch(()=>{});
    return p;
  }
  async function upload(file){
    const s=currentSession();
    if(!s)expired();
    return uploadPaperMedia(file,s.token);
  }
  return Object.freeze({request,upload});
})();
