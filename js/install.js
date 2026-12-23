"use strict";
const Install=(()=>{
 let promptEvent=null;
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/android/i.test(navigator.userAgent);
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const root=new URL('.',document.baseURI);
 function linkItem(){
  if(installed())return '';
  return link('install',icon('install',19)+'Установить приложение','gt-install-link');
 }
 function page(){
   const home=link('','На главную','btn primary');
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
   <p>${installed()?'Приложение уже открыто.':'Открывайте гид с главного экрана в отдельном окне. Установка бесплатна.'}</p>
   <div class="row">${installed()?home:`<button type="button" class="btn primary" data-action="install-go" ${promptEvent?'':'hidden'}>${icon('install',20)}Установить</button>${btn('install-copy',icon('copy',18)+'Скопировать ссылку','btn')}`}</div>
   <p role="status" id="install-status"></p></div></div>
   ${installed()?'':`<div class="install-hint"><b>Открыли из Telegram?</b> Перейдите в браузер через меню сообщения или скопируйте ссылку и откройте её в Safari либо Chrome.</div>
   <div class="install-platforms">${ios&&!android?iPhone+google:google+iPhone}</div>`}
   <p class="hint">После первой загрузки каталог и описания доступны без сети. Для входа, отзывов, синхронизации и загрузки новых фотографий нужен интернет.</p>
   </section>`;
 }
 async function action(k){
   const line=$('#install-status',main);
   if(!line)return;
   if(k==='install-copy'){
     try{await navigator.clipboard.writeText(root.href);line.textContent='Ссылка скопирована'}
     catch{line.textContent=root.href}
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
