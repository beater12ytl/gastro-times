'use strict';
// Run AFTER a successful Pages deployment. Without --send this does no I/O
// beyond reading the artifact and (if present) the previous notification state.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const host = 'gastrotimes.ru';
const origin = 'https://' + host;
const publicKey = '0dfaa895efdd7997248e670cd8fe3f70';
const keyLocation = origin + '/' + publicKey + '.txt';
const endpoint = 'https://yandex.com/indexnow';
const hash = data => createHash('sha256').update(data).digest('hex');
const validURL = url => typeof url === 'string' && url.length <= 2048 &&
  url.startsWith(origin + '/') && /^\/(?:[a-z0-9_-]+\/)*$/.test(url.slice(origin.length));
const check = (condition, message) => {if (!condition) throw new Error(message);};

// seo.cjs writes controlled, escaped HTML. Track the per-page metadata, schema,
// readable text, links and media in <main>. Ignore the navigation, footer,
// CSS classes, layout attributes and script bundle shared by every page.
function semantic(value) {
  return value.trim().replace(/\s+/g,' ')
    .replace(/((?:^|\/)(?:assets|downloads)\/[^\s"'?#]+?)\.(?:[a-f0-9]{8,64}|v\d+(?:\.\d+)*)\.(?=[a-z0-9]+(?:[?#]|$))/gi,'$1.')
    .replace(/(\.(?:webp|avif|jpe?g|png|gif|svg|mp4|webm|apk|css|m?js))\?[^#\s"']*/gi,'$1');
}
function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/\s([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)]
    .map(([,name,,value])=>[name.toLowerCase(),semantic(value)]));
}
function pageHash(html, url) {
  const head = html.match(/<!--gt-seo-head-->([\s\S]*?)<!--\/gt-seo-head-->/)?.[1];
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  check(head && main, 'Missing generated page content');
  const title = head.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  const canonical = [...head.matchAll(/<link\b[^>]*>/gi)].map(m=>attributes(m[0]))
    .filter(link=>link.rel === 'canonical');
  check(title && canonical.length===1 && canonical[0].href===url,'Sitemap and canonical URL disagree');
  const alternates = [...head.matchAll(/<link\b[^>]*>/gi)].map(m=>attributes(m[0]))
    .filter(link=>link.rel === 'alternate' && link.hreflang).map(link=>[link.hreflang,link.href]).sort();
  const tags = [...head.matchAll(/<meta\b[^>]*>/gi)].map(m=>{
    const a=attributes(m[0]);
    return [a.name || a.property,a.content];
  }).sort();
  const schema = [...head.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)]
    .filter(m=>attributes(m[1]).type==='application/ld+json')
    .map(m=>JSON.parse(m[2]));
  const content = main.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<([\w-]+)\b[^>]*>/g,(tag,name)=>{
      const attrs = attributes(tag);
      const data = ['href','src','srcset','alt','title','aria-label','datetime','poster','itemprop']
        .filter(k=>k in attrs).map(k=>[k,attrs[k]]);
      return '<'+name+(data.length ? JSON.stringify(data) : '')+'>';
    }).replace(/>\s+</g,'><').trim();
  return hash(JSON.stringify([url,title,tags,schema,content,alternates],(_,value)=>{
    if (typeof value === 'string') return semantic(value);
    if (!value || Array.isArray(value) || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]]));
  }));
}

function scan(root) {
  const sitemap = fs.readFileSync(path.join(root,'sitemap.xml'));
  const xml = sitemap.toString('utf8');
  const pages = new Map();
  for (const [,url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    check(validURL(url) && !pages.has(url),'Invalid or duplicate sitemap URL');
    const file = path.join(root,url.slice(origin.length+1),'index.html');
    pages.set(url,pageHash(fs.readFileSync(file,'utf8'),url));
  }
  check(/<\/urlset>\s*$/.test(xml) && pages.has(origin+'/') &&
    pages.size === (xml.match(/<url(?:\s|>)/g)||[]).length, 'Incomplete sitemap');
  return {sitemap,pages};
}
function previous(file) {
  if (!fs.existsSync(file)) return new Map();
  const state = JSON.parse(fs.readFileSync(file,'utf8'));
  check(state?.version===1 && state.host===host && state.pages &&
    typeof state.pages==='object' && !Array.isArray(state.pages),'Invalid cached state');
  const old = new Map(Object.entries(state.pages));
  for (const [url,digest] of old) {
    check(validURL(url) && typeof digest==='string' && /^[a-f0-9]{64}$/.test(digest),'Invalid cached page');
  }
  return old;
}
function diff(old,pages) {
  const added=[],changed=[],removed=[];
  for (const [url,digest] of pages) {
    if (!old.has(url)) added.push(url);
    else if (old.get(url)!==digest) changed.push(url);
  }
  for(const url of old.keys()) if (!pages.has(url)) removed.push(url);
  return {added,changed,removed};
}

async function verifyDeployment(sitemap, revision, request) {
  const load = async (url,attempt) => {
    const response = await request(url+'?gt_index='+revision+'-'+attempt,{
      cache:'no-store',redirect:'error',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)
    });
    if (response.status!==200) throw new Error('Public artifact unavailable');
    return Buffer.from(await response.arrayBuffer());
  };
  // Allow the Pages CDN a brief propagation delay. No POST retries here.
  for(let attempt=0;attempt<4;attempt++){
    if(attempt) await new Promise(resolve=>setTimeout(resolve,2000*attempt));
    try {
      const [key,live] = await Promise.all([load(keyLocation,attempt),load(origin+'/sitemap.xml',attempt)]);
      if (key.toString('utf8').trim()===publicKey && hash(live)===hash(sitemap)) return;
    } catch { /* do not print any response text */ }
  }
  throw new Error('Live ownership key or sitemap could not be verified');
}

