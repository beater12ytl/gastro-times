'use strict';
window.PORTABLE=true;
window.GALLERY_VARIANT='inline';
window.MEDIA={};
// On phones with an old or disabled WebView the guide may fail before the first render.
window.setTimeout(function(){
  var mainView=document.querySelector('main');
  if(mainView&&!mainView.firstElementChild){
    mainView.innerHTML='<h1>Гид пока не открылся</h1><p>Проверьте обновления Android System WebView и Chrome на телефоне.</p><p><a class="btn primary" href="https://gastrotimes.ru/">Открыть сайт</a></p>';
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
  function about(){
    const state=request('version')||'Встроенный каталог';
    return `<section class="install-hint"><b>Gastro Times для Android · 1.1.0</b>
     <p id="gt-content-state">${safe(state)}</p>
     <p>Каталог и оформление обновляются при запуске. Без сети доступна последняя сохранённая версия.</p>
     <button type="button" class="btn" id="gt-refresh">Проверить обновления</button>
     <p><a class="textlink" href="https://gastrotimes.ru/install/">Страница установки ↗</a></p></section>`;
  }
  document.addEventListener('click',e=>{if(e.target.id==='gt-refresh')request('check')});
  return Object.freeze({session,open,back:dismiss,request,about});
})();
