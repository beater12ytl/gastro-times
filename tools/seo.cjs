'use strict';
// Build public, crawlable pages from the same catalog and template as the SPA.
// node tools/seo.cjs --out path/to/public  (assets, CSS and JS copied separately).
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const createGuideSeo=require('../js/seo.js');
const {source:gallerySource}=require('../js/gallery.js');
const {englishGuide}=require('./english.cjs');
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
function publishedPaper(){
  const news=loadPaper(),translations={},editions={};
  require('node:vm').runInNewContext(read('js/paper-en.js'),{window:translations});
  for(const post of news){
    const edition=translations.GTPaperEnglish?.[post.id];
    if(edition&&edition.changed===post.changed&&edition.captions?.length===post.media?.length){
      assert(edition.title&&Array.isArray(edition.paragraphs),'Incomplete translation '+post.id);
      editions[post.id]=edition;
    }
  }
  const client="'use strict';\nwindow.GTPaperEnglish="+safeJSON(editions)+";\n";
  return {news,editions,client};
}
function compile(output,transform=html=>html,paper=publishedPaper()){
  const guide=data('config'),places=data('data/places'),editorial=data('data/editorial'),photos=data('data/photos');
  assert(guide.cities.length>0,'Missing cities');
  assert(places.length>=2500,'Guide requires at least 2500 venues');
  // Publishing requires complete city records, with no arbitrary global ceiling.
  const major=new Set('moscow petersburg almaty minsk novosibirsk ekaterinburg kazan krasnoyarsk nizhny chelyabinsk ufa krasnodar samara rostov yerevan omsk voronezh perm volgograd dushanbe shymkent tbilisi baku tashkent astana bishkek'.split(' '));
  const en=JSON.parse(read('js/data/english.js').replace(/^window\.GTEnglish\s*=\s*/,'').replace(/;\s*$/,''));
  assert.equal(new Set(places.map(p=>p.id)).size,places.length,'Duplicate venue ID');
  assert.equal(new Set(guide.cities.map(c=>c.key)).size,guide.cities.length,'Duplicate city ID');
  const publishedIds=new Set(places.map(p=>p.id));
  for(const p of places)if(p.slug){
    assert(/^[a-z0-9-]{1,70}$/.test(p.slug)&&!publishedIds.has(p.slug),'Invalid or duplicate venue address '+p.slug);
    publishedIds.add(p.slug);
  }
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
  const destination=path.resolve(output);
  function write(file,text){
    const target=path.join(destination,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,file.endsWith('.html')?transform(text,file):text,'utf8');
  }
  const entries=[],urls=new Set(),titles=new Set(),descriptions=new Set();
  const api={news:paper.news,entries,urls,titles,descriptions,editions:paper.editions,cloudBase,write};
  render({guide,places,editorial,photos},false,api);
  render(englishGuide(guide,places,editorial,photos,en),true,api);
  const xml=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',...entries,'</urlset>',''].join('\n');
  assert(entries.length<=50000&&Buffer.byteLength(xml)<50*1024*1024,'Split sitemap into smaller files');
  write('sitemap.xml',xml);
  write('robots.txt','User-agent: *\nAllow: /\nDisallow: /downloads/\n\nSitemap: https://gastrotimes.ru/sitemap.xml\n');
  console.log('SEO HTML',urls.size,'pages (ru + en),',paper.news.length,'posts,',places.length,'venues,',editorial.routes.length,'routes,',guide.cities.length,'cities, sitemap.xml, robots.txt and 404.html');
  return urls.size;
}
function render({guide,places,editorial,photos},english,{news,entries,urls,titles,descriptions,editions,cloudBase,write}){
  const t=(ru,en)=>english?en:ru;
  const seo=createGuideSeo(guide,places,editorial,photos,cloudBase,english,editions);
  const {photoMarkup}=require('../js/paper.js').forLanguage(english);
  const posts=news.map(post=>{
    assert(typeof post.id==='string'&&seo.isPost('paper/'+post.id),'Invalid post identifier');
    const meta=seo.paperPost(post);
    if(english&&!meta)return null; // No alternate URL until its translation matches this revision.
    assert(meta&&meta.story,'Invalid publication date for '+post.id);
    assert(meta.story.media.length===(post.media?.length||0),'Invalid paper media for '+post.id);
    // Whitelist the public fields. Never put session-specific likes, permissions or tokens in HTML.
    const {id,title,body,media,created,changed}=post;
    meta.snapshot={id,title,body,created,changed,media:(media||[]).map(({key,type,caption})=>({key,type,caption}))};
    return meta;
  }).filter(Boolean);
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
  const brand=`<a class="brand" href="${pathFor('')}"><img src="assets/brand/gastro-times.webp" class="logotype" width="656" height="61" alt="Gastro Times"></a>`;
  const placesLabel=t('Все места','All places'),paperLabel=t('Газета','Journal'),groupsLabel=t('Подборки','Collections');
  const mast=`<header><div class="wrap mast">${brand}<nav>${link('catalog',placesLabel)}${link('collections',groupsLabel)}${link('paper',paperLabel,'gt-paper-tab')}</nav></div></header>`;
  const foot=`<footer><div class="wrap foot">${link('about',t('О гиде','About'))}${link('install',t('Приложение','Get the app'))}</div></footer>`;
  const crumbbar=({crumbs})=>crumbs.length<2?'':`<nav class="crumbs" aria-label="${t('Разделы гида','Breadcrumbs')}">${crumbs.slice(0,-1).map(([k,label])=>link(k,label)).join(' / ')}</nav>`;
  const section=title=>`<div class="section-head"><h2>${escape(title)}</h2><i></i></div>`;
  const groups=()=>`<div class="collections">${selections.map(s=>`<a href="${pathFor('collection/'+s.id)}">${picture(s.art,'')}<div><h3>${escape(s.title)}</h3><p>${escape(s.text)}</p></div></a>`).join('')}</div>`;
  const categoriesNav=()=>`<section class="section">${section(t('По категориям','Browse by category'))}<div class="row">${categories.slice(1).map((name,i)=>link('category/'+(i+1),name,'textlink')).join('')}</div></section>`;
  const venueLink=p=>link('place/'+p.id,p.name,'textlink');
  function rows(list){
    return '<ul class="guide-index">'+list.map(p=>`<li>${venueLink(p)} · ${escape(byCity.get(p.city).name)} · ${escape(price(p))}</li>`).join('')+'</ul>';
  }
  const osm=ext('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors','textlink');
  const trip=(r,full=false)=>{
    const {stops,orders,distance,minutes}=seo.walk(r);
    const intro=full?'':`<div class="eyebrow">${escape(r.kind)}</div><h2>${link('route/'+r.id,r.title)}</h2>`;
    const plan=stops.map((p,i)=>{
      const dest=p.id?venueLink(p):ext(`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=17/${p.lat}/${p.lng}`,p.name,'textlink');
      return `<li><strong>${dest}</strong>${p.address?' · '+escape(p.address):''}<p>${escape(orders[i])}</p></li>`;
    }).join('');
    return `<article class="itinerary">${intro}<p>${distance} · ${minutes} ${t('мин пешком без остановок','minutes of walking, excluding stops')}${r.stairs?t(' · Есть ступени',' · Includes steps'):''}</p><ol>${plan}</ol>${osm}</article>`;
  };
  const walkOffers=new Map();
  for(const route of routes)for(const id of route.days.flat()){
    if(!walkOffers.has(id))walkOffers.set(id,[]);
    walkOffers.get(id).push(link('route/'+route.id,route.title,'textlink'));
  }
  const photosOf=p=>(photos[p.id]||[]).map(photo=>`<figure><img src="${escape(photo.file)}" alt="${escape(photo.kind)} · ${escape(p.name)}" loading="lazy" decoding="async"><figcaption>${ext(photo.source,t('Источник снимка','Photo source'))}${photo.author?' · '+escape(photo.author):''}${photo.licenseUrl?' · '+ext(photo.licenseUrl,photo.license):''}</figcaption></figure>`).join('');
  function venue(p){
    const c=byCity.get(p.city);
    const heading=`<div class="opening"><div class="eyebrow">${escape(p.note)}</div><h1>${escape(p.name)}</h1><div class="info">${escape(p.cuisine)} · ${escape(price(p))}</div><p>${escape(c.name)}, ${escape(p.address)}</p>${link('category/'+p.cat,categories[p.cat],'textlink')}</div>`;
    const attrs=[[t('Зачем идти','Why go'),p.menuTip||p.dish===p.reason?'':p.reason],
      [p.menuTip?t('Как выбрать','How to choose'):t('Что попробовать','What to try'),p.dish],
      [t('Когда идти','When to go'),p.occasions.map(i=>occasions[i]).join(' · ')],[t('Особенности','Features'),p.features.join(' · ')]];
    const article=`<div class="article"><p class="lead">${escape(p.review)}</p><dl>${attrs.filter(([,v])=>v).map(([k,v])=>`<dt>${k}</dt><dd>${escape(v)}</dd>`).join('')}</dl>${p.uncertain?'<p class="aside">'+escape(p.uncertain)+'</p>':''}</div>`;
    const gallery=photosOf(p);
    const photo=gallery?'':ext(gallerySource(p),t('Фотографии места','Venue photos'),'btn');
    const map=ext(p.mapUrl,t('На карте','View map'),'btn');
    const walks=(walkOffers.get(p.id)||[]).join(' · ');
    const aside=`<aside>${ext(p.site,t('Страница заведения','Venue website'),'btn primary')}${map}${photo}${link('routes/'+c.key,t('Маршруты','Food walks'),'btn')}${walks}${p.sources.some(url=>url.includes('openstreetmap.org/'))?osm:''}</aside>`;
    return `<article class="detail">${heading}<figure>${picture('venues/'+p.id,t('Карандашный рисунок · ','Pencil sketch · ')+p.name,'venue-art',false)}</figure>${article}${aside}</article>`+
      (gallery?`<section class="section">${section(t('Фотографии','Photos'))}<div class="cards">${gallery}</div></section>`:'');
  }
  function home(){
    return `<section class="hero"><div class="copy"><div class="eyebrow">${t('Ресторанный гид','Restaurant guide')}</div><h1>${t('У каждого города<br><em>свой вкус</em>','Every city has<br><em>its own flavour</em>')}</h1><p>${count(places.length)} ${t('в','in')} ${seo.cityCount}. ${t('От завтрака до ужина.','From breakfast to dinner.')}</p><div class="row">${link('catalog',placesLabel,'btn primary')}${link('collections',groupsLabel,'btn')}</div></div><div class="scene">${picture('cafe',t('Летнее кафе с красным навесом','A pavement café with a red awning'),'',false)}</div></section>
<section class="cities" id="cities">${section(t('Выберите город','Choose a city'))}<div class="postcards">${cities.map(c=>`<a class="postcard" href="${pathFor('city/'+c.key)}"><div class="sketch">${picture(c.art,'')}</div><div class="caption"><h3>${escape(c.name)}</h3><span>${count(cityPlaces(c).length)}</span></div></a>`).join('')}</div></section>
<section class="section">${section(groupsLabel)}${groups()}</section>${categoriesNav()}`;
  }
  const paperByline=story=>`<div class="pp-byline"><strong>${escape(guide.title)}</strong><time datetime="${story.published}">${escape(story.date)}</time></div>`;
  const guideLinks=story=>story.links.length?'<div class="pp-guide-links">'+story.links.map(l=>link(l.path,l.label)).join('')+'</div>':'';
  function paperContents(meta){
    if(!meta.story){
      const entries=posts.map(entry=>`<article class="pp-story">${paperByline(entry.story)}
        <h2>${link(entry.path,entry.name)}</h2>${entry.name===entry.description?'':'<p class="pp-copy">'+escape(entry.description)+'</p>'}
        ${guideLinks(entry.story)}${link(entry.path,t('Читать публикацию','Read story'),'textlink')}</article>`).join('');
      return `<section class="pp">${head(guide.title,paperLabel,meta.description)}
        ${entries||'<noscript><p>'+t('Для загрузки свежих публикаций и комментариев включите JavaScript в браузере.','Enable JavaScript for new stories and comments.')+'</p></noscript>'}
        <p>${link('collections',groupsLabel,'textlink')}</p></section>`;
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
      ${paragraphs}${guideLinks(story)}${media}<p class="pp-copy">${link('paper',t('Другие публикации газеты','More from the Journal'),'textlink')}</p></article>`;
  }
  function contents(meta){
    const [kind,key]=meta.path.split('/');
    const c=byCity.get(key);
    switch(kind){
      case '':return home();
      case 'catalog':return head(guide.title,placesLabel,meta.description)+
        `<div class="article prose">${cities.map(city=>`<p>${link('city/'+city.key,city.name,'textlink')} · ${count(cityPlaces(city).length)} · ${link('routes/'+city.key,t('Маршруты','Food walks'),'textlink')}</p>`).join('')}</div>${categoriesNav()}`;
      case 'city':return `<section class="city-cover">${head(count(cityPlaces(c).length),c.name,c.text)}${picture(c.art,t('Городской набросок · ','City sketch · ')+c.name,'',false)}</section>`+
        `<nav class="citytools">${link('routes/'+c.key,t('Маршруты ','Food walks ')+c.in,'textlink')}${link('catalog',placesLabel,'textlink')}</nav>`+
        rows(cityPlaces(c))+categoriesNav();
      case 'category':return head(t('Категория','Category'),categories[key],guide.categoryIntro?.[key])+rows(places.filter(p=>p.cat===Number(key)));
      case 'place':return venue(byId.get(key));
      case 'collections':return head(guide.title,meta.name,meta.description)+groups();
      case 'paper':return paperContents(meta);
      case 'collection':return head(groupsLabel,meta.name,byCollection.get(key).text)+rows(seo.inCollection(key));
      case 'routes':return head(guide.title,meta.name,meta.description)+
        `<div class="itineraries">${cityRoutes(c).map(r=>trip(r)).join('')}</div>`;
      case 'route':{
        const r=byRoute.get(key);
        return head(r.kind+' · '+byCity.get(r.city).name,r.title)+`<div class="itineraries single">${trip(r,true)}</div>`;
      }
      case 'about':{
        const intro=t('Gastro Times («Гастротаймс») — гастрономический гид по ресторанам, кафе и пекарням. В гиде '+count(places.length)+' в '+seo.cityCount+'.',
          'Gastro Times is a restaurant guide to '+count(places.length)+' in '+seo.cityCount+'. Find cafés, bakeries and restaurants, and explore local landmarks on a food walk.');
        const blocks=[
          [t('Как собран гид','How we choose places'),t('Для карточек мы изучаем меню, сайты ресторанов, карты, гастрономические издания и отзывы. В галереях есть ссылки на источники снимков.',
            'We consult menus, venue websites, maps, food publications and reviews. The galleries link to the original photo sources.')],
          [t('Сколько стоит обед','Comparing prices'),t('Четыре уровня цен помогают сравнить заведения в городе. Для России дополнительно указываем ориентир в рублях на человека. Расчётные диапазоны отмечены отдельно. Уточните цены и часы работы перед поездкой.',
            'Four price levels help you compare venues in a city. For Russia we also give a cost per person in roubles, with estimates labelled separately. Check menus and opening hours before visiting.')],
          [t('Гастрономический паспорт','Food passport'),t('Включите JavaScript, чтобы отмечать посещения и писать отзывы. Читать гид можно без регистрации.',
            'Enable JavaScript to record visits and write reviews. You can read the guide without an account.')]];
        return head(guide.title,meta.name,intro)+`<div class="article prose">${blocks.map(([h,p])=>'<h2>'+h+'</h2><p>'+p+'</p>').join('')}${link('catalog',placesLabel,'textlink')}</div>`;
      }
      case 'install':{
        const apk=read('js/install.js').match(/downloads\/[A-Za-z0-9._-]+\.apk/)?.[0];
        return head(guide.title,meta.name,meta.description)+
          `<div class="article prose"><h2>Android</h2><p>${t('Скачайте и откройте файл приложения на Android или добавьте сайт на главный экран через меню Chrome.','Download and open the APK on Android or use the Chrome menu to add the site to your Home screen.')}</p>${apk?'<noscript><p><a class="btn primary" href="'+apk+'" download>'+t('Скачать APK для Android','Download Android APK')+'</a></p></noscript>':''}<h2>iPhone ${t('и','and')} iPad</h2><p>${t('Откройте гид в Safari. Нажмите «Поделиться», выберите «На экран „Домой“» и нажмите «Добавить».','Open the guide in Safari. Tap Share, choose Add to Home Screen, then tap Add.')}</p></div>`;
      }
      default:throw Error('Missing layout for '+meta.path);
    }
  }

  const template=stripGenerated(read('index.html')).replace('<html lang="ru">','<html lang="'+seo.lang+'">');
  const oldHead=/<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>|<title>[\s\S]*?<\/title>/;
  const oldBody=/<header><\/header>\s*<main class="wrap"><\/main>\s*<footer><\/footer>/;
  assert(oldHead.test(template)&&oldBody.test(template),'Missing page template in index.html');
  function pageHTML(meta){
    const items=Object.entries(seo.tags(meta)).map(([k,v])=>`<meta ${seo.attrFor(k)}="${k}" content="${escape(v)}">`);
    const headHtml=['<!--gt-seo-head-->','<base href="/">','<title>'+escape(meta.title)+'</title>',
      '<link rel="canonical" href="'+escape(meta.url)+'">',...items,
      ...(meta.alternates?Object.entries(meta.alternates).map(([lang,href])=>
        '<link rel="alternate" hreflang="'+lang+'" href="'+escape(href)+'">'):[]),
      '<script type="application/ld+json" id="gt-seo-json">'+safeJSON(meta.schema)+'</script>',
      ...(meta.snapshot?['<script type="application/json" id="gt-paper-snapshot">'+safeJSON(meta.snapshot)+'</script>']:[]),
      '<!--/gt-seo-head-->'].join('\n');
    const other=english?'ru':'en';
    const switcher=meta.alternates?`<a href="${pathFor(meta.path,other)}" hreflang="${other}" lang="${other}">${t('English','Русский')}</a>`:'';
    const bodyHtml=['<!--gt-seo-body-->',mast.replace('</nav>',switcher+'</nav>'),'<main class="wrap">'+crumbbar(meta)+contents(meta)+'</main>',foot,'<!--/gt-seo-body-->'].join('\n');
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
  function emitPage(meta){
    assert(meta&&meta.url,'Missing metadata');
    assert(!urls.has(meta.url),'Duplicate canonical URL '+meta.url);
    assert(!titles.has(meta.title),'Duplicate title '+meta.title);
    assert(!descriptions.has(meta.description),'Duplicate description '+meta.description);
    titles.add(meta.title);descriptions.add(meta.description);urls.add(meta.url);
    write(pathFor(meta.path).slice(1)+'index.html',pageHTML(meta));
    entries.push('  <url><loc>'+escape(meta.url)+'</loc>'+(meta.story?'<lastmod>'+meta.story.modified+'</lastmod>':'')+'</url>');
  }
  for(const key of routeKeys)emitPage(seo.forPath(key));
  for(const entry of posts){
    // Image-only posts can share titles or captions on the same day.
    const stamp=entry.story.published.slice(0,19).replace('T',' ')+' UTC';
    const unique=(set,value)=>{
      if(!set.has(value))return value;
      const dated=value+' · '+stamp;
      return set.has(dated)?dated+' · '+entry.path.slice(6):dated;
    };
    entry.title=unique(titles,entry.title);
    entry.description=unique(descriptions,entry.description);
    const page=entry.schema['@graph'].find(node=>node['@type']==='WebPage');
    page.name=entry.title;page.description=entry.description;
    emitPage(entry);
  }
  for(const p of places)if(p.slug){
    const target=pathFor('place/'+p.id);
    // Keep saved links from earlier releases valid. A script preserves filters and anchors.
    const redirect=`<!doctype html><html lang="${seo.lang}"><head><meta charset="utf-8"><title>${escape(p.name)}</title><link rel="canonical" href="${seo.url('place/'+p.id)}"><meta http-equiv="refresh" content="0;url=${target}"><script>location.replace("${target}"+location.search+location.hash)</script></head><body><a href="${target}">${escape(p.name)}</a></body></html>`;
    write((english?'en/':'')+'place/'+p.id+'/index.html',redirect);
  }
  if(english)return;
  const missing=`<title>Страница не найдена | Gastro Times</title>\n<base href="/">\n<meta name="robots" content="noindex,follow">`;
  // GitHub Pages serves this document with a 404 for a newly published article until the
  // next deploy. Load the normal app in place for this route only. Keep the incoming URL.
  const scripts=/<script\b[^>]*>[\s\S]*?<\/script>\s*/g;
  const appScripts=template.match(scripts).join('\n');
  const loadArticle=`<template id="paper-scripts">${appScripts}</template>
<script>
if (/^\\/en\\/paper\\/[a-f0-9-]{36}\\/?$/i.test(location.pathname)){
  const fallback=new URL('/en/',location.origin);
  fallback.search=location.search;
  fallback.searchParams.set('page',location.pathname.slice(4).replace(/\\/$/,''));
  location.replace(fallback.href);
}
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
}
if(require.main===module){
  const args=process.argv.slice(2);
  if(args.length&&!(args.length===2&&args[0]==='--out'&&args[1]))throw Error('Usage: node tools/seo.cjs [--out path]');
  compile(args[1]||root);
}
module.exports={compile,stripGenerated,publishedPaper};
