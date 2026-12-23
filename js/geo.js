"use strict";
const Geo = (() => {
  const radii = [500, 1000, 3000, 5000, 10000, 25000];
  const maxRadius = radii.at(-1), pageSize = 12;
  let request = 0, state = 'idle', results = [], nearest = null, accuracy = 0;
  let radius = 3000, limit = pageSize;
  const city = () => state === 'ready' && results.length ? results[0].place.city : '';
  const byDistance = (a,b) => a.metres - b.metres;
  function distance(m) {
    if (m < 10) return 'менее 10 м';
    if (m < 995) return Math.round(m / 10) * 10 + ' м';
    return (m / 1000).toLocaleString('ru-RU', {maximumFractionDigits:m < 10000 ? 1 : 0}) + ' км';
  }
  function reset(status) {
    request++;
    state = status;
    results = [];
    nearest = null;
    accuracy = 0;
    radius = 3000;
    limit = pageSize;
  }
  function start() {
    reset('loading');
    if (current === 'near') render();
    else navigate('near');
    const serial = request;
    function finish(status, coords) {
      // Only a live request on this page is allowed to update the view.
      if (serial !== request || state !== 'loading') return;
      if (current !== 'near') return reset('idle');
      state = status;
      if (coords) {
        const {latitude:lat, longitude:lng} = coords;
        if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat)<=90 && Math.abs(lng)<=180) {
          // Coordinates are used once. Only the computed distances stay in this tab.
          accuracy = Number.isFinite(coords.accuracy) ? Math.max(0,Math.round(coords.accuracy)) : 0;
          const all = places.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng))
            .map(place => ({place,metres:metresBetween({lat,lng}, place)})).sort(byDistance);
          nearest = all[0];
          results = all.filter(s => s.metres <= maxRadius);
          if (results.length) radius = radii.find(r => r >= 3000 && r >= nearest.metres);
        } else state = 'unavailable';
      }
      if (!dialog.open) render();
      else {
        // Keep any search or account dialog that opened while the browser was locating.
        activeCity = city();
        header();
        main.innerHTML = page();
        updateBadges();
      }
    }
    const fail = err => finish(({1:'denied',2:'unavailable',3:'timeout'})[err?.code] || 'unavailable');
    try {
      if (window.isSecureContext === false) return finish('insecure');
      if (!navigator.geolocation?.getCurrentPosition) return finish('unsupported');
      navigator.geolocation.getCurrentPosition(
        pos => pos?.coords ? finish('ready',pos.coords) : finish('unavailable'),
        fail, {enableHighAccuracy:true,maximumAge:0,timeout:12000}
      );
    } catch (err) {
      finish(err?.name === 'SecurityError' ? 'denied' : 'unavailable');
    }
  }

  const chooser = () => '<div class="city-jump" data-path="city" data-all="catalog">' +
    factor('chooseCity','Выбрать город',[['','Выбрать город'],...cities.map(c=>[c.key,c.name])]) + '</div>';
  const refreshButton = (text='Обновить') => btn('geo-start',icon('pin',19)+text,'btn');
  function placeholder() {
    const texts = {
      idle:['Где будем искать?', 'Разрешите разовый доступ к геопозиции или выберите город вручную.'],
      loading:['Определяем местоположение…', 'Если браузер запросит доступ к геопозиции, подтвердите его, чтобы увидеть места поблизости.'],
      denied:['Нет доступа к геопозиции', 'Разрешите доступ к местоположению в настройках браузера и устройства. Можно также выбрать город вручную.'],
      unavailable:['Не удалось определить местоположение', 'Проверьте, включена ли геолокация на устройстве, и попробуйте ещё раз.'],
      timeout:['Браузер не успел определить местоположение', 'Повторите поиск или выберите город вручную.'],
      unsupported:['Геолокация недоступна', 'Откройте гид в браузере с поддержкой геолокации или выберите город вручную.'],
      insecure:['Для геолокации нужен защищённый адрес', 'Откройте сайт через HTTPS или выберите город вручную.'],
      ready:['В радиусе 25 км пока нет мест из гида', nearest
        ? 'Ближайшее место в гиде — '+safe(nearest.place.name)+' ('+safe(cityOf(nearest.place.city).name)+'), около '+distance(nearest.metres)+' по прямой.'
        : 'Попробуйте выбрать город вручную.']
    };
    const [title,description] = texts[state];
    const action = state === 'loading' ? btn('geo-clear','Отменить','textlink')
      : state === 'idle' ? btn('geo-start',icon('pin',19)+'Определить геопозицию','btn primary')
      : state === 'ready' && nearest ? link('city/'+nearest.place.city,'Места '+safe(cityOf(nearest.place.city).in),'btn primary')
      : ['unsupported','insecure'].includes(state) ? '' : refreshButton('Попробовать снова');
    return '<section class="geo-empty">'+picture('cafe','geo-sketch','',false)+
      '<div><div role="status"><h2>'+title+'</h2><p>'+description+'</p></div>'+
      '<div class="row">'+action+chooser()+'</div></div></section>';
  }
  function caption() {
    const note = accuracy ? ' Точность устройства — около '+(accuracy<10?accuracy+' м':distance(accuracy))+'.' : '';
    return 'Расстояния указаны по прямой. Пеший путь может быть длиннее.'+note;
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
      '<div class="geo-address"><b>'+icon('pin',17)+distance(metres.get(p.id))+'</b><span>'+safe(p.address)+'</span></div>')+
      (more ? '<div class="center">'+btn('geo-more','Показать ещё · '+more,'btn')+'</div>' : '');
  }
  function page() {
    const show = state === 'ready' && results.length;
    let html = heading(show ? safe(cityOf(city()).name) : 'По геопозиции','Рядом со мной',
      show ? caption() : '',state === 'ready' ? refreshButton() : '');
    if (show) {
      html += '<div class="geo-controls"><div role="group" aria-label="Радиус поиска" class="geo-radii">'+radii.map(r=>
        '<button type="button" class="btn" aria-pressed="'+(radius===r)+'" data-action="geo-radius" data-value="'+r+'">'+distance(r)+'</button>'
      ).join('')+'</div>'+chooser()+'</div><div id="geo-results">'+list()+'</div>';
    } else html += placeholder();
    return html+'<div class="geo-privacy"><small>Координаты используются только на этом устройстве. Гид не сохраняет их в профиле.</small>'+
      (state === 'ready' ? btn('geo-clear','Очистить результаты','textlink') : '')+'</div>';
  }
  function action(name,value) {
    if (name === 'geo-start') return start();
    if (current !== 'near') return;
    if (name === 'geo-clear') { reset('idle'); render(); return; }
    const target = $('#geo-results');
    if (!target || !results.length) return;
    const previous = limit;
    if (name === 'geo-more') limit += pageSize;
    else if (name === 'geo-radius' && radii.includes(+value)) {
      radius = +value;
      limit = pageSize;
      for (const b of $$('.geo-radii button')) b.setAttribute('aria-pressed',String(+b.dataset.value===radius));
    } else return;
    target.innerHTML = list();
    updateBadges();
    if (name === 'geo-more') $$('.entry>a',target)[previous]?.focus({preventScroll:true});
    else $('.geo-radii [aria-pressed="true"]')?.focus({preventScroll:true});
  }
  return {start,page,action,city,clear:()=>reset('idle')};
})();
