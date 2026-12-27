'use strict';
window.PORTABLE=true;
window.GALLERY_VARIANT='inline';
window.MEDIA={};
// On phones with an old or disabled WebView the guide may fail before the first render.
window.setTimeout(function(){
  var mainView=document.querySelector('main');
  if(mainView&&!mainView.firstElementChild){
    mainView.innerHTML=document.documentElement.lang==='en'
      ?'<h1>Couldn’t open the guide</h1><p>Check for updates to Android System WebView and Chrome on your phone.</p><p><a class="btn primary" href="https://gastrotimes.ru/">Open website</a></p>'
      :'<h1>Гид пока не открылся</h1><p>Проверьте обновления Android System WebView и Chrome на телефоне.</p><p><a class="btn primary" href="https://gastrotimes.ru/">Открыть сайт</a></p>';
  }
},12500);
const GTPhone=window.GTPhone=(()=>{
  const request=(command,value='')=>window.prompt('gt.'+command,value);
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
    // APK 1.1.0 writes the result of a manual check directly into this node.
    if(window.GTEN)requestAnimationFrame(()=>{
      const field=document.getElementById('gt-content-state');
      if(!field)return;
      new MutationObserver(()=>{
        const label=versionLabel(field.textContent);
        if(label!==field.textContent)field.textContent=label;
      }).observe(field,{childList:true});
    });
    return `<section class="install-hint"><b>${gtL('Gastro Times для Android','Gastro Times for Android')} · 1.1.0</b>
     <p id="gt-content-state">${safe(state)}</p>
     <p>${gtL('Каталог и оформление обновляются при запуске. Без сети доступна последняя сохранённая версия.','The guide and its interface update when you open the app. You can use the last saved version offline.')}</p>
     <button type="button" class="btn" id="gt-refresh">${gtL('Проверить обновления','Check for updates')}</button>
     <p><a class="textlink" href="https://gastrotimes.ru/install/">${gtL('Страница установки','Installation page')} ↗</a></p></section>`;
  }
  document.addEventListener('click',e=>{if(e.target.id==='gt-refresh')request('check')});
  return Object.freeze({session,open,back:dismiss,request,about});
})();
