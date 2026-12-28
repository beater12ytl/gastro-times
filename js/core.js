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
const price=(v,city)=>v?Number(v).toLocaleString(GTLocale)+' '+(units[currency(city)]||currency(city)):'';
const priceTier=n=>['',gtL('Недорого','Inexpensive'),gtL('Средние цены','Moderate'),gtL('Выше среднего','Above average'),gtL('Дорого','Expensive')][n]||'';
function priceText(p){
 if(!p.price)return '';
 const [lo,hi]=p.priceBand||[p.price,0];
 const amount=n=>Number(n).toLocaleString(GTLocale);
 const amountText=!lo?gtL('до ','up to ')+amount(hi):hi===-1?gtL('от ','from ')+amount(lo):hi?amount(lo)+'–'+amount(hi):amount(lo);
 const kind=({set:gtL('сет ','set menu '),ticket:gtL('программа ','ticket '),hour:gtL('за час ','per hour '),dish:gtL('блюдо ','dish ')})[p.priceKind]||'';
 return kind+((p.estimate||(!hi&&!p.priceKind))?'≈ ':'')+amountText+' ₽';
}
const bill=p=>[priceTier(p.priceLevel),priceText(p)].filter(Boolean).join(' · ');
function priceNote(p){
 if(p.priceKind==='set')return gtL('Стоимость дегустационного меню на одного гостя','Tasting menu price per guest');
 if(p.priceKind==='ticket')return gtL('Стоимость программы для одного гостя','Programme price per guest');
 if(p.priceKind==='hour')return gtL('Стоимость часа для одного гостя зависит от дня недели','The hourly rate per guest varies by day');
 if(p.priceKind==='dish')return gtL('Ориентир за одно основное блюдо','Typical cost of one main course');
 if(p.estimate)return p.price?gtL('Оценка на человека по чекам похожих заведений','Per-person estimate based on similar places'):gtL('Оценка по похожим заведениям в городе','Estimate based on similar places in the city');
 return p.price?gtL('Ориентировочный чек на человека','Estimated bill per person'):gtL('Уровень цен по местным меркам','Price band relative to local venues');
}
const guideCities=new Map(cities.map(c=>[c.key,c])),guidePlaces=new Map(places.map(p=>[p.id,p]));
const cityOf=k=>guideCities.get(k),find=id=>guidePlaces.get(id);
const normalize=t=>t.toLowerCase().replace(/ё/g,'е').normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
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
// Keep review, passport and asset IDs stable when correcting a public address.
const publicVenuePaths=new Map(places.filter(p=>p.slug).map(p=>['place/'+p.id,'place/'+p.slug]));
const storedVenuePaths=new Map([...publicVenuePaths].map(([id,path])=>[path,id]));
const internalPath=path=>storedVenuePaths.get(path)||path;
const publicPaths=new Set(['catalog','about','collections','install','paper',
 ...cities.flatMap(c=>['city/'+c.key,'routes/'+c.key]),...places.map(p=>'place/'+p.id),
 ...routes.map(r=>'route/'+r.id),...G.selections.map(s=>'collection/'+s.id),
 ...categories.slice(1).map((_,i)=>'category/'+(i+1))]);
