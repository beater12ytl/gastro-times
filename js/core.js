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
const units={RUB:'₽',BYN:'BYN',AMD:'֏',KZT:'₸',GEL:'₾',AZN:'₼',UZS:'сум',KGS:'сом',TJS:'сомони',MDL:'лей',TMT:'ман.'};
const price=(v,city)=>v?Number(v).toLocaleString('ru-RU')+' '+units[currency(city)]:'Чек не указан';
const bill=p=>p.price?'≈ '+price(p.price,p.city):'Чек не указан';
const cityOf=k=>cities.find(c=>c.key===k), find=id=>places.find(p=>p.id===id);
const normalize=t=>t.toLowerCase().replace(/ё/g,'е').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zа-я0-9]+/g,' ').trim();
const noun=n=>n%100>=11&&n%100<=14?'мест':n%10===1?'место':[2,3,4].includes(n%10)?'места':'мест';
const count=n=>`${n.toLocaleString("ru-RU")} ${noun(n)}`;
const niceDate=s=>s.split('-').reverse().join('.');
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
 return '<img draggable="false" class="venue-art" src="'+(window.MEDIA?.[file]||file)+'" alt="Акварельный набросок · '+safe(p.name)+'" width="366" height="366" '+(lazy?'loading="lazy"':'')+' decoding="async">';
}
const nearButton=(cl='textlink gt-locate')=>btn('geo-start',icon('locate',20)+'Рядом со мной',cl);
const cityLinks=()=>cities.map(c=>link('city/'+c.key,c.name)).join('');
const gnav=()=>`<div class="city-menu"><button aria-expanded="false" data-action="cities">Города ${icon('down',15)}</button><div hidden>${nearButton('gt-city-near')}${cityLinks()}${link('catalog','Все места')}</div></div>${link('collections','Подборки')}${link('routes/'+(activeCity||cities[0].key),'Маршруты')}${link('map/'+(activeCity||cities[0].key),'Карта')}${link('paper','Газета','gt-paper-tab')}`;
const telegram=()=>G.telegram?ext(G.telegram,icon('telegram',18)+'Telegram','textlink'):'';
function header(){
 $('header').innerHTML=`<div class="wrap mast">${brand()}<nav aria-label="Основное меню">${gnav()}</nav><div class="utilities">${btn('search',icon('search',24),'ico','','Поиск')}${link('favorites',icon('heart',24)+'<span class="sr">Избранное</span><i class="badge"></i>','ico saved-link')}${link('passport',icon('passport',21)+'Паспорт','passport-link')}${Account.head()}${btn('menu',icon('menu',24),'ico mobile-nav','','Меню')}</div></div>`;
 $('footer').innerHTML=`<div class="wrap foot">${brand()}${link('about','О гиде')}${btn('account',Account.logged()?'Мой профиль':'Войти','foot-profile')}${link('catalog','Все места')}${link('passport','Гастрономический паспорт')}${Install.link()}${telegram()}${G.collaboration?ext(G.collaboration,'Сотрудничество'):''}<div class="credits">© ${G.title} · ${G.updated.slice(0,4)}<br>Авторские иллюстрации</div></div>`;

 if(current==='paper'||isPaperPost(current))$('.mast .gt-paper-tab').setAttribute('aria-current',current==='paper'?'page':'location');
 $('footer .foot').insertAdjacentHTML('beforeend',link('paper','Газета','gt-paper-footer'));
 if(!window.GTPhone){
   let bar=document.getElementById('gt-nav');
   if(!bar){bar=document.createElement('nav');bar.id='gt-nav';bar.setAttribute('aria-label','Разделы гида');document.body.append(bar)}
   const section=current.split('/')[0];
   const tab=(path,label,pic,selected)=>link(path,icon(pic,21)+label,'gt-dock-item'+(selected?' selected':''));
   bar.innerHTML=tab('','Гид','guideHome',!section)+tab('catalog','Места','guideList',['catalog','category','city','place','map'].includes(section))+
      btn('geo-start',icon('locate',21)+'Рядом','gt-dock-item'+(section==='near'?' selected':''))+
      tab('paper','Газета','paper',section==='paper')+tab('passport','Паспорт','passport',['passport','achievements'].includes(section))+
      tab('profile','Профиль','person',['profile','favorites'].includes(section));
   bar.querySelector('.selected')?.setAttribute('aria-current','page');
 }
 updateBadges()
}
function updateBadges(){
 $('.badge').textContent=saved.size||'';
 for(let b of $$('[data-action="save"],[data-action="visit"]')){
  const isSave=b.dataset.action==='save',on=(isSave?saved:been).has(b.dataset.value);
  const title=isSave?(on?'Убрать из избранного':'В избранное'):(on?'Посещено':'Уже был здесь');
  b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',title);b.title=title;
   if($('span',b))$('span',b).textContent=isSave&&on?'В избранном':title;
 }
}
function toast(message){
 clearTimeout(toastTimer);let el=$('#toast');el.textContent=message;el.classList.add('visible');
 toastTimer=setTimeout(()=>el.classList.remove('visible'),2700)
}
function popup(html,cl=''){
 dialog.className=cl;
 dialog.innerHTML=btn('close',icon('close'),'ico x','','Закрыть')+html;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;updateBadges();
 const field=$('input:not([type=file]):not([type=hidden]):not([type=radio]):not([type=range])',dialog);if(field)field.focus();else $('.x',dialog).focus({preventScroll:true})
}
const shareBtn=(path,text='Поделиться')=>btn('share',icon('share',18)+text,'textlink',path,text);
function selection(key){
 if(selections[key])return selections[key].map(find).filter(Boolean);
 return places.filter(p=>({value:p.price&&p.price<=cityOf(p.city).valueLimit,unexpected:p.cat===2,evening:p.cat===3||p.cat===10})[key])
}
function cityTabs(path,active,all=false,collection=false){
 const options=cities.map(c=>[c.key,c.name]);
 if(all)options.unshift(['','Все города']);
 return '<div class="city-jump" data-path="'+safe(path)+'" data-all="'+safe(all||'')+'" data-collection="'+(collection?1:0)+'">'+factor('chooseCity','Город',options,active||'')+'</div>';
}
const heading=(label,name,sub='',tools='')=>`<div class="titlebar"><div><div class="eyebrow">${label}</div><h1>${name}</h1>${sub?'<p>'+sub+'</p>':''}</div>${tools}</div>`;
function saveBtn(p,full=false){return btn('save',icon('heart',22)+(full?'<span>В избранное</span>':''),full?'btn':'ico favorite',p.id,'В избранное')}
function cards(items,extra,manage=false){return `<div class="cards">${items.map(p=>`<article class="entry${manage?' gt-managed':''}">
  ${saveBtn(p)}
  ${link('place/'+p.id,`<div class="art">${venuePicture(p)}</div>${typeof extra==='function'?extra(p):''}<div class="meta">${cityOf(p.city).name} · ${safe(p.cuisine)}</div><h3>${safe(p.name)}</h3><p>${safe(p.reason)}</p><div class="card-bot"><span>${bill(p)}</span><span>${safe(categories[p.cat])}</span></div>`)}
  ${manage?btn('visit',icon('visit',18)+'<span>Уже был здесь</span>','gt-visited',p.id):''}
 </article>`).join('')}</div>`}
