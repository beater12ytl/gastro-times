"use strict";
let quiz={},step=0,rollForm={},timer;
function roulette(reset=true){
 if(reset)rollForm={city:activeCity||'',budget:params.get('budget')||'',mood:params.get('mood')||''};
 popup(`<div class="eyebrow">Случайное открытие</div><h2>Куда пойдём?</h2>
 <form id="roll"><div class="stack">
 ${factor('city','Город',cityOptions,rollForm.city)}
 ${factor('budget','Средний чек',budgetOptions(rollForm.city),rollForm.budget)}
 ${factor('mood','Настроение',numbered(occasions),rollForm.mood)}
 </div><div id="pool" aria-live="polite"></div><button class="btn primary">${icon('random')} Выбрать место</button></form>`);
 pool()
}
function pool(){
 rollForm=Object.fromEntries(new FormData($('#roll')));let possible=filtered(places,rollForm);
 $('#pool').textContent=possible.length?'Подходит '+count(possible.length):'Такого сочетания нет. Измените чек или настроение.';
 $('#roll .primary').disabled=!possible.length;return possible
}
let lastRoll='';
function roll(){
 let possible=pool();if(!possible.length)return;
 if(possible.length>1)possible=possible.filter(p=>p.id!==lastRoll);
 let p=possible[Math.floor(Math.random()*possible.length)]; lastRoll=p.id;
 popup(`<div class="picking">${picture(10)}<h2>Выбираем столик…</h2>${underline}</div>`);
 timer=setTimeout(()=>{if(!dialog.open)return;popup(`<div class="eyebrow">Сегодня идём сюда</div>${cards([p])}
 <div class="row">${link('place/'+p.id,'О месте','btn primary')}${btn('again',icon('random')+'Ещё раз','btn')}${btn('adjust','Условия','textlink')}</div>`,'roll-result')},matchMedia('(prefers-reduced-motion: reduce)').matches?1:780);
}
const questions=[
 ['city','Где ищем?',cityOptions],
 ['mood','Как хочется провести день?',numbered(occasions).slice(1)],
 ['budget','Сколько на одного?',budgets.filter(([k])=>!['over',500].includes(k))],
 ['taste','Что сегодня ближе?', [['familiar','Знакомая еда'],['new','Хочу удивиться'],['either','Готов к любому варианту']]]
];
function ask(){
 const [k,title,base]=questions[step];
 const options=k==='budget'?budgetOptions(quiz.city).filter(([id])=>id!=='over'):base;
 popup(`<div class="eyebrow">По настроению · ${step+1} из 4</div><h2>${title}</h2><div class="choices">${options.map(([id,text])=>btn('answer',safe(text),'btn '+(String(quiz[k])===String(id)?'active':''),id)).join('')}</div>
 ${step?btn('previous','Назад','textlink'):''}`)
}
function answers(){
 const rank=places.filter(p=>(!quiz.city||quiz.city===p.city)&&affordable(p,quiz.budget,quiz.city)).map(p=>{
 const occasion=p.occasions.includes(+quiz.mood),newTaste=([1,2,9].includes(p.cat)||p.occasions.includes(5));
 const match=quiz.taste==='either'||newTaste===(quiz.taste==='new');
 return {p,score:(occasion?10:0)+(match?5:0)+(quiz.budget?p.price/Number(quiz.budget):0),occasion,match}
 }).sort((a,b)=>b.score-a.score).slice(0,3);
 popup(`<div class="eyebrow">По настроению</div><h2>${rank.length===3?'Ваша тройка':'Похожие варианты'}</h2>
 ${rank.map(({p,occasion,match})=>`<div class="match">${compact(p)}<p>${occasion?'Можно '+occasions[quiz.mood].toLowerCase()+'. ':'Подходит по бюджету, немного другой повод. '}${safe(p.reason.replace(/[.]$/,''))}.${match&&quiz.taste==='new'?'<br><small>Из меню · '+safe(p.dish)+'</small>':''}</p></div>`).join('')||'<p>Попробуйте увеличить бюджет.</p>'}
 <div class="row">${btn('quiz','Пройти заново','btn')}${btn('previous','Назад','textlink')}</div>`,'answers')
}
function search(){
 popup(`<h2>Поиск по гиду</h2><form id="global">${input()}<div id="hits"></div><button class="btn primary">Все результаты</button></form>`,'searchpop');searchResults()
}
function searchResults(){
 const q=$('#global input').value,items=places.filter(p=>matches(p,q));
 $('#hits').innerHTML=`<p>${q?'Найдено · '+count(items.length):'Выбор редакции'}</p>`+(q?items:selection('editors')).slice(0,5).map(compact).join('')+(items.length?'':'<p>Попробуйте другое название или блюдо.</p>');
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
  const url=r?'https://yandex.ru/maps/?rtt=pd&rtext='+r.days[0].map(id=>find(id)).map(p=>p.lat+','+p.lng).join('~'):single?items[0].site:'https://yandex.ru/maps/?text='+encodeURIComponent(cityOf(activeCity)?.name||'Россия');
  const body=r&&r.days.length>1?label+'\n'+r.days.map((day,i)=>{
   const stops=day.map(find);
   const map='https://yandex.ru/maps/?rtt=pd&rtext='+stops.map(p=>p.lat+','+p.lng).join('~');
   return 'День '+(i+1)+'\n'+stops.map(p=>p.name+' · '+p.address+' · '+bill(p)).join('\n')+'\n'+map;
  }).join('\n\n'):null;
  const value=body||title+'\n'+url;
  const telegramLink='https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(body?body.replace(url,''):title);
  popup(`<h2>Поделиться</h2><div class="stack"><textarea id="shareurl" aria-label="Текст для отправки" rows="7" readonly>${safe(value)}</textarea>
  ${btn('copy',icon('copy')+'Скопировать текст','btn primary')}
  ${telegramLink.length<=3900?ext(telegramLink,icon('telegram')+'Отправить в Telegram','btn'):''}
  ${navigator.share?btn('native','Другие приложения','btn'):''}</div><p class="hint">В автономной версии можно отправить текст с адресами. Прямые ссылки на страницы гида работают после публикации.</p>`);
  return
 }
 const url=linkURL(path,q,true),title=find(path.split('/')[1])?.name||document.title;
 popup(`<h2>Поделиться</h2>
 <div class="stack"><label class="sr" for="shareurl">Ссылка</label><input id="shareurl" readonly value="${safe(url)}">${btn('copy',icon('copy')+'Копировать ссылку','btn primary')}
 ${ext('https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(title),icon('telegram')+'Отправить в Telegram','btn')}
 ${navigator.share?btn('native','Другие приложения','btn'):''}</div>`)
}

