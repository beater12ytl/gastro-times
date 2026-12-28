'use strict';
const appRoot = new URL('./',self.registration.scope);
const prefix = 'gastro-times:'+appRoot.pathname+':';
const shell=prefix+'shell-v4a',images=prefix+'images-v5';
const local=path=>new URL(path,appRoot).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(shell);
  const index=await fetch(local('./'),{cache:'reload'});
  if(!index.ok)throw Error('Missing app entry point');
  const html=await index.clone().text();
  const assets=Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1])
    .filter(name=>/^(?:assets\/|js\/|[a-z-]+\.css|site\.webmanifest)/.test(name));
  const start=[...new Set([...assets,'assets/brand/gt.webp','assets/brand/gastro-times.webp',
    'assets/grain.svg','assets/cafe.webp','assets/brand/app-192.png'])];
  await cache.addAll(start.map(name=>new Request(local(name),{cache:'reload'})));
  await cache.put(local('./'),index);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&![shell,images].includes(name))await caches.delete(name);
  await self.clients.claim();
})()));
async function documentPage(request){
 const cache=await caches.open(shell);
 try{
   const response=await fetch(request,{cache:'no-cache'});
   if(response.ok||response.status===404)return response;
 }catch{}
 return (await cache.match(local('./')))||Response.error();
}
async function asset(request){
 const cache=await caches.open(shell);
 const hit=await cache.match(request);
 if(hit)return hit;
 if(request.destination!=='image')return fetch(request);
 const media=await caches.open(images);
 const saved=await media.match(request);
 if(saved)return saved;
 try{
   const file=await fetch(request,{cache:'no-cache'});
   if(file.ok && file.type==='basic'){
     try{
       await media.put(request,file.clone());
       const keys=await media.keys();
       if(keys.length>90)await Promise.all(keys.slice(0,keys.length-90).map(k=>media.delete(k)));
     }catch{}
   }
   return file;
 }catch{
   if(request.url.includes('/assets/photos/'))return Response.error();
   return (await cache.match(local('assets/brand/gt.webp')))||Response.error();
 }
}
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==appRoot.origin||!u.pathname.startsWith(appRoot.pathname))return;
 const path=u.pathname.slice(appRoot.pathname.length);
 const route=path.replace(/^en(?:\/|$)/,'');
 if(r.mode==='navigate'&&(route===''||route==='index.html'||/^(?:(?:catalog|install|about|collections|paper)|(?:city|place|routes|route|collection|category|paper)\/[^/]+)\/(?:index\.html)?$/.test(route)))event.respondWith(documentPage(r));
 else if(/^(?:assets\/|js\/|[a-z-]+\.css$|site\.webmanifest$)/.test(path))event.respondWith(asset(r));
});
