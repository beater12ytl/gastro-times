'use strict';
window.PORTABLE=true;
window.GALLERY_VARIANT='inline';
window.MEDIA={};
// On phones with an old or disabled WebView the guide may fail before the first render.
window.setTimeout(function(){
  var mainView=document.querySelector('main');
  if(mainView&&!mainView.firstElementChild){
    mainView.innerHTML=document.documentElement.lang==='en'
      ?'<h1>Couldn’t open the guide</h1><p>Check for updates to Android System WebView and Chrome on your phone.</p><p><a class="btn primary" href="https://gastrotimes.site/">Open website</a></p>'
      :'<h1>Гид пока не открылся</h1><p>Проверьте обновления Android System WebView и Chrome на телефоне.</p><p><a class="btn primary" href="https://gastrotimes.site/">Открыть сайт</a></p>';
  }
},12500);
const GTPhone=window.GTPhone=(()=>{
  const request=(command,value='')=>window.prompt('gt.'+command,value);
  const release='__GT_APK_VERSION__';
  const device=/\bGastroTimes\/(\d+\.\d+(?:\.\d+)?)(?=\s|$)/.exec(navigator.userAgent)?.[1];
  const installed=device&&device.split('.').length===2?device+'.0':device;
  const download='https://gastrotimes.site/downloads/Gastro-Times-'+release+'.apk';
  function newer(a,b){
    const left=a.split('.').map(Number),right=b.split('.').map(Number);
    for(let i=0;i<3;i++)if(left[i]!==right[i])return left[i]>right[i];
    return false;
  }
  const available=!!installed&&newer(release,installed);
  let native;
  function updater(){
    if(native===undefined)native=request('updater')==='native';
    return native;
  }
  function updateLink(){
    const label=icon('install',20)+gtL('Обновить','Update');
    return updater()?`<button type="button" class="btn primary" data-apk-update>${label}</button>`:
      `<a href="${download}" class="btn primary" data-apk-update>${label}</a>`;
  }
  const steps=()=>updater()
    ?gtL('Gastro Times скачает и проверит обновление. Подтвердите установку в окне Android.','Gastro Times will download and verify the update. Confirm installation when Android asks.')
    :gtL('Скачайте APK, откройте файл и подтвердите обновление. Удалять приложение не нужно.','Download and open the APK, then confirm the update. There’s no need to uninstall the app.');
  let offered=false;
  // Only on startup, never on a rerender or when returning from the browser.
  function offerUpdate(){
    if(!available||offered||navigator.onLine===false||document.querySelector('dialog[open]'))return;
    offered=true;
    popup(`<div class="gt-app-release">
      <img src="assets/brand/app-192.png" width="56" height="56" alt="">
      <div class="eyebrow">${gtL('Новая версия','New version')}</div>
      <h2 id="gt-release-title" tabindex="-1">Gastro Times ${release}</h2>
      <p>${steps()}</p>
      <div class="stack">${updateLink()}${btn('close',gtL('Позже','Later'),'textlink')}</div>
    </div>`,'gt-app-release-dialog');
    dialog.setAttribute('aria-labelledby','gt-release-title');
    dialog.querySelector('#gt-release-title').focus({preventScroll:true});
    dialog.addEventListener('close',()=>dialog.removeAttribute('aria-labelledby'),{once:true});
  }
  const session={
    getItem(){return request('restore')||null},
    setItem(key,value){request('save',value)},
    removeItem(){request('logout')}
  };
  function dismiss(){
    if(typeof Paper!=='undefined'&&Paper.back())return true;
    const album=document.querySelector('dialog.album[open]');
    if(album){album.querySelector('[data-photo="close"]').click();return true}
    if(dialog.open){
      if(!Account.locked()&&!Reviews.locked())dialog.close();
      return true;
    }
    const menu=document.querySelector('[data-action="cities"][aria-expanded="true"]');
    if(menu){hideMenu();return true}
    return false;
  }
  function open(path){
    if(Account.locked()||Reviews.locked())return;
    if(document.querySelector('dialog.album[open]'))dismiss();
    if(dialog.open)dialog.close();
    if(path==='near'){Geo.start();return}
    if(path===current&&Array.from(params.keys()).every(k=>k==='page')){window.scrollTo(0,0);return}
    navigate(path);
  }
  function versionLabel(state){
    if(!window.GTEN)return state;
    const updated=/^Обновлено (\d{2})\.(\d{2})\.(\d{4}) · доступно без интернета$/.exec(state);
    if(updated){
      const date=new Date(+updated[3],+updated[2]-1,+updated[1]);
      return 'Updated '+date.toLocaleDateString(window.GTLocale,{day:'numeric',month:'long',year:'numeric'})+' · available offline';
    }
    return ({
      'Встроенный каталог':'Built-in guide',
      'Встроенный каталог · доступен без интернета':'Built-in guide · available offline',
      'Обновление готово. Применится при следующем запуске.':'Update ready. Reopen the app to use the new version.',
      'Установлена последняя версия каталога':'Your guide is up to date.',
      'Не удалось обновить гид. Сохранённая версия доступна.':'Couldn’t update the guide. You can still use the saved version.',
      'Обновление загружено':'Update downloaded.',
      'Обновление готово':'Update ready.',
      'Уже проверяем обновления…':'Already checking for updates…',
      'Проверяем обновления…':'Checking for updates…'
    })[state]||state;
  }
  function about(){
    const state=versionLabel(request('version')||'Встроенный каталог');
    const modern=installed&&!newer('1.2.0',installed);
    const stats=modern&&request('analytics');
    // Both APK releases write the result of a manual check directly into this node.
    if(window.GTEN)requestAnimationFrame(()=>{
      const field=document.getElementById('gt-content-state');
      if(!field)return;
      new MutationObserver(()=>{
        const label=versionLabel(field.textContent);
        if(label!==field.textContent)field.textContent=label;
      }).observe(field,{childList:true});
    });
    return `<section class="install-hint"><b>${gtL('Gastro Times для Android','Gastro Times for Android')}${installed?' · '+safe(installed):''}</b>
     ${available?`<div class="gt-apk"><strong>${gtL('Доступна версия','New version')} ${release}</strong>
       ${updateLink()}<small>${steps()}</small></div>`:''}
     <p>${gtL('Городов','Cities')} · ${cities.length} &nbsp; ${gtL('Заведений','Places')} · ${places.length}</p>
     ${installed&&!newer('1.3.1',installed)?`<button type="button" class="textlink" id="gt-share-app">${icon('share',18)}${gtL('Поделиться приложением','Share app')}</button>`:''}
     <p id="gt-content-state">${safe(state)}</p>
     <p>${gtL('Каталог и оформление обновляются при запуске. Без сети доступна последняя сохранённая версия.','The guide and its interface update when you open the app. You can use the last saved version offline.')}</p>
     <button type="button" class="btn" id="gt-refresh">${gtL('Проверить обновления каталога','Check for catalogue updates')}</button>
     ${stats?`<p>${gtL('Яндекс Метрика учитывает открытия экранов приложения без записи действий в Вебвизоре. Вы можете отключить статистику на этом устройстве.','Yandex Metrica counts screen views in the app. Session Replay is off. You can turn off analytics on this device.')}</p>
        <label><input id="gt-analytics" type="checkbox" ${stats==='on'?'checked':''}> ${gtL('Отправлять статистику приложения','Share app analytics')}</label>`:''}
     <p><a class="textlink" href="https://gastrotimes.site/install/">${gtL('Страница установки','Installation page')} ↗</a></p></section>`;
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('#gt-share-app'))request('shareApp',window.GTEN?'en':'ru');
    if(e.target.id==='gt-refresh')request('check');
    if(available&&e.target.closest('[data-apk-update]')){
      if(dialog.open)dialog.close();
      if(navigator.onLine===false){
        e.preventDefault();
        toast(gtL('Для скачивания APK подключитесь к интернету','Connect to the internet to download the APK'));
      }else if(updater()){
        e.preventDefault();
        const theme=window.GTPrefs?.theme==='dark'?'dark':'light';
        // Paint the guide after closing the notice, before Android opens its progress window.
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          if(!document.hidden&&request('apk',[release,window.GTEN?'en':'ru',theme].join('|'))!=='ok')
            toast(gtL('Повторите попытку в разделе «О гиде»','Try again in About the guide'));
        }));
      }
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='gt-analytics')e.target.checked=request('analytics',e.target.checked?'on':'off')==='on';
  });
  return Object.freeze({session,open,back:dismiss,request,about,offerUpdate,updateLink,canShowPhotos:!!installed&&!newer("1.3.2",installed)});
})();
