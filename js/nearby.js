"use strict";
// Preview only. Opt in on a detail page with ?nearby=1.
function metresBetween(a,b){
  const rad=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}
function nextStops(place){
  const near=places.filter(p=>p.city===place.city&&p.id!==place.id&&p.address!==place.address&&normalize(p.name)!==normalize(place.name))
    .map(p=>({p,m:metresBetween(place,p)})).filter(s=>s.m>=25&&s.m<=1000).sort((a,b)=>a.m-b.m);
  const coffee=near.find(s=>s.p.cat===8);
  const first=(place.cat!==8&&coffee)||near.find(s=>s.p.cat!==place.cat)||near[0];
  const second=near.find(s=>s!==first&&s.p.cat!==first.p.cat&&s.p.address!==first.p.address&&s.p.cuisine!==first.p.cuisine);
  return [first,second].filter(Boolean);
}
function nearbySection(place){
  if(!G.nearby&&params.get('nearby')!=='1')return '';
  const stops=nextStops(place);
  if(!stops.length)return '';
  const preview=G.nearby?{}:{nearby:'1'};
  return gtL('<section class="next-stops" id="nearby"><div class="section-head"><h2>Куда дальше?</h2><i></i>',"<section class=\"next-stops\" id=\"nearby\"><div class=\"section-head\"><h2>Where next?</h2><i></i>")+
    link('map/'+place.city,icon('map',17)+gtL(' На карте'," On the map"),'textlink',{pin:place.id})+
    '</div><div class="near-list">'+stops.map(({p,m})=>{
      const distance=Math.round(m/10)*10;
      const map=cityOf(p.city).world?'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+place.lat+','+place.lng+'&destination='+p.lat+','+p.lng:'https://yandex.ru/maps/?rtt=pd&rtext='+place.lat+','+place.lng+'~'+p.lat+','+p.lng;
      const item=link('place/'+p.id,venuePicture(p)+'<div><div class="near-note">'+(p.cat===8?gtL('Кофе и десерты',"Coffee & desserts"):safe(p.cuisine))+' · '+distance+gtL(' м по прямой</div><h3>'," m in a straight line</div><h3>")+safe(p.name)+'</h3><p>'+safe(p.menuTip?p.cuisine:p.dish)+'</p><small>'+safe(p.address)+'</small></div>','near-card',preview);
      return '<article>'+item+ext(map,icon('route',17)+gtL(' Пеший маршрут'," Walking route"),'textlink')+'</article>';
    }).join('')+'</div></section>';
}
