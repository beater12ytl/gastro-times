"use strict";
const unique=items=>[...new Set(items)].sort((a,b)=>a.localeCompare(b,'ru'));
const thresholds={
 RUB:[500,1000,1500,2000,3000,5000,10000],BYN:[15,25,40,60,80,120,200],
 AMD:[2000,4000,6000,8000,12000,20000,40000],KZT:[2500,5000,7500,10000,15000,25000,50000],
 GEL:[15,25,40,60,90,150,250],AZN:[10,20,30,50,80,120,200],
 UZS:[50000,100000,150000,200000,300000,500000,1000000],KGS:[400,800,1200,1600,2400,3500,5000],
 TJS:[50,100,150,200,300,500,700],MDL:[100,200,300,400,600,1000,1500],TMT:[30,60,100,150,200,300,500]
};
function budgetOptions(key){
 const steps=thresholds[currency(key)];
 return [['','Любой чек'],...steps.map(n=>[n,'До '+price(n,key)]),['over','Больше '+price(steps.at(-1),key)]];
}
const budgets=budgetOptions('');
const cityOptions=[['','Все города'],...cities.slice().sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(c=>[c.key,c.name])];
const numbered=a=>a.map((v,i)=>[i||'',v]);
const factor=(k,title,options,value='')=>`<label class="field ${value?'set':''}"><span>${title}</span><select name="${k}">${options.map(([id,text])=>`<option value="${safe(id)}" ${String(id)===String(value)?'selected':''}>${safe(text)}</option>`).join('')}</select>${icon('down',15)}</label>`;
const words=new Map(places.map(p=>[p.id,normalize([p.name,p.cuisine,p.address,p.dish,p.reason,p.features.join(' '),p.review,p.city==='sochi'?(p.mountain?'Сочи Красная Поляна горы':'Сочи побережье'):cityOf(p.city).name].join(' '))]));
const cityTerms=new Map(cities.map(c=>[normalize(c.name),c.key]));
for(const c of cities)cityTerms.set(c.key,c.key);
for(const [key,terms] of Object.entries({
 moscow:['мск','москва','moscow'],petersburg:['питер','спб','петербург','санкт петербург','санктпетербург','spb'],
 novosibirsk:['нск','новосиб'],ekaterinburg:['екб'],nizhny:['нн','нижний'],rostov:['ростов','ростов на дону'],
 krasnodar:['крд'],sochi:['сочи'],almaty:['алма ата','алмааты'],yerevan:['ереван'],
 astana:['нур султан','нурсултан'],shymkent:['чимкент'],tashkent:['toshkent'],bukhara:['buxoro'],samarkand:['samarqand']
}))for(const term of terms)cityTerms.set(term,key);
const termsByLength=[...cityTerms.keys(),'красная поляна'].sort((a,b)=>b.length-a.length);
const foodIcons={'🍕':'пицц','🍔':'бургер','🍣':'суши','🍝':'паст','☕':'кофе','🥐':'круассан','🍜':'рамен','🥟':'пельмен','🍰':'десерт'};
let lastQuery,parsedQuery;
function parseSearch(q){
 if(q===lastQuery)return parsedQuery;
 lastQuery=q;
 let text=normalize(q.replace(/[🍕🍔🍣🍝☕🥐🍜🥟🍰]/gu,v=>' '+foodIcons[v]+' ')).trim();
 const term=termsByLength.find(t=>text===t||text.startsWith(t+' ')||text.endsWith(' '+t));
 const mountain=term==='красная поляна';
 const city=mountain?'sochi':cityTerms.get(term);
 if(term)text=(text.startsWith(term)?text.slice(term.length):text.slice(0,-term.length)).trim();
 text=text.replace(/(^| )ваи[йи]?т рэббит(?= |$)/g,'$1white rabbit');
 parsedQuery={city,mountain,tokens:text?text.split(' '):[],valid:!!(city||text)};
 return parsedQuery;
}
const matches=(p,q)=>{
 if(!q||!q.trim())return true;
 const {city,mountain,tokens,valid}=parseSearch(q);
 if(!valid||(city&&p.city!==city)||(mountain&&!p.mountain))return false;
 return tokens.every(w=>words.get(p.id).includes(w));
};
const affordable=(p,b,city)=>!b||Boolean(p.price&&currency(p.city)===currency(city)&&(b==='over'?p.price>thresholds[currency(city)].at(-1):p.price<=Number(b)));
const filtered=(list,f)=>list.filter(p=>(!f.city||p.city===f.city)&&(!f.area||p.mountain===(f.area==="mountain"))&&(!f.cat||p.cat===+f.cat)&&affordable(p,f.budget,f.city)&&(!f.cuisine||p.cuisine===f.cuisine)&&(!f.mood||p.occasions.includes(+f.mood))&&(!f.tag||p.features.includes(f.tag))&&matches(p,f.q));
const filterValues=()=>Object.fromEntries(new FormData($('#filters')));
const input=(q='')=>`<label class="searchbar">${icon('search')}<input type="search" name="q" aria-label="Поиск по названию, блюду, кухне" placeholder="Название, блюдо или кухня" value="${safe(q)}" autocomplete="off"></label>`;
function catPage(city,category,isMap){
 const c=cityOf(city),f=params;
 let cityKey=city||f.get('city')||'',cat=category||f.get('cat')||'';
 let set=places.filter(p=>!cityKey||p.city===cityKey);
 const opts=(arr,v)=>[['','Все'],...unique([...arr,...(v?[v]:[])]).map(e=>[e,e])];
 const expanded=!isMap&&(['budget','tag','mood','cuisine','city'].some(k=>f.get(k))||cat);
 return `${c&&!isMap?`<section class="city-cover">${heading(count(set.length)+' в гиде',c.name,c.text, '')}${picture(c.art,'','Городской набросок',false)}</section>`:heading(isMap?'Карта':category?'Категория':G.title,isMap?c.name:category?categories[category]:'Все места',category&&!isMap?safe(G.categoryIntro?.[category]||''):'')}
 <div class="citytools">${isMap||city?cityTabs(isMap?'map':'city',city,isMap?false:'catalog'):'<span></span>'}
 <div class="row">${nearButton()}${city?link('routes/'+city,icon('route',19)+'Маршруты','textlink'):''}${btn('roll',icon('random',19)+'Куда пойдём?','textlink')}${shareBtn(current)}</div></div>
 ${city==='sochi'?'<nav class="coast" aria-label="Районы Сочи">'+[['','Все места'],['coast','Побережье'],['mountain','Красная Поляна']].map(([area,title])=>link(current,title,(f.get('area')||'')===area?'on':'',{...Object.fromEntries(f),page:undefined,area})).join('')+'</nav>':''}
 <form id="filters" data-fixed="${city||''}" class="${expanded?'expanded':''}">${city==='sochi'&&['coast','mountain'].includes(f.get('area'))?'<input type="hidden" name="area" value="'+f.get('area')+'">':''}<div class="filterrow">${input(f.get('q')||'')}${btn('filters',icon('filters',19)+'Фильтры','btn more-filters')}
 ${btn('switch',icon(isMap?'list':'map',20)+(isMap?'Список':'На карте'),'btn')}</div>
 <div class="fields">
 ${city?'':factor('city','Город',cityOptions,cityKey)}
 ${factor('cat','Категория',numbered(categories),cat)}
 ${factor('budget','Средний чек',budgetOptions(cityKey),f.get('budget'))}
 ${factor('cuisine','Кухня',opts(set.map(p=>p.cuisine),f.get('cuisine')),f.get('cuisine'))}
 ${factor('mood','Повод',numbered(occasions),f.get('mood'))}
 ${factor('tag','Особенности',opts(set.flatMap(p=>p.features),f.get('tag')),f.get('tag'))}
 </div></form>
 <div class="results-bar"><span role="status" id="total"></span>${btn('clear','Сбросить фильтры','textlink')}</div>
 <div id="results"></div>`
}
const noResults=()=>`<div class="empty"><h2>Совпадений нет</h2><p>Попробуйте убрать одно из условий или изменить запрос.</p>${btn('clear','Сбросить фильтры','btn')}</div>`;
function refresh(updateURL=false){
 const el=$('#filters');if(!el)return;
 const f=filterValues(),[kind,key]=current.split('/'),map=kind==='map';
 const city=el.dataset.fixed||f.city;
 if(updateURL){
  current=map?'map/'+city:el.dataset.fixed?'city/'+city:f.cat?'category/'+f.cat:'catalog';
  const query={...f};if(current.startsWith('category/'))delete query.cat;
  if(map)delete query.city;
  history.replaceState(history.state,'',linkURL(current,query));params=new URLSearchParams(location.search);
  if(window.GTSeo)GTSeo.update(current,params);
  pageLimit=12
 }
 activeCity=city||'';
 for(const [index,a] of $$('.coast a').entries()){
  const area=['','coast','mountain'][index];
  a.href=linkURL(current,{...f,area});
 }
 const shareControl=$('.citytools [data-action=share]');if(shareControl)shareControl.dataset.value=current;
 viewPlaces=filtered(places,{...f,city});
 $('#total').textContent=count(viewPlaces.length);
 $('#filters .more-filters').setAttribute('aria-expanded',el.classList.contains('expanded'));
 for(let s of $$('select',el))s.closest('label').classList.toggle('set',!!s.value);
 if(destroyMap){destroyMap();destroyMap=null}
 let results=$('#results');
 if(!viewPlaces.length){results.innerHTML=noResults();return}
 if(map){
  results.innerHTML='<div id="guide-map"></div><p class="hint">Точки привязаны к зданиям. Вход может быть со двора или со стороны соседней улицы.</p><div id="maplist"></div>';
  destroyMap=window.makeMap($('#guide-map'),viewPlaces,params.get('pin'),id=>navigate('place/'+id))
 }
 displayMore()
}
function displayMore(){
 const results=$('#maplist')||$('#results');
 results.innerHTML=cards(viewPlaces.slice(0,pageLimit))+(viewPlaces.length>pageLimit?`<div class="center">${btn('more','Показать ещё · '+(viewPlaces.length-pageLimit),'btn')}</div>`:'');
 updateBadges()
}
function routeDetail(r){
 const days=r.days.map(day=>day.map(find));
 const known=days.flat().filter(p=>p.price);
 const sum=known.reduce((s,p)=>s+p.price,0);
 const total=days.flat().length;
 const dist=(a,b)=>{
  const rad=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
  const m=12742000*Math.asin(Math.sqrt(h));
  return m>=1000?(m/1000).toFixed(1).replace('.',',')+' км':Math.round(m/10)*10+' м'
 };
 return `<article class="itinerary"><div class="eyebrow">${r.kind}</div><h2>${r.title}</h2><p>${r.text}</p>
 ${known.length===total?'<strong>≈ '+price(sum,r.city)+' на человека</strong>':known.length?'<strong>≈ '+price(sum,r.city)+' за '+known.length+' из '+total+' остановок</strong><p class="hint">Для остальных остановок чек неизвестен.</p>':'<p class="hint">Пока нет данных о стоимости маршрута.</p>'}
 ${days.map((day,d)=>`<div class="day">${days.length>1?'<h3>День '+(d+1)+'</h3>':''}${day.map((p,i)=>`${i?`<small class="distance">${icon('route',17)} ${dist(day[i-1],p)} по прямой</small>`:''}${compact(p)}`).join('')}
 ${ext('https://yandex.ru/maps/?rtt=pd&rtext='+day.map(p=>p.lat+','+p.lng).join('~'),icon('map',18)+'Пеший путь в Яндекс Картах','textlink')}</div>`).join('')}${shareBtn('route/'+r.id,'Поделиться маршрутом')}</article>`
}
function routesPage(key,r){
 const c=cityOf(key);
 return heading('Гастрономические маршруты',c.name,'Бюджет складывается из примерных чеков. Между остановками указано расстояние по прямой, пеший путь может быть длиннее.')+
 cityTabs('routes',key)+`<div class="itineraries ${r?'single':''}">${(r?[r]:routes.filter(v=>v.city===key)).map(routeDetail).join('')}</div>`
}
function passport(){
 const result=Awards.stats();
 return heading(G.title,'Гастрономический паспорт','Ставьте отметку «Уже был здесь» в карточке. ' + (Account.logged()?'Штампы сохраняются в вашем профиле.':'Штампы сохраняются в этом браузере.'))+Account.nudge()+
 Awards.preview(result)+
 `<div class="passports">${result.groups.map(({city:c})=>{
  const list=places.filter(p=>p.city===c.key),hits=list.filter(p=>been.has(p.id));
  return `<article>${picture(c.art)}<h3>${c.name}</h3><div>Посещено ${hits.length} из ${list.length} мест</div>
  <div class="stamps">${[...hits,...list.filter(p=>!been.has(p.id))].map(p=>link('place/'+p.id,`<span class="sr">${safe(p.name)}</span>${been.has(p.id)?icon('check',16):''}`,been.has(p.id)?'stamp':'')).join('')}</div>
  ${link('city/'+c.key,'Выбрать место','textlink')}</article>`}).join('')}</div>`+
 (been.size?'<h2>Мои отметки</h2>'+cards([...been].reverse().map(find)):'')
}
function collectionPage(s){
 const items=selection(s.id),key=params.get('city');
 return heading('Подборка редакции',s.title,s.text,shareBtn(current))+
 cityTabs(current,key,current,true)+
 (items.some(p=>!key||p.city===key)?cards(items.filter(p=>!key||p.city===key)):'<p class="empty">В этом городе пока нет мест из подборки. '+link('city/'+key,'Посмотреть весь город','textlink')+'</p>')
}
