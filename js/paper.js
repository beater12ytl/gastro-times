'use strict';
const Paper=(()=>{
  // Only a final, separate paragraph of one or two known guide URLs is navigation.
  // Keep the original body for the editor and snapshots, including any unrecognised text.
  function splitBody(value,places,routes,categories){
    const raw=String(value||''),plain={text:raw,links:[]};
    const body=raw.replace(/\r\n/g,'\n').replace(/\n+$/,'');
    const at=body.lastIndexOf('\n\n');
    if(at<0||!body.slice(0,at).trim())return plain;
    const lines=body.slice(at+2).split('\n'),links=[];
    if(lines.length>2)return plain;
    for(const line of lines){
      const match=/^https:\/\/gastrotimes\.ru\/(place|route|category)\/([a-z0-9_-]+)\/$/.exec(line);
      if(!match)return plain;
      const [,type,id]=match;
      const name=type==='place'?places.find(p=>p.id===id)?.name:
        type==='route'?routes.find(r=>r.id===id)?.title:/^[1-9]\d*$/.test(id)&&categories[id];
      if(!name)return plain;
      const path=type+'/'+id;
      const prefix=type==='place'?'Открыть в гиде':type==='route'?'Открыть маршрут':'Открыть категорию';
      if(!links.some(l=>l.path===path))links.push({path,label:prefix+' · '+name});
    }
    return {text:body.slice(0,at).replace(/\n+$/,''),links};
  }
  // Keep the original caption in the editor. Only turn known HTTPS file and licence
  // addresses into links, and never read a URL aloud as the image description.
  function parsePhoto(value,fallback){
    const urls=/(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S+/gi;
    let original='',license='',licenseUrl='',credit='';
    let caption=String(value||'').replace(urls,url=>{
      if(/^https:\/\/commons\.wikimedia\.org\/wiki\/File(?::|%3[Aa])(?:[\p{L}\p{N}_.()~-]|%[a-fA-F0-9]{2})+$/u.test(url))original=url;
      const cc=url.match(/^https:\/\/creativecommons\.org\/licenses\/(by(?:-nc)?(?:-sa|-nd)?)\/(2\.0|2\.5|3\.0|4\.0)\/$/);
      if(cc){license='CC '+cc[1].toUpperCase()+' '+cc[2];licenseUrl=url}
      return '';
    }).replace(/\s+/g,' ').replace(/[\s·|]+$/,'').trim();
    if(license&&caption.endsWith(license))caption=caption.slice(0,-license.length).trimEnd();
    const maps=caption.match(/(?:^|\s)(Фото .+?, Яндекс Карты\.?)$/u);
    if(maps){
      credit=maps[1];caption=caption.slice(0,maps.index).trimEnd();
    }else if(original||license){
      const parts=caption.match(/^(.+?[.!?…])\s+(.+)$/u);
      if(parts){caption=parts[1];credit=parts[2]}
    }
    const alt=caption||String(fallback||'').replace(urls,'').trim()||'Фотография';
    return {caption,alt,credit,original,license,licenseUrl};
  }
  function photoMarkup(photo,escape){
    const {caption,credit,original,license,licenseUrl}=photo;
    const links=[];
    if(original)links.push(`<a href="${escape(original)}" target="_blank" rel="noopener noreferrer">Оригинал</a>`);
    if(licenseUrl)links.push(`<a href="${escape(licenseUrl)}" target="_blank" rel="license noopener noreferrer">${escape(license)}</a>`);
    const info=[escape(credit),links.join(' · ')].filter(Boolean).join(' ');
    return escape(caption)+(info?'<details class="pp-source"><summary>Об источнике</summary><div>'+info+'</div></details>':'');
  }
  // The static generator uses the same parser. The Android app does not load seo.js.
  if(typeof module==='object'&&module.exports){module.exports={splitBody,parsePhoto,photoMarkup};return}
  let active;
  const marks={
    seal:'<path fill="currentColor" stroke="none" d="M12 1l3 2 4-.1 1 4 3 2-1 4 1 3-4 2-1 4-4-.5-2 2-3-2-4 .2-1-4-3-2 1-4-1-3 4-2 1-4 4 .5z"/><path stroke="white" d="m7.7 12.2 2.8 2.8 5.7-6"/>',
    video:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9v6l5-3z"/>',
    play:'<path fill="currentColor" stroke="none" d="M6 3.5v17l15-8.5z"/>',
    pen:'<path d="M14 5l5 5M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16z"/>',
    trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
    up:'<path d="m5 15 7-7 7 7"/>',
    next:'<path d="m9 5 7 7-7 7"/>',
    sheet:'<path d="M4 20h15a2 2 0 0 0 2-2V7h-3M4 20a2 2 0 0 1-2-2V4h15v14a2 2 0 0 0 2 2M5 8h4v4H5zm7 0h2m-2 4h2m-9 4h9"/>'
  };
  const glyph=(name,n=20)=>marks[name]?`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${marks[name]}</svg>`:icon(name,n);
  const action=(key,content,cl='',attrs='')=>`<button type="button" class="${cl}" data-paper="${key}" ${attrs}>${content}</button>`;
  const compact=(key,img,label,extra='')=>action(key,glyph(img),'pp-icon',`aria-label="${label}" title="${label}" ${extra}`);
  const closeButton=compact('close','close','Закрыть','data-paper-close');
  const currentUser=()=>Account.logged()&&Account.authorName();
  const timestamp=value=>{
    const d=new Date(value);
    return Number.isNaN(+d)?'':`<time datetime="${d.toISOString()}">${d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})} · ${d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}</time>`;
  };
  const count=n=>Math.max(0,Number(n)||0);
  const bodyOf=p=>splitBody(p.body,places,routes,categories);
  const guideLinks=links=>links.length?'<div class="pp-guide-links">'+links.map(l=>link(l.path,safe(l.label))).join('')+'</div>':'';
  const isVideo=p=>p.media?.[0]?.type==='video';
  const postPath=p=>'paper/'+p.id;
  const postTitle=p=>p.title||window.GTSeo?.forPath?.(postPath(p),p)?.name||(isVideo(p)?'Видео Gastro Times':'Публикация Gastro Times');
  const mediaURL=m=>/^[a-f0-9]{32}\.(jpg|webp|png|mp4|webm)$/.test(m.key)?window.GT_CLOUD.base+'/storage/v1/object/public/paper-media/'+m.key:'';
  const request=(op,data={})=>{
    if(!window.GTCloud)throw Error('Для загрузки газеты нужно подключение к интернету.');
    return window.GTCloud.request('paper',{op,...data});
  };
  const problem=e=>e?.status===403?'Недостаточно прав для этого действия.':e?.status===401?'Сеанс завершён. Войдите в профиль снова.':e?.message||'Проверьте соединение и попробуйте ещё раз.';
  const editControls=()=>`<div class="pp-admin">${compact('edit','pen','Изменить публикацию')}${compact('delete','trash','Удалить публикацию')}</div>`;
  const actions=(p,readOnly=false)=>`<div class="pp-actions">
    ${readOnly?'':action('like',glyph('heart',21)+'<span>'+count(p.likes)+'</span>','pp-like',`aria-pressed="${!!p.liked}" aria-label="Нравится · ${count(p.likes)}"`)}
    ${readOnly?'':action('comments',glyph('review',21)+'<span>'+count(p.comments)+'</span>','pp-comment',`aria-label="Комментарии · ${count(p.comments)}"`)}
    ${action('share',glyph('share',20)+'<span>Поделиться</span>','pp-share','aria-label="Поделиться" title="Поделиться"')}
  </div>`;
  const channel=`<div class="pp-channel"><img src="assets/brand/gt.webp" alt="" width="44" height="42">
    <div><strong>Gastro Times ${glyph('seal',18)}</strong><small>Официальный канал</small></div>
  </div>`;
  const placeholder='<h1 id="paper-title" class="sr">Публикация Gastro Times</h1>';
  function page(path='paper'){
    if(path!=='paper')return `<section class="pp pp-single" aria-labelledby="paper-title">
      <div class="pp-heading">${link('paper',glyph('prev',17)+'К ленте газеты','textlink pp-back')}${channel}</div>
      <div class="pp-feed">${placeholder}</div>
      <div class="pp-foot" role="status">Загружаем публикацию…</div>
    </section>`;
    return `<section class="pp" aria-labelledby="paper-title">
      <div class="pp-heading">
        <h1 id="paper-title">Газета</h1>
        ${channel}
      </div>
      <div class="pp-tools">
       <div role="group" aria-label="Публикации">${action('all','Лента','','aria-pressed="true"')}${action('videos',glyph('video',18)+'Видео','','aria-pressed="false"')}</div>
       ${action('new',glyph('pen',17)+'Написать','pp-write','hidden')}
       <span class="pp-follow">${glyph('check',16)} Вы подписаны</span>
      </div>
      <div class="pp-feed"></div><div class="pp-foot" role="status">Загружаем публикации…</div>
    </section>`;
  }
  function article(p,owner,single=false,readOnly=false){
    const {text,links}=bodyOf(p),long=!single&&(text.length>650||text.split('\n').length>10);
    const blocks=p.media||[];
    const date=timestamp(p.created);
    const title=single?'<h1 id="paper-title">'+safe(postTitle(p))+'</h1>':
      p.title?'<h2>'+link(postPath(p),safe(p.title),'pp-link')+'</h2>':'';
    let media='';
    if(isVideo(p)){
      const video=blocks[0];
      const src=safe(mediaURL(video));
      const player=readOnly?`<video class="pp-play" controls playsinline preload="metadata" src="${src}"></video>`:
        action('watch',`<video muted playsinline preload="metadata" src="${src}#t=0.1"></video><b>${glyph('play',26)}</b>`,'pp-play','aria-label="Смотреть видео"');
      media=`<figure class="pp-movie">${player}${video.caption?'<figcaption>'+safe(video.caption)+'</figcaption>':''}</figure>`;
    }else if(blocks.length){
      const photos=blocks.map((m,i)=>parsePhoto(m.caption,p.title||'Фотография '+(i+1)));
      media=`<div class="pp-gallery pp-gallery-${blocks.length}">${blocks.map((m,i)=>
        action('photo',`<img loading="lazy" decoding="async" src="${safe(mediaURL(m))}" alt="${safe(photos[i].alt)}">`,'',`data-index="${i}" aria-label="Открыть фотографию ${i+1}"`)
      ).join('')}</div>`;
      const captions=photos.map((photo,i)=>{
        const content=photoMarkup(photo,safe);
        return content?'<div class="pp-caption">'+(blocks.length>1?(i+1)+'. ':'')+content+'</div>':'';
      }).join('');
      if(captions)media+='<div class="pp-captions">'+captions+'</div>';
    }
    return `<article class="pp-story" data-pid="${safe(p.id)}">
      <div class="pp-byline">${single?date:link(postPath(p),date,'pp-link')}${owner?editControls():''}</div>
      ${title}
      ${text?'<div class="pp-copy'+(long?' pp-fold':'')+'">'+safe(text)+'</div>':''}
      ${long?action('expand','Читать целиком','textlink','aria-expanded="false"'):''}
      ${guideLinks(links)}${media}${actions(p,readOnly)}<div class="pp-note" role="status"></div>
    </article>`;
  }
  function mount(path='paper',restoreY=0){
    destroy();
    const root=$('.pp',main);
    if(!root)return;
    const stack=[],stories=new Map(),pendingLikes=new Set();
    const state=active={drop,back};
    const live=()=>active===state&&root.isConnected;
    const feed=$('.pp-feed',root),foot=$('.pp-foot',root);
    const single=path!=='paper';
    const id=single?path.slice(6):'';
    function restoreScroll(){
      if(restoreY>0){window.scrollTo(0,restoreY);restoreY=0}
    }
    let listVersion=0,owner=false,videoOnly=false,offset=0;
    function drop(){
      while(stack.length)close(stack.at(-1),true);
      root.removeEventListener('click',dispatch);
      root.removeEventListener('error',mediaError,true);
    }
    function close(d,force=false){
      if(!d||!stack.includes(d))return;
      if(!force&&d.veto?.())return;
      stack.splice(stack.indexOf(d),1);
      d.close();d.dispose?.();d.remove();
      stack.at(-1)?.reveal?.();
    }
    function back(){
      if(!stack.length)return false;
      close(stack.at(-1));return true;
    }
    function overlay(name,label,html){
      const d=document.createElement('dialog');
      d.className='pp-modal '+name;d.setAttribute('aria-label',label);
      d.innerHTML=html;
      d.addEventListener('cancel',e=>{e.preventDefault();close(d)});
      d.addEventListener('click',e=>{
        if(e.target===d){
          const rect=d.getBoundingClientRect();
          if(e.clientX<rect.left||e.clientY<rect.top||e.clientX>rect.right||e.clientY>rect.bottom)close(d);
        }else dispatch(e);
      });
      d.addEventListener('error',mediaError,true);
      stack.at(-1)?.obscure?.();stack.push(d);document.body.append(d);d.showModal();
      return d;
    }
    function mediaError(e){
      const m=e.target;
      if(m.tagName==='IMG')m.alt='Не удалось загрузить фото';
      if(m.tagName==='VIDEO'&&m.closest('.pp-frame')){
        const msg=$('.pp-video-error',m.closest('.pp-frame'));
        if(msg)msg.textContent='Видео недоступно. Проверьте подключение или выберите другое видео.';
      }
    }
    function confirmAction(question,prompt,yes,run){
      const d=overlay('pp-confirm',question,`<div class="pp-top"><h2>${safe(question)}</h2>${closeButton}</div>
       <p>${safe(prompt)}</p><p class="pp-note" role="alert"></p>
       <div class="row"><button type="button" class="btn primary" data-accept>${safe(yes)}</button>${action('close','Отмена','btn')}</div>`);
      const button=$('[data-accept]',d);
      d.veto=()=>button.disabled;
      button.onclick=async()=>{
        button.disabled=true;
        try{await run();close(d,true)}
        catch(e){$('.pp-note',d).textContent=problem(e);button.disabled=false}
      };
    }
    function dispatch(e){
      const button=e.target.closest('button[data-paper]');
      if(!button||button.disabled||!live())return;
      const card=button.closest('[data-pid]'),p=stories.get(card?.dataset.pid);
      switch(button.dataset.paper){
        case 'close':close(button.closest('dialog'));break;
        case 'all':case 'videos':{
          const next=button.dataset.paper==='videos';
          if(next===videoOnly)return;
          videoOnly=next;
          $('[data-paper="all"]',root).setAttribute('aria-pressed',!videoOnly);
          $('[data-paper="videos"]',root).setAttribute('aria-pressed',videoOnly);
          load(true);break;
        }
        case 'new':if(owner)composer();break;
        case 'more':load(false);break;
        case 'retry':loadPost();break;
        case 'login':
          while(stack.length)close(stack.at(-1),true);
          Account.action('account');break;
        case 'edit':if(p&&owner)composer(p);break;
        case 'delete':
          if(!owner||!p)return;
          confirmAction('Удалить публикацию?','Исчезнут и все комментарии к ней.','Удалить',async()=>{
            await request('delete',{id:p.id});
            if(!live())return;
            if(single){
              history.replaceState({scroll:0},'',linkURL('paper'));
              render();toast('Публикация удалена');return;
            }
            stories.delete(p.id);card.remove();offset=Math.max(0,offset-1);
            if(!feed.childElementCount)load(true);
            toast('Публикация удалена');
          });break;
        case 'expand':{
          const collapsed=$('.pp-copy',card).classList.toggle('pp-fold');
          button.textContent=collapsed?'Читать целиком':'Свернуть';button.setAttribute('aria-expanded',!collapsed);
          if(collapsed&&card.getBoundingClientRect().top<0)card.scrollIntoView({block:'start'});
          break;
        }
        case 'like':if(p)like(p,card);break;
        case 'comments':if(p)comments(p);break;
        case 'share':if(p)sharePost(p);break;
        case 'watch':if(p)stream(p);break;
        case 'photo':if(p)gallery(p,+button.dataset.index);break;
      }
    }
    async function sharePost(p){
      const path=postPath(p);
      if(!isPaperPost(path))return;
      // Share a stable public address, including from the local Android origin.
      const url='https://gastrotimes.ru/'+path+'/';
      if(window.GTPhone?.request){
        try{if(window.GTPhone.request('share',url)!=null)return}catch{}
      }
      if(typeof navigator.share==='function'){
        try{await navigator.share({title:postTitle(p),url});return}
        catch(e){if(e?.name==='AbortError'||!live())return}
      }
      const d=overlay('pp-confirm pp-share-dialog','Поделиться публикацией',`
        <div class="pp-top"><h2>Поделиться</h2>${closeButton}</div>
        <label>Ссылка на публикацию<textarea rows="3" readonly spellcheck="false">${safe(url)}</textarea></label>
        <button type="button" class="btn primary" data-copy>${glyph('copy',18)}Скопировать ссылку</button>
        <p class="pp-progress" role="status"></p>`);
      const field=$('textarea',d),notice=$('[role=status]',d);
      const select=()=>{field.focus();field.select()};
      field.addEventListener('click',select);
      select();
      $('[data-copy]',d).onclick=async()=>{
        let copied=false;
        try{await navigator.clipboard.writeText(url);copied=true}catch{}
        if(!d.open)return;
        if(!copied){
          select();
          try{copied=document.execCommand('copy')}catch{}
        }
        notice.textContent=copied?'Ссылка скопирована':'Скопируйте выделенную ссылку вручную.';
      };
    }
    // The generated article contains only public fields. Never reuse it once
    // the server has returned the current post or confirmed its removal.
    function snapshot(discard){
      const source=document.getElementById('gt-paper-snapshot');
      if(!source)return;
      try{
        const p=JSON.parse(source.textContent);
        if(p.id!==id)return;
        if(discard)source.remove();
        else if(typeof p.body==='string'&&Array.isArray(p.media))return p;
      }catch{}
    }
    function postError(missing){
      const copy=snapshot(missing);
      if(copy){
        stories.set(id,copy);
        feed.innerHTML=article(copy,false,true,true);
        foot.innerHTML='<p>Показана сохранённая копия. Для обновления и комментариев нужен интернет.</p>'+action('retry','Повторить','btn');
        restoreScroll();return;
      }
      const title=missing?'Публикация не найдена':'Не удалось открыть публикацию';
      feed.innerHTML=`<div class="pp-empty">${glyph('sheet',36)}
        <h1 id="paper-title">${title}</h1>
        <p>${missing?'Возможно, публикацию удалили или в ссылке есть ошибка.':'Проверьте подключение к интернету и попробуйте ещё раз.'}</p>
        ${missing?link('paper','Открыть газету','textlink'):action('retry','Повторить','btn')}</div>`;
      foot.textContent='';
      document.title=title+' · '+G.title;
      if(missing)window.GTSeo?.paperPost?.(null);
    }
    function showPost(p){
      snapshot(true);
      stories.set(p.id,p);
      feed.innerHTML=article(p,owner,true);
      foot.textContent='';
      document.title=postTitle(p)+' · '+G.title;
      window.GTSeo?.paperPost?.(p);
      restoreScroll();
    }
    async function loadPost(){
      if(!isPaperPost(path))return postError(true);
      feed.innerHTML=placeholder;
      foot.textContent='Загружаем публикацию…';
      let data;
      try{data=await request('get',{id})}
      catch(e){if(live())postError(e.status===404);return}
      if(!live())return;
      if(data?.item?.id!==id)return postError(true);
      owner=!!data.owner&&Account.logged();
      showPost(data.item);
    }
    async function load(reset){
      const ticket=++listVersion;
      if(reset){offset=0;feed.replaceChildren();stories.clear()}
      foot.textContent='Загружаем публикации…';
      try{
        const data=await request('list',{offset,video:videoOnly});
        if(ticket!==listVersion||!live())return;
        owner=!!data.owner&&Account.logged();
        $('[data-paper="new"]',root).hidden=!owner;
        $('.pp-follow',root).hidden=owner;
        for(const p of data.items){
          if(Array.from(feed.children).some(node=>node.dataset.pid===p.id))continue;
          if(!stories.has(p.id))stories.set(p.id,p);
          feed.insertAdjacentHTML('beforeend',article(stories.get(p.id),owner));
        }
        offset+=data.items.length;
        if(!feed.childElementCount){
          foot.innerHTML=`<div class="pp-empty">${glyph(videoOnly?'video':'sheet',36)}
            <h2>${videoOnly?'Видео пока нет':'Здесь появятся первые публикации'}</h2>
            <p>${videoOnly?'В этом разделе будут все видео канала.':owner?'Напишите заметку, добавьте фотографии или видео.':'Вы подписаны на Gastro Times. Новые истории редакции будут появляться в этой ленте.'}</p>
            ${videoOnly?action('all','Ко всем публикациям','textlink'):owner?action('new','Создать публикацию','btn primary'):link('collections','Подборки редакции','textlink')}</div>`;
        }else foot.innerHTML=offset<data.total?action('more','Показать ещё','btn'):'';
        restoreScroll();
      }catch(e){
        if(ticket===listVersion&&live())foot.innerHTML=`<p>${safe(problem(e))}</p>${action('more','Повторить','btn')}`;
      }
    }
    function updateActions(p){
      if(!live())return;
      for(const area of [root,...stack]){
        for(const card of $$('[data-pid]',area)){
          if(card.dataset.pid!==p.id)continue;
          const row=$('.pp-actions',card);
          if(row)row.outerHTML=actions(p);
        }
      }
    }
    async function like(p,card){
      if(!currentUser()){
        overlay('pp-confirm','Вход',`<div class="pp-top"><h2>Войдите в профиль</h2>${closeButton}</div>
          <p>После входа можно ставить лайки и оставлять комментарии от своего имени.</p>${action('login','Войти или зарегистрироваться','btn primary')}`);
        return;
      }
      if(pendingLikes.has(p.id))return;
      pendingLikes.add(p.id);
      const prior={likes:p.likes,liked:p.liked};
      p.likes=count(p.likes)+(p.liked?-1:1);p.liked=!p.liked;
      const notice=$('.pp-note',card);notice.textContent='';updateActions(p);
      try{
        const r=await request('like',{post:p.id,active:p.liked});
        p.liked=!!r.liked;p.likes=r.likes;
      }catch(e){Object.assign(p,prior);notice.textContent=problem(e)}
      finally{pendingLikes.delete(p.id);updateActions(p)}
    }

    function gallery(p,start){
      const d=overlay('pp-photos','Фотографии',`<div class="pp-top"><b aria-live="polite"></b>${closeButton}</div>
        <div class="pp-photo-stage"><img alt="">${p.media.length>1?compact('prev','prev','Предыдущее фото')+compact('next','next','Следующее фото'):''}</div><div class="pp-caption"></div>`);
      let i=start,touch;
      function show(delta){
        i=(i+p.media.length+delta)%p.media.length;
        const m=p.media[i],img=$('img',d);
        $('b',d).textContent=(i+1)+' / '+p.media.length;
        const photo=parsePhoto(m.caption,p.title||'Фотография '+(i+1));
        $('.pp-caption',d).innerHTML=photoMarkup(photo,safe);
        img.alt=photo.alt;img.src=mediaURL(m);
      }
      d.addEventListener('keydown',e=>{if(e.key==='ArrowRight')show(1);if(e.key==='ArrowLeft')show(-1)});
      d.addEventListener('click',e=>{
        if(e.target.closest('[data-paper="prev"]'))show(-1);
        if(e.target.closest('[data-paper="next"]'))show(1);
      });
      d.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0].clientX:null},{passive:true});
      d.addEventListener('touchend',e=>{
        if(touch==null)return;
        const delta=e.changedTouches[0].clientX-touch;
        if(Math.abs(delta)>50)show(delta<0?1:-1);
        touch=null;
      });
      show(0);
    }
    function comments(p){
      const d=overlay('pp-comments','Комментарии',`<div class="pp-top"><h2>Комментарии</h2>${closeButton}</div>
        <div class="pp-thread"></div><div class="pp-comment-foot" role="status"></div>
        ${currentUser()?`<form class="pp-reply"><label>От имени <strong>${safe(currentUser())}</strong>
            <textarea name="body" placeholder="Напишите комментарий" maxlength="1200" rows="3" required></textarea></label>
            <p class="pp-note" role="alert"></p><button class="btn primary" type="submit">Отправить</button></form>`:
            `<div class="pp-reply">${action('login','Войти, чтобы комментировать','btn')}</div>`}`);
      const thread=$('.pp-thread',d),more=$('.pp-comment-foot',d),form=$('form',d);
      let start=0,version=0,posting=false;
      d.veto=()=>posting;
      async function draw(reset){
        const ticket=++version;
        if(reset){start=0;thread.replaceChildren()}
        more.textContent='Загружаем комментарии…';
        try{
          const data=await request('comments',{post:p.id,offset:start});
          if(!d.open||ticket!==version)return;
          for(const row of data.items){
            const item=document.createElement('article');
            item.innerHTML=`<div class="pp-byline"><div><strong>${safe(row.author)}</strong> ${timestamp(row.created)}</div></div><p>${safe(row.body)}</p>`;
            if(data.owner||row.mine){
              const line=$('.pp-byline',item);line.insertAdjacentHTML('beforeend',compact('removeComment','trash','Удалить комментарий'));
              $('button',line).onclick=()=>confirmAction('Удалить комментарий?','Комментарий исчезнет у всех читателей.','Удалить',async()=>{
                await request('deleteComment',{id:row.id});
                if(!d.open)return;
                p.comments=count(p.comments-1);updateActions(p);
                item.remove();start=Math.max(0,start-1);
                if(!start)draw(true);
              });
            }
            thread.append(item);
          }
          p.comments=count(data.total);updateActions(p);
          start+=data.items.length;
          more.innerHTML=start<data.total?action('moreComments','Ещё комментарии','textlink'):!start?'<p>Пока нет комментариев.</p>':'';
        }catch(e){
          if(d.open&&ticket===version)more.innerHTML='<p>'+safe(problem(e))+'</p>'+action('moreComments','Попробовать ещё раз','textlink');
        }
      }
      more.onclick=e=>{if(e.target.closest('button'))draw(false)};
      if(form)form.onsubmit=async e=>{
        e.preventDefault();
        const text=form.elements.body.value.trim();
        if(posting||!text)return;
        const button=$('button',form),notice=$('.pp-note',form);
        posting=true;button.disabled=true;notice.textContent='';form.elements.body.readOnly=true;
        try{
          await request('comment',{post:p.id,author:currentUser(),body:text});
          if(!d.open)return;
          form.reset();
          p.comments=count(p.comments)+1;updateActions(p);
          draw(true);d.scrollTop=0;thread.scrollTop=0;
        }catch(e){notice.textContent=problem(e)}
        finally{posting=false;button.disabled=false;form.elements.body.readOnly=false}
      };
      draw(true);
    }
    function stream(first){
      const d=overlay('pp-reels','Видео Gastro Times',`<div class="pp-film-head"><span>Gastro Times</span>${closeButton}</div>
        <div class="pp-stream" tabindex="0" aria-label="Листайте видео вверх и вниз"></div>
        <div class="pp-direction">${compact('up','up','Предыдущее видео')}${compact('down','down','Следующее видео')}</div>
        <p class="pp-film-status" role="status"></p>`);
      const rail=$('.pp-stream',d),notice=$('.pp-film-status',d);
      const up=$('[data-paper="up"]',d),down=$('[data-paper="down"]',d);
      // The video-only RPC has the same order as the main feed. Count already loaded entries
      // before requesting a new page, even if the viewer opened halfway down the feed.
      const sequence=[],ids=new Set();
      let index=-1,fetched=0,total=Infinity,fetching=false,retry=false,tick=null,muted=true,playingBeforeDialog=false;
      function append(p){
        if(!isVideo(p)||ids.has(p.id))return;
        if(!stories.has(p.id))stories.set(p.id,p);
        p=stories.get(p.id);sequence.push(p);ids.add(p.id);
        const m=p.media[0];
        const {text,links}=bodyOf(p);
        const node=document.createElement('article');
        node.className='pp-frame';node.dataset.pid=p.id;
        node.innerHTML=`<div class="pp-player"><video controls playsinline loop muted preload="none" aria-label="${safe(p.title||m.caption||'Видео Gastro Times')}"></video><span class="pp-video-error"></span></div>
          <div class="pp-film-info"><div class="pp-film-text"><strong>${link(postPath(p),safe(p.title||'К публикации'),'pp-link')}</strong>${m.caption?'<small>'+safe(m.caption)+'</small>':''}${text?'<p>'+safe(text)+'</p>':''}${guideLinks(links)}</div>
            ${actions(p)}<p class="pp-note" role="alert"></p></div>`;
        rail.append(node);
      }
      const player=i=>rail.children[i]?.querySelector('video');
      function play(video){
        if(!video||!d.open||document.hidden||stack.at(-1)!==d)return;
        video.muted=muted;
        video.play().catch(()=>{
          if(!d.open||video!==player(index)||stack.at(-1)!==d||video.error||!video.paused)return;
          if(!video.muted){video.muted=muted=true;video.play().catch(()=>{})}
        });
      }
      function controls(){
        up.disabled=index<=0;
        down.disabled=!retry&&index===sequence.length-1&&fetched>=total;
        down.title=retry?'Загрузить ещё раз':'Следующее видео';
      }
      async function more(){
        if(fetching||fetched>=total)return;
        fetching=true;retry=false;
        if(index===sequence.length-1)notice.textContent='Загружаем видео…';
        try{
          const page=await request('list',{video:true,offset:fetched});
          if(!d.open)return;
          total=count(page.total);fetched+=page.items.length;
          if(!page.items.length)total=fetched;
          for(const p of page.items)append(p);
          notice.textContent='';
        }catch(e){
          retry=true;notice.textContent='Не удалось загрузить видео. Нажмите ↓ для повтора.';
        }finally{fetching=false;controls()}
      }
      function focus(i){
        i=Math.max(0,Math.min(sequence.length-1,i));
        if(i===index||!d.open)return;
        const old=player(index);
        if(old){muted=old.muted;old.pause()}
        index=i;
        for(let j=0;j<sequence.length;j++){
          const v=player(j);
          if(Math.abs(i-j)>1&&v.hasAttribute('src')){
            v.pause();v.removeAttribute('src');v.load();
          }
        }
        const v=player(i);
        if(!v.hasAttribute('src'))v.src=mediaURL(sequence[i].media[0]);
        play(v);controls();
        if(i>=sequence.length-2&&!retry)more();
      }
      async function step(delta){
        const next=index+delta;
        if(next>=sequence.length)await more();
        if(!d.open||next<0||next>=sequence.length)return;
        rail.scrollTo({top:rail.clientHeight*next,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      }
      const loaded=Array.from(feed.querySelectorAll('.pp-story')).map(card=>stories.get(card.dataset.pid)).filter(p=>p&&isVideo(p));
      loaded.forEach(append);
      // A linked video can be anywhere in the feed. Start paging from the newest.
      fetched=single?0:sequence.length;
      const start=Math.max(0,sequence.findIndex(p=>p.id===first.id));
      rail.scrollTop=start*rail.clientHeight;
      focus(start);
      rail.addEventListener('scroll',()=>{
        if(tick!==null)return;
        tick=requestAnimationFrame(()=>{tick=null;if(rail.clientHeight)focus(Math.round(rail.scrollTop/rail.clientHeight))});
      },{passive:true});
      d.addEventListener('keydown',e=>{
        if(e.target.tagName==='VIDEO')return;
        if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?-1:1)}
      });
      up.onclick=()=>step(-1);down.onclick=()=>step(1);
      const visibility=()=>{if(document.hidden)player(index)?.pause()};
      document.addEventListener('visibilitychange',visibility);
      d.obscure=()=>{const v=player(index);playingBeforeDialog=!!v&&!v.paused;v?.pause()};
      d.reveal=()=>{if(playingBeforeDialog&&live())play(player(index))};
      d.dispose=()=>{
        document.removeEventListener('visibilitychange',visibility);
        if(tick!==null)cancelAnimationFrame(tick);
        for(const v of $$('video',d)){v.pause();v.removeAttribute('src');v.load()}
      };
    }

    function composer(previous){
      const sendingLabel=previous?'Сохранить изменения':'Опубликовать';
      const d=overlay('pp-editor',previous?'Редактирование':'Новая публикация',`<div class="pp-top"><h2>${previous?'Изменить пост':'Новая публикация'}</h2>${closeButton}</div>
        <form><label>Заголовок <small>по желанию</small>
          <input type="text" name="title" maxlength="180" value="${safe(previous?.title)}"></label>
          <label>Текст<textarea name="body" maxlength="12000" rows="7" placeholder="Напишите заметку или добавьте фото и видео">${safe(previous?.body)}</textarea></label>
          <div class="pp-attachments"></div>
          <label class="pp-upload">${glyph('camera')}Добавить фото или видео
            <input id="paper-upload" class="sr" type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label>
          <p class="hint">До трёх фотографий или одно видео MP4 или WebM до 40 МБ.</p>
          <p class="pp-progress" role="status"></p><p class="pp-note" role="alert"></p>
          <div class="row"><button type="submit" class="btn primary">${sendingLabel}</button>${action('close','Отмена','btn')}</div>
        </form>`);
      const form=$('form',d),notice=$('.pp-note',d),box=$('.pp-attachments',d),picker=$('#paper-upload',d),progress=$('.pp-progress',d);
      let busy=false,dirty=false;
      const files=(previous?.media||[]).map(m=>({...m}));
      function redraw(){
        box.innerHTML=files.map((item,i)=>{
          const url=safe(item.preview||mediaURL(item));
          const thumb=item.type==='video'?`<video muted playsinline preload="metadata" src="${url}#t=0.1"></video>`:`<img src="${url}" alt="">`;
          return `<div class="pp-attach">${thumb}<label>Подпись ${i+1}<input type="text" maxlength="256" data-caption="${i}" value="${safe(item.caption)}"></label>${compact('removeMedia','close','Убрать вложение '+(i+1),'data-index="'+i+'"')}</div>`;
        }).join('');
        picker.closest('label').hidden=files.length===3||files[0]?.type==='video';
      }
      function lock(value){
        busy=value;
        for(const control of $$('button,textarea,input',d))control.disabled=value;
      }
      d.veto=()=>{
        if(busy)return true;
        if(!dirty)return false;
        confirmAction('Закрыть редактор?','Изменения не будут сохранены.','Закрыть',()=>close(d,true));
        return true;
      };
      const clear=file=>{if(file.preview)URL.revokeObjectURL(file.preview)};
      d.dispose=()=>files.forEach(clear);
      box.onclick=e=>{
        const remove=e.target.closest('button[data-index]');
        if(!remove||busy)return;
        clear(files.splice(+remove.dataset.index,1)[0]);dirty=true;redraw();
      };
      form.oninput=e=>{
        dirty=true;
        const i=e.target.dataset.caption;
        if(i!==undefined)files[+i].caption=e.target.value;
      };
      picker.onchange=async()=>{
        const chosen=Array.from(picker.files);picker.value='';
        if(busy||!chosen.length)return;
        notice.textContent='';
        const video=chosen.some(f=>f.type.startsWith('video/'));
        if(video&&(chosen.length>1||files.length)||files[0]?.type==='video'){
          notice.textContent='Выберите одно видео без других вложений.';return;
        }
        if(files.length+chosen.length>3){notice.textContent='В публикации помещается до трёх фотографий.';return}
        lock(true);
        try{
          for(const [i,input] of chosen.entries()){
            if(!d.open)return;
            if(!input.size)throw Error('Файл пуст. Выберите другой.');
            if(video&&!['video/mp4','video/webm'].includes(input.type))throw Error('Поддерживаются видео MP4 и WebM.');
            if(video&&input.size>40*1024*1024)throw Error('Выберите видео размером до 40 МБ.');
            if(!video&&!['image/jpeg','image/webp','image/png'].includes(input.type))throw Error('Поддерживаются фото JPEG, PNG и WebP.');
            progress.textContent=video?'Готовим видео…':'Готовим фото '+(i+1)+' из '+chosen.length+'…';
            const file=video?input:await compress(input);
            if(!d.open)return;
            files.push({file,type:video?'video':'image',preview:URL.createObjectURL(file),caption:''});dirty=true;
          }
        }catch(e){notice.textContent=problem(e)}
        finally{lock(false);progress.textContent='';if(d.open)redraw()}
      };
      form.onsubmit=async e=>{
        e.preventDefault();
        if(busy||!owner)return;
        const title=form.elements.title.value.trim(),body=form.elements.body.value.trim();
        if(!body&&!files.length){notice.textContent='Добавьте текст, фотографию или видео.';return}
        lock(true);notice.textContent='';
        try{
          const media=[];
          for(const [index,item] of files.entries()){
            if(!d.open||!live())return;
            if(!item.key){
              progress.textContent=`Загружаем вложение ${index+1} из ${files.length}…`;
              item.key=await window.GTCloud.upload(item.file);
            }
            if(!mediaURL(item))throw Error('Не удалось проверить сохранённый файл.');
            media.push({type:item.type,key:item.key,caption:(item.caption||'').trim()});
          }
          if(!d.open||!live())return;
          progress.textContent='Сохраняем публикацию…';
          const result=await request(previous?'update':'create',{...(previous?{id:previous.id}:{}),title,body,media});
          if(!d.open||!live())return;
          close(d,true);
          toast(previous?'Изменения сохранены':'Публикация добавлена');
          if(previous){
            const entry={...previous,id:result.id||previous.id,title,body,media};
            if(single){showPost(entry);return}
            const node=Array.from(feed.children).find(c=>c.dataset.pid===previous.id);
            stories.set(entry.id,entry);
            if(videoOnly&&!isVideo(entry)){await load(true);return}
            if(node)node.outerHTML=article(entry,owner);
          }else{
            if(videoOnly&&media[0]?.type!=='video'){
              videoOnly=false;
              $('[data-paper="all"]',root).setAttribute('aria-pressed','true');
              $('[data-paper="videos"]',root).setAttribute('aria-pressed','false');
            }
            load(true);root.scrollIntoView({block:'start'});
          }
        }catch(e){notice.textContent=problem(e)}
        finally{progress.textContent='';lock(false)}
      };
      redraw();
    }
    root.addEventListener('click',dispatch);
    root.addEventListener('error',mediaError,true);
    if(single)loadPost();else load(true);
  }

  async function compress(file){
    const src=URL.createObjectURL(file);
    try{
      const image=new Image();
      image.src=src;await image.decode();
      const scale=Math.min(1,1920/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.88));
      if(!blob)throw Error();
      return new File([blob],'photo.jpg',{type:'image/jpeg'});
    }catch{throw Error('Не удалось обработать фото. Попробуйте другое изображение.')}
    finally{URL.revokeObjectURL(src)}
  }
  function destroy(){const state=active;active=null;state?.drop()}
  return {page,mount,destroy,splitBody,parsePhoto,back:()=>active?.back()||false};
})();
