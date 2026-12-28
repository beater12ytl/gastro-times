// Geographic coordinates are stored as fractions of a Web Mercator world.
(() => {
  'use strict';
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const world = z => 256 * 2 ** z;
  const minZ = 3, maxZ = 19;
  const latY = lat => (1 - Math.asinh(Math.tan(clamp(lat, -85.051, 85.051) * Math.PI / 180)) / Math.PI) / 2;
  const yLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
  const rub = new Intl.NumberFormat(GTLocale);
  const cost = p => p.walkNote || bill(p);
  const node = (tag, cls, value) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (value != null) el.textContent = value;
    return el;
  };
  // Merge colliding symbols at the current zoom. The underlying coordinates
  // never move, even for different venues sharing the same building.
  function groupPoints(points, size) {
    const groups = [];
    for (const p of points) {
      let g = {x:p.x, y:p.y, items:[p]};
      for (;;) {
        const i = groups.findIndex(q => Math.abs(q.x-g.x)*size < 43 && Math.abs(q.y-g.y)*size < 43);
        if (i < 0) break;
        const q = groups.splice(i,1)[0], n = g.items.length, m = q.items.length;
        g = { x:(g.x*n+q.x*m)/(n+m), y:(g.y*n+q.y*m)/(n+m), items:q.items.concat(g.items) };
      }
      groups.push(g);
    }
    return groups;
  }
  window.makeMap = function makeMap(container, places, selectedId, onOpen, picker=null, track=null) {
    const root = node('div','pvmap');
    container.replaceChildren(root);
    const points = places.filter(p => p.lat!=null && p.lng!=null && Number.isFinite(+p.lat) && Number.isFinite(+p.lng))
      .map((p,i) => ({p,i,x:(180+Number(p.lng))/360,y:latY(Number(p.lat))}));
    if (!points.length) {
      root.append(node('p','pvmap-empty',gtL('Нет мест с координатами для выбранных фильтров.',"No places with coordinates match your filters.")));
      return () => root.remove();
    }
    const controller = new AbortController();
    const listen = (el, type, fn, options={}) => el.addEventListener(type,fn,{...options,signal:controller.signal});
    const button = (label, cls, value, fn) => {
      const el = node('button','pvmap-btn '+cls,value);
      el.type='button';
      el.title=label;
      el.setAttribute('aria-label',label);
      el.addEventListener('click',fn);
      return el;
    };
    const stage = node('div','pvmap-stage'), tiles = node('div','pvmap-tiles');
    const markers = node('div','pvmap-pins'), controls = node('div','pvmap-tools');
    const scale = node('div','pvmap-scale'), attribution = node('a','pvmap-attrib','© OpenStreetMap contributors');
    const panel = node('section','pvmap-panel'), status = node('div','pvmap-status');
    const hint = node('span','pvmap-hint'), coords = node('span','pvmap-coords');
    stage.tabIndex = 0;
    stage.setAttribute('role','region');
    stage.setAttribute('aria-label',(picker?gtL('Укажите точку поиска.',"Set a starting point."):gtL('Карта заведений.',"Map of places."))+gtL(' Стрелки перемещают карту, плюс и минус меняют масштаб.'," Use arrow keys to move and plus or minus to zoom."));
    tiles.setAttribute('aria-hidden','true');
    attribution.href='https://www.openstreetmap.org/copyright';
    attribution.target='_blank';
    attribution.rel='noopener';
    panel.hidden = true;
    panel.setAttribute('aria-live','polite');
    const plus = button(gtL('Приблизить',"Zoom in"),'pvmap-zoom','+',()=>zoomAt(z+1));
    const minus = button(gtL('Отдалить',"Zoom out"),'pvmap-zoom','−',()=>zoomAt(z-1));
    const fitBtn = button(picker?gtL('К обзору города',"City overview"):gtL('Показать все места',"Show all places"),'pvmap-fit',null,()=>fit(points));
    fitBtn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/><circle cx="12" cy="12" r="2.6"/></svg>';
    controls.append(plus,minus,fitBtn);
    stage.append(tiles,markers);
    // Route traces use the same projection, scale and clipping as the place pins.
    const trace=track?.map(([lat,lng])=>({x:(lng+180)/360,y:latY(lat)}));
    let strokes;
    if(trace?.length){
      root.classList.add('pvmap-walk');
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
      svg.classList.add('walk-line');
      svg.setAttribute('aria-hidden','true');
      strokes=[0,1].map(()=>{const path=document.createElementNS(ns,'path');svg.append(path);return path});
      stage.insertBefore(svg,markers);
    }
    const target=picker?node('span','geo-crosshair'):null;
    const fix=picker?.device?node('span','geo-fix'):null;
    if(target){
      target.setAttribute('aria-hidden','true');
      target.hidden=!picker.origin||!!fix;
      if(fix){fix.setAttribute('aria-hidden','true');stage.append(fix)}
      stage.append(target);
    }
    status.append(hint,coords);
    root.append(stage,controls,status,scale,panel,attribution);

    let w=0,h=0,cx=.5,cy=.5,z=13,frame=0,dead=false,visible=false,initial=true,fitted=true;
    let active=null, keyboardOrigin=null, grouping='', groups=[];
    const tileURL = window.GUIDE?.tiles;
    const web = /^https?:$/.test(location.protocol) && !!tileURL;
    let failed = false;
    const images = new Map(), symbols = new Map(), fingers = new Map();
    const schedule = () => { if (!frame && !dead) frame=requestAnimationFrame(draw); };
    function selected(on=true){
      if(!picker)return;
      target.hidden=!on;
      picker.changed(on);
    }
    if(picker){
      picker.point=()=>({lat:yLat(cy),lng:cx*360-180});
      picker.center=point=>{
        fitted=false;z=15;
        cx=(point.lng+180)/360;cy=latY(point.lat);
        target.hidden=false;
        schedule();
      };
      if(picker.origin){
        picker.center(picker.origin);
        if(fix){
          target.hidden=true;
          if(picker.origin.accuracy>200)z=13;
        }
      }
    }
    const updateStatus = () => {
      const offline = !web || !navigator.onLine || failed;
      status.hidden = !offline;
      attribution.hidden = offline && !trace;
      hint.textContent = trace?gtL('Карта недоступна. Показан путь.','Map unavailable. Showing the walking path.'):picker?gtL('Нет карты. Выберите адрес ниже.',"Map unavailable. Choose an address below."):gtL('Карта недоступна. Показаны места.',"Map unavailable. Showing pins only.");
      return offline;
    };
    function removeImage(img) {
      img.onerror=null;
      img.remove();
    }
    function drawTiles(ox,oy,s) {
      const offline = updateStatus(), desired = new Set();
      if (!offline && visible && document.visibilityState !== 'hidden') {
        const rect=stage.getBoundingClientRect();
        const l=Math.max(0,-rect.left), t=Math.max(0,-rect.top);
        const r=Math.min(w,innerWidth-rect.left), b=Math.min(h,innerHeight-rect.top);
        const fromX=Math.max(0,Math.floor((ox+l)/256)), toX=Math.min(s/256,Math.ceil((ox+r)/256));
        const fromY=Math.max(0,Math.floor((oy+t)/256)), toY=Math.min(s/256,Math.ceil((oy+b)/256));
        if (l<r && t<b) for(let x=fromX;x<toX;x++) for(let y=fromY;y<toY;y++) {
          const key=z+'/'+x+'/'+y;
          desired.add(key);
          let img = images.get(key);
          if(!img) {
            img = new Image(256,256);
            img.alt=''; img.draggable=false; img.decoding='async';
            img.referrerPolicy='strict-origin-when-cross-origin';
            img.onerror=()=>{ if (!dead && images.has(key)) {failed=true;schedule();} };
            images.set(key,img);
            tiles.append(img);
            img.src=tileURL.replace('{z}',z).replace('{x}',x).replace('{y}',y);
          }
          img.style.transform='translate('+(x*256-ox)+'px,'+(y*256-oy)+'px)';
        }
      }
      for(const [key,img] of images) if (!desired.has(key)) { removeImage(img); images.delete(key); }
    }
    function draw() {
      frame=0;
      if (dead || !w || !h) return;
      const s=world(z);
      cx=clamp(cx,w/(2*s),1-w/(2*s));
      cy=clamp(cy,h/(2*s),1-h/(2*s));
      const ox=Math.round(cx*s-w/2), oy=Math.round(cy*s-h/2);
      stage.style.backgroundPosition=(-ox%100)+'px '+(-oy%100)+'px';
      drawTiles(ox,oy,s);
      if(strokes){
        const d='M'+trace.map(q=>(q.x*s-ox).toFixed(1)+' '+(q.y*s-oy).toFixed(1)).join('L');
        for(const path of strokes)path.setAttribute('d',d);
      }
      const hash=z+':'+(active?.i??'');
      if(grouping!==hash) {
        grouping=hash;
        groups=picker?[]:groupPoints(active?points.filter(q=>q!==active):points,s);
        if(active) groups.push({x:active.x,y:active.y,items:[active]});
      }
      const keys = new Set();
      for (const g of groups) {
        const x=Math.round(g.x*s)-ox, y=Math.round(g.y*s)-oy;
        if (x<0 || y<0 || x>w || y>h) continue;
        const key=g.items.map(q=>q.i).join('.');
        keys.add(key);
        let el=symbols.get(key);
        if(!el){
          const n=g.items.length, label=n===1?g.items[0].p.name:gtL('Показать места рядом (',"Show nearby places (")+n+')';
          el=button(label,n===1?'pvmap-pin':'pvmap-group',n===1?'':String(n),e=>{
            keyboardOrigin=e.detail===0?el:null;
            n===1?showPlace(g.items[0]):showList(g);
          });
          el.dataset.count=String(n);
          if(trace&&n===1){
            el.textContent=String(g.items[0].i+1);
            el.setAttribute('aria-label',el.textContent+' · '+label);
          }
          symbols.set(key,el);
          markers.append(el);
        }
        el.classList.toggle('pvmap-current',g.items[0]===active);
        el.style.left=x+'px'; el.style.top=y+'px';
      }
      for (const [k,v] of symbols) if (!keys.has(k)) {v.remove();symbols.delete(k);}
      plus.disabled=z>=maxZ; minus.disabled=z<=minZ;
      const lat=yLat(cy), mpp=40075016.686*Math.cos(lat*Math.PI/180)/s;
      if(fix){
        const point=picker.origin;
        fix.style.left=Math.round((point.lng+180)/360*s-ox)+'px';
        fix.style.top=Math.round(latY(point.lat)*s-oy)+'px';
        fix.style.setProperty('--diameter',Math.max(20,Math.min(3000,2*point.accuracy/mpp))+'px');
      }
      const target=mpp*Math.min(95,w*.22), power=10**Math.floor(Math.log10(target));
      const distance=power*[5,2,1].find(n=>n*power<=target);
      scale.style.width=Math.round(distance/mpp)+'px';
      scale.textContent=distance>=1000?distance/1000+gtL(' км'," km"):distance+gtL(' м'," m");
      coords.textContent=lat.toFixed(5)+'°, '+(cx*360-180).toFixed(5)+'°';
    }
    function hide(restore=false) {
      panel.hidden=true; active=null;
      if(restore) (keyboardOrigin?.isConnected?keyboardOrigin:stage).focus({preventScroll:true});
      keyboardOrigin=null;
      schedule();
    }
    function fit(arr, expand=false) {
      hide();
      selected(false);
      fitted=arr===points;
      const framePoints=trace&&fitted?trace.concat(arr):arr;
      const xs=framePoints.map(q=>q.x), ys=framePoints.map(q=>q.y);
      const l=Math.min(...xs), r=Math.max(...xs), t=Math.min(...ys), b=Math.max(...ys);
      const ratio=Math.min(Math.max(1,w-114)/(r-l),Math.max(1,h-128)/(b-t));
      const desired=Math.floor(Math.log2(ratio/256));
      z=clamp(expand?Math.max(z+1,desired):desired, minZ,expand?maxZ:16);
      cx=(l+r)/2+22/world(z);cy=(t+b)/2-12/world(z);
      schedule();
    }
    function reveal(q,title) {
      panel.hidden=false;
      panel.setAttribute('aria-label',title);
      const close=button(gtL('Закрыть',"Close"),'pvmap-x','×',()=>hide(true));
      panel.replaceChildren(close,node('h3','pvmap-title',title));
      fitted=false;
      cx=q.x+Math.min(18,w*.04)/world(z);
      cy=q.y+h*.23/world(z);
      if(keyboardOrigin)close.focus({preventScroll:true});
      schedule();
    }
    function showPlace(q) {
      active=q;
      const p=q.p;
      reveal(q,p.name);
      if(trace&&p.walkHref){
        panel.append(node('p','pvmap-address',p.walkNote||p.address||''));
        const a=node('a','pvmap-read',gtL('Открыть на карте','Open on map'));
        a.href=p.walkHref;a.target='_blank';a.rel='noopener noreferrer';
        panel.append(a);panel.scrollTop=0;return;
      }
      const action=button(gtL('Читать рецензию о ',"Read about ")+p.name,'pvmap-read',gtL('Читать рецензию',"Read review"),()=>onOpen(p.id));
      panel.append(node('p','pvmap-address',p.address),node('p','pvmap-meta',[p.cuisine,cost(p)].filter(Boolean).join(' · ')),action);
      panel.scrollTop=0;
    }
    function showList(g) {
      active=null;
      reveal(g,gtL('Места рядом · ',"Nearby places · ")+g.items.length);
      if(z<maxZ && g.items.some(q=>q.x!==g.items[0].x || q.y!==g.items[0].y)){
        panel.append(button(gtL('Приблизить эти места',"Zoom in on these places"),'pvmap-near',gtL('Приблизить на карте',"Zoom in on map"),()=>fit(g.items,true)));
      }
      const list=node('div','pvmap-list');
      for(const q of [...g.items].sort((a,b)=>a.p.name.localeCompare(b.p.name,GTLocale))){
        const row=button(q.p.name,'pvmap-row',q.p.name,()=>showPlace(q));
        row.append(node('span','pvmap-rowcost',cost(q.p)));
        list.append(row);
      }
      panel.append(list);
      panel.scrollTop=0;
    }
    function zoomAt(next, x=w/2, y=h/2) {
      const nz=clamp(next,minZ,maxZ);
      if(nz===z)return;
      hide();fitted=false;
      cx+=(x-w/2)*(1/world(z)-1/world(nz));
      cy+=(y-h/2)*(1/world(z)-1/world(nz));
      z=nz;schedule();
    }
    function resize(){
      w=root.clientWidth;h=root.clientHeight;
      if(!w||!h)return;
      const first=initial && selectedId!=null && points.find(q=>String(q.p.id)===String(selectedId));
      initial=false;
      if(first){ z=16; showPlace(first); }
      else if(fitted)fit(points);
      else if(active)showPlace(active);
      else schedule();
    }
    let gesture=null, dragged=false, lastWheel=-Infinity;
    const local=e=>{const box=stage.getBoundingClientRect();return {x:e.clientX-box.left,y:e.clientY-box.top};};
    function touches(){
      const [a,b]=fingers.values();
      return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:0};
    }
    function startGesture() { gesture={...touches(),cx,cy,z}; }
    listen(stage,'pointerdown',e=>{
      if(e.button!==0)return;
      if(!fingers.size)dragged=false;
      fingers.set(e.pointerId,local(e));
      startGesture();
      e.target.setPointerCapture?.(e.pointerId);
    });
    listen(window,'pointermove',e=>{
      if(!fingers.has(e.pointerId))return;
      fingers.set(e.pointerId,local(e));
      const cur=touches(), prev=gesture;
      if(!dragged && Math.hypot(cur.x-prev.x,cur.y-prev.y)<5 && !cur.d)return;
      if(!dragged){hide();dragged=true;fitted=false;stage.classList.add('pvmap-panning');selected()}
      if(cur.d && prev.d)z=clamp(prev.z+Math.round(Math.log2(cur.d/prev.d)),minZ,maxZ);
      cx=prev.cx+(prev.x-w/2)/world(prev.z)-(cur.x-w/2)/world(z);
      cy=prev.cy+(prev.y-h/2)/world(prev.z)-(cur.y-h/2)/world(z);
      schedule();
    });
    function endGesture(e){
      if(!fingers.delete(e.pointerId))return;
      if(fingers.size)startGesture();
      else stage.classList.remove('pvmap-panning');
    }
    listen(window,'pointerup',endGesture);
    listen(window,'pointercancel',endGesture);
    listen(stage,'click',e=>{
      if(dragged && e.detail){e.preventDefault();e.stopPropagation();return;}
      if(picker && e.detail){
        const p=local(e);
        fitted=false;cx+=(p.x-w/2)/world(z);cy+=(p.y-h/2)/world(z);
        selected();
        schedule();return;
      }
      if(!e.target.closest('button'))hide();
    },{capture:true});
    listen(stage,'wheel',e=>{
      if(!e.deltaY||e.ctrlKey)return;
      e.preventDefault();
      if(e.timeStamp-lastWheel<95)return;
      lastWheel=e.timeStamp;
      const p=local(e);
      if(picker)zoomAt(z-Math.sign(e.deltaY));
      else zoomAt(z-Math.sign(e.deltaY),p.x,p.y);
    },{passive:false});
    listen(root,'keydown',e=>{
      if(e.key==='Escape'&&!panel.hidden){e.stopPropagation();hide(true);return;}
      if(!stage.contains(e.target) || e.altKey || e.ctrlKey || e.metaKey)return;
      const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(step){hide();fitted=false;cx+=step[0]*65/world(z);cy+=step[1]*65/world(z);selected()}
      else if(['+','=','-'].includes(e.key))zoomAt(z+(e.key==='-'?-1:1));
      else if(e.key==='Home')fit(points);
      else return;
      e.preventDefault();schedule();
    });
    listen(window,'online',()=>{failed=false;schedule();});
    listen(window,'offline',schedule);
    listen(document,'visibilitychange',schedule);
    listen(window,'scroll',schedule,{capture:true,passive:true});
    listen(window,'resize',schedule);
    const io=new IntersectionObserver(entries=>{visible=entries[entries.length-1].isIntersecting;schedule();});
    const ro=new ResizeObserver(resize);
    io.observe(root);ro.observe(root);resize();
    return ()=>{
      dead=true;controller.abort();io.disconnect();ro.disconnect();cancelAnimationFrame(frame);
      for(const img of images.values())removeImage(img);
      images.clear();symbols.clear();fingers.clear();root.remove();
    };
  };
})();
