"use strict";
const Gallery=(()=>{
 function source(place){
  if(place.photoPage)return place.photoPage;
  if(/^https:\/\/yandex\.(?:ru|com|uz|kz|by|tj)\/maps\/(?:ru\/)?(?:\d+\/[^/]+\/)?org\/(?:[^/?]+\/)?\d+\/?$/.test(place.mapUrl))return place.mapUrl.replace(/\/?$/,'/gallery/');
  return place.sources.find(u=>/^https:\/\/guide\.michelin\.com\/.+\/restaurant\//.test(u))
    ||place.sources.find(u=>/^https:\/\/(?:www\.)?wanderlog\.com\/(?:\w+\/)?place\/details\//.test(u))
    ||place.site;
 }
 if(typeof module==='object'&&module.exports)return module.exports={source};
 const requested=qs.get('photos');
 const inline=(['inline','sheet'].includes(requested)?requested:window.GALLERY_VARIANT||G.galleryMode)==='inline';
 const control=(name,label,mark,cl='')=>`<button type="button" class="album-control ${cl}" data-photo="${name}" aria-label="${label}" title="${label}">${mark}</button>`;
 const cap=(lo,x,hi)=>Math.max(lo,Math.min(x,hi));
 const domain=url=>new URL(url).hostname.replace(/^www\./,'');
 const photoLink=p=>ext(p.source,(p.photoTitle?`<span title="${safe(p.photoTitle)}" aria-label="${safe(p.photoTitle)}">Wikimedia Commons</span>`:safe(domain(p.source)))+' ↗')+
   (p.author?' · '+safe(p.author):'')+(p.licenseUrl?' · '+ext(p.licenseUrl,safe(p.license),'photo-licence'):'');
 // The full gallery stays on its owner's site. Third-party previews load on request only.
 const labels={
  room:gtL('Интерьер','Interior'),venue:gtL('Заведение','Venue'),outside:gtL('Фасад или терраса','Exterior or terrace'),
  food:gtL('Блюдо','Dish'),drink:gtL('Напитки','Drinks'),cooks:gtL('Кухня','Kitchen')
 };
 function provider(url){
  const host=domain(url);
  if(/^yandex\./.test(host))return gtL('Яндекс Карты','Yandex Maps');
  if(host==='guide.michelin.com')return gtL('Гид Мишлен','MICHELIN Guide');
  if(host==='wanderlog.com')return 'Wanderlog';
  return host;
 }
 async function remote(place,signal){
  const url=new URL('venue-photos/'+encodeURIComponent(place.city)+'.json',rootURL);
  const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('photo index');
  const data=await response.json(),list=data?.[place.id];
  if(!Array.isArray(list))throw Error('no previews');
  const allowed=u=>typeof u==='string'&&/^https:\/\/[^/@?#\\<>"\s]+(?:\/[^\\<>"\s]*)?$/i.test(u);
  return list.slice(0,3).filter(a=>Array.isArray(a)&&allowed(a[0])&&allowed(a[1])&&Object.hasOwn(labels,a[2]))
   .map(([src,source,kind,author,license,licenseUrl,title,year])=>{
    const entry={src,source,kind:labels[kind]};
    if(kind==='venue'&&source.startsWith('https://commons.wikimedia.org/wiki/File:')&&allowed(licenseUrl)&&licenseUrl.startsWith('https://creativecommons.org/')){
     const date=year?' · '+year:'';
     Object.assign(entry,{kind:entry.kind+date,photoTitle:title+date,author,license,licenseUrl});
    }
    return entry;
   });
 }
 let dispose;
 function mount(place){
  const root=$('#venue-photos'),originals=window.PHOTOS[place.id]||[];
  let photos=originals;
  const online=!originals.length,linkTo=source(place),canLoad=online&&place.onlinePhotos&&!window.GTPhone&&location.protocol!=='file:';
  if(!root)return;
  const openLabel=gtL('Смотреть фото','View photos');
  if(online){
   const gallery=ext(linkTo,safe(provider(linkTo))+' ↗','textlink photo-origin');
   const jump=window.GTPhone&&place.onlinePhotos?linkURL('place/'+place.id,{photos:'open'},true):'';
   const preview=canLoad?`<button type="button" class="btn photo-call" data-photo="load" aria-haspopup="dialog">${icon('camera',21)}${openLabel}<span>${Number(place.onlinePhotos)}</span></button>`:
    jump?ext(jump,icon('camera',21)+gtL('Фото на сайте','Photos on the web')+' ↗','btn photo-call'):'';
   root.innerHTML=`<section class="photo-page photo-outside" aria-label="${gtL('Фотографии заведения','Venue photos')}">
    <div><h2>${gtL('Фотографии','Photos')}</h2>${preview?'':'<p>'+gtL('Галерея на внешнем сайте','Gallery on an external site')+'</p>'}</div>
    <div class="photo-buttons">${preview}${preview?gallery:ext(linkTo,icon('camera',21)+safe(provider(linkTo))+' ↗','btn photo-call')}</div>
    <div class="photo-load-note" role="status"></div>
   </section>`;
   if(!canLoad)return;
  }
  let items=[],current=null,viewer=null,stage,preview,rail,credit,counter,alive=true,started=false;
  let scale=1,tx=0,ty=0,closeTimer,origin,previousTap=0,pinch;
  const fingers=new Map(),timers=new Set(),events=new AbortController();
  const on=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:events.signal});
  const ready=()=>items.filter(item=>item.state==='ok');
  function clearImages(){
   timers.forEach(clearTimeout);timers.clear();
   for(const a of items){a.img.onload=a.img.onerror=null}
   items=[];current=null;started=false;
  }
  dispose=()=>{
   alive=false;clearTimeout(closeTimer);events.abort();clearImages();
   if(viewer){viewer.close();viewer.remove()}
  };
  if(inline&&!online){
   root.innerHTML=`<section class="photo-page" aria-label="${gtL("Фотографии заведения","Venue photos")}">
    <div class="photo-label"><h2>${gtL("Фотографии","Photos")}</h2><button type="button" data-photo="open" class="photo-all">${icon('focus',17)}<span>${gtL("Смотреть все","View all")}</span></button></div>
    <div class="photo-row"></div></section>`;
  }else if(!online){
   $('.opening .row',main).prepend(root);
   root.innerHTML=`<button class="btn photo-call" type="button" data-photo="open" aria-haspopup="dialog">${icon('camera',21)}${gtL("Фотографии","Photos")}<span>${photos.length}</span></button>`;
  }
  const row=$('.photo-row',root);
  async function loadWeb(){
   if(photos.length){open();return}
   const button=$('[data-photo=load]',root),status=$('.photo-load-note',root);
   if(!button||button.disabled)return;
   button.disabled=true;button.setAttribute('aria-busy','true');
   status.textContent=gtL('Открываем фото…','Opening photos…');
   const request=new AbortController(),timeout=setTimeout(()=>request.abort(),12000),cancel=()=>request.abort();
   events.signal.addEventListener('abort',cancel,{once:true});
   try{
    photos=await remote(place,request.signal);
    if(!alive)return;
    if(!photos.length)throw Error('empty');
    status.textContent='';open();
   }catch{
    if(alive)status.textContent=gtL('Снимки сейчас недоступны. Попробуйте ещё раз или откройте ссылку на галерею.','Photos are unavailable. Try again or follow the gallery link.');
   }finally{
    clearTimeout(timeout);events.signal.removeEventListener('abort',cancel);
    if(alive){button.disabled=false;button.removeAttribute('aria-busy')}
   }
  }
  function load(){
   if(started)return;
   started=true;
   if(row){row.replaceChildren();$('.photo-all',root).hidden=false;row.classList.remove('unavailable')}
   items=photos.map((p,i)=>{
    const img=new Image(),button=document.createElement('button');
    img.alt=p.kind+' · '+place.name;
    img.draggable=false;img.referrerPolicy='no-referrer';img.decoding='async';
    button.type='button';button.className='photo-print pending';button.dataset.index=i;button.style.order=i;
    button.setAttribute('aria-label',gtL('Открыть фото ',"Open photo ")+(i+1)+' · '+p.kind);
    button.append(img);
    (row||rail).append(button);
    return {p,i,img,button,state:'pending'};
   });
   for(const item of items){
    let timer;
    const fetchPhoto=()=>{
     timer=setTimeout(()=>done(false),item.p.fallback?9000:16000);
     timers.add(timer);
     item.img.onload=()=>done(item.img.naturalWidth>24&&item.img.naturalHeight>24);
     item.img.onerror=()=>done(false);
     item.img.src=window.MEDIA?.[item.p.file]||item.p.file||item.p.src;
    };
    const done=ok=>{
     if(!alive||item.state!=='pending'||items[item.i]!==item)return;
     clearTimeout(timer);timers.delete(timer);
     if(!ok&&item.p.file&&item.p.src){
      item.p={...item.p,file:null};
      fetchPhoto();return;
     }
     if(!ok&&item.p.fallback){
      item.p=item.p.fallback;
      item.img.alt=item.p.kind+' · '+place.name;
      item.button.setAttribute('aria-label',gtL('Открыть фото ',"Open photo ")+(item.i+1)+' · '+item.p.kind);
      if(item===current)credit.innerHTML=photoLink(item.p);
      fetchPhoto();return;
     }
     item.state=ok?'ok':'failed';
     item.img.onload=item.img.onerror=null;
     if(ok){
      item.button.classList.remove('pending');
      item.button.style.setProperty('--weight',cap(.76,item.img.naturalWidth/item.img.naturalHeight,1.58));
     }
     else item.button.remove();
     if(!items.some(x=>x.state==='pending')&&!ready().length){unavailable();return}
     if(viewer?.open){
      if(!current||current.state==='failed'||item===current)show(current?.state==='failed'?ready()[0]:current||item);
      else refreshCount();
     }
    };
    fetchPhoto();
   }
  }
  function unavailable(){
   const links=Array.from(new Set([linkTo,...photos.flatMap(p=>p.fallback?[p.source,p.fallback.source]:[p.source])])).map(url=>ext(url,safe(domain(url))+' ↗')).join(' · ');
   const msg=`<div role="status" class="photo-message">${icon('camera',28)}<p>${gtL("Не удалось открыть снимки. Попробуйте ещё раз или перейдите к оригиналам.","Could not open the photos. Try again or view the originals.")}</p>
    <div>${links}</div><button class="btn" type="button" data-photo="retry">${gtL("Загрузить ещё раз","Try again")}</button></div>`;
   if(row){row.classList.add('unavailable');row.innerHTML=msg;$('.photo-all',root).hidden=true}
   if(viewer){
    viewer.classList.add('unavailable');
    $('.album-error',viewer).innerHTML=msg;
   }
  }
  function refreshCount(){
   if(!viewer||!current)return;
   const available=items.filter(x=>x.state!=='failed');
   counter.textContent=(available.indexOf(current)+1)+' / '+available.length;
   for(const el of $$('[data-photo=next],[data-photo=prev]',viewer))el.disabled=ready().length<2;
   for(const item of items){
    if(item.state!=='ok')continue;
    let thumb=$('[data-index="'+item.i+'"]',rail);
    if(!thumb){thumb=item.button.cloneNode(true);rail.append(thumb)}
    thumb.setAttribute('aria-pressed',String(item===current));
   }
  }
  function show(item){
   if(!item||item.state==='failed')item=ready()[0]||items.find(x=>x.state==='pending');
   if(!item)return;
   current=item;fingers.clear();previousTap=0;origin=null;
   stage.classList.toggle('loading',item.state==='pending');
   if(item.state==='ok'){
    preview.replaceChildren(item.img.cloneNode(true));
    preview.firstChild.onerror=()=>{item.state='failed';item.button.remove();$('[data-index="'+item.i+'"]',rail)?.remove();if(!items.some(x=>x.state!=='failed'))unavailable();else show()};
   }else preview.replaceChildren();
   credit.innerHTML=photoLink(item.p);
   refreshCount();zoom(1);
  }
  function step(dir){
   const list=ready();
   if(!list.length)return;
   const idx=list.indexOf(current);
   show(list[idx===-1?0:(idx+dir+list.length)%list.length]);
  }
  function translate(){
   const img=preview.firstChild;
   if(!img)return;
   const bounds=stage.getBoundingClientRect();
   const w=img.naturalWidth||current.img.naturalWidth,h=img.naturalHeight||current.img.naturalHeight;
   const factor=Math.min(1,bounds.width/w,bounds.height/h)*scale;
   const mx=Math.max(0,(w*factor-bounds.width)/2),my=Math.max(0,(h*factor-bounds.height)/2);
   tx=cap(-mx,tx,mx);ty=cap(-my,ty,my);
   img.style.transform=`translate3d(${tx}px,${ty}px,0) scale(${scale})`;
  }
  function zoom(target,x=0,y=0){
   // The preview is never upscaled on open. Bound manual zoom by the actual pixel dimensions.
   const img=preview.firstChild,bounds=stage.getBoundingClientRect();
   const fit=img?Math.min(1,bounds.width/(img.naturalWidth||current.img.naturalWidth),bounds.height/(img.naturalHeight||current.img.naturalHeight)):1;
   const limit=cap(2,2/fit,4);
   const next=cap(1,target,limit);
   tx=next===1?0:x-(x-tx)*next/scale;
   ty=next===1?0:y-(y-ty)*next/scale;
   scale=next;translate();
   stage.classList.toggle('zoomed',scale>1);
   $('[data-photo=reset]',viewer).textContent=Math.round(100*scale)+'%';
   $('[data-photo=in]',viewer).disabled=scale>=limit||!preview.firstChild;
   $('[data-photo=out]',viewer).disabled=scale<=1;
  }
  function gesture(){
   const xy=e=>{
    const b=stage.getBoundingClientRect();
    return {x:e.clientX-b.left-b.width/2,y:e.clientY-b.top-b.height/2};
   };
   const distance=()=>{
    const [a,b]=fingers.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
   };
   on(stage,'pointerdown',e=>{
    if(e.button!==0||!preview.firstChild)return;
    const pos=xy(e);
    fingers.set(e.pointerId,pos);
    stage.setPointerCapture(e.pointerId);
    if(fingers.size===1)origin={...pos,tx,ty};
    else{origin=null;pinch={d:distance(),scale}}
   });
   on(stage,'pointermove',e=>{
    if(!fingers.has(e.pointerId))return;
    const p=xy(e);fingers.set(e.pointerId,p);
    if(fingers.size>=2){
     const [a,b]=fingers.values();
     zoom(pinch.scale*distance()/pinch.d,(a.x+b.x)/2,(a.y+b.y)/2);
    }else if(scale>1&&origin){tx=origin.tx+p.x-origin.x;ty=origin.ty+p.y-origin.y;translate()}
   });
   on(stage,'pointerup',e=>{
    if(!fingers.delete(e.pointerId)||fingers.size||!origin)return;
    const pos=xy(e),dx=pos.x-origin.x,dy=pos.y-origin.y;
    origin=null;
    if(scale===1&&Math.abs(dx)>45&&Math.abs(dx)>1.3*Math.abs(dy))step(dx<0?1:-1);
    else if(scale===1&&dy>85&&dy>1.3*Math.abs(dx))close();
    else if(Math.hypot(dx,dy)<9){
     const now=Date.now();
     if(e.pointerType==='mouse'||now-previousTap<330){zoom(scale===1?2:1,pos.x,pos.y);previousTap=0}
     else previousTap=now;
    }
   });
   on(stage,'pointercancel',()=>{fingers.clear();origin=null});
   on(stage,'wheel',e=>{
    if(e.ctrlKey||!e.deltaY||!preview.firstChild)return;
    e.preventDefault();const p=xy(e);zoom(scale*(e.deltaY<0?1.2:1/1.2),p.x,p.y)
   },{passive:false});
   on(window,'resize',()=>{if(viewer?.open)zoom(scale)});
  }
  function open(item){
   if(!viewer){
    viewer=document.createElement('dialog');
    viewer.className='album '+(inline?'album-full':'album-sheet');
    viewer.setAttribute('aria-labelledby','album-title');
    viewer.innerHTML=`<div class="album-top">
      <h2 id="album-title">${safe(place.name)}</h2>
      <span class="album-count" aria-live="polite"></span>
      ${control('close',gtL('Закрыть фотографии',"Close photos"),icon('close',23))}
     </div>
     <div class="album-error"></div>
     <div class="album-view">
      <div class="album-stage loading"><div class="album-frame"></div></div>
      ${control('prev',gtL('Предыдущее фото',"Previous photo"),icon('prev',25),'album-arrow')}
      ${control('next',gtL('Следующее фото',"Next photo"),icon('next',25),'album-arrow')}
     </div>
     <div class="album-bottom">
      <div class="album-rail"></div>
      <div class="album-zoom">${control('out',gtL('Отдалить',"Zoom out"),icon('minus'))}${control('reset',gtL('Сбросить масштаб',"Reset zoom"),'100%')}${control('in',gtL('Приблизить',"Zoom in"),icon('plus'))}</div>
     </div>
     <div class="album-credit"></div>`;
    document.body.append(viewer);
    stage=$('.album-stage',viewer);preview=$('.album-frame',viewer);rail=$('.album-rail',viewer);
    credit=$('.album-credit',viewer);counter=$('.album-count',viewer);
    on(viewer,'click',e=>{
     if(e.target===viewer&&e.clientY<viewer.getBoundingClientRect().top)return close();
     if(e.target===viewer&&(e.clientX<viewer.getBoundingClientRect().left||e.clientX>viewer.getBoundingClientRect().right))return close();
     handle(e)
    });
    on(viewer,'cancel',e=>{e.preventDefault();close()});
    on(viewer,'keydown',e=>{
     if(e.altKey||e.ctrlKey||e.metaKey)return;
     const key={'ArrowRight':'next','ArrowLeft':'prev','+':'in','=':'in','-':'out','0':'reset'}[e.key];
     if(key){e.preventDefault();act(key)}
    });
    gesture();
   }
   clearTimeout(closeTimer);viewer.classList.remove('leaving');
   viewer.showModal();
   $('[data-photo=close]',viewer).focus({preventScroll:true});
   load();show(item||ready()[0]||items[0]);
   const initial=current;
   const timer=setTimeout(()=>{
    timers.delete(timer);
    if(viewer.open&&current===initial&&initial?.state==='pending'&&ready().length)show(ready()[0])
   },1350);
   timers.add(timer);
  }
  function close(){
   if(!viewer?.open||viewer.classList.contains('leaving'))return;
   const finish=()=>{viewer.close();preview.replaceChildren();fingers.clear();origin=null};
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)return finish();
   viewer.classList.add('leaving');closeTimer=setTimeout(finish,210);
  }
  function act(key){
   switch(key){
    case 'load':loadWeb();break;
    case 'open':open();break;
    case 'close':close();break;
    case 'next':step(1);break;
    case 'prev':step(-1);break;
    case 'in':zoom(scale+.5);break;
    case 'out':zoom(scale-.5);break;
    case 'reset':zoom(1);break;
    case 'retry':
     if(viewer){viewer.classList.remove('unavailable');$('.album-error',viewer).replaceChildren();rail.replaceChildren()}
     clearImages();load();if(viewer?.open)show(items[0]);break;
   }
  }
  function handle(e){
   const el=e.target.closest('button');
   if(!el)return;
   if(el.hasAttribute('data-index')){
    const item=items[+el.dataset.index];
    if(viewer?.open)show(item);else open(item);
   }else act(el.dataset.photo);
  }
  on(root,'click',handle);
  if(!online&&inline)load();
  if(new URLSearchParams(location.search).get('photos')==='open'){
   if(canLoad)loadWeb();else if(!online)open();
  }
 }
 return {mount,source,destroy(){dispose?.();dispose=null}};
})();
