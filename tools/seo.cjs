'use strict';
// Build public, crawlable pages from the same catalog and template as the SPA.
// node tools/seo.cjs --out path/to/public  (assets, CSS and JS copied separately).
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const createGuideSeo=require('../js/seo.js');
const {photoMarkup}=require('../js/paper.js');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const data=f=>JSON.parse(read('js/'+f+'.js').replace(/^\s*window\.[A-Z]+\s*=\s*/,'').replace(/;\s*$/,''));
const emptyLayout='<header></header>\n<main class="wrap"></main>\n<footer></footer>';
function stripGenerated(html){
  return html.replace(/<!--gt-seo-head-->[\s\S]*?<!--\/gt-seo-head-->/g,'<title>Gastro Times</title>')
    .replace(/<!--gt-seo-body-->[\s\S]*?<!--\/gt-seo-body-->/g,()=>emptyLayout);
}
const escape=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const safeJSON=value=>JSON.stringify(value).replace(/</g,'\\u003c');
function loadPaper(){
  const file=process.env.GT_PAPER_FILE;
  if(!file)return [];
  assert(fs.existsSync(file),'Newspaper snapshot requested but missing');
  const entries=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  assert(Array.isArray(entries),'GT_PAPER_FILE must contain a JSON array');
  return entries.filter(p=>p&&!p.deleted&&!p.deleted_at&&!p.hidden)
    .sort((a,b)=>Date.parse(b.created)-Date.parse(a.created)||String(b.id).localeCompare(String(a.id)));
}
function compile(output){
  const guide=data('config'),places=data('data/places'),editorial=data('data/editorial'),photos=data('data/photos');
  assert(guide.cities.length>0,'Missing cities');
  assert(places.length>=2500,'Guide requires at least 2500 venues');
  // Publishing requires complete city records, with no arbitrary global ceiling.
  const major=new Set('moscow petersburg almaty minsk novosibirsk ekaterinburg kazan krasnoyarsk nizhny chelyabinsk ufa krasnodar samara rostov yerevan omsk voronezh perm volgograd dushanbe shymkent tbilisi baku tashkent astana bishkek'.split(' '));
  const en=JSON.parse(read('js/data/english.js').replace(/^window\.GTEnglish\s*=\s*/,'').replace(/;\s*$/,''));
  assert.equal(new Set(places.map(p=>p.id)).size,places.length,'Duplicate venue ID');
  assert.equal(new Set(guide.cities.map(c=>c.key)).size,guide.cities.length,'Duplicate city ID');
  const cityIds=new Set(guide.cities.map(c=>c.key));
  const active=new Map(places.map(p=>[p.id,p.city]));
  for(const p of places){
    assert(cityIds.has(p.city),'Unknown city for '+p.id);
    assert(/^[a-z0-9-]{1,60}$/.test(p.id),'Invalid review ID '+p.id);
    const translated=en.places[p.id];
    assert(translated&&['name','address','dish','cuisine','reason','review','note'].every(k=>translated[k]?.trim())&&Array.isArray(translated.features),'Missing English venue data for '+p.id);
    assert(fs.existsSync(path.join(root,'assets','venues',p.id+'.webp')),'Missing cover for '+p.id);
  }
  for(const r of editorial.routes)for(const id of r.days.flat()){
    assert(cityIds.has(r.city)&&active.get(id)===r.city,'Invalid stop '+id+' in '+r.id);
  }
  for(const id of Object.values(editorial.selections).flat())assert(active.has(id),'Unknown venue in selection '+id);
  for(const city of guide.cities){
    const n=places.filter(p=>p.city===city.key).length;
    assert(n>=(major.has(city.key)?50:30),'Check venue count for '+city.key);
    assert(en.cities[city.key]?.name&&en.cities[city.key]?.text,'Missing English city data for '+city.key);
    assert(fs.existsSync(path.join(root,'assets',city.art+'.webp')),'Missing illustration for '+city.key);
  }
  const cloudBase=read('js/cloud-settings.js').match(/"base"\s*:\s*"(https:\/\/[a-z0-9.-]+)"/i)?.[1];
  const seo=createGuideSeo(guide,places,editorial,photos,cloudBase);
  const posts=loadPaper().map(post=>{
    assert(typeof post.id==='string'&&seo.isPost('paper/'+post.id),'Invalid post identifier');
    const meta=seo.paperPost(post);
    assert(meta&&meta.story,'Invalid publication date for '+post.id);
    assert(meta.story.media.length===(post.media?.length||0),'Invalid paper media for '+post.id);
    // Whitelist the public fields. Never put session-specific likes, permissions or tokens in HTML.
    const {id,title,body,media,created,changed}=post;
    meta.snapshot={id,title,body,created,changed,media:(media||[]).map(({key,type,caption})=>({key,type,caption}))};
    return meta;
  });
  const {price,count,pathFor}=seo;
  const {cities,categories,selections,occasions}=guide;
  const {routes}=editorial;
  const byCity=new Map(cities.map(c=>[c.key,c]));
  const byId=new Map(places.map(p=>[p.id,p]));
  const byRoute=new Map(routes.map(r=>[r.id,r]));
  const byCollection=new Map(selections.map(s=>[s.id,s]));
  const cityPlaces=c=>places.filter(p=>p.city===c.key);
  const cityRoutes=c=>routes.filter(r=>r.city===c.key);
  const link=(key,text,cl='')=>`<a href="${pathFor(key)}"${cl?' class="'+cl+'"':''}>${escape(text)}</a>`;
  const head=(label,h1,text='')=>`<div class="titlebar"><div><div class="eyebrow">${escape(label)}</div><h1>${escape(h1)}</h1>${text?'<p>'+escape(text)+'</p>':''}</div></div>`;
  const ext=(url,text,cl='')=>/^https?:\/\//.test(url)?`<a rel="noopener noreferrer" href="${escape(url)}" class="${cl}">${escape(text)}</a>`:'';
  const picture=(key,alt,cl='',lazy=true)=>`<img src="assets/${escape(key)}.webp" class="${cl}" alt="${escape(alt)}"${lazy?' loading="lazy"':''} decoding="async">`;
  const brand=`<a class="brand" href="/"><img src="assets/brand/gt.webp" width="300" height="288" class="monogram" alt=""><img src="assets/brand/gastro-times.webp" class="logotype" width="656" height="61" alt="${escape(guide.title)}"></a>`;
  const mast=`<header><div class="wrap mast">${brand}<nav aria-label="Основное меню">${link('catalog','Все места')}${link('collections','Подборки')}${link('paper','Газета','gt-paper-tab')}${link('about','О гиде')}</nav>${link('install','Приложение','textlink')}</div></header>`;
  const foot=`<footer><div class="wrap foot">${brand}${link('catalog','Все места')}${link('collections','Подборки')}${link('paper','Газета')}${link('about','О гиде')}${link('install','Установить приложение')}</div></footer>`;
  const crumbbar=({crumbs})=>crumbs.length<2?'':`<nav class="crumbs" aria-label="Разделы гида">${crumbs.slice(0,-1).map(([k,label])=>link(k,label)).join(' / ')}</nav>`;
  const section=title=>`<div class="section-head"><h2>${escape(title)}</h2><i></i></div>`;
  const groups=()=>`<div class="collections">${selections.map(s=>`<a href="/collection/${s.id}/">${picture(s.art,'')}<div><h3>${escape(s.title)}</h3><p>${escape(s.text)}</p></div></a>`).join('')}</div>`;
  const categoriesNav=()=>`<section class="section">${section('По категориям')}<div class="row">${categories.slice(1).map((name,i)=>link('category/'+(i+1),name,'textlink')).join('')}</div></section>`;
  const venueLink=p=>link('place/'+p.id,p.name,'textlink');
  const stop=p=>`<a href="/place/${p.id}/" class="compact">${picture('venues/'+p.id,'','venue-art')}<span><b>${escape(p.name)}</b><small>${escape(p.address)}${p.price?' · ≈ '+escape(price(p)):''}</small></span></a>`;
  const rows=list=>`<div class="cards">${list.map(p=>`<article class="entry"><a href="/place/${p.id}/"><div class="art">${picture('venues/'+p.id,'','venue-art')}</div><div class="meta">${escape(byCity.get(p.city).name)} · ${escape(p.cuisine)}</div><h3>${escape(p.name)}</h3><p>${escape(p.reason)}</p><div class="card-bot"><span>${p.price?'≈ '+escape(price(p)):'Чек не указан'}</span><span>${escape(categories[p.cat])}</span></div></a></article>`).join('')}</div>`;
  const trip=(r,full=false)=>{
    const stops=r.days.flat().map(id=>byId.get(id)), known=stops.filter(p=>p.price);
    const sum=known.reduce((a,p)=>a+p.price,0);
    const cost=known.length?'≈ '+price({price:sum,city:r.city})+(known.length===stops.length?' на человека':' за '+known.length+' из '+stops.length+' остановок'):'';
    const intro=full?'':`<div class="eyebrow">${escape(r.kind)}</div><h2>${link('route/'+r.id,r.title)}</h2><p>${escape(r.text)}</p>`;
    const days=r.days.map((day,i)=>`<div class="day">${r.days.length>1?'<h3>День '+(i+1)+'</h3>':''}${day.map(id=>stop(byId.get(id))).join('')}</div>`).join('');
    return `<article class="itinerary">${intro}${cost?'<strong>'+escape(cost)+'</strong>':''}${days}</article>`;
  };
  const photosOf=p=>(photos[p.id]||[]).map(photo=>`<figure><img src="${escape(photo.file)}" alt="${escape(photo.kind)} · ${escape(p.name)}" loading="lazy" decoding="async"><figcaption>${ext(photo.source,'Источник снимка')}${photo.author?' · '+escape(photo.author):''}${photo.licenseUrl?' · '+ext(photo.licenseUrl,photo.license):''}</figcaption></figure>`).join('');
  function venue(p){
    const c=byCity.get(p.city);
    const heading=`<div class="opening"><div class="eyebrow">${escape(p.note)}</div><h1>${escape(p.name)}</h1><div class="info">${escape(p.cuisine)}${p.price?' · ≈ '+escape(price(p))+' на человека':p.priceLevel?' · '+['','Недорого','Средние цены','Выше среднего','Высокие цены'][p.priceLevel]:''}</div><p>${escape(c.name)}, ${escape(p.address)}</p><div class="row">${link('category/'+p.cat,categories[p.cat],'textlink')}</div></div>`;
    const attrs=[['Зачем идти',p.menuTip||p.dish===p.reason?'':p.reason],[p.menuTip?'Как выбрать':'Что попробовать',c.world&&!p.menuTip?'':p.dish],['Когда идти',p.occasions.map(i=>occasions[i]).join(' · ')],['Особенности',p.features.join(' · ')]];
    const article=`<div class="article"><p class="lead">${escape(p.review)}</p><dl>${attrs.filter(([,v])=>v).map(([k,v])=>`<dt>${k}</dt><dd>${escape(v)}</dd>`).join('')}</dl>${p.uncertain?'<p class="aside">'+escape(p.uncertain)+'</p>':''}</div>`;
    const map=Number.isFinite(p.lng)&&Number.isFinite(p.lat)?ext(p.mapUrl||'https://yandex.ru/maps/?ll='+p.lng+','+p.lat+'&z=17&pt='+p.lng+','+p.lat+',pm2rdm',p.mapLabel||'Яндекс Карты','btn'):'';
    const aside=`<aside>${ext(p.site,'Страница заведения','btn primary')}${map}${link('city/'+c.key,'Все места '+c.in,'btn')}${link('routes/'+c.key,'Маршруты '+c.in,'btn')}${p.sources.some(url=>url.includes('openstreetmap.org/'))?ext('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors','textlink'):''}</aside>`;
    const gallery=photosOf(p);
    return `<article class="detail">${heading}<figure>${picture('venues/'+p.id,'Карандаш и акварель · '+p.name,'venue-art',false)}<figcaption>Карандаш и акварель · Gastro Times</figcaption></figure>${article}${aside}</article>`+
      (gallery?`<section class="section">${section('Фотографии')}<div class="cards">${gallery}</div></section>`:'');
  }
  function home(){
    return `<section class="hero"><div class="copy"><div class="eyebrow">Ресторанный гид</div><h1>У каждого города<br><em>свой вкус</em></h1><p>${count(places.length)} в ${seo.cityCount}. От завтрака до ужина.</p><div class="row">${link('catalog','Все места','btn primary')}${link('collections','Подборки','btn')}</div></div><div class="scene">${picture('cafe','Летнее кафе с красным навесом','',false)}</div></section>
<section class="cities" id="cities">${section('Выберите город')}<div class="postcards">${cities.map(c=>`<a class="postcard" href="/city/${c.key}/"><div class="sketch">${picture(c.art,'')}</div><div class="caption"><h3>${escape(c.name)}</h3><span>${count(cityPlaces(c).length)}</span></div></a>`).join('')}</div></section>
<section class="section">${section('Подборки редакции')}${groups()}</section>${categoriesNav()}`;
  }
  const paperByline=story=>`<div class="pp-byline"><strong>${escape(guide.title)}</strong><time datetime="${story.published}">${escape(story.date)}</time></div>`;
  const guideLinks=story=>story.links.length?'<div class="pp-guide-links">'+story.links.map(l=>link(l.path,l.label)).join('')+'</div>':'';
  function paperContents(meta){
    if(!meta.story){
      const entries=posts.map(entry=>`<article class="pp-story">${paperByline(entry.story)}
        <h2>${link(entry.path,entry.name)}</h2>${entry.name===entry.description?'':'<p class="pp-copy">'+escape(entry.description)+'</p>'}
        ${guideLinks(entry.story)}${link(entry.path,'Читать публикацию','textlink')}</article>`).join('');
      return `<section class="pp">${head(guide.title,'Газета','Официальный канал редакции с гастрономическими заметками, фотографиями и видео.')}
        ${entries||'<noscript><p>Для загрузки свежих публикаций и комментариев включите JavaScript в браузере.</p></noscript>'}
        <p>${link('collections','Подборки редакции','textlink')}</p></section>`;
    }
    const {story}=meta;
    const paragraphs=(story.entity.articleBody||'').split(/\r?\n\s*\r?\n/).filter(Boolean)
      .map(s=>'<p class="pp-copy">'+escape(s).replace(/\r?\n/g,'<br>')+'</p>').join('');
    const media=story.media.map(m=>{
      const caption=m.photo?photoMarkup(m.photo,escape):escape(m.caption);
      const alt=escape(m.photo?.alt||m.caption||meta.name);
      const item=m.type==='video'
        ?`<video class="pp-play" src="${escape(m.url)}" controls playsinline preload="metadata" aria-label="${alt}"></video>`
        :`<img src="${escape(m.url)}" alt="${alt}" decoding="async" style="max-width:100%;height:auto">`;
      return `<figure class="pp-movie">${item}${caption?'<figcaption>'+caption+'</figcaption>':''}</figure>`;
    }).join('');
    return `<article class="pp pp-story">${paperByline(story)}
      <div class="titlebar"><div><h1>${escape(meta.name)}</h1></div></div>
      ${paragraphs}${guideLinks(story)}${media}<p class="pp-copy">${link('paper','Другие публикации газеты','textlink')}</p></article>`;
  }
  function contents(meta){
    const [kind,key]=meta.path.split('/');
    const c=byCity.get(key);
    switch(kind){
      case '':return home();
      case 'catalog':return head(guide.title,'Все места',count(places.length)+' в '+seo.cityCount+'.')+
        `<div class="article prose">${cities.map(city=>`<details><summary>${link('city/'+city.key,city.name,'textlink')} · ${count(cityPlaces(city).length)}</summary><ul>${cityPlaces(city).map(p=>'<li>'+venueLink(p)+'</li>').join('')}</ul></details>`).join('')}</div>${categoriesNav()}`;
      case 'city':return `<section class="city-cover">${head(count(cityPlaces(c).length)+' в гиде',c.name,c.text)}${picture(c.art,'Городской набросок · '+c.name,'',false)}</section>`+
        `<nav class="citytools">${link('routes/'+c.key,'Маршруты '+c.in,'textlink')}${link('catalog','Все места','textlink')}</nav>`+
        rows(cityPlaces(c))+categoriesNav();
      case 'category':return head('Категория',categories[key],guide.categoryIntro?.[key])+rows(places.filter(p=>p.cat===Number(key)));
      case 'place':return venue(byId.get(key));
      case 'collections':return head('Идеи для прогулки','Подборки редакции')+groups();
      case 'paper':return paperContents(meta);
      case 'collection':return head('Подборка редакции',meta.name,byCollection.get(key).text)+rows(seo.inCollection(key));
      case 'routes':return head('Гастрономические маршруты',c.name,c.world?'Два адреса для прогулки. Расстояния указаны по прямой.':'Бюджет складывается из примерных чеков. Цены и часы работы лучше уточнить перед прогулкой.')+
        `<div class="itineraries">${cityRoutes(c).map(r=>trip(r)).join('')}</div>`;
      case 'route':{
        const r=byRoute.get(key);
        return head(r.kind+' · '+byCity.get(r.city).name,r.title,r.text)+`<div class="itineraries single">${trip(r,true)}</div>`;
      }
      case 'about':return head(guide.title,'О гиде')+`<div class="article prose"><a class="textlink" lang="en" hreflang="en" href="/en/about/">Read about Gastro Times in English</a><p>Gastro Times («Гастротаймс») — гастрономический гид по ресторанам, кафе и пекарням. Здесь можно выбрать место, узнать, что заказать, и составить маршрут по городу.</p><p>В гиде ${count(places.length)}. Мы отбирали их по меню и тому, что они рассказывают о городе.</p><h2>Как собран гид</h2><p>Для карточек мы изучили меню, сайты ресторанов, карты, гастрономические издания и отзывы. В галереях есть ссылки на источники снимков.</p><h2>Чеки и адреса</h2><p>Средний чек на человека указан в местной валюте. Ориентиром служит середина опубликованного диапазона, нижняя граница цены или типичный заказ по меню. Сезонные позиции, цены и часы работы стоит выяснить перед поездкой. Метки указывают на здание или комплекс.</p><h2>Гастрономический паспорт</h2><p>Для сохранения отметок и публикации отзывов включите JavaScript в браузере. Читать гид можно без регистрации.</p><p>${link('catalog','Открыть каталог','textlink')}</p></div>`;
      case 'install':{
        const apk=read('js/install.js').match(/downloads\/[A-Za-z0-9._-]+\.apk/)?.[0];
        return head(guide.title,'Гид на телефоне','Каталог заведений и описания доступны без интернета. Для фотографий, отзывов и синхронизации нужен интернет.')+
          `<div class="article prose"><h2>Android</h2><p>Скачайте и откройте файл приложения на Android или добавьте сайт на главный экран через меню Chrome.</p>${apk?'<noscript><p><a class="btn primary" href="'+apk+'" download>Скачать APK для Android</a></p></noscript>':''}<h2>iPhone и iPad</h2><p>Откройте гид в Safari. Нажмите «Поделиться», выберите «На экран „Домой“» и нажмите «Добавить».</p></div>`;
      }
      default:throw Error('Missing layout for '+meta.path);
    }
  }

  const template=stripGenerated(read('index.html'));
  const oldHead=/<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>|<title>[\s\S]*?<\/title>/;
  const oldBody=/<header><\/header>\s*<main class="wrap"><\/main>\s*<footer><\/footer>/;
  assert(oldHead.test(template)&&oldBody.test(template),'Missing page template in index.html');
  function pageHTML(meta){
    const items=Object.entries(seo.tags(meta)).map(([k,v])=>`<meta ${seo.attrFor(k)}="${k}" content="${escape(v)}">`);
    const headHtml=['<!--gt-seo-head-->','<base href="/">','<title>'+escape(meta.title)+'</title>',
      '<link rel="canonical" href="'+escape(meta.url)+'">',...items,
      ...(meta.path==='about'?Object.entries(seo.aboutLanguages).map(([lang,href])=>
        '<link rel="alternate" hreflang="'+lang+'" href="'+escape(href)+'">'):[]),
      '<script type="application/ld+json" id="gt-seo-json">'+safeJSON(meta.schema)+'</script>',
      ...(meta.snapshot?['<script type="application/json" id="gt-paper-snapshot">'+safeJSON(meta.snapshot)+'</script>']:[]),
      '<!--/gt-seo-head-->'].join('\n');
    const bodyHtml=['<!--gt-seo-body-->',mast,'<main class="wrap">'+crumbbar(meta)+contents(meta)+'</main>',foot,'<!--/gt-seo-body-->'].join('\n');
    return template.replace(oldHead,()=>headHtml).replace(oldBody,()=>bodyHtml);
  }
  const routeKeys=['','catalog','about','install','collections','paper',
    ...cities.flatMap(c=>['city/'+c.key,'routes/'+c.key]),
    ...categories.slice(1).map((_,i)=>'category/'+(i+1)),
    ...selections.map(s=>'collection/'+s.id),...routes.map(r=>'route/'+r.id),...places.map(p=>'place/'+p.id)];
  assert.equal(new Set(routeKeys).size,routeKeys.length,'Duplicate URL');
  for(const key of routeKeys)assert(/^(?:[a-z][a-z0-9-]*(?:\/[a-z0-9_-]+)?)?$/.test(key),'Invalid URL slug '+key);
  for(const p of places){
    assert(byCity.has(p.city)&&categories[p.cat]&&Number.isInteger(p.cat)&&p.cat>0,'Missing category or city for '+p.id);
    assert(fs.existsSync(path.join(root,'assets/venues',p.id+'.webp')),'Missing artwork for '+p.id);
  }
  for(const route of routes){
    assert(byCity.has(route.city),'Missing city for '+route.id);
    for(const id of route.days.flat())assert(byId.has(id),'Unknown stop '+id);
  }
  const pages=routeKeys.map(key=>seo.forPath(key));
  const titles=new Set(pages.map(page=>page.title)),descriptions=new Set(pages.map(page=>page.description));
  for(const entry of posts){
    // Two image-only posts can have the same title or caption on the same day.
    const stamp=entry.story.published.slice(0,19).replace('T',' ')+' UTC';
    const unique=(set,value)=>{
      if(!set.has(value))return value;
      const dated=value+' · '+stamp;
      return set.has(dated)?dated+' · '+entry.path.slice(6):dated;
    };
    entry.title=unique(titles,entry.title);titles.add(entry.title);
    entry.description=unique(descriptions,entry.description);descriptions.add(entry.description);
    const page=entry.schema['@graph'].find(node=>node['@type']==='WebPage');
    page.name=entry.title;page.description=entry.description;
    pages.push(entry);
  }
  assert.equal(new Set(pages.map(page=>page.url)).size,pages.length,'Duplicate canonical URL');
  const destination=path.resolve(output);
  function write(file,html){
    const target=path.join(destination,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,html,'utf8');
  }
  for(const meta of pages)write(meta.path?meta.path+'/index.html':'index.html',pageHTML(meta));
  const {aboutEnglish}=require('./english.cjs');
  write('en/about/index.html',aboutEnglish({guide,places,template,translations:en.cities}));
  pages.push({url:seo.aboutLanguages.en});
  const entries=pages.map(meta=>'  <url><loc>'+escape(meta.url)+'</loc>'+
    (meta.story?'<lastmod>'+meta.story.modified+'</lastmod>':'')+'</url>');
  write('sitemap.xml',['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',...entries,'</urlset>',''].join('\n'));
  write('robots.txt','User-agent: *\nAllow: /\nDisallow: /downloads/\n\nSitemap: '+seo.url('')+'sitemap.xml\n');
  const missing=`<title>Страница не найдена | Gastro Times</title>\n<base href="/">\n<meta name="robots" content="noindex,follow">`;
  // GitHub Pages serves this document with a 404 for a newly published article until the
  // next deploy. Load the normal app in place for this route only. Keep the incoming URL.
  const scripts=/<script\b[^>]*>[\s\S]*?<\/script>\s*/g;
  const appScripts=template.match(scripts).join('\n');
  const loadArticle=`<template id="paper-scripts">${appScripts}</template>
<script>
if (/^\\/paper\\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\\/?$/i.test(location.pathname)) {
  document.title='Газета Gastro Times';
  document.querySelector('main').innerHTML='<p role="status">Открываем публикацию…</p><p><a class="textlink" href="/paper/">Перейти в газету</a></p>';
  for (const original of document.querySelector('#paper-scripts').content.querySelectorAll('script')) {
    const element=document.createElement('script');
    element.async=false;
    if (original.hasAttribute('src')) element.src=original.getAttribute('src');
    else element.textContent=original.textContent;
    document.body.append(element);
  }
}
</script>`;
  write('404.html',template.replace(oldHead,()=>missing)
    .replace(scripts,'')
    .replace(oldBody,()=>mast+'<main class="wrap">'+head('Ошибка 404','Страница не найдена','Загляните в каталог или выберите город на главной странице.')+
      '<div class="row">'+link('','На главную','btn primary')+link('catalog','Все места','btn')+link('paper','Газета','btn')+'</div></main>'+foot)
    .replace('</body>',()=>loadArticle+'\n</body>'));
  console.log('SEO HTML',pages.length,'pages,',posts.length,'posts,',places.length,'venues,',routes.length,'routes,',cities.length,'cities, sitemap.xml, robots.txt and 404.html');
  return pages.length;
}
if(require.main===module){
  const args=process.argv.slice(2);
  if(args.length&&!(args.length===2&&args[0]==='--out'&&args[1]))throw Error('Usage: node tools/seo.cjs [--out path]');
  compile(args[1]||root);
}
module.exports={compile,stripGenerated};
