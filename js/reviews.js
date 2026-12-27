"use strict";
const Reviews=(()=>{
 let active=null,busy=false;
 const cloud=window.GTCloud;
 const container=p=>`<section class="gt-reviews ym-hide-content" aria-label="${p?gtL('Отзывы посетителей',"Visitor reviews"):gtL('Мои отзывы',"My reviews")}" data-place="${safe(p?.id||'')}"><div class="rv-title"><h2>${p?gtL('Отзывы посетителей',"Visitor reviews"):gtL('Мои отзывы',"My reviews")}</h2></div><div class="rv-content" aria-live="polite"><p class="hint">${gtL("Загружаем отзывы…","Loading reviews…")}</p></div></section>`;
 const starLabels=['',gtL('Не понравилось',"Poor"),gtL('Скорее не понравилось',"Disappointing"),gtL('Неплохо',"Average"),gtL('Хорошо',"Good"),gtL('Отлично',"Excellent")];
 const date=s=>new Date(s).toLocaleDateString(GTLocale,{day:'numeric',month:'long',year:'numeric'});
 const word=n=>GTEN?(n===1?"review":"reviews"):n%100>=11&&n%100<=14?gtL('отзывов',"reviews"):n%10===1?gtL('отзыв',"review"):n%10>=2&&n%10<=4?gtL('отзыва',"reviews"):gtL('отзывов',"reviews");
 const stars=n=>`<span class="star-line" role="img" aria-label="${n} ${gtL("из 5","out of 5")}">${[1,2,3,4,5].map(i=>`<i class="${i<=n?'gold':''}">${icon('star',17)}</i>`).join('')}</span>`;
 function record(r,personal){
   const place=find(r.venue);
   if(!place)return '';
   const byline=personal?link('place/'+place.id,safe(place.name),'rv-venue'):safe(r.signature);
   const actions=r.mine?
     (been.has(place.id)&&!r.hidden?btn('review-edit',gtL('Изменить',"Edit"),'textlink',r.id):'')+btn('review-delete',gtL('Удалить',"Delete"),'textlink',r.id):
     active?.moderator?btn('review-moderate',gtL('Удалить отзыв',"Delete review"),'textlink',r.id):
     Account.logged()?(r.reported?gtL('<small>Жалоба отправлена</small>',"<small>Report sent</small>"):btn('review-report',gtL('Пожаловаться',"Report"),'textlink',r.id)):'';
   return `<article class="rv-card">
    ${personal?link('place/'+place.id,venuePicture(place),'rv-sketch'):'<span class="rv-initial" aria-hidden="true">'+safe(r.signature[0].toUpperCase())+'</span>'}
    <div><div class="rv-author"><strong>${byline}</strong>${!personal&&r.mine?gtL('<em>Ваш отзыв</em>',"<em>Your review</em>"):''}<small>${safe(date(r.changed))}</small></div>
    <div class="rv-stars">${stars(r.stars)}${personal?'<small>'+safe(cityOf(place.city).name)+' · '+safe(r.signature)+'</small>':''}</div>
    <p>${safe(r.body)}</p>${r.hidden?gtL('<small>Отзыв скрыт модератором</small>',"<small>A moderator has hidden this review</small>"):''}
    ${actions?'<div class="rv-actions">'+actions+'</div>':''}</div></article>`;
 }
 function prompt(s){
   if(s.personal||s.own)return '';
   if(!Account.logged())return `<div class="rv-cta"><p>${gtL("Были здесь? Войдите в профиль, чтобы поделиться впечатлениями.","Been here? Sign in to share your experience.")}</p>${btn('account',gtL('Войти',"Sign in"),'btn')}</div>`;
   if(!been.has(s.id))return `<div class="rv-cta"><p>${gtL("Чтобы написать отзыв, отметьте посещение в паспорте.","Mark your visit in the passport to write a review.")}</p>${btn('visit',icon('visit',20)+gtL('<span>Уже был здесь</span>',"<span>I’ve been here</span>"),'btn',s.id)}</div>`;
   return btn('review-add',icon('review',19)+gtL('Написать отзыв',"Write a review"),'btn primary',s.id);
 }
 function draw(s){
   if(!s||s!==active||!s.root.isConnected||!s.loaded)return;
   const title=$('.rv-title',s.root);
   title.innerHTML=`<h2>${s.personal?gtL('Мои отзывы',"My reviews"):gtL('Отзывы посетителей',"Visitor reviews")}</h2>${s.total?'<div class="rv-score">'+(s.personal?'':icon('star',21)+'<strong>'+s.average.toFixed(1).replace('.',',')+'</strong>')+'<span>'+s.total+' '+word(s.total)+'</span></div>':''}`;
   const n=s.total-Number(!!s.own&&!s.own.hidden);
   const empty=s.personal?gtL('<div class="rv-empty"><h3>Как прошло первое посещение?</h3><p>Откройте карточку места, где вы уже были, и расскажите, что стоит попробовать.</p>',"<div class=\"rv-empty\"><h3>How was your first visit?</h3><p>Open the page of a place you’ve visited and tell us what to order.</p>")+link('profile',gtL('Мои посещения',"My visits"),'textlink',{tab:'been'})+'</div>':
    gtL('<p class="rv-first">Пока нет отзывов. Какое блюдо здесь стоит заказать?</p>',"<p class=\"rv-first\">No reviews yet. What should we order here?</p>");
   $('.rv-content',s.root).innerHTML=`<div class="rv-tools">${prompt(s)}</div>
     ${s.own?record(s.own,false):''}${s.items.map(r=>record(r,s.personal)).join('')}
     ${!s.own&&!s.items.length?empty:''}
     ${s.items.length<n?btn('review-more',gtL('Показать ещё',"Show more"),'btn'):''}`;
 }
 async function load(s,more=false){
   if(!s||s.wait)return;
   s.wait=true;
   const offset=more?s.items.length:0;
   try{
    if(!cloud)throw Error(gtL('Для отзывов откройте сайт Gastro Times по HTTPS.',"To read reviews, open Gastro Times over HTTPS."));
    const data=await cloud.request('reviews',{op:s.personal?'mine':'list',venue:s.id,offset});
    if(s!==active)return;
    s.own=data.own;s.total=data.total;s.average=data.average;s.loaded=true;
    s.items=more?[...s.items,...data.items.filter(r=>!s.items.some(item=>r.id===item.id))]:data.items;
    draw(s);
   }catch(e){
    if(s!==active||!s.root.isConnected)return;
    if(more)toast(e.message);
    else $('.rv-content',s.root).innerHTML='<div class="rv-cta"><p>'+safe(e.message)+'</p>'+btn('review-retry',gtL('Повторить',"Try again"),'textlink')+'</div>';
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
   if(!been.has(id))return toast(gtL('Сначала отметьте посещение этого места.',"Mark this place as visited first."));
   popup(`<div class="eyebrow">${r?gtL('Изменить отзыв',"Edit review"):gtL('Новый отзыв',"New review")}</div><h2>${safe(place.name)}</h2>
   <form id="gt-review-form" data-id="${safe(id)}">
   <fieldset><legend>${gtL("Ваша оценка","Your rating")}</legend><div class="rv-scale">
    ${[1,2,3,4,5].map(i=>`<label><input class="sr" type="radio" name="stars" required value="${i}" aria-label="${i} ${gtL("из 5,","out of 5,")} ${starLabels[i]}" ${r?.stars===i?'checked':''}>${icon('star',32)}</label>`).join('')}
   </div><span class="rv-caption" aria-live="polite"></span></fieldset>
   <label for="rv-body">${gtL("Впечатления","Your experience")}</label><textarea id="rv-body" name="body" rows="4" required maxlength="1200" placeholder="${gtL("Что вы заказали? Ради чего вернулись бы?","What did you order? What would bring you back?")}">${safe(r?.body||'')}</textarea>
   <div class="rv-form-meta">
    <small>${gtL("Все увидят отзыв от имени","Your review will appear under the name")} <strong>${safe(Account.authorName())}</strong></small>
    <small class="rv-counter"></small>
   </div>
   <p role="alert" class="gt-error"></p>
   <button type="submit" class="btn primary">${r?gtL('Сохранить изменения',"Save changes"):gtL('Опубликовать',"Post")}</button>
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
   if(!body){error.textContent=gtL('Напишите несколько слов о месте.',"Write a few words about this place.");return}
   const stars=Number(form.elements.stars.value);
   if(!stars){error.textContent=gtL('Выберите оценку от 1 до 5.',"Choose a rating from 1 to 5.");return}
   if(!been.has(form.dataset.id)){error.textContent=gtL('Отметьте посещение перед публикацией.',"Mark your visit before posting.");return}
   await send({op:'save',venue:form.dataset.id,body,stars},gtL('Отзыв опубликован',"Review posted"),form);
 }
 function action(k,id){
   if(busy||!active)return;
   if(k==='review-retry')return mount();
   if(k==='review-more')return load(active,true);
   if(k==='review-add')return edit(id);
   const r=[active.own,...active.items].find(x=>x?.id===id);
   if(!r)return;
   if(active.moderator&&!r.mine&&k==='review-moderate'){
     return popup(`<div class="eyebrow">${gtL("Модерация ·","Moderation ·")} ${safe(find(r.venue).name)}</div>
       <h2>${gtL("Удалить отзыв?","Delete review?")}</h2><p>${safe(r.signature)} · ${safe(r.body)}</p>
       <p>${gtL("Текст и оценка исчезнут у всех читателей. Отменить удаление нельзя.","This removes the text and rating for everyone. You cannot undo this.")}</p>
       <div class="row">${btn('review-remove',gtL('Удалить',"Delete"),'btn primary',r.id)}${btn('close',gtL('Отмена',"Cancel"),'btn')}</div>
       <p role="alert" class="gt-error"></p>`,'gt-review-dialog');
   }
   if(active.moderator&&!r.mine&&k==='review-remove')return send({op:'moderateReview',id:r.id},gtL('Отзыв удалён',"Review deleted"),dialog);
   if(k==='review-edit'&&r.mine)return edit(r.venue,r);
   if(k==='review-confirm'&&r.mine)return send({op:'delete',venue:r.venue},gtL('Отзыв удалён',"Review deleted"),dialog);
   if(k==='review-flag'&&!r.mine)return send({op:'report',venue:r.venue,id:r.id},gtL('Жалоба отправлена',"Report sent"),dialog);
   const del=k==='review-delete'&&r.mine;
   if(!del&&k!=='review-report')return;
   popup(`<div class="eyebrow">${safe(find(r.venue).name)}</div><h2>${del?gtL('Удалить отзыв?',"Delete review?"):gtL('Пожаловаться на отзыв?',"Report review?")}</h2>
   <p>${del?gtL('Ваш текст и оценка исчезнут из карточки заведения. Отметка о посещении останется.',"Your text and rating will disappear from the venue page. Your visit will remain in your passport."):gtL('Отправим отзыв на проверку владельцу гида.',"The guide’s owner will review this report.")}</p>
   <div class="row">${btn(del?'review-confirm':'review-flag',del?gtL('Удалить',"Delete"):gtL('Отправить жалобу',"Send report"),'btn primary',r.id)}${btn('close',gtL('Отмена',"Cancel"),'btn')}</div><p role="alert" class="gt-error"></p>`,'gt-review-dialog');
 }
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 return {container,mount,update,action,submit,locked:()=>busy};
})();
