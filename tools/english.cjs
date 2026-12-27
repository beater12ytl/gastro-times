'use strict';

// This page stands on its own. The Russian SPA must not replace its content.
const cityNames={
  dushanbe:'Dushanbe',
  astana:'Astana',bishkek:'Bishkek',baku:'Baku',tashkent:'Tashkent',tula:'Tula',yaroslavl:'Yaroslavl',
  saratov:'Saratov',tyumen:'Tyumen',samarkand:'Samarkand',bukhara:'Bukhara',shymkent:'Shymkent',karaganda:'Karaganda',
  tbilisi:'Tbilisi',batumi:'Batumi',vladivostok:'Vladivostok',kaliningrad:'Kaliningrad',
  almaty:'Almaty',chelyabinsk:'Chelyabinsk',ekaterinburg:'Yekaterinburg',kazan:'Kazan',
  krasnodar:'Krasnodar',krasnoyarsk:'Krasnoyarsk',minsk:'Minsk',moscow:'Moscow',
  nizhny:'Nizhny Novgorod',novosibirsk:'Novosibirsk',omsk:'Omsk',perm:'Perm',
  petersburg:'St Petersburg',rostov:'Rostov-on-Don',samara:'Samara',
  sochi:'Sochi & Krasnaya Polyana',ufa:'Ufa',volgograd:'Volgograd',
  voronezh:'Voronezh',yerevan:'Yerevan'
};
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function aboutEnglish({guide,places,template,translations}){
  for(const [id,c] of Object.entries(translations||{}))cityNames[id]=c.name;
  const origin='https://gastrotimes.ru/';
  const url=origin+'en/about/',ru=origin+'about/',image=origin+'assets/cafe.webp';
  const brand=guide.title;
  const cities=guide.cities.slice().sort((a,b)=>(cityNames[a.key]||a.name).localeCompare(cityNames[b.key]||b.name,'en'));
  const title=`About ${brand} | A dining guide to ${cities.length} cities`;
  const description=`Explore ${brand}, a free restaurant guide to ${cities.length} cities. Find places to eat, see what to order and plan a food walk in English or Russian.`;
  const alt='A watercolour illustration of a street café';
  const schema={'@context':'https://schema.org','@graph':[
    {'@type':'WebSite','@id':origin+'#site',name:brand,url:origin,inLanguage:['ru','en']},
    {'@type':'AboutPage','@id':url+'#page',name:title,url,description,inLanguage:'en',
      isPartOf:{'@id':origin+'#site'},image,breadcrumb:{'@id':url+'#breadcrumbs'}},
    {'@type':'BreadcrumbList','@id':url+'#breadcrumbs',itemListElement:[
      {'@type':'ListItem',position:1,name:brand,item:origin},
      {'@type':'ListItem',position:2,name:'About the guide',item:url}
    ]}
  ]};
  const meta={
    description,robots:'index,follow,max-image-preview:large',
    'og:title':title,'og:description':description,'og:type':'website','og:site_name':brand,
    'og:url':url,'og:locale':'en_GB','og:locale:alternate':'ru_RU','og:image':image,'og:image:alt':alt,
    'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,
    'twitter:image':image,'twitter:image:alt':alt
  };
  const tags=Object.entries(meta).map(([k,v])=>`<meta ${k.startsWith('og:')?'property':'name'}="${k}" content="${escape(v)}">`).join('\n');
  // Keep the original stylesheet URL so the asset versioner can fingerprint it.
  const shared=template.match(/<meta name="(?:yandex-verification|viewport|theme-color)"[^>]*>|<link rel="(?:icon|apple-touch-icon)"[^>]*>|<link rel="stylesheet" href="style\.css[^"]*"[^>]*>/g);
  const logo=`<a class="brand" href="/" hreflang="ru">
    <img class="monogram" src="assets/brand/gt.webp" width="300" height="288" alt="">
    <img class="logotype" src="assets/brand/gastro-times.webp" width="656" height="61" alt="${escape(brand)}"></a>`;
  const cityLinks=cities.map(({key,name})=>`<li><a href="/city/${escape(key)}/" hreflang="ru">${escape(cityNames[key]||name)}<small lang="ru">${escape(name)}</small></a></li>`).join('\n');
  const venue=(id,label)=>places.some(p=>p.id===id)?`<a href="/place/${id}/" hreflang="ru">${label}</a>`:label;
  const search=word=>`<a href="/catalog/?q=${encodeURIComponent(word)}" lang="ru" hreflang="ru">${word}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<!--gt-seo-head-->
<base href="/">
<title>${escape(title)}</title>
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${url}">
<link rel="alternate" hreflang="ru" href="${ru}">
<link rel="alternate" hreflang="x-default" href="${ru}">
${tags}
<script type="application/ld+json" id="gt-seo-json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>
<!--/gt-seo-head-->
${shared.join('\n')}
<style>
.mast .textlink{min-height:44px}
.hero h1{white-space:normal}
.hero p{max-width:44ch}
.hero small{display:block;margin-top:12px}
.scene img{height:auto}
.notes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7%;border-block:1px solid var(--line);padding:36px 0 42px}
.notes p{margin-top:14px;max-width:62ch}
.notes a{color:var(--red);text-decoration:underline;text-underline-offset:.18em}
.notes a:hover{color:var(--deep)}
.notes strong{font-weight:600}
#cities{margin-top:40px}
#cities ul{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 28px;list-style:none;padding:0;margin:0}
#cities li{border-top:1px solid var(--line)}
#cities a{display:block;height:100%;padding:14px 0;font:1.35rem/1.18 var(--serif)}
#cities a:hover{color:var(--red)}
#cities small{display:block;font:0.86rem/1.35 Arial,sans-serif;margin-top:5px}
@media(max-width:950px){
  .mast{height:auto;flex-wrap:wrap;gap:0;padding:16px 0 6px}
  .mast nav{display:flex;order:1;width:100%;justify-content:space-between;font-size:.95rem;gap:8px;margin-top:6px}
  .mast nav a{padding:10px 0}
  #cities ul{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media(max-width:760px){
  .hero p{margin-inline:auto}
  .notes{grid-template-columns:1fr;gap:28px;padding-block:28px}
  #cities ul{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:18px}
  #cities a{font-size:1.15rem}
  #cities .section-head{margin-bottom:20px}
  .foot a{min-height:44px}
}
@media(max-width:360px){.mast nav{font-size:.875rem}.hero h1{font-size:2.2rem}}
</style>
</head>
<body>
<!--gt-seo-body-->
<header><div class="wrap mast">${logo}
  <nav aria-label="Explore the guide in Russian">
    <a href="/collections/" hreflang="ru">Collections</a>
    <a href="/paper/" hreflang="ru">Journal</a>
    <a href="/install/" hreflang="ru">Get the app</a>
  </nav>
  <a class="textlink" lang="ru" hreflang="ru" href="/about/">Русский</a>
</div></header>
<main class="wrap" data-page="home">
  <section class="hero">
    <div class="copy">
      <div class="eyebrow">About the guide</div>
      <h1>Every city has<br><em>its own flavour<svg viewBox="0 0 315 18" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M3 13Q138 -3 310 7Q139 1 36 15" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/><path d="M9 10Q105 1 290 9" stroke="currentColor" opacity=".7"/></svg></em></h1>
      <p>${escape(brand)} is a free guide to ${places.length.toLocaleString('en-GB')} restaurants, cafés and bakeries in ${cities.length} cities across Europe, Asia and the Americas.</p>
      <div class="row"><a class="btn primary" href="/en/about/#cities">Choose a city</a>
        <a class="btn" href="/catalog/" hreflang="ru">All places</a></div>
      <small>Switch between English and Russian in the guide settings.</small>
    </div>
    <div class="scene"><img src="assets/cafe.webp" alt="${alt}" width="1536" height="1024"></div>
  </section>
  <div class="notes">
    <section>
      <h2>How we choose</h2>
      <p>Our editors look for dishes that tell you something about a city. In Minsk, try the potato pancakes with porcini sauce at ${venue('minsk-01','Litviny')}. In Yerevan, start with the beef kebab with tarragon sauce at ${venue('yerevan-01','Mov')}.</p>
      <p>Listings include an address and suggestions for choosing a dish. Prices are local estimates or relative price bands. Check the latest menu with the venue before you go.</p>
    </section>
    <section>
      <h2>How to search</h2>
      <p>Choose a city, then search by name, dish or cuisine. Try ${search('кофе')} (coffee) or ${search('завтрак')} (breakfast). You can also paste in a name from a sign or menu.</p>
      <p>Open <strong lang="ru">Фильтры</strong> (Filters) to narrow your search by budget or occasion. Select <strong lang="ru">На карте</strong> (Map) to see which places are close together.</p>
    </section>
  </div>
  <section id="cities" aria-labelledby="city-heading">
    <div class="section-head"><h2 id="city-heading">City guides</h2><i></i></div>
    <ul>${cityLinks}</ul>
  </section>
</main>
<footer><div class="wrap foot">${logo}
  <a href="/catalog/" hreflang="ru">All places</a>
  <a href="/collection/editors/" hreflang="ru">Editors’ picks</a>
  <a href="/paper/" hreflang="ru">Journal</a>
  <a href="/about/" hreflang="ru" lang="ru">О гиде</a>
</div></footer>
<!--/gt-seo-body-->
</body></html>\n`;
}

module.exports={aboutEnglish};
