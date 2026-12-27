'use strict';
// This is the single source of metadata for the HTML generator and in-app navigation.
(function(factory){
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else window.GTSeo=factory(window.GUIDE,window.PLACES,window.EDITORIAL,window.PHOTOS,window.GT_CLOUD?.base);
})(function createGuideSeo(guide,places,editorial,photos,cloudBase){
  const origin='https://gastrotimes.ru/';
  const brand=guide.title;
  const {cities,categories,selections}=guide;
  const {routes}=editorial;
  const cityByKey=new Map(cities.map(c=>[c.key,c]));
  const placeById=new Map(places.map(p=>[p.id,p]));
  const routeById=new Map(routes.map(r=>[r.id,r]));
  const collections=new Map(selections.map(s=>[s.id,s]));
  const units={RUB:'₽',BYN:'BYN',AMD:'֏',KZT:'₸',GEL:'₾',AZN:'₼',UZS:'сум',KGS:'сом',TJS:'сомони',MDL:'лей',TMT:'ман.'};
  const price=p=>p.price?number(p.price)+' '+(units[cityByKey.get(p.city).currency]||cityByKey.get(p.city).currency):'';
  const number=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
  const plural=(n,one,few,many)=>n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many;
  const count=n=>number(n)+' '+plural(n,'место','места','мест');
  const cityCount=number(cities.length)+' '+plural(cities.length,'городе','городах','городах');
  const normalizePath=key=>String(key||'').replace(/^\/+|\/+$/g,'');
  const pathFor=key=>normalizePath(key)?'/'+normalizePath(key)+'/':'/';
  const url=key=>origin+pathFor(key).slice(1);
  const cityPath=c=>'city/'+c.key;
  const cityIn=c=>c.key==='petersburg'?'в Санкт-Петербурге':c.in;
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const trim=(text,limit=167)=>{
    const s=clean(text);
    if(s.length<=limit)return s;
    const cut=s.slice(0,limit-1);
    const stop=cut.lastIndexOf('. ');
    if(stop>=88)return cut.slice(0,stop+1);
    return cut.replace(/\s+\S*$/,'').replace(/[,.\s·—]+$/,'')+'…';
  };
  const website={'@type':'WebSite','@id':origin+'#site',name:brand,url:origin,inLanguage:'ru'};
  const aboutLanguages={ru:url('about'),en:url('en/about'),'x-default':url('about')};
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
  // Keep the address and the actual dish together whenever possible. A price
  // is never inferred from the city, category or a different venue.
  function venueSummary(p,c,cost,topic){
    const where=p.name+' '+cityIn(c);
    const address=clean(p.address).replace(/[.]+$/,'');
    const full=where+', '+address+'.';
    if(p.menuTip)return trim(full+' '+p.cuisine+'. '+p.reason+'. Адрес, карта и контакты.');
    const dish=clean(p.dish).replace(/[.]+$/,'')+'.';
    const pick=({4:'Что взять на завтрак?',6:'Что попробовать?',7:'Что попробовать из местного меню?',8:'Что попробовать?'})[p.cat]||'Что заказать?';
    const order=pick+' '+dish;
    const kind=topic&&/кухня$|^кофейня$|^пекарня$|^кафе$|^кондитерская$/.test(topic)?topic:'';
    const intro=kind?p.name+' — '+kind+' '+cityIn(c)+', '+address+'.':full;
    const bill=cost?'Средний чек около '+cost+' на человека.':'';
    const shorter=cost?'Чек около '+cost+'.':'';
    const variants=[
      [intro,order,bill],[full,order,bill],[full,order,shorter],
      [full,'Что заказать?',dish,shorter]
    ];
    const descriptions=variants.map(v=>v.filter(Boolean).join(' '));
    return descriptions.find(v=>v.length<=167)||descriptions.at(-1);
  }
  const paperRoute=/^paper\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const paper=typeof module==='object'&&module.exports?require('./paper.js'):
    typeof Paper!=='undefined'?Paper:null;
  const isPost=key=>paperRoute.test(normalizePath(key));
  const asISO=stamp=>stamp&&Number.isFinite(Date.parse(stamp))?new Date(stamp).toISOString():'';
  const shortDate=stamp=>new Date(stamp).toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric',timeZone:'Europe/Moscow'});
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
    const label=video?'Видео':photos.length?'Фотографии':'Заметка';
    const paragraphs=body.split(/\n+/).map(clean).filter(Boolean);
    if(heading&&paragraphs.length>1&&paragraphs[0]===heading)paragraphs.shift();
    const summary=paragraphs.join(' ')||media.map(m=>m.caption).filter(Boolean).join(' · ');
    const firstSentence=summary.match(/^(.{12,72}?[.!?…])(?:\s|$)/u)?.[1];
    const name=heading||firstSentence?.replace(/\.$/,'')||trim(summary,82)||label+' от '+date;
    const description=trim(summary&&summary!==heading&&summary.length>=65?summary:
      [summary||heading,label+' в газете '+brand+' за '+date+'.'].filter(Boolean).join(' · '));
    const image=photos[0]?.url||origin+'assets/brand/app-512.png';
    const alt=photos[0]?.photo?.alt||photos[0]?.caption||name;
    const entity={
      '@type':'Article','@id':urlHere+'#article',url:urlHere,mainEntityOfPage:{'@id':urlHere+'#page'},
      headline:name,description,articleSection:'Газета',inLanguage:'ru',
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
    return places.filter(p=>({value:p.priceLevel===1||p.price&&p.price<=cityByKey.get(p.city).valueLimit,unexpected:p.cat===2,evening:p.cat===3||p.cat===10})[id]);
  }
  function forPath(rawPath,post){
    const path=normalizePath(rawPath);
    const [kind,key,extra]=path.split('/');
    if(extra!==undefined)return null;
    const urlHere=url(path);
    let name,title,description,entity,story;
    let type='WebPage',image='assets/cafe.webp',alt='Летнее кафе в гиде '+brand;
    const crumbs=[['','Главная']];
    const cityCrumb=city=>crumbs.push([cityPath(city),city.name]);
    const art=(c)=>{image='assets/'+c.art+'.webp';alt='Городской набросок · '+c.name};
    if(!path){
      name='Ресторанный гид';
      title=brand+' — ресторанный гид по '+number(cities.length)+' '+plural(cities.length,'городу','городам','городам');
      description=`Где поесть и что заказать? В гиде «Гастротаймс» ${count(places.length)} в ${cityCount}. Сравните средние чеки, выберите кафе для завтрака или маршрут на выходные.`;
    }else if(path==='catalog'){
      type='CollectionPage';
      name='Все места';
      title='Каталог ресторанов, кафе и пекарен';
      description=`${count(places.length)} в ${cityCount} с адресами и картой. Найдите заведение по названию, типу кухни, бюджету или поводу.`;
    }else if(kind==='city'&&cityByKey.has(key)){
      type='CollectionPage';
      const c=cityByKey.get(key);
      name=c.name;
      title=`Где поесть ${cityIn(c)} — рестораны и кафе`;
      description=count(places.filter(p=>p.city===key).length)+' '+cityIn(c)+'. '+c.text;
      art(c);
    }else if(kind==='place'&&placeById.has(key)){
      const p=placeById.get(key), c=cityByKey.get(p.city);
      const cost=price(p);
      name=p.name;
      title=p.name+', '+c.name;
      const feature=clean(p.features?.[0]);
      const topic=/кухня$|^завтраки|^пекарня$|^кондитерская$|^кофейня$|^кафе$|^дегустационный сет$/i.test(feature)
        && !p.name.toLowerCase().includes(feature.toLowerCase())?feature.toLowerCase():'';
      const suffix=[topic,cost?'адрес и средний чек':p.menuTip?'кухня и адрес':'что заказать']
        .find(s=>s&&title.length+s.length<=48);
      if(suffix)title+=' — '+suffix;
      description=venueSummary(p,c,cost,topic);
      cityCrumb(c);
      const photo=photos?.[key]?.[0];
      image=photo?.file||'assets/venues/'+key+'.webp';
      alt=(photo?.kind||'Акварель')+' · '+p.name;
      entity={'@type':'FoodEstablishment','@id':urlHere+'#venue',name:p.name,url:urlHere,
        image:origin+image,description:p.review||p.reason,
        address:{'@type':'PostalAddress',streetAddress:p.address,addressLocality:c.name,addressCountry:c.country},
        ...(p.mapUrl?{hasMap:p.mapUrl}:{}),
        ...(p.priceLevel?{priceRange:'$'.repeat(p.priceLevel)}:{}),
        ...(p.cuisine?{servesCuisine:p.cuisine}:{}),
        ...(Number.isFinite(p.lat)&&Number.isFinite(p.lng)?{geo:{'@type':'GeoCoordinates',latitude:p.lat,longitude:p.lng}}:{})};
    }else if(kind==='category'&&/^[1-9]\d*$/.test(key)&&categories[key]){
      type='CollectionPage';
      name=categories[key];
      const list=places.filter(p=>p.cat===Number(key));
      title=categoryTitles[key]||name;
      description=count(list.length)+' в подборке. '+(guide.categoryIntro?.[key]||name+' в гиде '+brand+'.');
      crumbs.push(['catalog','Все места']);
      if(list[0]){image='assets/venues/'+list[0].id+'.webp';alt='Акварель · '+list[0].name}
    }else if(path==='collections'){
      type='CollectionPage';
      name='Подборки редакции';
      title='Где поесть — подборки редакции';
      description='Куда заглянуть во время поездки, где попробовать необычные блюда и как выбрать место для особенного вечера. Идеи для прогулок в '+cityCount+'.';
    }else if(kind==='collection'&&collections.has(key)){
      type='CollectionPage';
      const s=collections.get(key);
      name=s.title;
      title=({editors:'Выбор редакции — где поесть в поездке',travel:'Рестораны и кафе, ради которых стоит путешествовать'})[key]||s.title;
      description=s.text+' В подборке '+count(inCollection(key).length)+' с адресами, фотографиями и заметками о блюдах.';
      crumbs.push(['collections','Подборки редакции']);
      image='assets/'+s.art+'.webp';alt=s.title;
    }else if(kind==='routes'&&cityByKey.has(key)){
      type='CollectionPage';
      const c=cityByKey.get(key);
      name='Гастрономические маршруты '+cityIn(c);
      title=name;
      const trips=routes.filter(r=>r.city===key);
      const example=trips.find(r=>r.days.length===1)||trips[0];
      description=example?`Где поесть на прогулке ${cityIn(c)}? Начните с маршрута «${example.title}». В гиде есть адреса, карта и расстояния между остановками.`:
        'Идеи для прогулок '+cityIn(c)+' с остановками в кафе и ресторанах.';
      cityCrumb(c);
      art(c);
    }else if(kind==='route'&&routeById.has(key)){
      const r=routeById.get(key),c=cityByKey.get(r.city);
      name=r.title;
      title=r.title+' — маршрут '+cityIn(c);
      if(title.length>51)title=r.title+' — '+c.name;
      const lead=r.kind+' · '+c.name+'. ';
      const text=clean(r.text);
      const first=text.match(/^.*?[.!?](?=\s|$)/)?.[0];
      description=lead+text;
      if(description.length>167)description=first&&first.length+lead.length<=167?lead+first:
        text.length<=167?text:lead+r.days.flat().map(id=>placeById.get(id).name).slice(0,3).join(' → ')+'.';
      cityCrumb(c);
      crumbs.push(['routes/'+c.key,'Маршруты']);
      art(c);
      const stops=r.days.flat();
      entity={'@type':'ItemList','@id':urlHere+'#stops',name:r.title,numberOfItems:stops.length,
        itemListElement:stops.map((id,i)=>({'@type':'ListItem',position:i+1,name:placeById.get(id).name,url:url('place/'+id)}))};
    }else if(path==='paper'){
      type='CollectionPage';
      name='Газета';
      title='Газета — гастрономические заметки и видео';
      description='Официальный канал Gastro Times. Читайте короткие заметки и большие истории редакции, смотрите фотографии и видео, обсуждайте публикации.';
      image='assets/brand/app-512.png';alt='Газета Gastro Times';
    }else if(isPost(path)&&post?.id===key){
      story=article(post,urlHere);
      if(!story)return null;
      ({name,title,description,entity,image,alt}=story);
      crumbs.push(['paper','Газета']);
    }else if(path==='about'){
      type='AboutPage';
      name='О гиде';
      title='О гиде «Гастротаймс» — как мы выбираем заведения';
      description='Как редакция Gastro Times подбирает места, проверяет адреса и оценивает средний чек. Источники, гастрономический паспорт и поиск заведений поблизости.';
    }else if(path==='install'){
      name='Гид на телефоне';
      title='Приложение для Android и установка на iPhone';
      description='Скачайте APK Gastro Times для Android или добавьте гид на экран «Домой» на iPhone. Каталог заведений и описания доступны без интернета.';
      image='assets/brand/app-512.png';alt='Значок приложения Gastro Times';
    }else return null;

    if(path)crumbs.push([path,name]);
    description=kind==='place'?clean(description):trim(description);
    title=clean(title)+(path?' | '+brand:'');
    const imageURL=story?image:origin+image;
    const page={'@type':type,'@id':urlHere+'#page',name:title,url:urlHere,description,
      inLanguage:'ru',isPartOf:{'@id':website['@id']},image:imageURL};
    const graph=[website,page];
    if(!path){
      const publisher={'@type':'Organization','@id':origin+'#publisher',name:brand,url:origin,
        alternateName:['GastroTimes','Гастротаймс','Гастро Таймс'],logo:origin+'assets/brand/app-512.png',
        description:'Редакция гастрономического гида по ресторанам, кафе и пекарням.'};
      graph[0]={...website,alternateName:publisher.alternateName,publisher:{'@id':publisher['@id']}};
      graph.push(publisher);
    }
    if(path){
      page.breadcrumb={'@id':urlHere+'#breadcrumbs'};
      graph.push({'@type':'BreadcrumbList','@id':page.breadcrumb['@id'],
        itemListElement:crumbs.map(([k,label],i)=>({'@type':'ListItem',position:i+1,name:label,item:url(k)}))});
    }
    if(entity){page.mainEntity={'@id':entity['@id']};graph.push(entity)}
    return {path,name,title,description,url:urlHere,image:imageURL,alt,crumbs,story,
      schema:{'@context':'https://schema.org','@graph':graph}};
  }
  function tags(meta,indexable=true){
    const story=meta.story;
    return {
      description:meta.description,
      robots:indexable?'index,follow,max-image-preview:large':'noindex,follow',
      'og:title':meta.title,'og:description':meta.description,'og:url':meta.url,
      'og:type':story?'article':'website','og:locale':'ru_RU','og:site_name':brand,
      'og:image':meta.image,'og:image:alt':meta.alt,
      ...(story?{author:brand,'article:published_time':story.published,'article:modified_time':story.modified,
          'article:author':url('paper'),'article:section':'Газета'}:{}),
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
      document.title='Публикация газеты | '+brand;
    }
    apply(forPath(activePath),activeVariant);
  }
  function paperPost(post){
    const meta=post?forPath('paper/'+post.id,post):null;
    if(typeof document==='undefined')return meta;
    if(!isPost(activePath)||(post&&meta?.path!==activePath))return;
    if(!meta)document.title='Публикация недоступна | '+brand;
    apply(meta,activeVariant);
  }
  function apply(meta,variants){
    for(const node of document.querySelectorAll('head link[rel="alternate"][hreflang]'))node.remove();
    if(meta?.path==='about')for(const [lang,href] of Object.entries(aboutLanguages)){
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
    const fields=meta?tags(meta,!variants):{robots:'noindex,follow',description:'Гастрономический гид '+brand};
    for(const el of document.head.querySelectorAll('meta[property^="article:"],meta[property^="og:video"],meta[name="author"]'))el.remove();
    for(const key of new Set([...Object.keys(tags({})),...Object.keys(fields)])){
      const attr=attrFor(key);
      const previous=document.head.querySelector('meta['+attr+'="'+key+'"]');
      if(!(key in fields)){previous?.remove();continue}
      const el=previous||document.createElement('meta');
      el.setAttribute(attr,key);el.content=fields[key];
      if(!previous)document.head.append(el);
    }
  }
  return {forPath,tags,attrFor,update,paperPost,isPost,pathFor,url,price,count,cityCount,inCollection,aboutLanguages};
});
