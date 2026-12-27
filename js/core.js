"use strict";
const G=window.GUIDE, places=window.PLACES, {routes,selections}=window.EDITORIAL;
const cities=G.cities, categories=G.categories, occasions=G.occasions;
const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>Array.from(el.querySelectorAll(s));
const main=$('main'), dialog=$('dialog'), local=true, rootURL=new URL('.',document.baseURI);
if(!window.GTPhone&&!document.querySelector('base')){
 const anchor=document.createElement('base');anchor.href=rootURL.href;document.head.prepend(anchor);
}
const safe=s=>String(s??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ext=(url,content,cl='')=>/^https?:\/\//.test(url)?`<a class="${cl}" href="${safe(url)}" target="_blank" rel="noopener noreferrer">${content}</a>`:'';
const currency=key=>cityOf(key)?.currency||'RUB';
const units={RUB:'₽',BYN:'BYN',AMD:'֏',KZT:'₸',GEL:'₾',AZN:'₼',UZS:gtL('сум',"UZS"),KGS:gtL('сом',"KGS"),TJS:gtL('сомони',"TJS"),MDL:gtL('лей',"MDL"),TMT:gtL('ман.',"TMT")};
const price=(v,city)=>v?Number(v).toLocaleString(GTLocale)+' '+units[currency(city)]:gtL('Чек не указан',"Price unavailable");
const bill=p=>p.price?'≈ '+price(p.price,p.city):gtL('Чек не указан',"Price unavailable");
const cityOf=k=>cities.find(c=>c.key===k), find=id=>places.find(p=>p.id===id);
const normalize=t=>t.toLowerCase().replace(/ё/g,'е').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zа-я0-9]+/g,' ').trim();
const noun=n=>GTEN?(n===1?"place":"places"):n%100>=11&&n%100<=14?gtL('мест',"places"):n%10===1?gtL('место',"place"):[2,3,4].includes(n%10)?gtL('места',"places"):gtL('мест',"places");
const count=n=>`${n.toLocaleString(GTLocale)} ${noun(n)}`;
const niceDate=s=>GTEN?new Date(s+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):s.split('-').reverse().join('.');
const storage={
 get(key){try{return new Set(JSON.parse(localStorage.getItem('pv.v1.'+key)||'[]').filter(find))}catch{return new Set()}},
 put(key,set){try{
   const k='pv.v1.'+key;
   // Keep visits to retired addresses without counting them in the current guide.
   let retired=[];
   try{retired=JSON.parse(localStorage.getItem(k)||'[]').filter(id=>typeof id==='string'&&!find(id))}catch{}
   localStorage.setItem(k,JSON.stringify([...new Set([...set,...retired])]));return true
 }catch{return false}}
};
let saved=storage.get('saved'), been=storage.get('been'), current='',params,activeCity='',destroyMap,toastTimer,viewPlaces=[],pageLimit=12;
let qs=new URLSearchParams(location.search);
const utm=Object.fromEntries([...qs].filter(([k])=>/^utm_[a-z0-9_]+$/i.test(k)));
if(Object.keys(utm).length)try{sessionStorage.setItem('pv.campaign',JSON.stringify(utm))}catch{}
const publicPaths=new Set(['catalog','about','collections','install','paper',
 ...cities.flatMap(c=>['city/'+c.key,'routes/'+c.key]),...places.map(p=>'place/'+p.id),
 ...routes.map(r=>'route/'+r.id),...G.selections.map(s=>'collection/'+s.id),
 ...categories.slice(1).map((_,i)=>'category/'+(i+1))]);
