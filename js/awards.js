"use strict";
const Awards=(()=>{
 const art={
  cup:'<path d="M5 9h12v4a6 6 0 0 1-12 0zm12 1h2a3 3 0 0 1 0 6h-3M4 21h16M8 6q-2-2 0-4m4 4q-2-2 0-4"/>',
  sunrise:'<path d="M2 16h20M6 20h12M6 16a6 6 0 1 1 12 0M12 3v3M4 6l2 2m14-2-2 2M2 11l1 1m19-1-1 1"/>',
  crown:'<path d="m3 7 5 5 4-8 4 8 5-5-2 10H5zM6 20h12"/><circle cx="12" cy="3" r="1"/>',
  pen:'<path d="m4 20 1-5L17 3l4 4L9 19zm10-14 4 4M3 22h18"/>',
  planet:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6q7 4 14 0M5 18q7-4 14 0"/>',
  star:'<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  city:'<path d="M2 21h20M4 21V10h5v11m0 0V5l6-3v19m0-14 5 3v11M12 8v1m0 3v1m0 3v1M6.5 13v1m11-1v1"/>',
  cutlery:'<path d="M6 3v18M3 3v5a3 3 0 0 0 6 0V3m8 18V3q-5 2-5 11h5"/>',
  camera:paths.camera, compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>'
 };
 function stats(){
  const groups=cities.map(c=>({city:c,count:0})),byCity=new Map(groups.map(x=>[x.city.key,x]));
  const categoriesHit=new Map(),visited=places.filter(p=>been.has(p.id));
  for(const p of visited){
   byCity.get(p.city).count++;
   categoriesHit.set(p.cat,(categoriesHit.get(p.cat)||0)+1);
  }
  groups.sort((a,b)=>b.count-a.count || a.city.name.localeCompare(b.city.name,GTLocale));
  const placesCount=visited.length,towns=groups.filter(g=>g.count>0).length;
  const byCategory=id=>categoriesHit.get(id)||0;
  const matching=routes.filter(r=>r.days.flat().length>=2&&r.days.flat().every(id=>been.has(id))).length;
  const solo=towns===1?groups[0].count:0;
  const city=solo>=30?groups[0].city.name:'';
  const values=[
   ['first',gtL('Первый штамп',"First stamp"),gtL('Посетить первое место',"Visit your first place"),'visit',placesCount,1],
   ['three',gtL('Столик на троих',"Table for three"),gtL('Отметить 3 разных заведения',"Visit 3 different places"),'cloche',placesCount,3],
   ['five',gtL('Пять вкусов',"Five flavours"),gtL('Побывать в 5 заведениях',"Visit 5 places"),'cutlery',placesCount,5],
   ['ten',gtL('Дегустатор',"The taster"),gtL('Посетить 10 разных мест',"Visit 10 different places"),'star',placesCount,10],
   ['twenty',gtL('Своя коллекция',"Collector"),gtL('Собрать 25 штампов',"Collect 25 stamps"),'passport',placesCount,25],
   ['hundred',gtL('Золотая сотня',"Golden hundred"),gtL('Отметить 100 заведений',"Visit 100 places"),'crown',placesCount,100],
   ['towns',gtL('Три города',"Three cities"),gtL('Побывать хотя бы в одном месте в каждом из 3 городов',"Visit at least one place in each of 3 cities"),'map',towns,3],
   ['journey',gtL('Большое путешествие',"Grand tour"),gtL('Собрать штампы в 10 городах',"Collect stamps in 10 cities"),'compass',towns,10],
   ['world',gtL('Весь атлас',"Across the atlas"),gtL('Открыть все города гида',"Visit every city in the guide"),'planet',towns,cities.length],
   ['local',gtL('Знаток города',"Local expert")+(city?' · '+city:''),gtL('Посетить 30 мест в одном городе и ни одного в других',"Visit 30 places in one city before visiting any others"),'city',solo,30],
   ['breakfast',gtL('Ранняя пташка',"Early bird"),gtL('Заглянуть в 3 места из «Лучших завтраков»',"Visit 3 places in Best breakfasts"),'sunrise',byCategory(4),3],
   ['coffee',gtL('Кофейный след',"Coffee trail"),gtL('Отметить 5 мест в категории «Кофе и десерты»',"Visit 5 places in Coffee & desserts"),'cup',byCategory(8),5],
   ['hidden',gtL('Тайный адрес',"Secret address"),gtL('Найти 3 «Скрытые жемчужины»',"Find 3 Hidden gems"),'pin',byCategory(9),3],
   ['tour',gtL('По пути',"Along the way"),gtL('Отметить оба места на маршруте с двумя карточками заведений',"Visit both places on a walk with two venue listings"),'route',matching,1],
   ['variety',gtL('Всё меню',"The full menu"),gtL('Отметить хотя бы одно место в каждой категории',"Visit at least one place in every category"),'quiz',categoriesHit.size,categories.length-1]
  ].map(([id,title,desc,mark,n,target],i)=>({id,title,desc,mark,n:Math.min(n,target),target,earned:n>=target,color:i%5}));
  return {values,groups,total:placesCount,towns,earned:values.filter(a=>a.earned)};
 }
 function stamp(a){
   return `<span class="award-seal ink-${a.color}${a.earned?' won':''}" aria-hidden="true"><svg viewBox="0 0 80 80" fill="none" stroke="currentColor">
   <circle cx="40" cy="40" r="37" stroke-width="2.3" stroke-dasharray="1.6 2.45"/>
   <circle cx="40" cy="40" r="33" stroke-width="1.2"/><circle cx="40" cy="40" r="29" stroke-width=".8" stroke-dasharray="50 4"/>
   <g transform="translate(22 22) scale(1.5)" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${art[a.mark]||paths[a.mark]}</g>
   <path d="m13 40 2-2 2 2-2 2zm50 0 2-2 2 2-2 2z" fill="currentColor"/></svg></span>`;
 }
 const list=({values,earned}=stats())=>`<section class="award-book" aria-label="${gtL("Достижения","Achievements")}"><div class="award-title"><h2>${gtL("Достижения","Achievements")}</h2><strong>${earned.length} ${gtL("из","of")} ${values.length}</strong></div>
  <div class="award-grid">${[...values].sort((a,b)=>Number(b.earned)-Number(a.earned)).map(a=>`<article class="award-card${a.earned?' earned':''}" data-award="${a.id}">
  ${stamp(a)}<div><h3>${safe(a.title)}</h3><p>${safe(a.desc)}</p>
  <div class="award-progress"><progress value="${a.n}" max="${a.target}" aria-label="${safe(a.title)}"></progress><span>${a.earned?icon('check',15)+gtL(' Получено'," Unlocked"):a.n+' / '+a.target}</span></div></div></article>`).join('')}</div></section>`;
 function preview(s){
   const sorted=[...s.earned,...s.values.filter(x=>!x.earned)].slice(0,4);
   const target=Account.logged()?'profile':'achievements';
   return link(target,`<div><div class="eyebrow">${gtL("Достижения","Achievements")}</div><strong>${s.earned.length} ${gtL("из","of")} ${s.values.length}</strong></div><div class="award-mini">${sorted.map(stamp).join('')}</div>${icon('next',20)}`,'award-preview',Account.logged()?{tab:'awards'}:{});
 }
 return {stats,list,preview};
})();
