'use strict';
// Capture only public editorial content. Comments, reactions and account state
// must never be embedded in the static site or trigger a new publication.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const config=fs.readFileSync(path.resolve(__dirname,'../js/cloud-settings.js'),'utf8');
const {base,key}=JSON.parse(config.match(/Object\.freeze\((\{.*?\})\)/)[1]);
assert.equal(base,'https://tsilnxirvxjeyijtpkos.supabase.co');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const site='https://gastrotimes.ru/';
const options=()=>({redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
async function rpc(name,body,request){
  const res=await request(base+'/rest/v1/rpc/'+name,{...options(),method:'POST',
    headers:{apikey:key,'content-type':'application/json'},body:JSON.stringify(body)});
  if(!res.ok) throw Error('Newspaper unavailable ('+res.status+')');
  return res.json();
}
async function revision(request){
  const id=await rpc('gt_paper_revision',{},request);
  assert(typeof id==='string' && uuid.test(id),'Invalid newspaper revision');
  return id;
}
async function changed(request){
  const id=await revision(request);
  const marker=await request(site+'paper/revision.txt?check='+Date.now(),options());
  if(marker.status===404) return true;
  if(!marker.ok) throw Error('Cannot check the published revision');
  return (await marker.text()).trim()!==id;
}
async function snapshot(request){
  for(let trial=0;trial<3;trial++){
    const id=await revision(request),items=[],seen=new Set();
    let expected,consistent=true;
    do{
      const data=await rpc('gt_paper',{p:{op:'list',offset:items.length}},request);
      assert(data.signed===false && data.owner===false &&
        Number.isSafeInteger(data.total) && data.total>=0 &&
        Array.isArray(data.items)&&data.items.length<=10,'Unreadable public newspaper');
      expected??=data.total;
      if(expected!==data.total || (items.length<expected && !data.items.length)){consistent=false;break}
      for(const row of data.items){
        const {id,title,body,created,changed,media}=row;
        assert(uuid.test(id)&&Array.isArray(media),'Invalid article');
        if(seen.has(id)){consistent=false;break}
        seen.add(id);
        items.push({id,title,body,created,changed,media:media.map(({type,key,caption})=>({type,key,caption}))});
      }
    }while(consistent&&items.length<expected);
    if(consistent && items.length===expected && id===await revision(request))return {id,items};
  }
  throw Error('The newspaper changed during export. Try again.');
}
async function main(mode,request=fetch){
  if(mode==='check'){
    const needed=await changed(request);
    if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'needed='+needed+'\n');
    console.log(needed?'New edition available':'No editorial changes');return;
  }
  const file=process.env.GT_PAPER_FILE;
  assert(file && !path.resolve(file).startsWith(path.resolve('public')+path.sep),'Set a private GT_PAPER_FILE');
  if(mode==='fetch'){
    const {id,items}=await snapshot(request);
    // Only the server can release an edition. A changed or withdrawn story
    // must not be re-created in translation by a subsequent static build.
    const editions=await rpc('gt_paper_editions',{},request);
    assert(editions&&typeof editions==='object'&&!Array.isArray(editions));
    for(const post of items){
      const e=editions[post.id];
      if(!e||e.changed!==post.changed||!Array.isArray(e.captions)||e.captions.length!==post.media.length)continue;
      assert(typeof e.title==='string'&&e.title.trim()&&Array.isArray(e.paragraphs)&&e.paragraphs.length);
      assert([...e.captions,...e.paragraphs].every(v=>typeof v==='string'&&v.trim()));
      post.edition={title:e.title,changed:e.changed,captions:e.captions,paragraphs:e.paragraphs};
    }
    fs.writeFileSync(file,JSON.stringify(items));
    fs.writeFileSync(file+'.revision',id);
    console.log('Public newspaper snapshot',items.length,'articles');return;
  }
  assert.equal(mode,'seal');
  const id=fs.readFileSync(file+'.revision','utf8');
  assert.equal(id,await revision(request),'Article changed while building. Discard outdated snapshot.');
  fs.writeFileSync('public/paper/revision.txt',id+'\n');
}
module.exports={changed,snapshot,main};
if(require.main===module)main(process.argv[2]).catch(e=>{
  console.error('Newspaper:',e.message.slice(0,128));process.exitCode=1;
});
