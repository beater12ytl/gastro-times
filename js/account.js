"use strict";
const Account=(()=>{
 const cloud=window.GTCloud;
 const online=!!cloud || window.GT_SERVER===true;
 let user=null, busy=false, loading=true, revision=0, refreshInProgress=false;
 const personal=()=>current==='profile'||current==='favorites'||current==='passport';
 const validIds=a=>new Set(Array.isArray(a)?a.filter(id=>typeof id==='string'&&find(id)):[]);
 const guest=()=>({saved:[...storage.get('saved')],been:[...storage.get('been')]});
 const size=g=>g.saved.length+g.been.length;
 const mode=()=>online?'Аккаунт Gastro Times':'Профиль на этом устройстве';
 const fingerprint=()=>[user?.id,user?.avatar,...saved,'|',...been].join(',');
 function apply(data){
  if(user?.id!==data.user?.id)Geo.clear();
  user=data.user||null;
  const source=user?data:guest();
  saved=validIds(source.saved);
  been=validIds(source.been);
 }
 async function request(action,body={}){
  if(cloud)return cloud.request(action,body);
  if(!online)return window.LocalProfile.request(action,body);
  if(!window.isSecureContext)throw new Error('Для входа откройте сайт через HTTPS или на localhost.');
  const session=action==='session',controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),session?5000:15000);
  try{
   const res=await fetch('/api/'+action,{
    method:session?'GET':'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,
    redirect:'error',headers:session?{}:{'Content-Type':'application/json','X-GT-Request':'1'},
    body:session?undefined:JSON.stringify(body)
   });
   const data=await res.json();
   if(!res.ok)throw Object.assign(new Error(data.error||'Не удалось выполнить запрос.'),{status:res.status});
   if(!Object.hasOwn(data,'user') || data.user&&(!data.user.login||!Array.isArray(data.saved)||!Array.isArray(data.been)))throw new Error();
   return data;
  }catch(e){
   if(e.status)throw e;
   throw new Error('Не удалось связаться с сервером. Проверьте соединение и повторите попытку.');
  }finally{clearTimeout(timer)}
 }
 function head(){
  const name=user?safe(user.login):'Войти';
  return btn('account',user?'<b aria-hidden="true">'+Avatar.pictureOf(user)+'</b><span>'+name+'</span>':icon('person',22)+'<span>Войти</span>',
   'account-access'+(user?' signed':''),'',user?'Мой профиль · '+user.login:'Войти или зарегистрироваться');
 }
 function nudge(){
  if(user||loading)return '';
  return '<div class="gt-nudge"><span>'+icon('person',20)+' '+(online?'Откройте свои отметки на любом устройстве.':'Создайте отдельный профиль для своих отметок.')+'</span>'+
   btn('account','Войти','textlink')+btn('auth-register','Регистрация','textlink')+'</div>';
 }
 function loginForm(register=false){
  if(busy||loading)return;
  if(user){navigate('profile');return}
  const marks={saved:[...saved],been:[...been]};
  const transfer=size(marks)>0;
  popup('<div class="eyebrow">'+mode()+'</div><h2>'+(register?'Регистрация':'Вход')+'</h2>'+
   '<form id="gt-auth" method="post" autocomplete="on" data-kind="'+(register?'register':'login')+'">'+
   '<label for="gt-login">Логин</label><input id="gt-login" name="login" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="32" required placeholder="Например, lesya_24">'+
   (register?'<small>От 3 до 32 символов. Можно использовать буквы, цифры, точку, дефис и подчёркивание. Логин будет виден рядом с вашими отзывами.</small>':'')+
   '<label for="gt-pass">Пароль</label><div class="gt-password"><input id="gt-pass" name="password" type="password" autocomplete="'+(register?'new-password':'current-password')+'" required maxlength="256" placeholder="От 8 символов">'+
    btn('reveal',icon('eye',21),'ico','','Показать пароль')+'</div>'+
   (register?'<small>Используйте отдельный пароль и сохраните его. Восстановления по почте нет.</small>'+(cloud?'<small>Зашифрованные отметки хранятся в Supabase. Пароль остаётся на устройстве.</small>':''):'')+
    (transfer?'<label class="gt-transfer"><input name="transfer" type="checkbox" '+(register?'checked':'')+'><span>Добавить мои гостевые отметки<small>Избранное · '+marks.saved.length+' &nbsp; Посещения · '+marks.been.length+'</small></span></label>':'')+
    '<p class="gt-error" role="alert"></p><button class="btn primary" type="submit">'+(register?'Создать аккаунт':'Войти')+'</button></form>'+
    '<div class="gt-switch">'+(register?'Уже есть аккаунт? '+btn('auth-login','Войти','textlink'):'Впервые здесь? '+btn('auth-register','Зарегистрироваться','textlink'))+'</div>',
    'gt-auth-dialog');
 }
 function switchMode(reg){
  const login=$('#gt-login')?.value||'';
  loginForm(reg);
  if($('#gt-login'))$('#gt-login').value=login;
 }
 async function merge(data,marks){
  const next=await request('import',{...marks,userId:data.user.id});
  for(const key of ['saved','been']){
   const remaining=storage.get(key);
   for(const id of marks[key])if(next[key].includes(id))remaining.delete(id);
   storage.put(key,remaining);
  }
  return next;
 }
 function redraw(){
  if((personal()||current==='near')&&!dialog.open)render(scrollY);
  else{header();updateBadges();Reviews.update()}
 }
 async function editAvatar(image){
  if(!user||pending||busy)throw new Error('Дождитесь сохранения отметок.');
  busy=true;revision++;
  try {
   apply(await request('avatar',{image,userId:user.id}));
   if(dialog.open)dialog.close();
   redraw();toast(image?'Аватарка сохранена':'Аватарка удалена');
  }finally{busy=false}
 }
 async function submit(form){
  if(busy||user)return;
  const login=form.elements.login.value.trim(),password=form.elements.password.value;
  const error=$('.gt-error',form),go=$('button[type=submit]',form);
  if(!/^[a-zA-Zа-яА-ЯёЁ0-9._-]{3,32}$/.test(login)){
   error.textContent='Используйте от 3 до 32 букв, цифр или знаков . _ - без пробелов.';form.elements.login.focus();return
  }
  if([...password].length<8||[...password].length>128||!password.trim()){
   error.textContent='Введите от 8 до 128 символов. Одних пробелов недостаточно.';form.elements.password.focus();return
  }
  const transfer=!!form.elements.transfer?.checked;
  const marks={saved:[...saved],been:[...been]};
  busy=true;revision++;
  const label=go.textContent;
  error.textContent='';go.textContent='Секунду…';
  for(const el of $$('button,input',dialog))el.disabled=true;
  try{
   let data=await request(form.dataset.kind,{login,password});
   let warning='';
   if(transfer&&size(marks)){
    try{data=await merge(data,marks)}
    catch{warning='Отметки гостя остались в браузере. Их можно добавить при следующем входе.'}
   }
   apply(data);
   form.reset();
   if(dialog.open)dialog.close();
   if(current.startsWith('place/')){
    header();updateBadges();Reviews.mount();
   }else if(current==='profile'||current==='paper'||isPaperPost(current))render();else navigate('profile');
   if(warning)toast(warning);
  }catch(e){error.textContent=e.message;go.textContent=label}
  finally{busy=false;for(const el of $$('button,input',dialog))el.disabled=false}
 }
 function page(forceSaved=false){
  if(loading)return heading('Gastro Times','Открываем профиль…');
  if(!user)return heading('Gastro Times','Мой профиль','Здесь можно хранить избранное и отмечать места, в которых вы уже были.')+
   '<div class="row">'+btn('account','Войти','btn primary')+btn('auth-register','Зарегистрироваться','btn')+'</div>';
  const key=forceSaved?'saved':params.get('tab')||'saved',visits=key==='been';
  const items=[...(visits?been:saved)].reverse().map(find).filter(Boolean);
  const stats=Awards.stats();
  const tab=(v,title,ico,n)=>link('profile',icon(ico,19)+title+(n==null?'':' <span>'+n+'</span>'),'gt-tab'+(v===key?' active':''),v==='saved'?{}:{tab:v});
  const intro='<section class="gt-profile"><div class="gt-userhead">'+(cloud?Avatar.button(user):'<div class="gt-stamp">'+Avatar.pictureOf(user)+'</div>')+
    '<div><div class="eyebrow">'+mode()+'</div><h1>'+safe(user.login)+'</h1></div><div class="gt-user-tools">'+
    (cloud?btn('account-sync',icon('renew',19),'ico','','Обновить профиль'):'')+btn('logout',icon('leave',19)+'Выйти','textlink')+'</div></div>'+
    '<div class="gt-tabs" role="navigation" aria-label="Мои места">'+tab('saved','Избранное','heart',saved.size)+tab('been','Посещённые','visit',been.size)+
    tab('reviews','Мои отзывы','review')+tab('awards','Достижения','award',stats.earned.length)+
    link('passport',icon('passport',18)+'Мой паспорт','textlink')+'</div></section>';
  if(key==='awards')return intro+Awards.list(stats);
  if(key==='reviews')return intro+Reviews.container();
  const empty='<section class="empty gt-empty">'+picture(visits?10:'cafe')+'<h2>'+(visits?'Пока нет посещений':'Пока нет избранных мест')+'</h2><p>'+
   (visits?'В карточке заведения нажмите «Уже был здесь».':'Нажмите на сердечко, чтобы добавить заведение в этот список.')+'</p>'+
   '<div class="row">'+link('catalog','Все места','btn')+nearButton('btn primary')+'</div></section>';
  return intro+(items.length?cards(items,null,true):empty);
 }
 function favorites(){
  if(user)return page(true);
  return heading(G.title,'Избранное',saved.size?count(saved.size)+' в вашей коллекции':'')+nudge()+
   (saved.size?cards([...saved].reverse().map(find)):'<div class="empty">'+picture(10)+'<h2>Пока здесь пусто</h2><p>Нажмите на сердечко в карточке, чтобы сохранить место.</p>'+link('catalog','Смотреть все места','btn primary')+'</div>');
 }
 function banner(){
  if(cloud)return 'После входа избранное и посещения синхронизируются на ваших устройствах. Профиль, аватарка и отметки шифруются в браузере и хранятся в Supabase. Когда вы публикуете отзыв, все читатели видят ваш логин, оценку и текст. Аватарка остаётся в профиле. Пароль остаётся на устройстве. После закрытия вкладки может потребоваться повторный вход. Гостевые отметки остаются в текущем браузере.';
  return online?'Войдите в аккаунт, чтобы видеть свои отметки на других устройствах. Без входа они остаются в текущем браузере.':
   'В этой версии профили и гостевые отметки хранятся в текущем браузере. При очистке данных сайта они исчезнут.';
 }
 function open(){if(!loading&&!busy){if(user)navigate('profile');else loginForm()}}
 function expire(){
  apply({user:null});redraw();
  toast('Сессия изменилась. Войдите в нужный профиль ещё раз.');
 }
 async function logout(){
  if(busy||!user)return;
  busy=true;revision++;
  try{await request('logout');apply({user:null});navigate('');toast('Вы вышли из профиля')}
  catch(e){if(e.status===401)expire();else toast(e.message)}
  finally{busy=false}
 }
 let queue=Promise.resolve();
 let pending=0;
 function change(button,action,id){
  if(!find(id)||loading||busy||button.disabled)return;
  const kind=action==='save'?'saved':'been';
  const uid=user?.id;
  const run=async()=>{
   try{
    if(user?.id!==uid)return;
    const set=kind==='saved'?saved:been;
    const active=!set.has(id);
    const previous=kind==='been'&&active?new Set(Awards.stats().earned.map(a=>a.id)):null;
    let ok=true;
    if(user){
     const result=await request('marks',{userId:uid,kind,id,active});
     if(user?.id!==uid||result.user?.id!==uid)return;
     apply(result);
    }else{
     if(active)set.add(id);else set.delete(id);
     ok=storage.put(kind,set);
    }
    if(personal()&&!dialog.open)render(scrollY);else updateBadges();
    if(kind==='been')Reviews.update();
    const unlocked=previous?Awards.stats().earned.filter(a=>!previous.has(a.id)):[];
    if(active){button.classList.remove('press');button.offsetWidth;button.classList.add('press')}
    toast(!ok?'Отметка доступна до перезагрузки':unlocked.length?'Достижение «'+unlocked[0].title+'»'+(unlocked.length>1?' и ещё '+(unlocked.length-1):''):kind==='saved'?(active?'Сохранено в избранном':'Убрано из избранного'):(active?'Место отмечено в паспорте':'Отметка о посещении снята'));
   }catch(e){if(e.status===401)expire();else toast(e.message||'Не удалось сохранить отметку. Повторите попытку.')}
   finally{button.disabled=false;pending--}
  };
  pending++;revision++;button.disabled=true;
  queue=queue.then(run,run);
 }
 async function restore(initial=false,manual=false){
  if(busy||pending||refreshInProgress)return;
  const stamp=revision;
  refreshInProgress=true;
  try{
   const result=await request('session');
   if(revision!==stamp||busy||pending)return;
   const before=fingerprint();
   if(result.user||user||initial)apply(result);
   loading=false;
   if(!initial&&before!==fingerprint())redraw();
   if(manual)toast(result.user?'Отметки обновлены':'Сеанс завершён. Войдите снова.');
  }catch(e){
   if(initial&&online)toast('Сервер временно недоступен. Открыт гостевой режим.');
   else if(manual)toast('Не удалось обновить отметки. Повторите попытку.');
  }
  finally{loading=false;refreshInProgress=false}
 }
 function action(k){
  if(busy)return;
  if(pending){queue.then(()=>action(k));return}
  switch(k){
   case 'account':open();break;
   case 'auth-login':switchMode(false);break;
   case 'auth-register':switchMode(true);break;
   case 'logout':logout();break;
   case 'account-avatar':if(user&&cloud)Avatar.editor(user,editAvatar);break;
   case 'account-sync':restore(false,true);break;
   case 'reveal':{
    const input=$('#gt-pass');if(!input)return;
    const show=input.type==='password';input.type=show?'text':'password';
    const button=$('[data-action="reveal"]');
    const label=show?'Скрыть пароль':'Показать пароль';
    button.title=label;button.setAttribute('aria-label',label);
    button.innerHTML=icon(show?'eyeOff':'eye',21);break;
   }
  }
 }
 dialog.addEventListener('cancel',e=>{if(busy&&$('#gt-auth',dialog))e.preventDefault()});
 window.addEventListener('pageshow',e=>{if(e.persisted&&!loading)restore()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!loading&&online)restore()});
 if(cloud){
  window.addEventListener('online',()=>{if(!loading&&!dialog.open)restore()});
  setInterval(()=>{if(user&&!document.hidden&&!loading&&!dialog.open&&navigator.onLine)restore()},45000);
 }
 window.addEventListener('storage',e=>{
  if(loading||busy||pending)return;
  if(!user&&['pv.v1.saved','pv.v1.been'].includes(e.key)){apply({user:null});redraw()}
  else if(user&&!online)restore()
 });
 return {page,head,nudge,action,submit,change,banner,favorites,boot:()=>restore(true),locked:()=>busy,logged:()=>!!user,authorName:()=>user?.login||''};
})();
