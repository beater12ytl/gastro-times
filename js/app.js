"use strict";
history.scrollRestoration='manual';
function pathOf(url){
 if(url.searchParams.has('page'))return internalPath(url.searchParams.get('page'));
 if(window.GTPhone||url.protocol==='file:')return window.START_PATH||'';
 const path=url.pathname.slice(rootURL.pathname.length).replace(/(?:index\.html)?\/?$/,'').replace(/\/$/,'');
 try{return internalPath(decodeURIComponent(path).replace(/^en(?:\/|$)/,''))}catch{return path}
}
const startPath=()=>pathOf(new URL(location.href));
if(!window.GTPhone&&qs.has('page')&&isPublicPath(qs.get('page'))){
 const pretty=linkURL(qs.get('page'),Object.fromEntries(qs));
 history.replaceState(history.state,'',pretty+location.hash);
}
function navigate(path='',query={}){go(linkURL(path,query))}
function go(href){
 if(dialog.open)dialog.close();
 history.replaceState({...history.state,scroll:window.scrollY},'');
 try{history.pushState({scroll:0},'',href)}catch{location.assign(href);return}
 render()
}
function render(scroll=0){
 Paper.destroy();
 Gallery.destroy();
 if(dialog.open)dialog.close();
 if(destroyMap){destroyMap();destroyMap=null}
 pageLimit=Math.max(12,history.state?.limit||12);params=new URLSearchParams(location.search);current=startPath();
 if(isPaperPost(current))current=current.toLowerCase();
 Geo.prepare();
 let [kind,id]=current.split('/'),content,route=routes.find(r=>r.id===id),s=G.selections.find(c=>c.id===id),place=find(id);
 activeCity=kind==='near'?Geo.city():cityOf(id)?.key||place?.city||route?.city||cityOf(params.get('city'))?.key||'';
 header();
 if(!kind)content=home();
 else if(kind==='place'&&place)content=detail(place);
 else if(kind==='city'&&cityOf(id))content=catPage(id);
 else if(kind==='catalog')content=catPage('');
 else if(kind==='category'&&+id>0&&categories[id])content=catPage('',+id);
 else if(kind==='map'&&cityOf(id))content=catPage(id,null,true);
 else if(kind==='routes'||kind==='route'&&route)content=routesPage(activeCity||cities[0].key,route);
 else if(kind==='collections')content=heading(gtL('Идеи для прогулки',"Ideas for a walk"),gtL('Подборки редакции',"Editors’ collections"))+collectionGrid();
 else if(kind==='collection'&&s)content=collectionPage(s);
 else if(kind==='about')content=about();
 else if(kind==='passport')content=passport();
 else if(kind==='achievements')content=heading(G.title,gtL('Мои штампы',"My stamps"),gtL('Достижения зависят от отметок в паспорте.',"Your passport stamps unlock achievements."),link('passport',gtL('Мой паспорт',"My passport"),'textlink'))+Awards.list();
 else if(kind==='install')content=Install.page();
 else if(kind==='paper')content=Paper.page(current);
 else if(kind==='favorites')content=Account.favorites();
 else if(kind==='profile')content=Account.page();
 else if(kind==='near')content=Geo.page();
 else content=heading(G.title,gtL('Страница не найдена',"Page not found"))+link('',gtL('На главную',"Go home"),'btn');
 const personal = ['profile','passport','favorites','achievements','near','map'].includes(kind);
 if(personal)main.classList.add('ym-hide-content','ym-disable-clickmap');
 main.classList.remove('arrive');main.innerHTML=content;main.dataset.page=kind||'home';
 if(!personal)main.classList.remove('ym-hide-content','ym-disable-clickmap');
 if(kind==='place'&&place)Gallery.mount(place);
 if(kind==='route'&&route)mountWalk(route);
 Reviews.mount();
 refresh();updateBadges();
 const headingText=kind==='profile'?gtL('Профиль','Profile'):$('h1',main)?.textContent;
 document.title=(kind&&headingText?headingText:gtL('Гастрономический гид',"Restaurant guide"))+' · '+G.title;
 if(window.GTSeo)GTSeo.update(current,params);
 if(kind==='paper')Paper.mount(current,scroll);
 window.GTPageView?.();
 main.getBoundingClientRect();main.classList.add('arrive');window.scrollTo(0,scroll)
}
window.addEventListener('popstate',e=>render(e.state?.scroll||0));
function hideMenu(){
 const t=$('[data-action="cities"]');if(t){t.setAttribute('aria-expanded','false');t.nextElementSibling.hidden=true}
}
function switchPage(){
 const f=filterValues(),map=current.startsWith('map/');
 const city=activeCity||f.city;delete f.city;
 if(city||map)navigate((map?'city/':'map/')+city,f);
 else popup(`<h2>${gtL("Какой город показать?","Which city would you like to see?")}</h2><div class="stack">${cities.map(c=>link('map/'+c.key,c.name,'btn',f)).join('')}</div>`)
}
function handleAction(b){
 const v=b.dataset.value,action=b.dataset.action;
 if(action.startsWith('geo-'))return Geo.action(action,v);
 if(['account','auth-login','auth-register','reveal','logout','account-avatar','account-sync'].includes(action))return Account.action(action);
 if(action.startsWith('review-'))return Reviews.action(action,v,b);
 if(action.startsWith('install-'))return Install.action(action);
 switch(action){
  case 'cities': {let list=b.nextElementSibling;list.hidden=!list.hidden;b.setAttribute('aria-expanded',!list.hidden);break}
  case 'close':dialog.close();break;
  case 'menu':popup(`<nav class="phone">${brand()}<div class="gt-phone-tools">${nearButton()}${btn('account',Account.logged()?gtL('Мой профиль',"My profile"):gtL('Войти',"Sign in"),'textlink')}</div>${GTPrefs.button('phone')}${Install.link()}<div class=phone-cities>${cityLinks()}</div>${link('catalog',gtL('Все места',"All places"))}${link('collections',gtL('Подборки',"Collections"))}${link('routes/'+(activeCity||cities[0].key),gtL('Маршруты',"Routes"))}${link('map/'+(activeCity||cities[0].key),gtL('Карта',"Map"))}${link('passport',gtL('Гастрономический паспорт',"Food passport"))}${link('about',gtL('О гиде',"About the guide"))}${telegram()}</nav>`);break;
  case 'prefs':GTPrefs.open();break;
  case 'search':search();break;
  case 'filters':$('#filters').classList.toggle('expanded');b.setAttribute('aria-expanded',$('#filters').classList.contains('expanded'));break;
  case 'switch':switchPage();break;
  case 'clear':navigate($('#filters').dataset.fixed?(current.startsWith('map/')?'map/':'city/')+$('#filters').dataset.fixed:'catalog');break;
  case 'more':pageLimit+=12;history.replaceState({...history.state,limit:pageLimit},'');displayMore();break;
  case 'visit':case 'save':Account.change(b,action,v);break;
  case 'share':share(v);break;
  case 'copy':{const copy=$('#shareurl');copy.select();const done=()=>{b.textContent=copy.tagName==='TEXTAREA'?gtL('Текст скопирован',"Text copied"):gtL('Ссылка скопирована',"Link copied")};
   const fallback=()=>{try{if(document.execCommand('copy'))return done()}catch{}b.textContent=gtL('Скопируйте выделенную ссылку',"Copy the selected link")};
   if(navigator.clipboard)navigator.clipboard.writeText(copy.value).then(done,fallback);else fallback();break}
  case 'native':navigator.share({title:document.title,[$('#shareurl').tagName==='TEXTAREA'?'text':'url']:$('#shareurl').value}).catch(()=>{});break;
  case 'roll':roulette(true);break;
  case 'again':roulette(false);roll();break;
  case 'adjust':roulette(false);break;
  case 'quiz':quiz={};step=0;ask();break;
  case 'answer':quiz[questions[step][0]]=v;if(++step===questions.length)answers();else ask();break;
  case 'previous':if(step>0)step--;ask();break
 }
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[data-nav]'),b=e.target.closest('button[data-action]');
 if(!e.target.closest('.city-menu'))hideMenu();
 if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
  e.preventDefault();
  if(current==='near'&&a.closest('.city-menu,.phone-cities')){
   const path=pathOf(new URL(a.href));
   if(path?.startsWith('city/')){
    if(dialog.open)dialog.close();
    return Geo.select(path.slice(5));
   }
  }
  go(a.href)
 }
 else if(b)handleAction(b)
 if(b?.dataset.action==='menu')$('.phone .gt-phone-tools')?.insertAdjacentHTML('afterend',link('paper',icon('paper',20)+gtL('Газета',"Journal"),'gt-install-link'));
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideMenu()});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='gt-review-form')return Reviews.submit(e.target);
 if(e.target.id==='gt-auth')return Account.submit(e.target);
 if(e.target.id==='roll')roll();
 if(e.target.id==='global')navigate('catalog',{q:$('#global input').value})
});
document.addEventListener('input',e=>{
 if(e.target.closest('.gt-city-search'))filterCities(e.target);
 if(e.target.closest('#global'))searchResults();
 if(e.target.matches('#filters input'))refresh(true)
});
document.addEventListener('change',e=>{
 const jump=e.target.closest('.city-jump');
 if(jump){
  const key=e.target.value,{path,all,collection}=jump.dataset;
  if(jump.hasAttribute('data-geo-city'))return key?Geo.select(key):Geo.action('geo-clear');
  if(collection==='1')navigate(path,{city:key});
  else navigate(key?path+'/'+key:all);
  return;
 }
 if(e.target.matches('#filters select')){
  if(e.target.name==='city'||!$('#filters').dataset.fixed&&e.target.name==='cat'){
    const f=filterValues(),path=f.cat?'category/'+f.cat:'catalog';delete f.cat;
    if(e.target.name==='city'){f.cuisine='';f.tag='';f.budget=''}const oldY=scrollY;navigate(path,f);$('#filters').classList.add('expanded');$('#filters .more-filters').setAttribute('aria-expanded','true');window.scrollTo(0,oldY)
  }else refresh(true)
 }
 if(e.target.matches('#roll select')){
   if(e.target.name==='city')$('#roll select[name=budget]').closest('label').outerHTML=factor('budget',budgetLabel(e.target.value),budgetOptions(e.target.value));
   pool()
 }
});
dialog.addEventListener('click',e=>{if(e.target===dialog&&!Account.locked()&&!Reviews.locked()){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
dialog.addEventListener('close',()=>{if(!dialog.open){clearTimeout(timer);dialog.replaceChildren()}});
Account.boot().then(()=>render());
