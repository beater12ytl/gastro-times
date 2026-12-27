"use strict";
let quiz={},step=0,rollForm={},timer;
function roulette(reset=true){
 if(reset)rollForm={city:activeCity||'',budget:params.get('budget')||'',mood:params.get('mood')||''};
 popup(`<div class="eyebrow">${gtL("Случайное открытие","Surprise me")}</div><h2>${gtL("Куда пойдём?","Where shall we go?")}</h2>
 <form id="roll"><div class="stack">
 ${factor('city',gtL('Город',"City"),cityOptions,rollForm.city)}
 ${factor('budget',budgetLabel(rollForm.city),budgetOptions(rollForm.city),rollForm.budget)}
 ${factor('mood',gtL('Настроение',"Mood"),numbered(occasions),rollForm.mood)}
 </div><div id="pool" aria-live="polite"></div><button class="btn primary">${icon('random')} ${gtL("Выбрать место","Choose a place")}</button></form>`);
 pool()
}
function pool(){
 rollForm=Object.fromEntries(new FormData($('#roll')));let possible=filtered(places,rollForm);
 $('#pool').textContent=possible.length?gtL('Подходит ',"Matches ")+count(possible.length):gtL('Такого сочетания нет. Измените чек или настроение.',"No match for this combination. Try another budget or mood.");
 $('#roll .primary').disabled=!possible.length;return possible
}
let lastRoll='';
function roll(){
 let possible=pool();if(!possible.length)return;
 if(possible.length>1)possible=possible.filter(p=>p.id!==lastRoll);
 let p=possible[Math.floor(Math.random()*possible.length)]; lastRoll=p.id;
 popup(`<div class="picking">${picture(10)}<h2>${gtL("Выбираем столик…","Choosing a table…")}</h2>${underline}</div>`);
 timer=setTimeout(()=>{if(!dialog.open)return;popup(`<div class="eyebrow">${gtL("Сегодня идём сюда","Let’s go here today")}</div>${cards([p])}
 <div class="row">${link('place/'+p.id,gtL('О месте',"About this place"),'btn primary')}${btn('again',icon('random')+gtL('Ещё раз',"Try again"),'btn')}${btn('adjust',gtL('Условия',"Preferences"),'textlink')}</div>`,'roll-result')},matchMedia('(prefers-reduced-motion: reduce)').matches?1:780);
}
const questions=[
 ['city',gtL('Где ищем?',"Where are we looking?"),cityOptions],
 ['mood',gtL('Как хочется провести день?',"How would you like to spend the day?"),numbered(occasions).slice(1)],
 ['budget',gtL('Сколько на одного?',"Budget per person?"),budgets.filter(([k])=>!['over',500].includes(k))],
 ['taste',gtL('Что сегодня ближе?',"What are you in the mood for?"), [['familiar',gtL('Знакомая еда',"Something familiar")],['new',gtL('Хочу удивиться',"Surprise me")],['either',gtL('Готов к любому варианту',"Anything goes")]]]
];
function ask(){
 const [k,title,base]=questions[step];
 const options=k==='budget'?budgetOptions(quiz.city).filter(([id])=>id!=='over'):base;
 popup(`<div class="eyebrow">${gtL("По настроению ·","By mood ·")} ${step+1} ${gtL("из 4","of 4")}</div><h2>${title}</h2><div class="choices">${options.map(([id,text])=>btn('answer',safe(text),'btn '+(String(quiz[k])===String(id)?'active':''),id)).join('')}</div>
 ${step?btn('previous',gtL('Назад',"Back"),'textlink'):''}`)
}
function answers(){
 const rank=places.filter(p=>(!quiz.city||quiz.city===p.city)&&affordable(p,quiz.budget,quiz.city)).map(p=>{
 const occasion=p.occasions.includes(+quiz.mood),newTaste=([1,2,9].includes(p.cat)||p.occasions.includes(5));
 const match=quiz.taste==='either'||newTaste===(quiz.taste==='new');
 return {p,score:(occasion?10:0)+(match?5:0)+(Number(quiz.budget)?p.price/Number(quiz.budget):0),occasion,match}
 }).sort((a,b)=>b.score-a.score).slice(0,3);
 popup(`<div class="eyebrow">${gtL("По настроению","By mood")}</div><h2>${rank.length===3?gtL('Ваша тройка',"Your top three"):gtL('Похожие варианты',"Similar options")}</h2>
 ${rank.map(({p,occasion,match})=>`<div class="match">${compact(p)}<p>${occasion?gtL('Можно ',"Try ")+occasions[quiz.mood].toLowerCase()+'. ':gtL('Подходит по бюджету, немного другой повод. ',"Within budget, for a slightly different occasion. ")}${safe(p.reason.replace(/[.]$/,''))}.${match&&quiz.taste==='new'?gtL('<br><small>Из меню · ',"<br><small>On the menu · ")+safe(p.dish)+'</small>':''}</p></div>`).join('')||gtL('<p>Попробуйте увеличить бюджет.</p>',"<p>Try a higher budget.</p>")}
 <div class="row">${btn('quiz',gtL('Пройти заново',"Start over"),'btn')}${btn('previous',gtL('Назад',"Back"),'textlink')}</div>`,'answers')
}
function search(){
 popup(`<h2>${gtL("Поиск по гиду","Search the guide")}</h2><form id="global">${input()}<div id="hits"></div><button class="btn primary">${gtL("Все результаты","All results")}</button></form>`,'searchpop');searchResults()
}
function searchResults(){
 const q=$('#global input').value,items=places.filter(p=>matches(p,q));
 $('#hits').innerHTML=`<p>${q?gtL('Найдено · ',"Found · ")+count(items.length):gtL('Выбор редакции',"Editors’ picks")}</p>`+(q?items:selection('editors')).slice(0,5).map(compact).join('')+(items.length?'':gtL('<p>Попробуйте другое название или блюдо.</p>',"<p>Try another name or dish.</p>"));
 $('#global .primary').hidden=!items.length
}
function share(path){
 let q=path===current?Object.fromEntries(params):{};delete q.page;
 if(local&&!G.published&&!(window.GT_SERVER===true&&location.protocol==='https:')){
  const [type,key]=path.split('/'),r=routes.find(item=>item.id===key);
  const label=r?.title||G.selections.find(s=>s.id===key)?.title||find(key)?.name||document.title;
  const items=type==='place'?[find(key)]:r?r.days.flat().map(find):type==='collection'?selection(key).filter(p=>!q.city||q.city===p.city):viewPlaces;
  const short=items.map(p=>p.name+' · '+p.address+' · '+bill(p)).join('\n');
  const single=items.length===1;
  const title=single?items[0].name+' · '+cityOf(items[0].city).name+'\n'+items[0].address+'\n'+items[0].dish+'\n'+bill(items[0]):label+'\n'+short;
  const url=r?'https://yandex.ru/maps/?rtt=pd&rtext='+r.days[0].map(id=>find(id)).map(p=>p.lat+','+p.lng).join('~'):single?items[0].site:'https://yandex.ru/maps/?text='+encodeURIComponent(cityOf(activeCity)?.name||gtL('Россия',"Russia"));
  const body=r&&r.days.length>1?label+'\n'+r.days.map((day,i)=>{
   const stops=day.map(find);
   const map='https://yandex.ru/maps/?rtt=pd&rtext='+stops.map(p=>p.lat+','+p.lng).join('~');
   return gtL('День ',"Day ")+(i+1)+'\n'+stops.map(p=>p.name+' · '+p.address+' · '+bill(p)).join('\n')+'\n'+map;
  }).join('\n\n'):null;
  const value=body||title+'\n'+url;
  const telegramLink='https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(body?body.replace(url,''):title);
  popup(`<h2>${gtL("Поделиться","Share")}</h2><div class="stack"><textarea id="shareurl" aria-label="${gtL("Текст для отправки","Text to share")}" rows="7" readonly>${safe(value)}</textarea>
  ${btn('copy',icon('copy')+gtL('Скопировать текст',"Copy text"),'btn primary')}
  ${telegramLink.length<=3900?ext(telegramLink,icon('telegram')+gtL('Отправить в Telegram',"Send via Telegram"),'btn'):''}
  ${navigator.share?btn('native',gtL('Другие приложения',"More apps"),'btn'):''}</div><p class="hint">${gtL("В автономной версии можно отправить текст с адресами. Прямые ссылки на страницы гида работают после публикации.","In the offline version you can send text with addresses. Direct links work once the guide is published.")}</p>`);
  return
 }
 const url=linkURL(path,q,true),title=find(path.split('/')[1])?.name||document.title;
 popup(`<h2>${gtL("Поделиться","Share")}</h2>
 <div class="stack"><label class="sr" for="shareurl">${gtL("Ссылка","Link")}</label><input id="shareurl" readonly value="${safe(url)}">${btn('copy',icon('copy')+gtL('Копировать ссылку',"Copy link"),'btn primary')}
 ${ext('https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(title),icon('telegram')+gtL('Отправить в Telegram',"Send via Telegram"),'btn')}
 ${navigator.share?btn('native',gtL('Другие приложения',"More apps"),'btn'):''}</div>`)
}

