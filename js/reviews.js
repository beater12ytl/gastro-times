"use strict";
const Reviews=(()=>{
 let active=null,busy=false;
 const cloud=window.GTCloud;
 const container=p=>`<section class="gt-reviews" aria-label="${p?'Отзывы посетителей':'Мои отзывы'}" data-place="${safe(p?.id||'')}"><div class="rv-title"><h2>${p?'Отзывы посетителей':'Мои отзывы'}</h2></div><div class="rv-content" aria-live="polite"><p class="hint">Загружаем отзывы…</p></div></section>`;
 const starLabels=['','Не понравилось','Скорее не понравилось','Неплохо','Хорошо','Отлично'];
 const date=s=>new Date(s).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
 const word=n=>n%100>=11&&n%100<=14?'отзывов':n%10===1?'отзыв':n%10>=2&&n%10<=4?'отзыва':'отзывов';
 const stars=n=>`<span class="star-line" role="img" aria-label="${n} из 5">${[1,2,3,4,5].map(i=>`<i class="${i<=n?'gold':''}">${icon('star',17)}</i>`).join('')}</span>`;
 function record(r,personal){
   const place=find(r.venue);
   if(!place)return '';
   const byline=personal?link('place/'+place.id,safe(place.name),'rv-venue'):safe(r.signature);
   const actions=r.mine?
     (been.has(place.id)&&!r.hidden?btn('review-edit','Изменить','textlink',r.id):'')+btn('review-delete','Удалить','textlink',r.id):
     active?.moderator?btn('review-moderate','Удалить отзыв','textlink',r.id):
     Account.logged()?(r.reported?'<small>Жалоба отправлена</small>':btn('review-report','Пожаловаться','textlink',r.id)):'';
   return `<article class="rv-card">
    ${personal?link('place/'+place.id,venuePicture(place),'rv-sketch'):'<span class="rv-initial" aria-hidden="true">'+safe(r.signature[0].toUpperCase())+'</span>'}
    <div><div class="rv-author"><strong>${byline}</strong>${!personal&&r.mine?'<em>Ваш отзыв</em>':''}<small>${safe(date(r.changed))}</small></div>
    <div class="rv-stars">${stars(r.stars)}${personal?'<small>'+safe(cityOf(place.city).name)+' · '+safe(r.signature)+'</small>':''}</div>
    <p>${safe(r.body)}</p>${r.hidden?'<small>Отзыв скрыт модератором</small>':''}
    ${actions?'<div class="rv-actions">'+actions+'</div>':''}</div></article>`;
 }
 function prompt(s){
   if(s.personal||s.own)return '';
   if(!Account.logged())return `<div class="rv-cta"><p>Были здесь? Войдите в профиль, чтобы поделиться впечатлениями.</p>${btn('account','Войти','btn')}</div>`;
   if(!been.has(s.id))return `<div class="rv-cta"><p>Чтобы написать отзыв, отметьте посещение в паспорте.</p>${btn('visit',icon('visit',20)+'<span>Уже был здесь</span>','btn',s.id)}</div>`;
   return btn('review-add',icon('review',19)+'Написать отзыв','btn primary',s.id);
 }
 function draw(s){
   if(!s||s!==active||!s.root.isConnected||!s.loaded)return;
   const title=$('.rv-title',s.root);
   title.innerHTML=`<h2>${s.personal?'Мои отзывы':'Отзывы посетителей'}</h2>${s.total?'<div class="rv-score">'+(s.personal?'':icon('star',21)+'<strong>'+s.average.toFixed(1).replace('.',',')+'</strong>')+'<span>'+s.total+' '+word(s.total)+'</span></div>':''}`;
   const n=s.total-Number(!!s.own&&!s.own.hidden);
   const empty=s.personal?'<div class="rv-empty"><h3>Как прошло первое посещение?</h3><p>Откройте карточку места, где вы уже были, и расскажите, что стоит попробовать.</p>'+link('profile','Мои посещения','textlink',{tab:'been'})+'</div>':
    '<p class="rv-first">Пока нет отзывов. Какое блюдо здесь стоит заказать?</p>';
   $('.rv-content',s.root).innerHTML=`<div class="rv-tools">${prompt(s)}</div>
     ${s.own?record(s.own,false):''}${s.items.map(r=>record(r,s.personal)).join('')}
     ${!s.own&&!s.items.length?empty:''}
     ${s.items.length<n?btn('review-more','Показать ещё','btn'):''}`;
 }
 async function load(s,more=false){
   if(!s||s.wait)return;
   s.wait=true;
   const offset=more?s.items.length:0;
   try{
    if(!cloud)throw Error('Для отзывов откройте сайт Gastro Times по HTTPS.');
    const data=await cloud.request('reviews',{op:s.personal?'mine':'list',venue:s.id,offset});
    if(s!==active)return;
    s.own=data.own;s.total=data.total;s.average=data.average;s.loaded=true;
    s.items=more?[...s.items,...data.items.filter(r=>!s.items.some(item=>r.id===item.id))]:data.items;
    draw(s);
   }catch(e){
    if(s!==active||!s.root.isConnected)return;
    if(more)toast(e.message);
    else $('.rv-content',s.root).innerHTML='<div class="rv-cta"><p>'+safe(e.message)+'</p>'+btn('review-retry','Повторить','textlink')+'</div>';
   }finally{s.wait=false}
 }
 function mount(){
   const root=$('.gt-reviews',main);
   active=null;
   if(!root)return;
   const id=root.dataset.place;
   active={root,id,personal:!id,items:[],loaded:false,logged:Account.logged()};
   load(active);
   if(id&&active.logged&&cloud){
     const target=active;
     cloud.request('paper',{op:'status'}).then(status=>{
       if(target===active&&status.owner){target.moderator=true;draw(target)}
     }).catch(()=>{});
   }
 }
 function update(){
   if(active?.logged!==Account.logged())mount();
   else draw(active);
 }
 function edit(id,r){
   const place=find(id);
   if(!place||!Account.logged())return;
   if(!been.has(id))return toast('Сначала отметьте посещение этого места.');
   popup(`<div class="eyebrow">${r?'Изменить отзыв':'Новый отзыв'}</div><h2>${safe(place.name)}</h2>
   <form id="gt-review-form" data-id="${safe(id)}">
   <fieldset><legend>Ваша оценка</legend><div class="rv-scale">
    ${[1,2,3,4,5].map(i=>`<label><input class="sr" type="radio" name="stars" required value="${i}" aria-label="${i} из 5, ${starLabels[i]}" ${r?.stars===i?'checked':''}>${icon('star',32)}</label>`).join('')}
   </div><span class="rv-caption" aria-live="polite"></span></fieldset>
   <label for="rv-body">Впечатления</label><textarea id="rv-body" name="body" rows="4" required maxlength="1200" placeholder="Что вы заказали? Ради чего вернулись бы?">${safe(r?.body||'')}</textarea>
   <div class="rv-form-meta">
    <small>Все увидят отзыв от имени <strong>${safe(Account.authorName())}</strong></small>
    <small class="rv-counter"></small>
   </div>
   <p role="alert" class="gt-error"></p>
   <button type="submit" class="btn primary">${r?'Сохранить изменения':'Опубликовать'}</button>
   </form>`,'gt-review-dialog');
   const form=$('#gt-review-form',dialog),scale=$('.rv-scale',form);
   const display=n=>{
    for(const input of $$('input',scale))input.parentElement.classList.toggle('gold',+input.value<=n);
    $('.rv-caption',form).textContent=starLabels[n];
   };
   const updateSelection=()=>display(+form.elements.stars.value);
   scale.onchange=updateSelection;scale.onpointerleave=updateSelection;
   for(const input of $$('input',scale))input.parentElement.onpointerenter=()=>display(+input.value);
   const count=()=>$('.rv-counter',form).textContent=form.elements.body.value.length+' / 1 200';
   form.elements.body.oninput=count;count();updateSelection();
   $('.x',dialog).focus({preventScroll:true});
 }
 async function send(q,success,form){
   if(busy)return;
   busy=true;
   const target=active;
   const buttons=$$('button, input, textarea',dialog);
   buttons.forEach(el=>el.disabled=true);
   try{
     await cloud.request(q.op==='moderateReview'?'paper':'reviews',q);
     if(active===target){
       if(dialog.open)dialog.close();
       toast(success);
       mount();
     }
   }catch(e){
     if(form?.isConnected)$('.gt-error',form).textContent=e.message;
     else toast(e.message);
   }finally{busy=false;buttons.forEach(el=>el.disabled=false)}
 }
 async function submit(form){
   const body=form.elements.body.value.trim();
   const error=$('.gt-error',form);
   if(!body){error.textContent='Напишите несколько слов о месте.';return}
   const stars=Number(form.elements.stars.value);
   if(!stars){error.textContent='Выберите оценку от 1 до 5.';return}
   if(!been.has(form.dataset.id)){error.textContent='Отметьте посещение перед публикацией.';return}
   await send({op:'save',venue:form.dataset.id,body,stars},'Отзыв опубликован',form);
 }
 function action(k,id){
   if(busy||!active)return;
   if(k==='review-retry')return mount();
   if(k==='review-more')return load(active,true);
   if(k==='review-add')return edit(id);
   const r=[active.own,...active.items].find(x=>x?.id===id);
   if(!r)return;
   if(active.moderator&&!r.mine&&k==='review-moderate'){
     return popup(`<div class="eyebrow">Модерация · ${safe(find(r.venue).name)}</div>
       <h2>Удалить отзыв?</h2><p>${safe(r.signature)} · ${safe(r.body)}</p>
       <p>Текст и оценка исчезнут у всех читателей. Отменить удаление нельзя.</p>
       <div class="row">${btn('review-remove','Удалить','btn primary',r.id)}${btn('close','Отмена','btn')}</div>
       <p role="alert" class="gt-error"></p>`,'gt-review-dialog');
   }
   if(active.moderator&&!r.mine&&k==='review-remove')return send({op:'moderateReview',id:r.id},'Отзыв удалён',dialog);
   if(k==='review-edit'&&r.mine)return edit(r.venue,r);
   if(k==='review-confirm'&&r.mine)return send({op:'delete',venue:r.venue},'Отзыв удалён',dialog);
   if(k==='review-flag'&&!r.mine)return send({op:'report',venue:r.venue,id:r.id},'Жалоба отправлена',dialog);
   const del=k==='review-delete'&&r.mine;
   if(!del&&k!=='review-report')return;
   popup(`<div class="eyebrow">${safe(find(r.venue).name)}</div><h2>${del?'Удалить отзыв?':'Пожаловаться на отзыв?'}</h2>
   <p>${del?'Ваш текст и оценка исчезнут из карточки заведения. Отметка о посещении останется.':'Отправим отзыв на проверку владельцу гида.'}</p>
   <div class="row">${btn(del?'review-confirm':'review-flag',del?'Удалить':'Отправить жалобу','btn primary',r.id)}${btn('close','Отмена','btn')}</div><p role="alert" class="gt-error"></p>`,'gt-review-dialog');
 }
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 return {container,mount,update,action,submit,locked:()=>busy};
})();
