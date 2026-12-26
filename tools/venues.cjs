'use strict';
// Append venue IDs for review validation. This key cannot read users or change reviews.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..','js',f),'utf8');
const {base,key}=JSON.parse(read('cloud-settings.js').match(/Object\.freeze\((\{.*?\})\)/)[1]);
assert.equal(base,'https://tsilnxirvxjeyijtpkos.supabase.co');
const ids=JSON.parse(read('data/places.js').replace(/^window\.PLACES\s*=\s*/,'').replace(/;\s*$/,'')).map(p=>p.id);
assert(ids.length>0&&ids.length===new Set(ids).size&&ids.every(id=>/^[a-z0-9-]{1,60}$/.test(id)));
const credential=process.env.GASTRO_VENUES_SYNC;
async function run(){
 if(!credential)throw Error('Missing venue sync secret');
 let added=0;
 for(let i=0;i<ids.length;i+=1000){
   const result=await fetch(base+'/rest/v1/rpc/gt_catalog_add',{
     method:'POST',redirect:'error',headers:{apikey:key,'content-type':'application/json'},
     body:JSON.stringify({p:{ids:ids.slice(i,i+1000),key:credential}}),signal:AbortSignal.timeout(25000)
   });
   if(!result.ok)throw Error('Venue registry HTTP '+result.status);
   const item=await result.json();
   if(!item.ok)throw Error('Unable to verify venue registry');
   added+=item.added;
 }
 console.log('Review registry checked',ids.length,'added',added);
}
run().catch(e=>{console.error(e.message.slice(0,104));process.exitCode=1});
