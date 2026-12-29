"use strict";
const Install=(()=>{
 let promptEvent=null;
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/android/i.test(navigator.userAgent);
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const root=new URL('.',document.baseURI);
 function linkItem(){
  if(installed()&&!android)return '';
  if(installed()&&android)return link('install',icon('install',19)+gtL('Скачать APK для Android',"Download APK for Android"),'gt-install-link');
  return link('install',icon('install',19)+gtL('Установить приложение',"Install the app"),'gt-install-link');
 }
 function page(){
   const home=link('',gtL('На главную',"Go home"),'btn primary');
   const apk='downloads/Gastro-Times-1.3.2.apk';
   const direct=ios?'':`<div class="gt-apk">
    <a class="btn primary" href="${apk}" download="Gastro-Times-1.3.2.apk">${icon('install',20)}${gtL("Скачать","Download")} APK ${gtL("для","for")} Android</a>
    <small>Android ${gtL("8.0 и новее · 1.3.2 · 74,3 МБ","8.0 and up · 1.3.2 · 74.3 MB")}</small>
   </div>`;
   const methods=`<button type="button" class="btn ${ios?'primary':''}" data-action="install-go" ${promptEvent?'':'hidden'}>${icon('install',20)}${ios?gtL('Установить',"Install"):gtL('На главный экран',"Add to Home Screen")}</button>${btn('install-copy',icon('copy',18)+gtL('Скопировать ссылку',"Copy link"),'btn')}`;
   const iPhone=`<article><h2>iPhone ${gtL("и","and")} iPad</h2><ol>
    <li>${gtL("Откройте гид в","Open the guide in")} <b>Safari</b>.</li>
    <li>${gtL("Нажмите «Поделиться» и выберите","Tap Share, then choose")} <b>${gtL("«На экран „Домой“»","Add to Home Screen")}</b>.</li>
    <li>${gtL("Если есть переключатель «Открыть как веб-приложение», включите его. Нажмите","If you see an “Open as Web App” switch, turn it on. Tap")} <b>${gtL("«Добавить»","Add")}</b>.</li></ol></article>`;
   const google=`<article><h2>Android</h2><ol>
    <li>${gtL("Откройте гид в","Open the guide in")} <b>Chrome</b>.</li>
    <li>${gtL("Откройте меню","Open the menu in")} <b>⋮</b> ${gtL("и выберите «Установить приложение» или «Добавить на главный экран».","and choose “Install app” or “Add to Home screen”.")}</li>
    <li>${gtL("Подтвердите установку. Значок","Confirm installation. The")} <b>Gastro Times</b> ${gtL("появится на телефоне.","icon will appear on your phone.")}</li></ol></article>`;
   return `<section class="gt-install"><div class="gt-install-head">
   <img width="112" height="112" src="assets/brand/app-192.png" alt="">
   <div><div class="eyebrow">Gastro Times</div><h1>${gtL("Гид на телефоне","The guide on your phone")}</h1>
   <p>${ios?(installed()?gtL('Приложение уже открыто.',"You’re already using the app."):gtL('Открывайте гид с главного экрана в отдельном окне. Установка бесплатна.',"Launch the guide from your home screen in a separate window. Installation is free.")):gtL('На Android каталог и поиск работают без интернета. При подключении к сети гид загружает обновления.',"On Android the catalogue and search work offline. The guide downloads updates when you connect.")}</p>
   ${direct}
   <div class="row">${installed()?home:methods}</div>
   <p role="status" id="install-status"></p></div></div>
   ${ios?'':`<div class="gt-apk-help"><h2>${gtL("Как установить","How to install")} APK</h2>
    <p>${gtL("Откройте скачанный файл на телефоне и нажмите «Установить». Если","Open the downloaded file on your phone and tap Install. If")} Android ${gtL("запросит разрешение, дайте его только для этого браузера или файлового менеджера. После установки разрешение можно отключить.","asks for permission, grant it only to this browser or file manager. You can turn it off afterwards.")}</p>
    <p>${gtL("Если у вас уже есть Gastro Times, откройте скачанный APK и выберите «Обновить». Удалять приложение не нужно.","If you already have Gastro Times, open the downloaded APK and tap Update. There’s no need to uninstall the app.")}</p>
    <p>${gtL("Начиная с версии 1.3.0 следующие обновления APK можно скачивать прямо в Gastro Times. Нажмите «Обновить». При первом обновлении Android может попросить разрешить установку из этого источника для Gastro Times. Вернитесь в приложение и подтвердите установку.","Starting with version 1.3.0, future APK updates download inside Gastro Times. Tap Update. The first time, Android may ask you to allow installs from this source for Gastro Times. Return to the app and confirm installation.")}</p>
    <p>${gtL("Каталог и интерфейс обновляются автоматически при запуске. Без интернета можно пользоваться сохранённой версией.","The catalogue and interface update automatically on launch. The saved guide works offline.")}</p>
    <p>${gtL("В разделе «О гиде» можно проверить обновления и отключить отправку статистики просмотров в Яндекс Метрику.","In About the guide, you can check for updates and turn off screen view analytics from Yandex Metrica.")}</p></div>`}
   ${installed()?'':`<div class="install-hint"><b>${gtL("Открыли из","Opened in")} Telegram?</b> ${gtL("Перейдите в браузер через меню сообщения или скопируйте ссылку и откройте её в","Use the message menu to open a browser, or copy the link and open it in")} Safari ${gtL("либо","or")} Chrome.</div>
   ${ios?'':gtL('<h2 class="gt-web-heading">Добавить сайт на главный экран</h2>',"<h2 class=\"gt-web-heading\">Add the website to your home screen</h2>")}
   <div class="install-platforms">${ios&&!android?iPhone+google:google+iPhone}</div>`}
   <p class="hint">${gtL("После первой загрузки каталог и описания доступны без сети. Для входа, отзывов, синхронизации и загрузки новых фотографий нужен интернет.","After the first load you can browse the catalogue and descriptions offline. You need a connection to sign in, read reviews, sync and load new photos.")}</p>
   </section>`;
 }
 async function action(k){
   const line=$('#install-status',main);
   if(!line)return;
   if(k==='install-copy'){
     const url=ios?linkURL(''):linkURL('install');
     try{await navigator.clipboard.writeText(url);line.textContent=gtL('Ссылка скопирована',"Link copied")}
     catch{line.textContent=url}
   }else if(k==='install-go'&&promptEvent){
     const event=promptEvent;promptEvent=null;
     const button=$('[data-action="install-go"]',main);if(button)button.hidden=true;
     try{
       await event.prompt();
       const choice=await event.userChoice;
       if(choice.outcome!=='accepted')line.textContent=gtL('Вы можете установить гид позже через меню браузера.',"You can install the guide later from your browser menu.");
     }catch{line.textContent=gtL('Установите гид через меню браузера по инструкции ниже.',"Follow the steps below to install from the browser menu.")}
   }
 }
 window.addEventListener('beforeinstallprompt',event=>{
   event.preventDefault();promptEvent=event;
   const button=$('[data-action="install-go"]',main);if(button)button.hidden=false;
 });
 window.addEventListener('appinstalled',()=>{
   promptEvent=null;
   const line=$('#install-status',main);
   if(line)line.textContent=gtL('Приложение установлено',"App installed");
   toast(gtL('Gastro Times установлен',"Gastro Times installed"));
 });
 if('serviceWorker' in navigator&&location.protocol==='https:'){
   window.addEventListener('load',()=>{
     navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname,updateViaCache:'none'}).catch(()=>{
       const status=$('#install-status',main);
       if(status)status.textContent=gtL('Сохранение каталога без сети сейчас недоступно.',"Offline storage is currently unavailable.");
     });
   },{once:true});
 }
 return {link:linkItem,page,action};
})();