const isPaperPost=path=>/^paper\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(path);
const isPublicPath=path=>publicPaths.has(path)||isPaperPost(path);
const linkURL=(path='',query={},share=false)=>{
 const url=share&&window.GTPhone?new URL('https://gastrotimes.ru/'):new URL(rootURL.href);
 if(isPublicPath(path)&&(!window.GTPhone||share)&&url.protocol!=='file:')url.pathname+=path+'/';
 else if(path)url.searchParams.set('page',path);
 for(let [k,v] of Object.entries({...utm,...query}))if(k!=='page'&&v!==''&&v!=null)url.searchParams.set(k,v);
 return url.href;
};
function link(path,text,cl='',q={}){return `<a href="${safe(linkURL(path,q))}" data-nav class="${cl}">${text}</a>`}
function btn(action,content,cl='',data='',label=''){return `<button type="button" class="${cl}" data-action="${action}" data-value="${safe(data)}" ${label?'aria-label="'+safe(label)+'" title="'+safe(label)+'"':''}>${content}</button>`}
const brand=()=>link('',logoArt+'<span class="sr">'+safe(G.title)+'</span>','brand');
const picture=(name,cl='',alt='',lazy=true)=>{
 const file='assets/'+name+'.webp';
 return '<img draggable="false" class="'+cl+'" src="'+(window.MEDIA?.[file]||file)+'" alt="'+safe(alt)+'" '+(lazy?'loading="lazy"':'')+' decoding="async">';
};
function venuePicture(p,lazy=true){
 const file='assets/venues/'+p.id+'.webp';
 return '<img draggable="false" class="venue-art" src="'+(window.MEDIA?.[file]||file)+gtL('" alt="Карандаш и акварель · ',"\" alt=\"Pencil and watercolour · ")+safe(p.name)+'" width="366" height="366" '+(lazy?'loading="lazy"':'')+' decoding="async">';
}
const nearButton=(cl='textlink gt-locate')=>btn('geo-start',icon('locate',20)+gtL('Рядом со мной',"Near me"),cl);
const cityLinks=()=>cities.map(c=>link('city/'+c.key,c.name)).join('');
const gnav=()=>`<div class="city-menu"><button aria-expanded="false" data-action="cities">${gtL("Города","Cities")} ${icon('down',15)}</button><div hidden>${nearButton('gt-city-near')}${cityLinks()}${link('catalog',gtL('Все места',"All places"))}</div></div>${link('collections',gtL('Подборки',"Collections"))}${link('routes/'+(activeCity||cities[0].key),gtL('Маршруты',"Routes"))}${link('map/'+(activeCity||cities[0].key),gtL('Карта',"Map"))}${link('paper',gtL('Газета',"Journal"),'gt-paper-tab')}`;
const telegram=()=>G.telegram?ext(G.telegram,icon('telegram',18)+'Telegram','textlink'):'';
function header(){
 $('header').innerHTML=`<div class="wrap mast">${brand()}<nav aria-label="${gtL("Основное меню","Main menu")}">${gnav()}</nav><div class="utilities">${btn('search',icon('search',24),'ico','',gtL('Поиск',"Search"))}${link('favorites',icon('heart',24)+gtL('<span class="sr">Избранное</span><i class="badge"></i>',"<span class=\"sr\">Favourites</span><i class=\"badge\"></i>"),'ico saved-link')}${link('passport',icon('passport',21)+gtL('Паспорт',"Passport"),'passport-link')}${Account.head()}${GTPrefs.button('mast')}${btn('menu',icon('menu',24),'ico mobile-nav','',gtL('Меню',"Menu"))}</div></div>`;
 $('footer').innerHTML=`<div class="wrap foot">${brand()}${link('about',gtL('О гиде',"About the guide"))}${btn('account',Account.logged()?gtL('Мой профиль',"My profile"):gtL('Войти',"Sign in"),'foot-profile')}${link('catalog',gtL('Все места',"All places"))}${link('passport',gtL('Гастрономический паспорт',"Food passport"))}${Install.link()}${GTPrefs.button('foot')}${telegram()}${G.collaboration?ext(G.collaboration,gtL('Сотрудничество',"Partnerships")):''}<div class="credits">© ${G.title} · ${G.updated.slice(0,4)}<br>${gtL("Авторские иллюстрации","Original illustrations")}</div></div>`;

 if(current==='paper'||isPaperPost(current))$('.mast .gt-paper-tab').setAttribute('aria-current',current==='paper'?'page':'location');
 $('footer .foot').insertAdjacentHTML('beforeend',link('paper',gtL('Газета',"Journal"),'gt-paper-footer'));
 if(!window.GTPhone){
   let bar=document.getElementById('gt-nav');
   if(!bar){bar=document.createElement('nav');bar.id='gt-nav';bar.setAttribute('aria-label',gtL('Разделы гида',"Guide sections"));document.body.append(bar)}
   const section=current.split('/')[0];
   const tab=(path,label,pic,selected)=>link(path,icon(pic,21)+label,'gt-dock-item'+(selected?' selected':''));
   bar.innerHTML=tab('',gtL('Гид',"Guide"),'guideHome',!section)+tab('catalog',gtL('Места',"Places"),'guideList',['catalog','category','city','place','map'].includes(section))+
      btn('geo-start',icon('locate',21)+gtL('Рядом',"Nearby"),'gt-dock-item'+(section==='near'?' selected':''))+
      tab('paper',gtL('Газета',"Journal"),'paper',section==='paper')+tab('passport',gtL('Паспорт',"Passport"),'passport',['passport','achievements'].includes(section))+
      tab('profile',gtL('Профиль',"Profile"),'person',['profile','favorites'].includes(section));
   bar.querySelector('.selected')?.setAttribute('aria-current','page');
 }
 updateBadges()
}
function updateBadges(){
 $('.badge').classList.add('ym-hide-content');
 $('.badge').textContent=saved.size||'';
 for(let b of $$('[data-action="save"],[data-action="visit"]')){
  b.classList.add('ym-hide-content','ym-disable-clickmap');
  const isSave=b.dataset.action==='save',on=(isSave?saved:been).has(b.dataset.value);
  const title=isSave?(on?gtL('Убрать из избранного',"Remove from favourites"):gtL('В избранное',"Add to favourites")):(on?gtL('Посещено',"Visited"):gtL('Уже был здесь',"I’ve been here"));
  b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',title);b.title=title;
   if($('span',b))$('span',b).textContent=isSave&&on?gtL('В избранном',"In favourites"):title;
 }
}
function toast(message){
 clearTimeout(toastTimer);let el=$('#toast');el.textContent=message;el.classList.add('visible');
 toastTimer=setTimeout(()=>el.classList.remove('visible'),2700)
}
function popup(html,cl=''){
 dialog.className=(cl+' ym-hide-content ym-disable-clickmap').trim();
 dialog.innerHTML=btn('close',icon('close'),'ico x','',gtL('Закрыть',"Close"))+html;
 for(const field of $$('input,textarea',dialog))field.classList.add('ym-disable-keys');
 for(const form of $$('form',dialog))form.classList.add('ym-disable-submit');
 for(const anchor of $$('a[href]',dialog))anchor.classList.add('ym-disable-tracklink');
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;updateBadges();
 const field=$('input:not([type=file]):not([type=hidden]):not([type=radio]):not([type=range])',dialog);if(field)field.focus();else $('.x',dialog).focus({preventScroll:true})
}
const shareBtn=(path,text=gtL('Поделиться',"Share"))=>btn('share',icon('share',18)+text,'textlink',path,text);
function selection(key){
 if(selections[key])return selections[key].map(find).filter(Boolean);
 return places.filter(p=>({value:p.price&&p.price<=cityOf(p.city).valueLimit,unexpected:p.cat===2,evening:p.cat===3||p.cat===10})[key])
}
function cityTabs(path,active,all=false,collection=false){
 const options=cityOptions.slice(1);
 if(all)options.unshift(['',gtL('Все города',"All cities")]);
 return '<div class="city-jump" data-path="'+safe(path)+'" data-all="'+safe(all||'')+'" data-collection="'+(collection?1:0)+'">'+factor('chooseCity',gtL('Город',"City"),options,active||'')+'</div>';
}
const heading=(label,name,sub='',tools='')=>`<div class="titlebar"><div><div class="eyebrow">${label}</div><h1>${name}</h1>${sub?'<p>'+sub+'</p>':''}</div>${tools}</div>`;
function saveBtn(p,full=false){return btn('save',icon('heart',22)+(full?gtL('<span>В избранное</span>',"<span>Add to favourites</span>"):''),full?'btn':'ico favorite',p.id,gtL('В избранное',"Add to favourites"))}
function cards(items,extra,manage=false){return `<div class="cards">${items.map(p=>`<article class="entry${manage?' gt-managed':''}">
  ${saveBtn(p)}
  ${link('place/'+p.id,`<div class="art">${venuePicture(p)}</div>${typeof extra==='function'?extra(p):''}<div class="meta">${cityOf(p.city).name} · ${safe(p.cuisine)}</div><h3>${safe(p.name)}</h3><p>${safe(p.reason)}</p><div class="card-bot"><span>${bill(p)}</span><span>${safe(categories[p.cat])}</span></div>`)}
  ${manage?btn('visit',icon('visit',18)+gtL('<span>Уже был здесь</span>',"<span>I’ve been here</span>"),'gt-visited',p.id):''}
 </article>`).join('')}</div>`}
