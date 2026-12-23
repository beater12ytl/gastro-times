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
  let state='idle', source='', scope='', notice='', accuracy=0, results=[], nearest=null;
  let radius=3000, limit=pageSize, pending=null, manual=null, candidate=null;
  const city=()=>scope;
  const byDistance=(a,b)=>a.metres-b.metres;
  function distance(m) {
    if (m < 10) return 'менее 10 м';
    if (m < 995) return Math.round(m / 10) * 10 + ' м';
    return (m / 1000).toLocaleString('ru-RU', {maximumFractionDigits:m < 10000 ? 1 : 0}) + ' км';
  }
  function stop(){
    if(!pending)return;
    const job=pending;
    pending=null;
    clearTimeout(job.timer);clearTimeout(job.grace);
    if(job.watch!=null)navigator.geolocation.clearWatch(job.watch);
  }
  function clear(){
    stop();state='idle';scope='';source='';notice='';manual=null;candidate=null;
    results=[];nearest=null;accuracy=0;limit=pageSize;radius=3000;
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
  // Use an actual street address near the middle of the guide's selection.
  // Never treat that address as the visitor's location.
  function landmark(key){
    const group=byCity(key);
    const median=k=>group.map(p=>p[k]).sort((a,b)=>a-b)[Math.floor(group.length/2)];
    const middle={lat:median('lat'),lng:median('lng')};
    return group.sort((a,b)=>metresBetween(middle,a)-metresBetween(middle,b))[0];
  }
  const ranked=(point,group)=>group.map(place=>({place,metres:metresBetween(point,place)})).sort(byDistance);
  function show(key,items,kind,note='',precision=0){
    stop();
    scope=key;source=kind;state='ready';notice=note;accuracy=precision;candidate=null;
    if(kind==='device')manual=null;
    nearest=items[0];results=items.filter(s=>s.metres<=maxRadius);
    radius=radii.find(r=>r>=3000&&r>=nearest.metres)||maxRadius;
    limit=pageSize;
  }
  function reference(key,point=null,note=''){
    manual=point||landmark(key);
    show(key,ranked(manual,byCity(key)),manual.address?'landmark':'pin',note);
  }
  function draw(){
    if(current!=='near')return;
    if(!dialog.open)return render();
    activeCity=city();header();main.innerHTML=page();updateBadges();
  }
  function select(key){
    if(current!=='near'||!cityKey(key))return;
    stop();remember(key);
    if(candidate?.key===key&&candidate.precision<=1000)show(key,candidate.items,'device','',candidate.precision);
    else if(scope!==key||state!=='ready')reference(key);
    draw();
  }
  function prepare(){
    if(current!=='near'){
      if(pending)clear();
      return;
    }
    const key=cityKey(params.get('city'))||preferred;
    if(key&&(scope!==key||state==='idle'))reference(key);
  }
  const errors={
    denied:'Браузер не разрешил доступ к геопозиции.',
    unavailable:'Не удалось определить местоположение.',
    timeout:'Браузер не успел определить местоположение.',
    unsupported:'Этот браузер не поддерживает геолокацию.',
    insecure:'Для геолокации откройте сайт через HTTPS.'
  };
  function locate(key){
    const previous=scope===key?manual:null;
    clear();scope=key;state='loading';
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
        if(key)reference(key,previous,errors[failure]||errors.unavailable);
        else state=failure||'unavailable';
        return draw();
      }
      const {items,precision}=fix, closest=items[0], guessed=closest.place.city;
      const far=closest.metres>maxRadius, imprecise=precision>1000;
      const different=key&&guessed!==key;
      if(key&&(different||imprecise||far)){
        const warning=far?'Браузер указал точку вне выбранного города.':
          different?'Браузер указал другой город ('+cityOf(guessed).name+'). Продолжаем поиск '+cityOf(key).in+'.':
          'Браузер определил местоположение слишком приблизительно.';
        reference(key,previous,warning);
      }else if(!key&&(imprecise||far||closest.metres>10000)){
        // A very rough position or a distant cluster is not a reliable city.
        state='check';
        if(!far)candidate={key:guessed,items:items.filter(i=>i.place.city===guessed),precision};
        notice=far?'В пределах 25 км от точки браузера нет мест из гида.':
          imprecise?'Сигнал слишком неточный. Выберите город и укажите точку на карте.':
          'Ближайшее место в гиде находится в '+distance(closest.metres)+' от точки, которую определил браузер. Это ваш город?';
      }else{
        const chosen=key||guessed;
        show(chosen,items.filter(i=>i.place.city===chosen),'device','',precision);
      }
      draw();
    }
    function sample(pos){
      if(pending!==job)return;
      const {latitude:lat,longitude:lng,accuracy:metres}=pos?.coords||{};
      if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return finish('unavailable');
      const precision=Number.isFinite(metres)&&metres>=0?Math.round(metres):Infinity;
      // Retain distances, never the device coordinates.
      if(!job.best||precision<job.best.precision)job.best={precision,items:ranked({lat,lng},located)};
      if(precision<=100||job.once)return finish();
      if(!job.grace)job.grace=setTimeout(()=>finish(),2200);
    }
    const fail=err=>finish(({1:'denied',2:'unavailable',3:'timeout'})[err?.code]||'unavailable');
    const opts={enableHighAccuracy:true,maximumAge:0,timeout:12000};
    try{
      if(window.isSecureContext===false)return finish('insecure');
      const geo=navigator.geolocation;
      if(!geo?.getCurrentPosition)return finish('unsupported');
      job.timer=setTimeout(()=>finish('timeout'),13000);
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
    if(key&&scope===key&&manual&&state==='ready'){
      if(current!=='near')navigate('near',{city:key});
      else{if(dialog.open)dialog.close();render()}
      return;
    }
    locate(key);
  }
  function choosePoint(){
    if(!scope||state!=='ready')return;
    const key=scope, group=byCity(key), picker={origin:manual||landmark(key)};
    const addresses=group.slice().sort((a,b)=>a.address.localeCompare(b.address,'ru',{numeric:true}));
    popup('<div class="eyebrow">'+safe(cityOf(key).name)+'</div><h2>Точка на карте</h2>'+
      '<p>Коснитесь карты или сдвиньте её под меткой. Отсюда посчитаем расстояния.</p>'+
      '<div id="geo-map"></div>'+
      factor('geoAddress','Или выберите знакомый адрес',[['','Адрес из гида'],...addresses.map(p=>[p.id,p.address+' · '+p.name])])+
      '<p role="status" id="geo-map-note"></p>'+btn('geo-apply',icon('locate',19)+'Искать отсюда','btn primary'),'geo-dialog');
    const dispose=window.makeMap($('#geo-map',dialog),group,null,null,picker);
    dialog.addEventListener('close',dispose,{once:true});
    const options=$('[name=geoAddress]',dialog);
    options.onchange=()=>{
      const p=group.find(item=>item.id===options.value);
      if(p)picker.center(p);
    };
    $('[data-action=geo-apply]',dialog).onclick=()=>{
      const point=picker.point();
      const closest=ranked(point,group)[0];
      if(closest.metres>maxRadius){
        $('#geo-map-note',dialog).textContent='В радиусе 25 км нет мест из гида. Переместите метку ближе к заведениям выбранного города.';
        return;
      }
      const known=group.find(p=>p.id===options.value&&metresBetween(p,point)<1);
      remember(key);reference(key,known||point);dialog.close();draw();
    };
  }
  const chooser=()=>'<div class="city-jump" data-geo-city>'+
    factor('chooseCity','Город',[['','Выбрать город'],...cities.map(c=>[c.key,c.name])],scope)+'</div>';
  const refreshButton=(text='Моя геопозиция')=>btn('geo-locate',icon('locate',19)+text,'btn');
  function placeholder(){
    const texts={
      idle:['Где будем искать?','Включите геопозицию или выберите город и задайте точку на карте.'],
      loading:['Уточняем местоположение…','Разрешите доступ к геопозиции. Можно сразу выбрать город вручную.'],
      check:['Проверьте город',notice]
    };
    const [title,description]=texts[state]||[errors[state],'Выберите город вручную или повторите поиск.'];
    const action=state==='loading'?btn('geo-clear','Отменить','textlink'):
      state==='idle'?refreshButton('Определить геопозицию'):
      ['unsupported','insecure'].includes(state)?'':refreshButton('Повторить');
    const confirm=candidate?btn('geo-confirm',(candidate.precision<=1000?'Искать по геопозиции · ':'Выбрать город · ')+safe(cityOf(candidate.key).name),'btn primary',candidate.key):
      state==='loading'&&scope?btn('geo-confirm','Выбрать точку вручную','btn primary',scope):'';
    return '<section class="geo-empty">'+picture('cafe','geo-sketch','',false)+
      '<div><div role="status"><h2>'+safe(title)+'</h2><p>'+safe(description)+'</p></div>'+
      '<div class="row">'+confirm+chooser()+action+'</div></div></section>';
  }
  function caption(){
    if(source==='device')return 'Расстояния по прямой от вас. Точность геопозиции — около '+Math.max(1,accuracy).toLocaleString('ru-RU')+' м.';
    if(source==='landmark')return 'Считаем от ориентира «'+safe(manual.address)+'». Для своего адреса выберите точку на карте.';
    return 'Расстояния по прямой от вашей метки на карте.';
  }
  function list() {
    const subset = results.filter(x => x.metres <= radius);
    const info = '<div class="geo-summary" role="status">'+count(subset.length)+' в радиусе '+distance(radius)+'</div>';
    if (!subset.length) {
      const next = radii.find(r => r >= nearest.metres);
      return info+'<div class="geo-beyond"><p>Ближайшее место из гида — '+safe(nearest.place.name)+', '+distance(nearest.metres)+' по прямой.</p>'+
        btn('geo-radius','Расширить до '+distance(next),'btn',next)+'</div>';
    }
    const chunk = subset.slice(0,limit);
    const metres = new Map(chunk.map(x => [x.place.id,x.metres]));
    const more = subset.length - chunk.length;
    return info+cards(chunk.map(x => x.place),p=>
      '<div class="geo-address"><b>'+icon('pin',17)+(source==='landmark'&&manual.id===p.id?'Ориентир':distance(metres.get(p.id)))+'</b><span>'+safe(p.address)+'</span></div>')+
      (more ? '<div class="center">'+btn('geo-more','Показать ещё · '+more,'btn')+'</div>' : '');
  }
  function page(){
    const showResults=state==='ready'&&results.length;
    let html=heading(scope?safe(cityOf(scope).name):'По геопозиции','Рядом со мной',
      showResults?caption():'',showResults?chooser():'');
    if(showResults){
      if(notice)html+='<p class="geo-notice" role="status">'+safe(notice)+'</p>';
      html+='<div class="geo-controls"><div role="group" aria-label="Радиус поиска" class="geo-radii">'+radii.map(r=>
        '<button type="button" class="btn" aria-pressed="'+(radius===r)+'" data-action="geo-radius" data-value="'+r+'">'+distance(r)+'</button>'
      ).join('')+'</div><div class="geo-methods">'+
        btn('geo-point',icon('pin',18)+(source==='pin'?'Сдвинуть метку':'Точка на карте'),'btn')+
        refreshButton(source==='device'?'Обновить':'Моя геопозиция')+
      '</div></div><div id="geo-results">'+list()+'</div>';
    }else html+=placeholder();
    return html+'<div class="geo-privacy"><small>Браузер запоминает выбранный город. Координаты в профиль не записываются.</small>'+
      (showResults?btn('geo-clear','Сбросить выбор','textlink'):'')+'</div>';
  }
  function action(name,value){
    if(name==='geo-start')return start();
    if(current!=='near')return;
    if(name==='geo-locate')return locate(cityKey(params.get('city'))||preferred);
    if(name==='geo-confirm'){
      const manualChoice=state==='loading';
      select(value);
      if(manualChoice)choosePoint();
      return;
    }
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