const isPaperPost=path=>/^paper\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(path);
const isPublicPath=path=>publicPaths.has(path)||isPaperPost(path);
const linkURL=(path='',query={},share=false)=>{
 path=internalPath(path);
 const url=share&&window.GTPhone?new URL('https://gastrotimes.ru/'):new URL(rootURL.href);
 const web=(!window.GTPhone||share)&&url.protocol!=='file:';
 const untranslated=GTEN&&isPaperPost(path)&&!Paper.hasEdition(path.slice(6));
 if(web&&GTEN&&!(untranslated&&share))url.pathname+='en/';
 if(web&&isPublicPath(path)&&(!untranslated||share))url.pathname+=(publicVenuePaths.get(path)||path)+'/';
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
 return '<img draggable="false" class="venue-art" src="'+(window.MEDIA?.[file]||file)+gtL('" alt="Карандашный эскиз · ',"\" alt=\"Pencil sketch · ")+safe(p.name)+'" width="366" height="366" '+(lazy?'loading="lazy"':'')+' decoding="async">';
}
const nearButton=(cl='textlink gt-locate')=>btn('geo-start',icon('locate',20)+gtL('Рядом со мной',"Near me"),cl);
const regionNames=['ru','en'].map(lang=>typeof Intl.DisplayNames==='function'?new Intl.DisplayNames([lang],{type:'region'}):null);
const regionOf=c=>regionNames[GTEN?1:0]?.of(c.country)||c.country;
const cityIndex=new Map(cities.map(c=>[c.key,normalize([c.key,c.name,c.also,c.aliases,c.country,...regionNames.map(n=>n?.of(c.country)),c.country==='US'?'США USA':c.country==='AE'?'ОАЭ UAE Emirates Эмираты':''].join(' '))]));
const citySearch=()=>`<div class="gt-city-search"><label>${icon('search',18)}<input class="ym-disable-keys" type="search" autocomplete="off" placeholder="${gtL('Город или страна','City or country')}" aria-label="${gtL('Найти город или страну','Search cities or countries')}"></label><small role="status" hidden>${gtL('Нет такого города или страны','No matching city or country')}</small></div>`;
const cityTarget=(c,content,cl='')=>link('city/'+c.key,content,cl).replace('<a ','<a data-city-key="'+c.key+'" ');
const cityLinks=()=>citySearch()+cities.map(c=>cityTarget(c,c.name)).join('');
function filterCities(input){
 const bar=input.closest('.gt-city-search'),query=normalize(input.value),tokens=query.split(' ').filter(Boolean);
 const exactRegion=countryTerms.get(query);
 let count=0;
 for(const el of $$('[data-city-key]',bar.parentElement)){
  const hay=cityIndex.get(el.dataset.cityKey);
  el.hidden=exactRegion?!exactRegion.has(el.dataset.cityKey):!tokens.every(part=>hay.includes(part));
  if(!el.hidden)count++;
 }
 $('small',bar).hidden=count>0;
}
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
 const field=$('input:not([type=file]):not([type=hidden]):not([type=radio]):not([type=range])',dialog);
 // Opening the navigation drawer should keep its destinations visible above the fold.
 if(field&&!field.closest('.phone-cities'))field.focus();
 else $('.x',dialog).focus({preventScroll:true});
}
const shareBtn=(path,text=gtL('Поделиться',"Share"))=>btn('share',icon('share',18)+text,'textlink',path,text);
function selection(key){
 if(selections[key])return selections[key].map(find).filter(Boolean);
 return places.filter(p=>({value:p.priceLevel===1,unexpected:p.cat===2,evening:p.cat===3||p.cat===10})[key])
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
 return `<div class="collections">${G.selections.map(c=>link('collection/'+c.id,`${picture(c.art)}<div><h3>${c.title}</h3><p>${c.text}</p></div>`)).join('')}${btn('roll',picture(0)+gtL('<div><h3>Случайное открытие</h3><p>Выберите город и бюджет. Остальное доверьте случаю.</p></div>',"<div><h3>Surprise me</h3><p>Pick a city and a budget. Leave the rest to chance.</p></div>"))}</div>`
}
function home(){
 return `<section class="hero"><div class="copy"><div class="eyebrow">${gtL("Ресторанный гид","Restaurant guide")}</div>
 <h1>${gtL("У каждого города","Every city has")}<br><em>${gtL("свой вкус","its own flavour")}${underline}</em></h1>
 <p>${count(places.length)} ${gtL("в","in")} ${cities.length} ${(GTEN?cities.length===1:cities.length%10===1&&cities.length%100!==11)?gtL('городе',"city"):gtL('городах',"cities")}${gtL(". От завтрака до ужина.",". From breakfast to dinner.")}</p>
 <div class="row">${btn('roll',icon('random',23)+gtL('Куда пойдём?',"Where shall we go?"),'btn primary')}${btn('quiz',icon('quiz')+gtL('По настроению',"By mood"),'btn')}</div>${nearButton()}</div>
 <div class="scene">${picture('cafe','',gtL('Карандашный набросок летнего кафе с красным навесом, кофе и круассаном',"Pencil sketch of a café with a red awning, coffee and a croissant"),false)}</div></section>
 <section class="cities" id="cities"><div class="section-head"><h2>${gtL("Выберите город","Choose a city")}</h2><i></i>${link('catalog',gtL('Все места',"All places"),'textlink')}</div>
 ${citySearch()}<div class="postcards">${cities.map(c=>cityTarget(c,`<div class="sketch${c.world?' gt-panorama':''}">${picture(c.art,'',c.name,cities.indexOf(c)>3)}</div><div class="caption"><h3>${c.name}<small class="gt-region">${safe(regionOf(c))}</small></h3><span>${count(places.filter(p=>p.city===c.key).length)}</span></div>`,'postcard')).join('')}</div></section>
 <section class="section"><div class="section-head"><h2>${gtL("Подборки редакции","Editors’ collections")}</h2><i></i>${link('collections',gtL('Все подборки',"All collections"),'textlink')}</div>${collectionGrid()}</section>
 ${G.stories.length?`<section class="section"><h2>${gtL("Истории","Stories")}</h2>${G.stories.map(s=>ext(s.url,`<span>${safe(s.disclosure||gtL('Редакция',"From the editors"))}</span> ${safe(s.title)}`,s.disclosure?'sponsor':'compact')).join('')}</section>`:''}`
}
function about(){
 return heading(G.title,gtL('О гиде',"About the guide"))+`<div class="article prose">
 ${window.GTPageView?`<p>${gtL('На сайте работает Яндекс Метрика с Вебвизором. Мы используем статистику просмотров, кликов и записи сеансов, чтобы улучшать гид.','We use Yandex Metrica with Session Replay to understand page views, clicks and visits and improve the guide.')} ${ext('https://yandex.ru/support/metrica/'+(GTEN?'en':'ru')+'/general/user-opt-out',gtL('Как отключить сбор статистики','How to opt out'),'textlink')}</p>`:''}
 ${window.GTPhone?'':GTEN?'<a class="textlink" lang="ru" hreflang="ru" href="/about/">О гиде на русском</a>':'<a class="textlink" lang="en" hreflang="en" href="/en/about/">Read about Gastro Times in English</a>'}
 <p>Gastro Times ${gtL("(«Гастротаймс») — гастрономический гид по ресторанам, кафе и пекарням. Здесь можно выбрать место, узнать, что заказать, и составить маршрут по городу.","is a guide to restaurants, cafés and bakeries. Find a place, decide what to order and plan a route through the city.")}</p>
 <h2>${gtL("Газета Gastro Times","Gastro Times Journal")}</h2><p>${link('paper',gtL('Официальный канал',"Official channel"),'textlink')} ${gtL("можно читать без регистрации. Войдите в профиль, чтобы поставить лайк или оставить комментарий.","is free to read without an account. Sign in to like a post or leave a comment.")}</p>
 <p>${gtL("В гиде","The guide covers")} ${count(places.length)}${gtL(". Мы отбирали их по меню и тому, что они рассказывают о городе. Небольшая пышечная и ресторан с длинным сетом здесь на равных.",". We choose places for their menus and the stories they tell about the city. A tiny doughnut shop gets as much attention as a restaurant with a long tasting menu.")}</p>
 <h2>${gtL("Как собран гид","How we choose places")}</h2><p>${gtL("Изучаем меню, сайты ресторанов, карты, гастрономические издания и отзывы. У каждого города свой список. У каждого заведения есть раздел с фотографиями. Часть снимков открывается в гиде, остальные можно посмотреть на сайте источника. По кнопке «Смотреть фото» браузер может загрузить снимки напрямую с внешнего сайта. Перед поездкой проверьте часы работы по ссылке на заведение.","We study menus, restaurant websites, maps, food publications and reviews. Each city has its own list. Each venue has a photo section. Some photos open in the guide, others on the source website. When you tap “View photos”, your browser may load images directly from an external website. Check the venue’s hours before your trip.")}</p>
 <h2>${gtL("Как читать цены","Understanding prices")}</h2><p>${gtL("Четыре уровня цен помогают сравнить заведения внутри города. Для России рядом с уровнем указан примерный чек на человека в рублях. До 1 000 ₽ считаем недорогим, до 2 000 ₽ — средним, до 3 500 ₽ — выше среднего. Более высокий чек отмечаем как «Дорого». Для диапазона берём середину, для открытой цены — указанную границу.","Four price bands help you compare places in the same city. In Russia we also show an approximate cost per person in roubles. Up to ₽1,000 is inexpensive, up to ₽2,000 is moderate and up to ₽3,500 is above average. Higher bills are marked expensive. We use the midpoint of a range or the quoted limit for open-ended prices.")}</p>
 <p>${gtL("Ориентируемся на меню, карточки заведений и ресторанные справочники. Отдельно подписываем цену одного блюда, сета или программы. Когда прямых данных нет, отмечаем оценку по похожим заведениям. Перед поездкой сверьте цены и часы работы с заведением.","We use menus, venue listings and restaurant guides. A single dish, tasting menu or event is labelled separately. Where direct information is scarce, we mark estimates based on similar places. Check prices and opening hours with the venue before going.")}</p>
 <p>${gtL("Последняя сверка по открытым источникам ·","Last checked against public sources ·")} ${niceDate(G.updated)}</p>
 <h2>${gtL("Пешие прогулки","Food walks")}</h2><p>${gtL("У каждой прогулки есть две остановки с едой и ориентир между ними. Длину считаем по улицам и пешеходным дорожкам. Время в пути указано без отдыха и еды. Некоторые кофейни и пекарни отмечены только на маршруте. Маршрут в навигаторе может отличаться из-за временных перекрытий или выбранного входа.","Every walk combines two food stops with a landmark in between. Distances follow streets and footpaths. Walking time excludes meals and breaks. Some cafés and bakeries appear only on a walk. Your map app may use a different entrance or account for temporary closures.")} ${ext('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors','textlink')}</p>
 <p>${gtL('В отборе использованы','Selection sources include')} ${ext('https://guide.michelin.com/','MICHELIN Guide','textlink')}, ${ext('https://github.com/ngshiheng/michelin-my-maps','Michelin My Maps','textlink')} (${ext('https://gastrotimes.ru/catalog-sources.txt','MIT','textlink')}), ${ext('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors','textlink')} ${gtL('и сайты заведений. Ссылки собраны по городам.','and venue websites. See the sources for each city below.')}</p>
 <h2>${gtL("Источники по городам","Sources by city")}</h2>${cities.map(c=>`<details data-sources="${c.key}"><summary>${c.name}</summary></details>`).join('')}
 <h2>${gtL("Ваши отметки","Your saved places")}</h2><p>${Account.banner()} ${gtL("Можно пользоваться гидом и без регистрации.","You can use the guide without an account.")}</p><h2>${gtL("Рядом со мной","Near me")}</h2><p>${gtL("Нажмите «Моя геопозиция» или укажите точку на карте. Гид считает расстояния по прямой. Путь пешком может быть длиннее. Кнопка «Проверить точку» показывает на карте, где вас определил браузер. Если точка ошибочная, поставьте метку в нужном месте. Гид запоминает выбранный город в этом браузере. Координаты в профиль не передаются. Кнопка «Сбросить выбор» удаляет сохранённый город.","Tap “My location” or choose a point on the map. The guide measures straight-line distances, so your walk may be longer. Tap “Check location” to see the position your browser reported. If it’s off, move the pin. This browser remembers your chosen city. Coordinates are never sent to your profile. Tap “Reset selection” to forget the city.")}</p></div>`
}
// Build long reference lists only when the reader opens a city.
document.addEventListener('toggle',event=>{
 const box=event.target;
 if(!box.open||!box.matches?.('details[data-sources]')||box.childElementCount>1)return;
 box.insertAdjacentHTML('beforeend',places.filter(p=>p.city===box.dataset.sources).map(p=>'<details><summary>'+safe(p.name)+'</summary>'+sourceList(p)+'</details>').join(''));
},true);
function sourceList(p){
 return `<p>${gtL("Проверено","Checked")} ${niceDate(p.checked)}</p><ol class="sources">${p.sources.map(url=>`<li>${ext(url,safe(new URL(url).hostname.replace(/^www\./,'')))}</li>`).join('')}</ol>`
}
const walksForPlace=new Map(routes.flatMap(r=>r.days.flat().map(id=>[id,r])));
function walkOffer(p){
 const r=walksForPlace.get(p.id);
 if(!r)return '';
 const {stops}=walkPlan(r),total=r.metres[0]+r.metres[1],first=stops[0].id===p.id;
 const other=first?stops[2]:stops[0];
 return link('route/'+r.id,`<span class="walk-lead">${icon('route',18)}${gtL('Пеший маршрут','Food walk')} · ${walkLength(total)}</span>
  <b>${safe(r.title)}</b><span>${first?gtL('Финиш','Finish'):gtL('Старт','Start')} · ${safe(other.name)}</span>`,'walk-offer');
}
function detail(p){
 const city=cityOf(p.city),book=G.booking[p.id];
 const mapUrl=p.mapUrl||`https://yandex.ru/maps/?ll=${p.lng},${p.lat}&z=17&pt=${p.lng},${p.lat},pm2rdm`;
 return `<nav class="crumbs">${link('city/'+p.city,city.name)} / ${link('category/'+p.cat,categories[p.cat],'',{city:p.city})}</nav>
 <article class="detail"><div class="opening"><div class="eyebrow">${safe(p.note)}</div><h1>${safe(p.name)}</h1>
 <div class="info gt-bill"><span>${safe(p.cuisine)}</span><span>${bill(p)}</span></div><small class="gt-bill-note">${priceNote(p)}</small>
 <p>${icon('pin',18)} ${safe(p.address)}</p>
 ${p.phone&&/^\+[1-9]\d{6,14}$/.test(p.phone)?'<a class="textlink" href="tel:'+p.phone+'">'+p.phone+'</a>':''}
 <div class="row">${saveBtn(p,true)}${btn('visit',icon('visit')+gtL('<span>Уже был здесь</span>',"<span>I’ve been here</span>"),'btn',p.id)}${btn('share',icon('share'),'ico','place/'+p.id,gtL('Поделиться',"Share"))}</div></div>
 <figure>${venuePicture(p,false)}<figcaption>${gtL("Карандашный эскиз ·","Pencil sketch ·")} Gastro Times</figcaption></figure>
 <div id="venue-photos"></div>
 <div class="article"><p class="lead">${safe(p.review)}</p>
 <dl>${[[gtL('Зачем идти',"Why go"),p.menuTip?p.dish:p.reason],[p.menuTip?gtL('Как выбрать','Choosing a dish'):gtL('Что попробовать',"What to try"),p.dish],[gtL('Когда идти',"When to go"),p.occasions.map(n=>occasions[n]).join(' · ')],[gtL('Особенности',"Features"),p.features.join(' · ')]].filter(([k,v])=>k===gtL('Зачем идти',"Why go")?normalize(v)!==normalize(p.dish):!city.world||p.menuTip||k!==gtL('Что попробовать','What to try')).map(([k,v])=>`<dt>${k}</dt><dd>${safe(v)}</dd>`).join('')}</dl>
 ${p.uncertain?`<p class="aside">${safe(p.uncertain)}</p>`:''}
 </div>
 <aside>${ext(p.site, p.guideLink?gtL('Карточка в гиде','Guide listing'):(p.site.includes('://t.me/')||p.site.includes('yandex.'))?gtL('Страница заведения',"Venue page"):gtL('Сайт или меню',"Website or menu"),'btn primary')}${link('map/'+p.city,icon('map')+gtL('На карте гида',"Guide map"),'btn',{pin:p.id})}${ext(mapUrl,p.mapLabel||gtL('Яндекс Карты',"Yandex Maps"),'btn')}${book?ext(book.url,safe(book.disclosure)+gtL(' · Забронировать'," · Book a table"),'sponsor'):''}${walkOffer(p)}</aside>${city.world?'<details class="gt-references"><summary>'+gtL('Источники и дата проверки','Sources and date checked')+'</summary>'+sourceList(p)+(p.sources.some(u=>u.includes('openstreetmap.org/'))?ext('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors','textlink'):'')+'</details>':''}</article>${Reviews.container(p)}${nearbySection(p)}`
}
