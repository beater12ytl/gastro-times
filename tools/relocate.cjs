'use strict';
// Post-process web HTML only AFTER Android packages, assets and the historic
// sitemap have been built. Source pages and all native download URLs stay intact.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const host='https://gastrotimes.site',old='https://gastrotimes.ru';
function target(p){
  assert(/^\/(?:[a-z0-9_-]+\/)*$/.test(p));
  return host+(p==='/'||p.startsWith('/en/')?p:'/ru'+p);
}
function landing(url,lang,tag=''){
  // Keep the original path on the first hop of a host + directory move.
  // The matching .site alias continues to the final, canonical /ru/ URL.
  const next=url.startsWith(host+'/ru/')?host+url.slice(host.length+3):url;
  return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8">'+tag+
    '<link rel="canonical" href="'+url+'"><title>Gastro Times</title>'+
    '<script>location.replace("'+next+'"+location.search+location.hash)</script>'+
    '<meta http-equiv="refresh" content="0;url='+next+'"></head><body>'+
    '<a href="'+url+'">Gastro Times</a></body></html>';
}
function relocate(destination){
 const root=path.resolve(destination);
 const read=f=>fs.readFileSync(path.join(root,f),'utf8');
 assert.equal(read('CNAME').trim(),'gastrotimes.ru');
 const verify=read('index.html').match(/<meta name="yandex-verification" content="[a-f0-9]+">/)?.[0];
 assert(verify,'Keep domain ownership verification');
 const links=[...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
 assert(links.length>21000&&links.includes(old+'/')&&links.includes(old+'/en/'));
 const paths=new Map();
 for(const url of links){
   const u=new URL(url);assert.equal(u.origin,old);
   const p=u.pathname;assert.equal(old+p,url);
   paths.set(p,target(p));
 }
 const places=JSON.parse(read('js/data/places.js').replace(/^\s*window.PLACES\s*=\s*/,'').replace(/;\s*$/,''));
 for(const p of places)if(p.slug)for(const prefix of ['/','/en/']){
   const key=prefix+'place/'+p.slug+'/';assert(paths.has(key));
   paths.set(prefix+'place/'+p.id+'/',paths.get(key));
 }
 for(const [p,url] of paths){
   const file=path.join(root,p.slice(1),'index.html');
   assert(fs.statSync(file).isFile());
   fs.writeFileSync(file,landing(url,p.startsWith('/en/')?'en':'ru',p==='/'?verify:''));
 }
 // Retain a true 404 for unknown pages. Only newly published UUID article URLs
 // may need the interim client fallback while this domain awaits a rebuild.
 fs.writeFileSync(path.join(root,'404.html'),'<!doctype html><meta charset="utf-8">'+
   '<title>Gastro Times · 404</title><meta name="robots" content="noindex">'+
   '<script>if(/^\\/(?:en\\/)?paper\\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\\/?$/.test(location.pathname))'+
   'location.replace("'+host+'"+(location.pathname.startsWith("/en/")?"":"/ru")+location.pathname+location.search+location.hash)</script>'+
   '<a href="'+host+'/">Gastro Times</a>');
 console.log('Prepared',paths.size,'instant redirects to',host);
}
if(require.main===module)relocate(process.argv[2]);
module.exports={target,relocate};
