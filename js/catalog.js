"use strict";
const unique=items=>[...new Set(items)].sort((a,b)=>a.localeCompare(b,GTLocale));
const thresholds={
 RUB:[500,1000,1500,2000,3000,5000,10000],BYN:[15,25,40,60,80,120,200],
 AMD:[2000,4000,6000,8000,12000,20000,40000],KZT:[2500,5000,7500,10000,15000,25000,50000],
 GEL:[15,25,40,60,90,150,250],AZN:[10,20,30,50,80,120,200],
 UZS:[50000,100000,150000,200000,300000,500000,1000000],KGS:[400,800,1200,1600,2400,3500,5000],
 TJS:[50,100,150,200,300,500,700],MDL:[100,200,300,400,600,1000,1500],TMT:[30,60,100,150,200,300,500]
};
function budgetOptions(key){
 if(cityOf(key)?.world)return [['',gtL('Любой бюджет','Any budget')],...[1,2,3,4].map(n=>['tier'+n,priceTier(n)])];
 const steps=thresholds[currency(key)]||thresholds.RUB;
 return [['',gtL('Любой чек',"Any budget")],...steps.map(n=>[n,gtL('До ',"Up to ")+price(n,key)]),['over',gtL('Больше ',"Over ")+price(steps.at(-1),key)]];
}
const budgets=budgetOptions('');
const cityOptions=[['',gtL('Все города',"All cities")],...cities.slice().sort((a,b)=>a.name.localeCompare(b.name,GTLocale)).map(c=>[c.key,c.name])];
const numbered=a=>a.map((v,i)=>[i||'',v]);
const factor=(k,title,options,value='')=>`<label class="field ${value?'set':''}"><span>${title}</span><select name="${k}">${options.map(([id,text])=>`<option value="${safe(id)}" ${String(id)===String(value)?'selected':''}>${safe(text)}</option>`).join('')}</select>${icon('down',15)}</label>`;
const words=new Map(places.map(p=>[p.id,normalize([p.also,p.name,p.cuisine,p.address,p.dish,p.reason,p.features.join(' '),p.review,p.city==='sochi'?(p.mountain?'Сочи Красная Поляна горы':'Сочи побережье'):cityIndex.get(p.city)].join(' '))]));
const cityTerms=new Map(cities.map(c=>[normalize(c.name),c.key]));
const countryTerms=new Map();
for(const c of cities){
 cityTerms.set(normalize(c.key),c.key);
 cityTerms.set(normalize(c.also),c.key);
 const country=['HK','MO'].includes(c.country)?'CN':c.country;
 const labels=regionNames.map(n=>n?.of(country));
 if(country==='CN')labels.push('China','Китай');
 if(country==='AE')labels.push('ОАЭ','UAE','Emirates','Эмираты');
 if(country==='US')labels.push('США','USA');
 if(country==='GB')labels.push('UK','Britain','Великобритания');
 for(const name of labels.filter(Boolean)){
  const token=normalize(name);
  if(!countryTerms.has(token))countryTerms.set(token,new Set());
  countryTerms.get(token).add(c.key);
 }
 for(const alias of (c.aliases||'').split('|').filter(Boolean)){
  const token=normalize(alias);
  if(!countryTerms.has(token))cityTerms.set(token,c.key);
 }
}
for(const [key,terms] of Object.entries({
 moscow:['мск','москва','moscow'],petersburg:['питер','спб','st petersburg','saint petersburg','петербург','санкт петербург','санктпетербург','spb'],
 novosibirsk:['нск','новосиб'],ekaterinburg:['екб'],nizhny:['нн','нижний'],rostov:['ростов','ростов на дону'],
 krasnodar:['крд'],sochi:['сочи','sochi coast'],almaty:['алма ата','алмааты'],yerevan:['ереван'],
 astana:['нур султан','нурсултан'],shymkent:['чимкент'],tashkent:['toshkent'],bukhara:['buxoro'],samarkand:['samarqand']
}))for(const term of terms)cityTerms.set(term,key);
const termsByLength=[...cityTerms.keys(),...countryTerms.keys(),'krasnaya polyana','красная поляна'].sort((a,b)=>b.length-a.length);
const foodIcons={'🍕':'пицц','🍔':'бургер','🍣':'суши','🍝':'паст','☕':'кофе','🥐':'круассан','🍜':'рамен','🥟':'пельмен','🍰':'десерт'};
let lastQuery,parsedQuery;
function parseSearch(q){
 if(q===lastQuery)return parsedQuery;
 lastQuery=q;
 let text=normalize(q.replace(/[🍕🍔🍣🍝☕🥐🍜🥟🍰]/gu,v=>' '+foodIcons[v]+' ')).trim();
 const term=termsByLength.find(t=>text===t||text.startsWith(t+' ')||text.endsWith(' '+t));
 const mountain=term==='красная поляна'||term==='krasnaya polyana';
 const city=mountain?'sochi':cityTerms.get(term);
 if(term)text=(text.startsWith(term)?text.slice(term.length):text.slice(0,-term.length)).trim();
 text=text.replace(/(^| )ваи[йи]?т рэббит(?= |$)/g,'$1white rabbit');
 const region=city?null:countryTerms.get(term);
 parsedQuery={city,region,mountain,tokens:text?text.split(' '):[],valid:!!(city||region||text)};
 return parsedQuery;
}
const matches=(p,q)=>{
 if(!q||!q.trim())return true;
 const {city,region,mountain,tokens,valid}=parseSearch(q);
 if(!valid||(city&&p.city!==city)||(region&&!region.has(p.city))||(mountain&&!p.mountain))return false;
 return tokens.every(w=>words.get(p.id).includes(w));
};
const budgetLabel=key=>cityOf(key)?.world?gtL('Цены','Price range'):gtL('Средний чек','Average bill');
const affordable=(p,b,city)=>!b||Boolean(p.priceLevel&&b==='tier'+p.priceLevel)||Boolean(p.price&&currency(p.city)===currency(city)&&(b==='over'?p.price>thresholds[currency(city)].at(-1):p.price<=Number(b)));
const filtered=(list,f)=>list.filter(p=>(!f.city||p.city===f.city)&&(!f.area||p.mountain===(f.area==="mountain"))&&(!f.cat||p.cat===+f.cat)&&affordable(p,f.budget,f.city)&&(!f.cuisine||p.cuisine===f.cuisine||p.alsoCuisine===f.cuisine)&&(!f.mood||p.occasions.includes(+f.mood))&&(!f.tag||p.features.includes(f.tag)||p.alsoFeatures.includes(f.tag))&&matches(p,f.q));
const filterValues=()=>Object.fromEntries(new FormData($('#filters')));
const input=(q='')=>`<label class="searchbar ym-hide-content">${icon('search')}<input class="ym-disable-keys" type="search" name="q" aria-label="${gtL("Поиск по названию, блюду, кухне","Search by name, dish or cuisine")}" placeholder="${gtL("Название, блюдо или кухня","Name, dish or cuisine")}" value="${safe(q)}" autocomplete="off"></label>`;
function catPage(city,category,isMap){
 const c=cityOf(city),f=params;
 let cityKey=city||f.get('city')||'',cat=category||f.get('cat')||'';
 let set=places.filter(p=>!cityKey||p.city===cityKey);
 // Preserve a shared or bookmarked filter even if its label was written in the other language.
 const opts=(arr,v,field)=>{
  const options=unique(arr).map(e=>[e,e]);
  if(v&&!arr.includes(v)){
   const p=field==='cuisine'?places.find(x=>x.alsoCuisine===v):places.find(x=>x.alsoFeatures.includes(v));
   const label=p&&(field==='cuisine'?p.cuisine:p.features[p.alsoFeatures.indexOf(v)]);
   options.push([v,label||v]);
  }
  return [['',gtL('Все',"All")],...options];
 };
 const expanded=!isMap&&(['budget','tag','mood','cuisine','city'].some(k=>f.get(k))||cat);
 return `${c&&!isMap?`<section class="city-cover">${heading(count(set.length)+gtL(' в гиде'," in the guide"),c.name,c.text, '')}${picture(c.art,'',gtL('Городской набросок',"City sketch"),false)}</section>`:heading(isMap?gtL('Карта',"Map"):category?gtL('Категория',"Category"):G.title,isMap?c.name:category?categories[category]:gtL('Все места',"All places"),category&&!isMap?safe(G.categoryIntro?.[category]||''):'')}
 <div class="citytools">${isMap||city?cityTabs(isMap?'map':'city',city,isMap?false:'catalog'):'<span></span>'}
 <div class="row">${nearButton()}${city?link('routes/'+city,icon('route',19)+gtL('Маршруты',"Routes"),'textlink'):''}${btn('roll',icon('random',19)+gtL('Куда пойдём?',"Where shall we go?"),'textlink')}${shareBtn(current)}</div></div>
 ${city==='sochi'?gtL('<nav class="coast ym-hide-content" aria-label="Районы Сочи">',"<nav class=\"coast ym-hide-content\" aria-label=\"Sochi areas\">")+[['',gtL('Все места',"All places")],['coast',gtL('Побережье',"Coast")],['mountain',gtL('Красная Поляна',"Krasnaya Polyana")]].map(([area,title])=>link(current,title,(f.get('area')||'')===area?'on':'',{...Object.fromEntries(f),page:undefined,area})).join('')+'</nav>':''}
 <form id="filters" data-fixed="${city||''}" class="ym-hide-content ym-disable-submit ${expanded?'expanded':''}">${city==='sochi'&&['coast','mountain'].includes(f.get('area'))?'<input type="hidden" name="area" value="'+f.get('area')+'">':''}<div class="filterrow">${input(f.get('q')||'')}${btn('filters',icon('filters',19)+gtL('Фильтры',"Filters"),'btn more-filters')}
 ${btn('switch',icon(isMap?'list':'map',20)+(isMap?gtL('Список',"List"):gtL('На карте',"On the map")),'btn')}</div>
 <div class="fields">
 ${city?'':factor('city',gtL('Город',"City"),cityOptions,cityKey)}
 ${factor('cat',gtL('Категория',"Category"),numbered(categories),cat)}
 ${factor('budget',budgetLabel(cityKey),budgetOptions(cityKey),f.get('budget'))}
 ${factor('cuisine',gtL('Кухня',"Cuisine"),opts(set.map(p=>p.cuisine),f.get('cuisine'),'cuisine'),f.get('cuisine'))}
 ${factor('mood',gtL('Повод',"Occasion"),numbered(occasions),f.get('mood'))}
 ${factor('tag',gtL('Особенности',"Features"),opts(set.flatMap(p=>p.features),f.get('tag')),f.get('tag'))}
 </div></form>
 <div class="results-bar"><span role="status" id="total"></span>${btn('clear',gtL('Сбросить фильтры',"Clear filters"),'textlink')}</div>
 <div id="results"></div>`
}
const noResults=()=>`<div class="empty"><h2>${gtL("Совпадений нет","No matches")}</h2><p>${gtL("Попробуйте убрать одно из условий или изменить запрос.","Try removing a filter or changing your search.")}</p>${btn('clear',gtL('Сбросить фильтры',"Clear filters"),'btn')}</div>`;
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
  results.innerHTML=gtL('<div id="guide-map"></div><p class="hint">Точки привязаны к зданиям. Вход может быть со двора или со стороны соседней улицы.</p><div id="maplist"></div>',"<div id=\"guide-map\"></div><p class=\"hint\">Pins mark buildings. The entrance may be in a courtyard or around the corner.</p><div id=\"maplist\"></div>");
  destroyMap=window.makeMap($('#guide-map'),viewPlaces,params.get('pin'),id=>navigate('place/'+id))
 }
 displayMore()
}
function displayMore(){
 const results=$('#maplist')||$('#results');
 results.innerHTML=cards(viewPlaces.slice(0,pageLimit))+(viewPlaces.length>pageLimit?`<div class="center">${btn('more',gtL('Показать ещё · ',"Show more · ")+(viewPlaces.length-pageLimit),'btn')}</div>`:'');
 updateBadges()
}
function routeDetail(r){
 const days=r.days.map(day=>day.map(find));
 const abroad=cityOf(r.city)?.world;
 const known=days.flat().filter(p=>p.price);
 const sum=known.reduce((s,p)=>s+p.price,0);
 const total=days.flat().length;
 const dist=(a,b)=>{
  const rad=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
  const m=12742000*Math.asin(Math.sqrt(h));
  return m>=1000?(m/1000).toLocaleString(GTLocale,{maximumFractionDigits:1})+gtL(' км'," km"):Math.round(m/10)*10+gtL(' м'," m")
 };
 return `<article class="itinerary"><div class="eyebrow">${r.kind}</div><h2>${r.title}</h2><p>${r.text}</p>
 ${abroad?'':known.length===total?'<strong>≈ '+price(sum,r.city)+gtL(' на человека</strong>'," per person</strong>"):known.length?'<strong>≈ '+price(sum,r.city)+gtL(' за '," for ")+known.length+gtL(' из '," of ")+total+gtL(' остановок</strong><p class="hint">Для остальных остановок чек неизвестен.</p>'," stops</strong><p class=\"hint\">Prices are unavailable for the remaining stops.</p>"):gtL('<p class="hint">Пока нет данных о стоимости маршрута.</p>',"<p class=\"hint\">No price estimates for this route yet.</p>")}
 ${days.map((day,d)=>`<div class="day">${days.length>1?gtL('<h3>День ',"<h3>Day ")+(d+1)+'</h3>':''}${day.map((p,i)=>`${i?`<small class="distance">${icon('route',17)} ${dist(day[i-1],p)} ${gtL("по прямой","in a straight line")}</small>`:''}${compact(p)}`).join('')}
 ${ext(abroad?'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+day[0].lat+','+day[0].lng+'&destination='+day.at(-1).lat+','+day.at(-1).lng:'https://yandex.ru/maps/?rtt=pd&rtext='+day.map(p=>p.lat+','+p.lng).join('~'),icon('map',18)+(abroad?gtL('Пеший путь в Google Картах','Walking route on Google Maps'):gtL('Пеший путь в Яндекс Картах',"Walking route on Yandex Maps")),'textlink')}</div>`).join('')}${shareBtn('route/'+r.id,gtL('Поделиться маршрутом',"Share route"))}</article>`
}
function routesPage(key,r){
 const c=cityOf(key);
 return heading(gtL('Гастрономические маршруты',"Food routes"),c.name,c.world?gtL('На карточках указан уровень цен. Расстояния между заведениями даны по прямой, пеший путь может быть длиннее.','Each stop shows its price band. Walking distances may be longer than the straight-line distances shown.'):gtL('Бюджет складывается из примерных чеков. Между остановками указано расстояние по прямой, пеший путь может быть длиннее.',"The budget is based on estimated bills. Distances are measured in a straight line. The walk may be longer."))+
 cityTabs('routes',key)+`<div class="itineraries ${r?'single':''}">${(r?[r]:routes.filter(v=>v.city===key)).map(routeDetail).join('')}</div>`
}
function passport(){
 const result=Awards.stats();
 return heading(G.title,gtL('Гастрономический паспорт',"Food passport"),gtL('Ставьте отметку «Уже был здесь» в карточке. ',"Tap “I’ve been here” on a place page. ") + (Account.logged()?gtL('Штампы сохраняются в вашем профиле.',"Your stamps are saved to your profile."):gtL('Штампы сохраняются в этом браузере.',"Your stamps are saved in this browser.")))+Account.nudge()+
 Awards.preview(result)+
 `<div class="passports">${result.groups.map(({city:c})=>{
  const list=places.filter(p=>p.city===c.key),hits=list.filter(p=>been.has(p.id));
  return `<article>${picture(c.art)}<h3>${c.name}</h3><div>${gtL("Посещено","Visited")} ${hits.length} ${gtL("из","of")} ${list.length} ${gtL("мест","places")}</div>
  <div class="stamps">${[...hits,...list.filter(p=>!been.has(p.id))].map(p=>link('place/'+p.id,`<span class="sr">${safe(p.name)}</span>${been.has(p.id)?icon('check',16):''}`,been.has(p.id)?'stamp':'')).join('')}</div>
  ${link('city/'+c.key,gtL('Выбрать место',"Choose a place"),'textlink')}</article>`}).join('')}</div>`+
 (been.size?gtL('<h2>Мои отметки</h2>',"<h2>My visits</h2>")+cards([...been].reverse().map(find)):'')
}
function collectionPage(s){
 const items=selection(s.id),key=params.get('city');
 return heading(gtL('Подборка редакции',"Editors’ pick"),s.title,s.text,shareBtn(current))+
 cityTabs(current,key,current,true)+
 (items.some(p=>!key||p.city===key)?cards(items.filter(p=>!key||p.city===key)):gtL('<p class="empty">В этом городе пока нет мест из подборки. ',"<p class=\"empty\">This collection has no places in this city yet. ")+link('city/'+key,gtL('Посмотреть весь город',"See all places in the city"),'textlink')+'</p>')
}
