"use strict";
const Geo = (() => {
  const radii = [500, 1000, 3000, 5000, 10000, 25000];
  const maxRadius = radii.at(-1), pageSize = 12;
  const preference='gt.near.city.v1';
  const located=places.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng));
  const byCity=key=>located.filter(p=>p.city===key);
  const cityKey=key=>cityOf(key)?.key||'';
  let preferred='';
  try{preferred=cityKey(localStorage.getItem(preference))}catch{}
  const maxAccuracy=100, maxAge=5*60*1000;
  let state='idle', source='', scope='', notice='', origin=null, results=[], nearest=null;
  let radius=3000, limit=pageSize, pending=null, expiry=0;
  const city=()=>scope;
  const byDistance=(a,b)=>a.metres-b.metres;
  function distance(m) {
    if (m < 10) return gtL('менее 10 м',"under 10 m");
    if (m < 995) return Math.round(m / 10) * 10 + gtL(' м'," m");
    return (m / 1000).toLocaleString(GTLocale, {maximumFractionDigits:m < 10000 ? 1 : 0}) + gtL(' км'," km");
  }
  function stop(){
    if(!pending)return;
    const job=pending;
    pending=null;
    clearTimeout(job.timer);clearTimeout(job.grace);
    if(job.watch!=null)navigator.geolocation.clearWatch(job.watch);
  }
  function clear(key='',message=''){
    stop();clearTimeout(expiry);
    state='idle';scope=key;source='';notice=message;origin=null;
    results=[];nearest=null;limit=pageSize;radius=3000;
  }
  function remember(key){
    preferred=cityKey(key);
    try{
      if(preferred)localStorage.setItem(preference,preferred);
      else localStorage.removeItem(preference);
    }catch{}
    if(current==='near'){
      history.replaceState(history.state,'',linkURL('near',{city:preferred}));
      params=new URLSearchParams(location.search);
    }
  }
  // A city limits the search. Only a fresh fix or a user's point can start it.
  const ranked=(point,group)=>group.map(place=>({place,metres:metresBetween(point,place)})).sort(byDistance);
  function show(key,point,kind){
    clear(key);
    origin=point;source=kind;state='ready';
    const items=ranked(point,byCity(key));
    nearest=items[0];results=items.filter(s=>s.metres<=maxRadius);
    radius=radii.find(r=>r>=3000&&r>=nearest.metres)||maxRadius;
    if(kind==='device')expireLater();
  }
  function draw(){
    if(current!=='near')return;
    if(!dialog.open)return render();
    activeCity=city();header();main.innerHTML=page();updateBadges();
  }
  function expireLater(){
    const snapshot=origin;
    expiry=setTimeout(()=>{
      if(snapshot!==origin)return;
      clear(scope,gtL('Данные о местоположении устарели. Запросите геопозицию ещё раз.',"Location data has expired. Request your location again."));
      draw();
    },Math.max(1,snapshot.time+maxAge-Date.now()));
  }
  function select(key){
    if(current!=='near'||!cityKey(key))return;
    remember(key);
    if(scope!==key||state!=='ready')clear(key);
    draw();
  }
  function prepare(){
    if(current!=='near'){
      if(pending)clear();
      return;
    }
    const key=cityKey(params.get('city'))||preferred;
    if(key&&scope!==key)clear(key);
    if(origin?.time&&Date.now()-origin.time>maxAge)clear(scope,gtL('Обновите геопозицию, чтобы увидеть места рядом.',"Refresh your location to see nearby places."));
  }
  const errors={
    denied:gtL('Браузер не разрешил доступ к геопозиции.',"Your browser denied location access."),
    unavailable:gtL('Не удалось определить местоположение.',"Could not determine your location."),
    timeout:gtL('Браузер не успел определить местоположение.',"The location request timed out."),
    unsupported:gtL('Этот браузер не поддерживает геолокацию.',"This browser does not support geolocation."),
    insecure:gtL('Для геолокации откройте сайт через HTTPS.',"To use geolocation, open the site over HTTPS.")
  };
  function locate(key){
    clear(key);state='loading';
    const job={};
    pending=job;
    if(current==='near'){if(dialog.open)dialog.close();render()}
    else navigate('near',key?{city:key}:{});
    function finish(failure){
      if(pending!==job)return;
      stop();
      if(current!=='near')return clear();
      const fix=job.best;
      if(!fix){
        clear(key,errors[failure]||errors.unavailable);
      }else if(fix.outside){
        const note=fix.distance>maxRadius?gtL('В радиусе 25 км от точки браузера нет мест из гида.',"No places in the guide within 25 km of your reported location."):
          gtL('Браузер указал другой город (',"Your browser reported a different city (")+cityOf(fix.city).name+').';
        clear(key,note);
      }else if(fix.accuracy>maxAccuracy||fix.distance>10000){
        // An approximate fix may guide the map, never the list of distances.
        const rough=fix.accuracy>maxAccuracy;
        const note=rough?(Number.isFinite(fix.accuracy)?
          gtL('Погрешность по данным браузера — около ',"Estimated location accuracy is about ")+distance(fix.accuracy)+'.':gtL('Браузер не сообщил точность геопозиции.',"Your browser did not report location accuracy.")):
          gtL('Браузер определил точку далеко от заведений. Проверьте город и положение метки.',"The reported location is far from the places listed. Check the city and the pin.");
        clear(key||fix.city,note);
        if(fix.accuracy<=1000){origin=fix;source='estimate';expireLater()}
      }else{
        show(key||fix.city,fix,'device');
      }
      draw();
    }
    function sample(pos){
      if(pending!==job)return;
      const {latitude:lat,longitude:lng,accuracy:metres}=pos?.coords||{};
      const now=Date.now(), time=Number.isFinite(pos?.timestamp)?pos.timestamp:now;
      if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||
         time<now-30000||time>now+5000){
        if(job.once)return finish('unavailable');
        return;
      }
      const accuracy=Number.isFinite(metres)&&metres>0?Math.ceil(metres):Infinity;
      const closest=ranked({lat,lng},located)[0];
      const city=closest.place.city;
      const outside=closest.metres>maxRadius||!!(key&&city!==key);
      const old=job.best;
      if(!old||(old.outside&&!outside)||(old.outside===outside&&accuracy<=old.accuracy)){
        job.best={lat,lng,accuracy,time,city,outside,distance:closest.metres};
      }
      if(job.once||(!outside&&accuracy<=35))return finish();
      // Give a coarse first reading time to improve. Stop the watch on every exit.
      if(!outside&&accuracy<=maxAccuracy){
        if(!job.refining){
          job.refining=true;clearTimeout(job.grace);
          job.grace=setTimeout(()=>finish(),1400);
        }
      }else if(!job.grace)job.grace=setTimeout(()=>finish(),outside?3500:6000);
    }
    const fail=err=>finish(({1:'denied',2:'unavailable',3:'timeout'})[err?.code]||'unavailable');
    const opts={enableHighAccuracy:true,maximumAge:0,timeout:14000};
    try{
      if(window.isSecureContext===false)return finish('insecure');
      const geo=navigator.geolocation;
      if(!geo?.getCurrentPosition)return finish('unsupported');
      job.timer=setTimeout(()=>finish('timeout'),15000);
      if(geo.watchPosition&&geo.clearWatch){
        job.watch=geo.watchPosition(sample,fail,opts);
        if(pending!==job)geo.clearWatch(job.watch);
      }else{
        job.once=true;geo.getCurrentPosition(sample,fail,opts);
      }
    }catch(err){finish(err?.name==='SecurityError'?'denied':'unavailable')}
  }
  function start(){
    const context=/^(city\/|map\/|catalog$|category\/)/.test(current)?cityKey(activeCity):'';
    const key=context||(current==='near'?cityKey(params.get('city')):'')||preferred;
    if(context)remember(context);
    locate(key);
  }
  function choosePoint(){
    if(!scope)return;
    const key=scope,group=byCity(key);
    if(pending){clear(key);draw()}
    const initial=origin;
    const fromDevice=source==='device'||source==='estimate';
    const addresses=group.slice().sort((a,b)=>a.address.localeCompare(b.address,'ru',{numeric:true}));
    const title=fromDevice?gtL('Проверьте геопозицию',"Check your location"):gtL('Где начать поиск?',"Where should the search start?");
    const tip=fromDevice?gtL('Синяя точка — позиция по данным браузера. Если она неверна, коснитесь нужного места или сдвиньте карту.',"The blue dot shows your reported location. If it’s off, tap a point or move the map."):
      gtL('Коснитесь нужного места или сдвиньте карту. Красная метка покажет точку отсчёта.',"Tap a point or move the map. The red pin marks your starting point.");
    popup('<div class="eyebrow">'+safe(cityOf(key).name)+'</div><h2>'+title+'</h2>'+
      '<p>'+tip+'</p><div id="geo-map"></div>'+
      factor('geoAddress',gtL('Или выберите знакомый адрес',"Or choose a familiar address"),[['',gtL('Адрес из гида',"Address from the guide")],...addresses.map(p=>[p.id,p.address+' · '+p.name])])+
      '<p role="status" id="geo-map-note"></p>'+btn('geo-apply',icon('locate',19)+gtL('Искать отсюда',"Search from here"),'btn primary'),'geo-dialog');
    const options=$('[name=geoAddress]',dialog);
    const apply=$('[data-action=geo-apply]',dialog);
    const message=$('#geo-map-note',dialog);
    apply.disabled=!initial;
    const picker={
      origin:initial,device:fromDevice,
      changed(hasPoint){
        options.value='';
        message.textContent='';
        apply.disabled=!hasPoint;
      }
    };
    const dispose=window.makeMap($('#geo-map',dialog),group,null,null,picker);
    dialog.addEventListener('close',dispose,{once:true});
    options.onchange=()=>{
      const p=group.find(item=>item.id===options.value);
      if(p){picker.center(p);message.textContent='';apply.disabled=false}
      else apply.disabled=true;
    };
    apply.onclick=()=>{
      if(apply.disabled||current!=='near'||key!==scope)return;
      const point=picker.point();
      if(ranked(point,group)[0].metres>maxRadius){
        message.textContent=gtL('В радиусе 25 км нет мест из гида. Проверьте город и переместите метку.',"No places in the guide within 25 km. Check the city and move the pin.");
        return;
      }
      const known=group.find(p=>p.id===options.value&&metresBetween(p,point)<1);
      remember(key);
      if(known)show(key,known,'address');
      else if(initial&&metresBetween(initial,point)<1&&initial===origin&&source!=='estimate')show(key,initial,source);
      else show(key,point,'pin');
      dialog.close();draw();
    };
  }
  const chooser=()=>'<div class="city-jump" data-geo-city>'+
    factor('chooseCity',gtL('Город',"City"),[['',gtL('Выбрать город',"Choose a city")],...cities.map(c=>[c.key,c.name])],scope)+'</div>';
  const refreshButton=(text=gtL('Моя геопозиция',"My location"),cls='btn')=>btn('geo-locate',icon('locate',19)+text,cls);
  function placeholder(){
    const loading=state==='loading';
    const title=loading?gtL('Уточняем местоположение…',"Finding your location…"):notice?gtL('Проверьте точку отсчёта',"Check your starting point"):gtL('Откуда считать расстояния?',"Where should we measure distances from?");
    const description=loading?gtL('Разрешите браузеру определить вашу геопозицию. Если это займёт время, можно указать точку вручную.',"Allow location access. If it’s taking too long, set a point manually."):
      notice?safe(notice)+gtL(' Чтобы увидеть расстояния, '," To see distances, ")+(scope?gtL('уточните точку на карте или повторите поиск.',"adjust the pin on the map or search again."):gtL('выберите город и точку на карте или повторите поиск.',"choose a city and a point on the map or search again.")):
      scope?gtL('Город выбран. Для поиска рядом нужна ваша геопозиция или точка на карте.',"City selected. To search nearby, share your location or place a pin on the map."):
      gtL('Разрешите доступ к геопозиции или выберите город и укажите точку на карте.',"Allow location access or select a city and set a point on the map.");
    const manual=scope?btn('geo-point',icon('pin',18)+(origin?gtL('Проверить на карте',"Check on map"):gtL('Указать на карте',"Set on map")),'btn'):'';
    const action=loading?btn('geo-cancel',gtL('Отменить',"Cancel"),'textlink'):refreshButton(notice?gtL('Повторить поиск',"Search again"):gtL('Моя геопозиция',"My location"),'btn primary');
    return '<section class="geo-empty">'+picture('cafe','geo-sketch','',false)+
      '<div><div role="status"><h2>'+title+'</h2><p>'+description+'</p></div>'+
      '<div class="row">'+action+manual+'</div></div></section>';
  }
  function caption(){
    if(source==='device')return gtL('Геопозиция устройства · точность около ',"Device location · accurate to about ")+origin.accuracy.toLocaleString(GTLocale)+gtL('&nbsp;м.',"&nbsp;m.");
    if(source==='address')return gtL('От выбранного адреса «',"From the selected address “")+safe(origin.address) +gtL('».','”.');
    return gtL('От вашей метки на карте.',"From your map pin.");
  }
  function list() {
    const subset = results.filter(x => x.metres <= radius);
    const info = '<div class="geo-summary" role="status">'+count(subset.length)+gtL(' в радиусе '," within ")+distance(radius)+gtL('. Пеший путь может быть длиннее.</div>',". The walk may be longer.</div>");
    if (!subset.length) {
      const next = radii.find(r => r >= nearest.metres);
      return info+gtL('<div class="geo-beyond"><p>Ближайшее место из гида — ',"<div class=\"geo-beyond\"><p>Nearest place in the guide is ")+safe(nearest.place.name)+', '+distance(nearest.metres)+gtL(' по прямой.</p>'," away in a straight line.</p>")+
        btn('geo-radius',gtL('Расширить до ',"Expand to ")+distance(next),'btn',next)+'</div>';
    }
    const chunk = subset.slice(0,limit);
    const metres = new Map(chunk.map(x => [x.place.id,x.metres]));
    const more = subset.length - chunk.length;
    return info+cards(chunk.map(x => x.place),p=>
      '<div class="geo-address"><b>'+icon('pin',17)+(source==='address'&&origin.id===p.id?gtL('Точка отсчёта',"Starting point"):distance(metres.get(p.id))+gtL(' по прямой'," in a straight line"))+'</b><span>'+safe(p.address)+'</span></div>')+
      (more ? '<div class="center">'+btn('geo-more',gtL('Показать ещё · ',"Show more · ")+more,'btn')+'</div>' : '');
  }
  function page(){
    const showResults=state==='ready'&&results.length;
    let html=heading(scope?safe(cityOf(scope).name):gtL('По геопозиции',"By location"),gtL('Рядом со мной',"Near me"),
      showResults?caption():'',chooser());
    if(showResults){
      html+=gtL('<div class="geo-controls"><div role="group" aria-label="Радиус поиска" class="geo-radii">',"<div class=\"geo-controls\"><div role=\"group\" aria-label=\"Search radius\" class=\"geo-radii\">")+radii.map(r=>
        '<button type="button" class="btn" aria-pressed="'+(radius===r)+'" data-action="geo-radius" data-value="'+r+'">'+distance(r)+'</button>'
      ).join('')+'</div><div class="geo-methods">'+
        btn('geo-point',icon('pin',18)+(source==='device'?gtL('Проверить точку',"Check location"):gtL('Изменить точку',"Change location")),'btn')+
        refreshButton(source==='device'?gtL('Обновить',"Refresh"):gtL('Моя геопозиция',"My location"))+
      '</div></div><div id="geo-results">'+list()+'</div>';
    }else html+=placeholder();
    return html+gtL('<div class="geo-privacy"><small>Браузер запоминает выбранный город. Координаты в профиль не записываются.</small>',"<div class=\"geo-privacy\"><small>Your browser remembers the city. Coordinates are never saved to your profile.</small>")+
      (scope||showResults?btn('geo-clear',gtL('Сбросить выбор',"Reset selection"),'textlink'):'')+'</div>';
  }
  function action(name,value){
    if(name==='geo-start')return start();
    if(current!=='near')return;
    if(name==='geo-locate'){
      const key=cityKey(params.get('city'))||preferred;
      if(key)remember(key);
      return locate(key);
    }
    if(name==='geo-cancel'){clear(scope);render();return}
    if(name==='geo-point')return choosePoint();
    if(name==='geo-clear'){clear();remember('');render();return}
    const target=$('#geo-results');
    if(!target||!results.length)return;
    const previous=limit;
    if(name==='geo-more')limit+=pageSize;
    else if(name==='geo-radius'&&radii.includes(+value)){
      radius=+value;limit=pageSize;
      for(const b of $$('.geo-radii button'))b.setAttribute('aria-pressed',String(+b.dataset.value===radius));
    }else return;
    target.innerHTML=list();
    updateBadges();
    if(name==='geo-more')$$('.entry>a',target)[previous]?.focus({preventScroll:true});
    else $('.geo-radii [aria-pressed="true"]')?.focus({preventScroll:true});
  }
  return {start,page,action,city,clear,select,prepare};
})();
