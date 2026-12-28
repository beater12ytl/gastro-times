'use strict';
// This is the single source of metadata for the HTML generator and in-app navigation.
(function(factory){
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else window.GTSeo=factory(window.GUIDE,window.PLACES,window.EDITORIAL,window.PHOTOS,window.GT_CLOUD?.base,window.GTEN===true,window.GTPaperEnglish);
})(function createGuideSeo(guide,places,editorial,photos,cloudBase,english=false,editions={}){
  const lang=english?'en':'ru', t=(ru,en)=>english?en:ru;
  const origin='https://gastrotimes.ru/';
  const brand=guide.title;
  const {cities,categories,selections}=guide;
  const {routes}=editorial;
  const cityByKey=new Map(cities.map(c=>[c.key,c]));
  const placeById=new Map(places.map(p=>[p.id,p]));
  const branches=new Set(),names=new Set();
  for(const p of places){
    const key=p.city+'/'+p.name;
    if(names.has(key))branches.add(key);
    names.add(key);
  }
  const routeById=new Map(routes.map(r=>[r.id,r]));
  const collections=new Map(selections.map(s=>[s.id,s]));
  const number=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,english?',':' ');
  const tier=p=>t(['','Недорого','Средние цены','Выше среднего','Дорого'],['','Inexpensive','Moderate','Above average','Expensive'])[p.priceLevel]||'';
  function price(p){
    let label=tier(p);
    if(!p.price)return label;
    const [lo,hi]=p.priceBand||[p.price,0];
    const v=!lo?t('до ','up to ')+number(hi):hi===-1?t('от ','from ')+number(lo):hi?number(lo)+'–'+number(hi):number(lo);
    const unit=({set:t('сет','set menu'),hour:t('за час','per hour'),ticket:t('программа','ticket'),dish:t('блюдо','dish')})[p.priceKind];
    return label+' · '+(unit?unit+' ':p.estimate?t('оценка ','estimate '):hi?'':'≈ ')+v+' ₽';
  }
  const plural=(n,one,few,many)=>n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many;
  const count=n=>number(n)+' '+t(plural(n,'место','места','мест'),n===1?'place':'places');
  const cityCount=number(cities.length)+' '+t(plural(cities.length,'городе','городах','городах'),cities.length===1?'city':'cities');
  const normalizePath=key=>String(key||'').replace(/^\/+|\/+$/g,'').replace(/^en(?:\/|$)/,'');
  const aliases=new Map(places.filter(p=>p.slug).map(p=>['place/'+p.slug,'place/'+p.id]));
  function pathFor(key,code=lang){
    const normalized=normalizePath(key);
    const slug=normalized.startsWith('place/')&&placeById.get(normalized.slice(6))?.slug;
    const path=slug?'place/'+slug:normalized;
    return '/'+(code==='en'?'en/':'')+(path?path+'/':'');
  }
  const url=(key,code=lang)=>origin+pathFor(key,code).slice(1);
  const languages=key=>({ru:url(key,'ru'),en:url(key,'en'),'x-default':url(key,'ru')});
  const cityPath=c=>'city/'+c.key;
  const cityIn=c=>english?c.in||'in '+c.name:c.key==='petersburg'?'в Санкт-Петербурге':c.in;
  function walk(r){
    const listed=r.days[0].map(id=>placeById.get(id));
    const light=r.pause||listed[r.lightFirst?0:1],meal=listed[r.lightFirst?listed.length-1:0];
    const sight={name:r.title,lat:r.via[0],lng:r.via[1]};
    const stops=r.lightFirst?[light,sight,meal]:[meal,sight,light];
    const metres=r.metres[0]+r.metres[1],distance=(metres/1000).toLocaleString(english?'en-GB':'ru-RU',{maximumFractionDigits:1})+t(' км',' km');
    return {stops,distance,minutes:Math.round(metres/75),orders:[r.lightFirst?r.bite:r.meal,r.text,r.lightFirst?r.meal:r.bite]};
  }
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const trim=(text,limit=167)=>{
    const s=clean(text);
    if(s.length<=limit)return s;
    const cut=s.slice(0,limit-1);
    const stop=cut.lastIndexOf('. ');
    if(stop>=88)return cut.slice(0,stop+1);
    return cut.replace(/\s+\S*$/,'').replace(/[,.\s·—]+$/,'')+'…';
  };
  const website={'@type':'WebSite','@id':origin+'#site',name:brand,url:origin,inLanguage:['ru','en']};
  const aboutLanguages=languages('about');
  const categoryTitles={
    1:'Рестораны высокой кухни и дегустационные сеты',
    2:'Необычные рестораны и кафе',
    3:'Куда пойти на свидание или праздничный ужин',
    4:'Где позавтракать — кафе и рестораны',
    5:'Где вкусно и недорого поесть',
    6:'Кухни мира — рестораны и кафе',
    7:'Местная кухня — что попробовать в поездке',
    8:'Где выпить кофе и попробовать десерты',
    9:'Малоизвестные кафе и рестораны',
    10:'Рестораны с красивым видом или интерьером'
  };
  const enTitles=['','Fine dining and tasting menus','Unusual restaurants and cafés','Restaurants for a date or celebration','Where to go for breakfast','Where to eat on a budget','Restaurants by world cuisine','Local specialities to try on a trip','Coffee shops, bakeries and desserts','Hidden gems and neighbourhood restaurants','Restaurants with views and distinctive interiors'];
  function venueSummary(p,c,cost){
    const address=clean(p.address).replace(/[.]+$/,'');
    const intro=p.name+(address.toLowerCase().includes(c.name.toLowerCase())?'':(' '+cityIn(c)))+', '+address+'.';
    const dish=clean(p.menuTip?p.reason:p.dish).replace(/[.]+$/,'');
    const order=t(p.cat===4?'Что выбрать на завтрак? ':'Что попробовать? ',p.cat===4?'For breakfast, try ':'What to order? ')+dish+'.';
    const costNote=cost?cost+'.':'';
    const short=p.name+' '+cityIn(c)+'.';
    const versions=[[intro,order,costNote],[intro,order],[short,order,costNote],[short,order]];
    const choices=versions.map(row=>row.filter(Boolean).join(' '));
    return choices.find(s=>s.length<=174)||trim(choices.at(-1),178);
  }
  const paperRoute=/^paper\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const paper=typeof module==='object'&&module.exports?require('./paper.js').forLanguage(english):
    typeof Paper!=='undefined'?Paper:null;
  const isPost=key=>paperRoute.test(normalizePath(key));
  const asISO=stamp=>stamp&&Number.isFinite(Date.parse(stamp))?new Date(stamp).toISOString():'';
  const shortDate=stamp=>new Date(stamp).toLocaleDateString(t('ru-RU','en-GB'),{year:'numeric',month:'long',day:'numeric',timeZone:'Europe/Moscow'});
  const postMedia=post=>{
    if(!Array.isArray(post.media)||!/^https:\/\/[a-z0-9.-]+$/i.test(cloudBase))return [];
    return post.media.filter(m=>m&&(m.type==='image'?/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(m.key):
      m.type==='video'&&/^[a-f0-9]{32}\.(mp4|webm)$/.test(m.key))).map(m=>{
        const photo=m.type==='image'?paper?.parsePhoto?.(m.caption,post.title):null;
        return {
          type:m.type,url:cloudBase+'/storage/v1/object/public/paper-media/'+m.key,
          photo,caption:photo?.caption??clean(m.caption),mime:m.type==='video'?'video/'+m.key.split('.').pop():''
        };
      });
  };
  function article(post,urlHere){
    const published=asISO(post.created);
    if(!published)return null;
    const changed=asISO(post.changed);
    const modified=changed&&changed>published?changed:published;
    const date=shortDate(published);
    const media=postMedia(post);
    const photos=media.filter(m=>m.type==='image');
    const video=media.find(m=>m.type==='video');
    const raw=String(post.body||'');
    const {text,links}=paper?.splitBody?.(raw,places,routes,categories)||{text:raw,links:[]};
    const body=text.trim();
    const heading=clean(post.title);
    const label=video?t('Видео','Video'):photos.length?t('Фотографии','Photos'):t('Заметка','Story');
    const paragraphs=body.split(/\n+/).map(clean).filter(Boolean);
    if(heading&&paragraphs.length>1&&paragraphs[0]===heading)paragraphs.shift();
    const summary=paragraphs.join(' ')||media.map(m=>m.caption).filter(Boolean).join(' · ');
    const firstSentence=summary.match(/^(.{12,72}?[.!?…])(?:\s|$)/u)?.[1];
    const name=heading||firstSentence?.replace(/\.$/,'')||trim(summary,82)||label+t(' от ',' from ')+date;
    const description=trim(summary&&summary!==heading&&summary.length>=65?summary:
      [summary||heading,label+t(' в газете ',' in ')+brand+t(' за ',' on ')+date+'.'].filter(Boolean).join(' · '));
    const image=photos[0]?.url||origin+'assets/brand/app-512.png';
    const alt=photos[0]?.photo?.alt||photos[0]?.caption||name;
    const entity={
      '@type':'Article','@id':urlHere+'#article',url:urlHere,mainEntityOfPage:{'@id':urlHere+'#page'},
      headline:name,description,articleSection:t('Газета','Journal'),inLanguage:lang,
      datePublished:published,dateModified:modified,
      author:{'@type':'Organization',name:brand,url:url('paper')},
      publisher:{'@type':'Organization',name:brand,url:origin,logo:{'@type':'ImageObject',url:origin+'assets/brand/app-512.png'}}
    };
    if(body)entity.articleBody=body;
    if(photos.length)entity.image=photos.map(m=>m.url);
    if(video)entity.video={'@type':'VideoObject',name:video.caption||name,description,contentUrl:video.url,
      encodingFormat:video.mime,uploadDate:published};
    return {name,title:trim(name,72),description,entity,image,alt,media,video,published,modified,date,links};
  }
  function inCollection(id){
    if(editorial.selections[id])return editorial.selections[id].map(k=>placeById.get(k)).filter(Boolean);
    return places.filter(p=>({value:p.priceLevel===1,unexpected:p.cat===2,evening:p.cat===3||p.cat===10})[id]);
  }
  function forPath(rawPath,post){
    const path=aliases.get(normalizePath(rawPath))||normalizePath(rawPath);
    const [kind,key,extra]=path.split('/');
    if(extra!==undefined)return null;
    const urlHere=url(path);
    let name,title,description,entity,story;
    let type='WebPage',image='assets/cafe.webp',alt=t('Летнее кафе в гиде ','A street café in ')+brand;
    const crumbs=[['',t('Главная','Home')]];
    const cityCrumb=city=>crumbs.push([cityPath(city),city.name]);
    const art=(c)=>{image='assets/'+c.art+'.webp';alt=t('Городской набросок · ','City sketch · ')+c.name};
    const edition=post&&editions?.[post.id];
    const translated=!!edition&&edition.changed===post.changed&&edition.captions?.length===post.media?.length;
    if(!path){
      name=t('Ресторанный гид','Restaurant guide');
      title=brand+t(' — ресторанный гид по '+number(cities.length)+' '+plural(cities.length,'городу','городам','городам'),' — a restaurant guide to '+cityCount);
      description=t(`Где поесть и что заказать? В гиде «Гастротаймс» ${count(places.length)} в ${cityCount}. Сравните цены, выберите кафе для завтрака или прогулку на выходные.`,
        `Explore ${count(places.length)} to eat in ${cityCount} with Gastro Times. Find a local breakfast, compare prices and follow a food walk from lunch to dessert.`);
    }else if(path==='catalog'){
      type='CollectionPage';
      name=t('Все места','All places');
      title=t('Каталог ресторанов, кафе и пекарен','Restaurants, cafés and bakeries by city');
      description=t(`${count(places.length)} в ${cityCount} с адресами и картой. Найдите заведение по названию, типу кухни, бюджету или поводу.`,
        `Search ${count(places.length)} in ${cityCount} by name, cuisine, dish, budget or occasion. See addresses, prices and recommendations from the guide.`);
    }else if(kind==='city'&&cityByKey.has(key)){
      type='CollectionPage';
      const c=cityByKey.get(key);
      name=c.name;
      title=t(`Где поесть ${cityIn(c)} — рестораны и кафе`,`Where to eat ${cityIn(c)} — restaurants and cafés`);
      description=count(places.filter(p=>p.city===key).length)+t(' ',' to eat ')+cityIn(c)+'. '+c.text;
      art(c);
    }else if(kind==='place'&&placeById.has(key)){
      const p=placeById.get(key), c=cityByKey.get(p.city);
      const cost=price(p);
      name=p.name;
      const topic=clean(p.cuisine);
      const tail=t(p.price&&!p.priceKind?'адрес и чек':'что заказать и цены',p.price&&!p.priceKind?'dishes and cost':'what to order and prices');
      title=p.name+', '+(branches.has(p.city+'/'+p.name)?p.address+', ':'')+c.name;
      const compact=t('цены','prices');
      title+=' — '+(title.length+tail.length<=57?tail:compact);
      description=venueSummary(p,c,cost);
      cityCrumb(c);
      const photo=photos?.[key]?.[0];
      image=photo?.file||'assets/venues/'+key+'.webp';
      alt=(photo?.kind||t('Карандашный рисунок','Pencil sketch'))+' · '+p.name;
      entity={'@type':'FoodEstablishment','@id':urlHere+'#venue',name:p.name,url:urlHere,
        image:origin+image,description:p.review||p.reason,
        address:{'@type':'PostalAddress',streetAddress:p.address,addressLocality:c.name,addressCountry:c.country},
        ...(p.mapUrl?{hasMap:p.mapUrl}:{}),
        ...(p.priceLevel?{priceRange:'$'.repeat(p.priceLevel)}:{}),
        ...(/^\+[1-9]\d{6,14}$/.test(p.phone)?{telephone:p.phone}:{}),
        ...(topic?{servesCuisine:topic}:{}),
        ...(Number.isFinite(p.lat)&&Number.isFinite(p.lng)?{geo:{'@type':'GeoCoordinates',latitude:p.lat,longitude:p.lng}}:{})};
    }else if(kind==='category'&&/^[1-9]\d*$/.test(key)&&categories[key]){
      type='CollectionPage';
      name=categories[key];
      const list=places.filter(p=>p.cat===Number(key));
      title=(english?enTitles:categoryTitles)[key]||name;
      description=count(list.length)+t(' в подборке. ',' in this collection. ')+(guide.categoryIntro?.[key]||name+' · '+brand+'.');
      crumbs.push(['catalog',t('Все места','All places')]);
      if(list[0]){image='assets/venues/'+list[0].id+'.webp';alt=t('Карандашный рисунок · ','Pencil sketch · ')+list[0].name}
    }else if(path==='collections'){
      type='CollectionPage';name=t('Подборки редакции','Editors’ collections');
      title=t('Где поесть — подборки редакции','Where to eat — editors’ collections');
      description=t('Куда заглянуть во время поездки, где попробовать необычные блюда и как выбрать место для особенного вечера. Идеи для прогулок в '+cityCount+'.',
        'Find a restaurant worth a detour, a local favourite for a quiet evening or an unusual dish. Browse the editors’ picks across '+cityCount+'.');
    }else if(kind==='collection'&&collections.has(key)){
      type='CollectionPage';
      const s=collections.get(key);
      name=s.title;
      title=english?s.title:({editors:'Выбор редакции — где поесть в поездке',travel:'Рестораны и кафе, ради которых стоит путешествовать'})[key]||s.title;
      description=s.text+t(' В подборке ',' Explore ')+count(inCollection(key).length)+t(' с адресами, фотографиями и заметками о блюдах.',' with addresses, photos and tasting notes.');
      crumbs.push(['collections',t('Подборки редакции','Editors’ collections')]);
      image='assets/'+s.art+'.webp';alt=s.title;
    }else if(kind==='routes'&&cityByKey.has(key)){
      type='CollectionPage';
      const c=cityByKey.get(key);
      name=t('Гастрономические маршруты ','Food walks ')+cityIn(c);
      title=name;
      const trips=routes.filter(r=>r.city===key);
      const landmarks=trips.map(r=>r.title).join(', ');
      description=t(`Прогулки ${cityIn(c)} с остановками на обед, кофе и десерт. На пути — ${landmarks}. Карты, расстояния и время пешком.`,
        `Food walks ${cityIn(c)} with stops for lunch, coffee and dessert. Discover ${landmarks}. Maps, distances and walking times.`);
      cityCrumb(c);art(c);
    }else if(kind==='route'&&routeById.has(key)){
      const r=routeById.get(key),c=cityByKey.get(r.city),plan=walk(r);
      name=r.title;
      title=r.title+t(' — пеший маршрут ',' — food walk ')+cityIn(c);
      description=t(`${c.name} · ${r.title}. От «${plan.stops[0].name}» до «${plan.stops[2].name}» пешком ${plan.distance}, около ${plan.minutes} мин. ${r.text}`,
        `${r.title}, ${c.name}. Walk ${plan.distance} from ${plan.stops[0].name} to ${plan.stops[2].name} in about ${plan.minutes} minutes. ${r.text}`);
      cityCrumb(c);
      crumbs.push(['routes/'+c.key,t('Маршруты','Food walks')]);art(c);
      entity={'@type':'ItemList','@id':urlHere+'#stops',name:r.title,numberOfItems:plan.stops.length,
        itemListElement:plan.stops.map((p,i)=>({'@type':'ListItem',position:i+1,name:p.name,
          ...(p.id?{url:url('place/'+p.id)}:{item:{'@type':'Place',name:p.name,geo:{'@type':'GeoCoordinates',latitude:p.lat,longitude:p.lng}}})}))};
    }else if(path==='paper'){
      type='CollectionPage';name=t('Газета','Journal');
      title=t('Газета — гастрономические заметки и видео','Food journal — stories and videos');
      description=t('Официальный канал Gastro Times. Читайте короткие заметки и большие истории редакции, смотрите фотографии и видео, обсуждайте публикации.',
        'Read the Gastro Times Journal for local food stories, restaurant tips, photos and short videos from our editors. Join the discussion under each story.');
      image='assets/brand/app-512.png';alt=t('Газета Gastro Times','Gastro Times Journal');
    }else if(isPost(path)&&post?.id===key){
      if(english&&!translated)return null;
      story=article(english?paper.localized(post,editions,places,routes,categories):post,urlHere);
      if(!story)return null;
      ({name,title,description,entity,image,alt}=story);
      crumbs.push(['paper',t('Газета','Journal')]);
    }else if(path==='about'){
      type='AboutPage';name=t('О гиде','About the guide');
      title=t('О гиде «Гастротаймс» — как мы выбираем заведения','About the guide — how we choose restaurants');
      description=t('Как редакция Gastro Times подбирает места, проверяет адреса и оценивает цены. Источники, гастрономический паспорт и поиск заведений поблизости.',
        'How Gastro Times selects restaurants, checks addresses and compares prices. Learn how to find places nearby and record visits in your food passport.');
    }else if(path==='install'){
      name=t('Гид на телефоне','Get the guide');
      title=t('Приложение для Android и установка на iPhone','Gastro Times for Android and iPhone');
      description=t('Скачайте APK Gastro Times для Android или добавьте гид на экран «Домой» на iPhone. Каталог заведений и описания доступны без интернета.',
        'Download the Gastro Times APK for Android or add the guide to your iPhone Home Screen. Browse restaurant listings and food walks offline.');
      image='assets/brand/app-512.png';alt=t('Значок приложения Gastro Times','Gastro Times app icon');
    }else return null;

    if(path)crumbs.push([path,name]);
    description=kind==='place'?clean(description):trim(description);
    title=clean(title)+(path?' | '+brand:'');
    const imageURL=story?image:origin+image;
    const page={'@type':type,'@id':urlHere+'#page',name:title,url:urlHere,description,
      inLanguage:lang,isPartOf:{'@id':website['@id']},image:imageURL};
    const graph=[website,page];
    if(!path){
      const publisher={'@type':'Organization','@id':origin+'#publisher',name:brand,url:origin,
        alternateName:['GastroTimes','Гастротаймс','Гастро Таймс'],logo:origin+'assets/brand/app-512.png',
        description:t('Редакция гастрономического гида по ресторанам, кафе и пекарням.','The editorial team behind the Gastro Times restaurant guide.')};
      graph[0]={...website,alternateName:publisher.alternateName,publisher:{'@id':publisher['@id']}};
      graph.push(publisher);
    }
    if(path){
      page.breadcrumb={'@id':urlHere+'#breadcrumbs'};
      graph.push({'@type':'BreadcrumbList','@id':page.breadcrumb['@id'],
        itemListElement:crumbs.map(([k,label],i)=>({'@type':'ListItem',position:i+1,name:label,item:url(k)}))});
    }
    if(entity){page.mainEntity={'@id':entity['@id']};graph.push(entity)}
    return {path,lang,alternates:!story||translated?languages(path):null,name,title,description,url:urlHere,image:imageURL,alt,crumbs,story,
      schema:{'@context':'https://schema.org','@graph':graph}};
  }
  function tags(meta,indexable=true){
    const story=meta.story;
    return {
      description:meta.description,
      robots:indexable?'index,follow,max-image-preview:large':'noindex,follow',
      'og:title':meta.title,'og:description':meta.description,'og:url':meta.url,
      'og:type':story?'article':'website','og:locale':t('ru_RU','en_GB'),'og:site_name':brand,
      ...(meta.alternates?{'og:locale:alternate':t('en_GB','ru_RU')}:{}),
      'og:image':meta.image,'og:image:alt':meta.alt,
      ...(story?{author:brand,'article:published_time':story.published,'article:modified_time':story.modified,
          'article:author':url('paper'),'article:section':t('Газета','Journal')}:{}),
      ...(story?.video?{'og:video':story.video.url,'og:video:secure_url':story.video.url,'og:video:type':story.video.mime}:{}),
      'twitter:card':'summary_large_image','twitter:title':meta.title,'twitter:description':meta.description,
      'twitter:image':meta.image,'twitter:image:alt':meta.alt
    };
  }
  const attrFor=key=>/^(?:og|article):/.test(key)?'property':'name';
  const isVariant=params=>Array.from(params.keys()).some(k=>!/^(page|utm_[a-z0-9_]+|gclid|yclid|ysclid|fbclid|igshid)$/i.test(k));
  let activePath='',activeVariant=false;
  function update(route,params=new URLSearchParams(location.search)){
    if(location.protocol!=='https:'&&location.protocol!=='http:')return;
    activePath=normalizePath(route);
    activeVariant=isVariant(params);
    if(isPost(activePath)){
      // Keep the published article while a fresh copy is loading, including on slow connections.
      if(document.head.querySelector('link[rel="canonical"]')?.href===url(activePath)&&document.getElementById('gt-seo-json')){
        document.title=document.head.querySelector('meta[property="og:title"]')?.content||document.title;
        const robots=document.head.querySelector('meta[name="robots"]');
        if(robots)robots.content=tags({},!activeVariant).robots;
        return;
      }
      document.title=t('Публикация газеты | ','Journal story | ')+brand;
    }
    apply(forPath(activePath),activeVariant);
  }
  function paperPost(post){
    const meta=post?forPath('paper/'+post.id,post):null;
    if(typeof document==='undefined')return meta;
    if(!isPost(activePath)||(post&&'paper/'+post.id!==activePath))return;
    if(!post)document.title=t('Публикация недоступна | ','Story unavailable | ')+brand;
    apply(meta,activeVariant);
  }
  function apply(meta,variants){
    for(const node of document.querySelectorAll('head link[rel="alternate"][hreflang]'))node.remove();
    if(meta?.alternates)for(const [lang,href] of Object.entries(meta.alternates)){
      const node=document.createElement('link');
      node.rel='alternate';node.hreflang=lang;node.href=href;document.head.append(node);
    }
    const canonical=document.head.querySelector('link[rel="canonical"]');
    const json=document.getElementById('gt-seo-json');
    if(meta){
      document.title=meta.title;
      const link=canonical||document.createElement('link');
      link.rel='canonical';link.href=meta.url;if(!canonical)document.head.append(link);
      const data=json||document.createElement('script');
      data.type='application/ld+json';data.id='gt-seo-json';
      data.textContent=JSON.stringify(meta.schema).replace(/</g,'\\u003c');
      if(!json)document.head.append(data);
    }else{
      canonical?.remove();json?.remove();
    }
    const fields=meta?tags(meta,!variants):{robots:'noindex,follow',description:t('Гастрономический гид ','Restaurant guide ')+brand};
    for(const el of document.head.querySelectorAll('meta[property^="article:"],meta[property^="og:video"],meta[name="author"]'))el.remove();
    for(const key of new Set([...Object.keys(tags({alternates:true})),...Object.keys(fields)])){
      const attr=attrFor(key);
      const previous=document.head.querySelector('meta['+attr+'="'+key+'"]');
      if(!(key in fields)){previous?.remove();continue}
      const el=previous||document.createElement('meta');
      el.setAttribute(attr,key);el.content=fields[key];
      if(!previous)document.head.append(el);
    }
  }
  return {forPath,tags,attrFor,update,paperPost,isPost,pathFor,url,price,count,cityCount,inCollection,aboutLanguages,walk,languages,lang};
});