// Keep just the sitemap and page digests between jobs, never article text.
// The previous live sitemap lets us report removals even after cache expiry.
async function pack(root,request){
  const {sitemap,pages}=scan(root);
  const response=await request(origin+'/sitemap.xml?before='+Date.now(),{
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)
  });
  check(response.ok,'Missing previous sitemap');
  const xml=await response.text();
  check(/<\/urlset>\s*$/.test(xml),'Incomplete sitemap');
  const removed=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).filter(u=>validURL(u)&&!pages.has(u));
  const target=path.resolve('index-data');
  check(!target.startsWith(root+path.sep)&&target!==root,'Keep snapshot outside artifact');
  fs.mkdirSync(target,{recursive:true});
  fs.writeFileSync(path.join(target,'sitemap.xml'),sitemap);
  fs.writeFileSync(path.join(target,'digests.json'),JSON.stringify({version:1,host,pages:Object.fromEntries(pages)}));
  fs.writeFileSync(path.join(target,'removed.json'),JSON.stringify(removed));
  console.log('Prepared',pages.size,'URLs and',removed.length,'removed pages');
}
async function run(args, request=globalThis.fetch) {
  check((args.length===1 || (args.length===2 && ['--send','--pack','--send-packed'].includes(args[1]))) &&
    args[0] && !args[0].startsWith('-'),'Usage: node tools/indexnow.cjs <dir> [--send|--pack|--send-packed]');
  const packed=args[1]==='--send-packed',send=args[1]==='--send'||packed;
  const root = path.resolve(args[0]);
  if(args[1]==='--pack')return pack(root,request);
  const file = path.resolve(process.env.GT_INDEX_STATE || path.join(root,'..','.gt-indexnow-state.json'));
  const relative = path.relative(root,file);
  check(relative.startsWith('..'+path.sep) || path.isAbsolute(relative),'Keep GT_INDEX_STATE outside the deployed artifact');
  const {sitemap,pages}=packed?{sitemap:fs.readFileSync(path.join(root,'sitemap.xml')),
    pages:previous(path.join(root,'digests.json'))}:scan(root);
  const old=previous(file);
  if(packed){
    const urls=[...sitemap.toString('utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
    check(pages.has(origin+'/')&&urls.length===pages.size&&new Set(urls).size===urls.length&&urls.every(u=>pages.has(u)),'Incomplete sitemap');
    for(const url of JSON.parse(fs.readFileSync(path.join(root,'removed.json'),'utf8'))){
      check(validURL(url)&&!pages.has(url),'Invalid cached removal');
      if(!old.has(url))old.set(url,'');
    }
  }
  const {added,changed,removed}=diff(old,pages);
  const urls=[...added,...changed,...removed];
  const summary={mode:send?'send':'dry-run',pages:pages.size,added:added.length,changed:changed.length,removed:removed.length,batches:Math.ceil(urls.length/10000)};
  console.log('IndexNow',JSON.stringify(summary));
  if(!send) return summary;

  const state=JSON.stringify({version:1,host,pages:Object.fromEntries(pages)});
  await verifyDeployment(sitemap,hash(state).slice(0,20),request);
  if(!urls.length) return summary;
  for(let i=0;i<urls.length;i+=10000){
    const response=await request(endpoint,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{'Content-Type':'application/json; charset=utf-8'},
      body:JSON.stringify({host,key:publicKey,keyLocation,urlList:urls.slice(i,i+10000)})
    });
    await response.body?.cancel();
    check([200,202].includes(response.status),'IndexNow HTTP '+response.status);
    console.log('IndexNow batch',1+i/10000,'HTTP',response.status);
  }
  // An unsuccessful run leaves the previous cache intact for the next job.
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,state+'\n',{flag:'wx'});
  fs.renameSync(tmp,file);
  return summary;
}
if(require.main===module)run(process.argv.slice(2)).catch(error=>{
  const message=String(error.message);
  console.error(/^IndexNow HTTP \d{3}$|^Usage:|^Invalid (cached|or duplicate)|^Keep GT_INDEX_STATE|^Incomplete sitemap$|^Live ownership|^Missing generated|^Sitemap and canonical/.test(message)
    ? message : 'IndexNow failed while reading the artifact, verifying deployment or sending changes.');
  process.exitCode=1;
});
module.exports={run,scan,diff,pageHash};