function compact(p){
 return link('place/'+p.id,`${venuePicture(p)}<span><b>${safe(p.name)}</b><small>${cityOf(p.city).name} · ${safe(p.cuisine)} · ${bill(p)}</small></span>`,'compact')
}
function collectionGrid(){
 return `<div class="collections">${G.selections.map(c=>link('collection/'+c.id,`${picture(c.art)}<div><h3>${c.title}</h3><p>${c.text}</p></div>`)).join('')}${btn('roll',picture(0)+gtL('<div><h3>Случайное открытие</h3><p>Выберите город и чек. Остальное доверьте случаю.</p></div>',"<div><h3>Surprise me</h3><p>Pick a city and a budget. Leave the rest to chance.</p></div>"))}</div>`
}
function home(){
 return `<section class="hero"><div class="copy"><div class="eyebrow">${gtL("Ресторанный гид","Restaurant guide")}</div>
 <h1>${gtL("У каждого города","Every city has")}<br><em>${gtL("свой вкус","its own flavour")}${underline}</em></h1>
 <p>${count(places.length)} ${gtL("в","in")} ${cities.length} ${(GTEN?cities.length===1:cities.length%10===1&&cities.length%100!==11)?gtL('городе',"city"):gtL('городах',"cities")}${gtL(". От завтрака до ужина.",". From breakfast to dinner.")}</p>
 <div class="row">${btn('roll',icon('random',23)+gtL('Куда пойдём?',"Where shall we go?"),'btn primary')}${btn('quiz',icon('quiz')+gtL('По настроению',"By mood"),'btn')}</div>${nearButton()}</div>
 <div class="scene">${picture('cafe','',gtL('Карандашный набросок летнего кафе с красным навесом, кофе и круассаном',"Pencil sketch of a café with a red awning, coffee and a croissant"),false)}</div></section>
 <section class="cities" id="cities"><div class="section-head"><h2>${gtL("Выберите город","Choose a city")}</h2><i></i>${link('catalog',gtL('Все места',"All places"),'textlink')}</div>
 <div class="postcards">${cities.map(c=>link('city/'+c.key,`<div class="sketch">${picture(c.art,'',c.name,cities.indexOf(c)>3)}</div><div class="caption"><h3>${c.name}</h3><span>${count(places.filter(p=>p.city===c.key).length)}</span></div>`,'postcard')).join('')}</div></section>
 <section class="section"><div class="section-head"><h2>${gtL("Подборки редакции","Editors’ collections")}</h2><i></i>${link('collections',gtL('Все подборки',"All collections"),'textlink')}</div>${collectionGrid()}</section>
 ${G.stories.length?`<section class="section"><h2>${gtL("Истории","Stories")}</h2>${G.stories.map(s=>ext(s.url,`<span>${safe(s.disclosure||gtL('Редакция',"From the editors"))}</span> ${safe(s.title)}`,s.disclosure?'sponsor':'compact')).join('')}</section>`:''}`
}
function about(){
 return heading(G.title,gtL('О гиде',"About the guide"))+`<div class="article prose">
 ${window.GTPageView?`<p>${gtL('На сайте работает Яндекс Метрика с Вебвизором. Мы используем статистику просмотров, кликов и записи сеансов, чтобы улучшать гид.','We use Yandex Metrica with Session Replay to understand page views, clicks and visits and improve the guide.')} ${ext('https://yandex.ru/support/metrica/'+(GTEN?'en':'ru')+'/general/user-opt-out',gtL('Как отключить сбор статистики','How to opt out'),'textlink')}</p>`:''}
 ${GTEN?'':'<a class="textlink" lang="en" hreflang="en" href="https://gastrotimes.ru/en/about/">Read about Gastro Times in English</a>'}
 <p>Gastro Times ${gtL("(«Гастротаймс») — гастрономический гид по ресторанам, кафе и пекарням. Здесь можно выбрать место, узнать, что заказать, и составить маршрут по городу.","is a guide to restaurants, cafés and bakeries. Find a place, decide what to order and plan a route through the city.")}</p>
 <h2>${gtL("Газета Gastro Times","Gastro Times Journal")}</h2><p>${link('paper',gtL('Официальный канал',"Official channel"),'textlink')} ${gtL("можно читать без регистрации. Войдите в профиль, чтобы поставить лайк или оставить комментарий.","is free to read without an account. Sign in to like a post or leave a comment.")}</p>
 <p>${gtL("В гиде","The guide covers")} ${count(places.length)}${gtL(". Мы отбирали их по меню и тому, что они рассказывают о городе. Небольшая пышечная и ресторан с длинным сетом здесь на равных.",". We choose places for their menus and the stories they tell about the city. A tiny doughnut shop gets as much attention as a restaurant with a long tasting menu.")}</p>
 <h2>${gtL("Как собран гид","How we choose places")}</h2><p>${gtL("Изучаем меню, сайты ресторанов, карты, гастрономические издания и отзывы. У каждого города свой список. В карточках с галереей можно рассмотреть блюда и интерьер, а под фотографией открыть её источник. Перед поездкой проверьте часы работы по ссылке на заведение.","We study menus, restaurant websites, maps, food publications and reviews. Each city has its own list. Where a gallery is available, you can browse photos of the food and interior and follow the source link under each image. Check the venue’s hours before your trip.")}</p>
 <h2>${gtL("Чеки и адреса","Prices and addresses")}</h2><p>${gtL("Средний чек на человека указан в местной валюте. Ориентиром служит середина опубликованного диапазона, нижняя граница цены или типичный заказ по меню. Когда данных мало, чек пропускаем. Для кофеен это может быть кофе и десерт, для гастротеатра — стоимость программы. Сезонные позиции, цены и часы работы лучше сверить перед поездкой. Метки указывают на здание или комплекс. В маршрутах указаны расстояния по прямой.","The average bill per person is in local currency. We use the midpoint or lower end of a published range, or the cost of a typical order. Where information is scarce, we leave the price out. A café estimate might cover coffee and dessert. At a dinner show it may cover the whole programme. Check seasonal dishes, prices and opening hours before you visit. Pins indicate buildings or complexes. Route distances are measured in a straight line.")}</p>
 <p>${gtL("Последняя сверка по открытым источникам ·","Last checked against public sources ·")} ${niceDate(G.updated)}</p>
 <h2>${gtL("Источники по городам","Sources by city")}</h2>${cities.map(c=>`<details><summary>${c.name}</summary>${places.filter(p=>p.city===c.key).map(p=>`<details><summary>${safe(p.name)}</summary>${sourceList(p)}</details>`).join('')}</details>`).join('')}
 <h2>${gtL("Ваши отметки","Your saved places")}</h2><p>${Account.banner()} ${gtL("Можно пользоваться гидом и без регистрации.","You can use the guide without an account.")}</p><h2>${gtL("Рядом со мной","Near me")}</h2><p>${gtL("Нажмите «Моя геопозиция» или укажите точку на карте. Гид считает расстояния по прямой. Путь пешком может быть длиннее. Кнопка «Проверить точку» показывает на карте, где вас определил браузер. Если точка ошибочная, поставьте метку в нужном месте. Гид запоминает выбранный город в этом браузере. Координаты в профиль не передаются. Кнопка «Сбросить выбор» удаляет сохранённый город.","Tap “My location” or choose a point on the map. The guide measures straight-line distances, so your walk may be longer. Tap “Check location” to see the position your browser reported. If it’s off, move the pin. This browser remembers your chosen city. Coordinates are never sent to your profile. Tap “Reset selection” to forget the city.")}</p></div>`
}
function sourceList(p){
 return `<p>${gtL("Проверено","Checked")} ${niceDate(p.checked)}</p><ol class="sources">${p.sources.map(url=>`<li>${ext(url,safe(new URL(url).hostname.replace(/^www\./,'')))}</li>`).join('')}</ol>`
}
function detail(p){
 const city=cityOf(p.city),book=G.booking[p.id];
 const mapUrl=p.mapUrl||`https://yandex.ru/maps/?ll=${p.lng},${p.lat}&z=17&pt=${p.lng},${p.lat},pm2rdm`;
 return `<nav class="crumbs">${link('city/'+p.city,city.name)} / ${link('category/'+p.cat,categories[p.cat],'',{city:p.city})}</nav>
 <article class="detail"><div class="opening"><div class="eyebrow">${safe(p.note)}</div><h1>${safe(p.name)}</h1>
 <div class="info">${safe(p.cuisine)} · ${bill(p)}${p.price?gtL(' на человека'," per person"):''}</div>${p.price?gtL('<small>Ориентировочный чек без алкоголя</small>',"<small>Estimated bill excluding alcohol</small>"):''}
 <p>${icon('pin',18)} ${safe(p.address)}</p>
 <div class="row">${saveBtn(p,true)}${btn('visit',icon('visit')+gtL('<span>Уже был здесь</span>',"<span>I’ve been here</span>"),'btn',p.id)}${btn('share',icon('share'),'ico','place/'+p.id,gtL('Поделиться',"Share"))}</div></div>
 <figure>${venuePicture(p,false)}<figcaption>${gtL("Карандаш и акварель ·","Pencil and watercolour ·")} Gastro Times</figcaption></figure>
 <div id="venue-photos"></div>
 <div class="article"><p class="lead">${safe(p.review)}</p>
 <dl>${[[gtL('Зачем идти',"Why go"),p.reason],[gtL('Что попробовать',"What to try"),p.dish],[gtL('Когда идти',"When to go"),p.occasions.map(n=>occasions[n]).join(' · ')],[gtL('Особенности',"Features"),p.features.join(' · ')]].filter(([k,v])=>k!==gtL('Зачем идти',"Why go")||normalize(v)!==normalize(p.dish)).map(([k,v])=>`<dt>${k}</dt><dd>${safe(v)}</dd>`).join('')}</dl>
 ${p.uncertain?`<p class="aside">${safe(p.uncertain)}</p>`:''}
 </div>
 <aside>${ext(p.site, (p.site.includes('://t.me/')||p.site.includes('yandex.'))?gtL('Страница заведения',"Venue page"):gtL('Сайт или меню',"Website or menu"),'btn primary')}${link('map/'+p.city,icon('map')+gtL('На карте гида',"Guide map"),'btn',{pin:p.id})}${ext(mapUrl,gtL('Яндекс Карты',"Yandex Maps"),'btn')}${book?ext(book.url,safe(book.disclosure)+gtL(' · Забронировать'," · Book a table"),'sponsor'):''}</aside></article>${Reviews.container(p)}${nearbySection(p)}`
}