function compact(p){
 return link('place/'+p.id,`${venuePicture(p)}<span><b>${safe(p.name)}</b><small>${cityOf(p.city).name} · ${safe(p.cuisine)} · ${bill(p)}</small></span>`,'compact')
}
function collectionGrid(){
 return `<div class="collections">${G.selections.map(c=>link('collection/'+c.id,`${picture(c.art)}<div><h3>${c.title}</h3><p>${c.text}</p></div>`)).join('')}${btn('roll',picture(0)+'<div><h3>Случайное открытие</h3><p>Выберите город и чек. Остальное доверьте случаю.</p></div>')}</div>`
}
function home(){
 return `<section class="hero"><div class="copy"><div class="eyebrow">Ресторанный гид</div>
 <h1>У каждого города<br><em>свой вкус${underline}</em></h1>
 <p>${count(places.length)} в ${cities.length} ${cities.length%10===1&&cities.length%100!==11?'городе':'городах'}. От завтрака до ужина.</p>
 <div class="row">${btn('roll',icon('random',23)+'Куда пойдём?','btn primary')}${btn('quiz',icon('quiz')+'По настроению','btn')}</div>${nearButton()}</div>
 <div class="scene">${picture('cafe','','Карандашный набросок летнего кафе с красным навесом, кофе и круассаном',false)}</div></section>
 <section class="cities" id="cities"><div class="section-head"><h2>Выберите город</h2><i></i>${link('catalog','Все места','textlink')}</div>
 <div class="postcards">${cities.map(c=>link('city/'+c.key,`<div class="sketch">${picture(c.art,'',c.name,cities.indexOf(c)>3)}</div><div class="caption"><h3>${c.name}</h3><span>${count(places.filter(p=>p.city===c.key).length)}</span></div>`,'postcard')).join('')}</div></section>
 <section class="section"><div class="section-head"><h2>Подборки редакции</h2><i></i>${link('collections','Все подборки','textlink')}</div>${collectionGrid()}</section>
 ${G.stories.length?`<section class="section"><h2>Истории</h2>${G.stories.map(s=>ext(s.url,`<span>${safe(s.disclosure||'Редакция')}</span> ${safe(s.title)}`,s.disclosure?'sponsor':'compact')).join('')}</section>`:''}`
}
function about(){
 return heading(G.title,'О гиде')+`<div class="article prose">
 <a class="textlink" lang="en" hreflang="en" href="https://gastrotimes.ru/en/about/">Read about Gastro Times in English</a>
 <p>Gastro Times («Гастротаймс») — гастрономический гид по ресторанам, кафе и пекарням. Здесь можно выбрать место, узнать, что заказать, и составить маршрут по городу.</p>
 <h2>Газета Gastro Times</h2><p>${link('paper','Официальный канал','textlink')} можно читать без регистрации. Войдите в профиль, чтобы поставить лайк или оставить комментарий.</p>
 <p>В гиде ${count(places.length)}. Мы отбирали их по меню и тому, что они рассказывают о городе. Небольшая пышечная и ресторан с длинным сетом здесь на равных.</p>
 <h2>Как собран гид</h2><p>Изучаем меню, сайты ресторанов, карты, гастрономические издания и отзывы. У каждого города свой список. В карточках с галереей можно рассмотреть блюда и интерьер, а под фотографией открыть её источник. Перед поездкой проверьте часы работы по ссылке на заведение.</p>
 <h2>Чеки и адреса</h2><p>Средний чек на человека указан в местной валюте. Ориентиром служит середина опубликованного диапазона, нижняя граница цены или типичный заказ по меню. Когда данных мало, чек пропускаем. Для кофеен это может быть кофе и десерт, для гастротеатра — стоимость программы. Сезонные позиции, цены и часы работы лучше сверить перед поездкой. Метки указывают на здание или комплекс. В маршрутах указаны расстояния по прямой.</p>
 <p>Последняя сверка по открытым источникам · ${niceDate(G.updated)}</p>
 <h2>Источники по городам</h2>${cities.map(c=>`<details><summary>${c.name}</summary>${places.filter(p=>p.city===c.key).map(p=>`<details><summary>${safe(p.name)}</summary>${sourceList(p)}</details>`).join('')}</details>`).join('')}
 <h2>Ваши отметки</h2><p>${Account.banner()} Можно пользоваться гидом и без регистрации.</p><h2>Рядом со мной</h2><p>Нажмите «Моя геопозиция» или укажите точку на карте. Гид считает расстояния по прямой. Путь пешком может быть длиннее. Кнопка «Проверить точку» показывает на карте, где вас определил браузер. Если точка ошибочная, поставьте метку в нужном месте. Гид запоминает выбранный город в этом браузере. Координаты в профиль не передаются. Кнопка «Сбросить выбор» удаляет сохранённый город.</p></div>`
}
function sourceList(p){
 return `<p>Проверено ${niceDate(p.checked)}</p><ol class="sources">${p.sources.map(url=>`<li>${ext(url,safe(new URL(url).hostname.replace(/^www\./,'')))}</li>`).join('')}</ol>`
}
function detail(p){
 const city=cityOf(p.city),book=G.booking[p.id];
 const mapUrl=p.mapUrl||`https://yandex.ru/maps/?ll=${p.lng},${p.lat}&z=17&pt=${p.lng},${p.lat},pm2rdm`;
 return `<nav class="crumbs">${link('city/'+p.city,city.name)} / ${link('category/'+p.cat,categories[p.cat],'',{city:p.city})}</nav>
 <article class="detail"><div class="opening"><div class="eyebrow">${safe(p.note)}</div><h1>${safe(p.name)}</h1>
 <div class="info">${safe(p.cuisine)} · ${bill(p)}${p.price?' на человека':''}</div>${p.price?'<small>Ориентировочный чек без алкоголя</small>':''}
 <p>${icon('pin',18)} ${safe(p.address)}</p>
 <div class="row">${saveBtn(p,true)}${btn('visit',icon('visit')+'<span>Уже был здесь</span>','btn',p.id)}${btn('share',icon('share'),'ico','place/'+p.id,'Поделиться')}</div></div>
 <figure>${venuePicture(p,false)}<figcaption>Акварель · Gastro Times</figcaption></figure>
 <div id="venue-photos"></div>
 <div class="article"><p class="lead">${safe(p.review)}</p>
 <dl>${[['Зачем идти',p.reason],['Что попробовать',p.dish],['Когда идти',p.occasions.map(n=>occasions[n]).join(' · ')],['Особенности',p.features.join(' · ')]].filter(([k,v])=>k!=='Зачем идти'||normalize(v)!==normalize(p.dish)).map(([k,v])=>`<dt>${k}</dt><dd>${safe(v)}</dd>`).join('')}</dl>
 ${p.uncertain?`<p class="aside">${safe(p.uncertain)}</p>`:''}
 </div>
 <aside>${ext(p.site, (p.site.includes('://t.me/')||p.site.includes('yandex.'))?'Страница заведения':'Сайт или меню','btn primary')}${link('map/'+p.city,icon('map')+'На карте гида','btn',{pin:p.id})}${ext(mapUrl,'Яндекс Карты','btn')}${book?ext(book.url,safe(book.disclosure)+' · Забронировать','sponsor'):''}</aside></article>${Reviews.container(p)}${nearbySection(p)}`
}
