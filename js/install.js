"use strict";
const Install=(()=>{
 let promptEvent=null;
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/android/i.test(navigator.userAgent);
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const root=new URL('.',document.baseURI);
 function linkItem(){
  if(installed()&&!android)return '';
  if(installed()&&android)return link('install',icon('install',19)+'Скачать APK для Android','gt-install-link');
  return link('install',icon('install',19)+'Установить приложение','gt-install-link');
 }
 function page(){
   const home=link('','На главную','btn primary');
   const apk='downloads/Gastro-Times-1.1.0.apk';
   const direct=ios?'':`<div class="gt-apk">
    <a class="btn primary" href="${apk}" download="Gastro-Times-1.1.0.apk">${icon('install',20)}Скачать APK для Android</a>
    <small>Android 8.0 и новее · 1.1.0 · 19,4 МБ</small>
   </div>`;
   const methods=`<button type="button" class="btn ${ios?'primary':''}" data-action="install-go" ${promptEvent?'':'hidden'}>${icon('install',20)}${ios?'Установить':'На главный экран'}</button>${btn('install-copy',icon('copy',18)+'Скопировать ссылку','btn')}`;
   const iPhone=`<article><h2>iPhone и iPad</h2><ol>
    <li>Откройте гид в <b>Safari</b>.</li>
    <li>Нажмите «Поделиться» и выберите <b>«На экран „Домой“»</b>.</li>
    <li>Если есть переключатель «Открыть как веб-приложение», включите его. Нажмите <b>«Добавить»</b>.</li></ol></article>`;
   const google=`<article><h2>Android</h2><ol>
    <li>Откройте гид в <b>Chrome</b>.</li>
    <li>Откройте меню <b>⋮</b> и выберите «Установить приложение» или «Добавить на главный экран».</li>
    <li>Подтвердите установку. Значок <b>Gastro Times</b> появится на телефоне.</li></ol></article>`;
   return `<section class="gt-install"><div class="gt-install-head">
   <img width="112" height="112" src="assets/brand/app-192.png" alt="">
   <div><div class="eyebrow">Gastro Times</div><h1>Гид на телефоне</h1>
   <p>${ios?(installed()?'Приложение уже открыто.':'Открывайте гид с главного экрана в отдельном окне. Установка бесплатна.'):'В приложении для Android сразу доступны 1 000 мест в 20 городах. Каталог и поиск работают без интернета.'}</p>
   ${direct}
   <div class="row">${installed()?home:methods}</div>
   <p role="status" id="install-status"></p></div></div>
   ${ios?'':`<div class="gt-apk-help"><h2>Как установить APK</h2>
    <p>Откройте скачанный файл на телефоне и нажмите «Установить». Если Android запросит разрешение, дайте его только для этого браузера или файлового менеджера. После установки разрешение можно отключить.</p>
    <p>Если у вас версия 1.0.0, установите этот файл поверх неё. Удалять приложение не нужно.</p>
    <p>Начиная с 1.1.0 приложение само проверяет обновления каталога и интерфейса при запуске. Они загружаются в фоне. Без сети останется последняя рабочая версия. Для синхронизации отметок войдите в свой аккаунт.</p></div>`}
   ${installed()?'':`<div class="install-hint"><b>Открыли из Telegram?</b> Перейдите в браузер через меню сообщения или скопируйте ссылку и откройте её в Safari либо Chrome.</div>
   ${ios?'':'<h2 class="gt-web-heading">Добавить сайт на главный экран</h2>'}
   <div class="install-platforms">${ios&&!android?iPhone+google:google+iPhone}</div>`}
   <p class="hint">После первой загрузки каталог и описания доступны без сети. Для входа, отзывов, синхронизации и загрузки новых фотографий нужен интернет.</p>
   </section>`;
 }
 async function action(k){
   const line=$('#install-status',main);
   if(!line)return;
   if(k==='install-copy'){
     const url=ios?root.href:linkURL('install');
     try{await navigator.clipboard.writeText(url);line.textContent='Ссылка скопирована'}
     catch{line.textContent=url}
   }else if(k==='install-go'&&promptEvent){
     const event=promptEvent;promptEvent=null;
     const button=$('[data-action="install-go"]',main);if(button)button.hidden=true;
     try{
       await event.prompt();
       const choice=await event.userChoice;
       if(choice.outcome!=='accepted')line.textContent='Вы можете установить гид позже через меню браузера.';
     }catch{line.textContent='Установите гид через меню браузера по инструкции ниже.'}
   }
 }
 window.addEventListener('beforeinstallprompt',event=>{
   event.preventDefault();promptEvent=event;
   const button=$('[data-action="install-go"]',main);if(button)button.hidden=false;
 });
 window.addEventListener('appinstalled',()=>{
   promptEvent=null;
   const line=$('#install-status',main);
   if(line)line.textContent='Приложение установлено';
   toast('Gastro Times установлен');
 });
 if('serviceWorker' in navigator&&location.protocol==='https:'){
   window.addEventListener('load',()=>{
     navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname,updateViaCache:'none'}).catch(()=>{
       const status=$('#install-status',main);
       if(status)status.textContent='Сохранение каталога без сети сейчас недоступно.';
     });
   },{once:true});
 }
 return {link:linkItem,page,action};
})();
