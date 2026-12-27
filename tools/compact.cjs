'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const builtIn=require('./android-common.json');
// These functions also run in the WebView. Unpack plain arrays into the same
// records the normal site reads. Keep property order, nulls and optional fields.
function unpack(shapes,dict,rows,base){
 return rows.map((row,i)=>{
  const obj={},fields=shapes[row[0]];
  for(let j=0;j<fields.length;j++){
   let k=fields[j],v=row[j+1];
   if(typeof v==='string'&&v[0]==='~'){
    if(v[1]==='~')v=v.slice(1);
    else if(v==='~b')v=base[i][k];
    else if(v==='~m')v='https://www.google.com/maps/search/?api=1&query='+obj.lat+'%2C'+obj.lng;
    else if(v==='~o')v='https://www.openstreetmap.org/?mlat='+obj.lat+'&mlon='+obj.lng+'#map=18/'+obj.lat+'/'+obj.lng;
    else v=dict[Number(v.slice(1))];
   }
   obj[k]=v;
  }
  return obj;
 });
}
function encode(records,base){
 const counts=new Map();
 for(const entry of records)for(const v of Object.values(entry)){
  if(typeof v==='string'&&v.length>=6)counts.set(v,(counts.get(v)||0)+1);
 }
 const dict=Array.from(counts.keys()).filter(k=>counts.get(k)>1).sort((a,b)=>counts.get(b)-counts.get(a));
 const refs=new Map(dict.map((v,i)=>[v,'~'+i])),shapes=[],indices=new Map();
 const rows=records.map((p,i)=>{
  const keys=Object.keys(p),tag=JSON.stringify(keys);
  if(!indices.has(tag)){indices.set(tag,shapes.length);shapes.push(keys)}
  const row=[indices.get(tag)];
  for(const k of keys){
   const v=p[k];
   if(typeof v!=='string')row.push(v);
   else if(base&&v.length>2&&base[i][k]===v)row.push('~b');
   else if(k==='mapUrl'&&keys.indexOf('lat')<keys.indexOf(k)&&keys.indexOf('lng')<keys.indexOf(k)&&v==='https://www.google.com/maps/search/?api=1&query='+p.lat+'%2C'+p.lng)row.push('~m');
   else if(k==='mapUrl'&&keys.indexOf('lat')<keys.indexOf(k)&&keys.indexOf('lng')<keys.indexOf(k)&&v==='https://www.openstreetmap.org/?mlat='+p.lat+'&mlon='+p.lng+'#map=18/'+p.lat+'/'+p.lng)row.push('~o');
   else row.push(refs.get(v)??(v.startsWith('~')?'~'+v:v));
  }
  return row;
 });
 return '('+unpack.toString()+')('+[shapes,dict,rows].map(v=>JSON.stringify(v)).join(',')+(base?',window.PLACES':'')+')';
}
function compact(files){
 const p='site/js/data/places.js',e='site/js/data/english.js';
 const read=s=>JSON.parse(s.slice(s.indexOf('=')+1).trim().replace(/;$/,''));
 const places=read(files[p]),en=read(files[e]),{places:translations,...rest}=en;
 assert.equal(places.length,Object.keys(translations).length);
 const ordered=places.map(item=>translations[item.id]);
 files[p]='window.PLACES='+encode(places)+';\n';
 files[e]='window.GTEnglish=(()=>{const data='+JSON.stringify(rest)+';const values='+encode(ordered,places)+';data.places=Object.fromEntries(window.PLACES.map((p,i)=>[p.id,values[i]]));return data})();\n';
 const ctx=vm.createContext({window:{}});
 for(const name of [p,e])new vm.Script(files[name],{filename:name}).runInContext(ctx);
 assert(JSON.stringify(places)===JSON.stringify(ctx.window.PLACES),'Changed venue records');
 assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.window.GTEnglish)),en);
}
// Android 1.2.0–1.3.1 read missing manifest entries directly from the APK.
// Only omit originals present with this exact SHA-256 in all three packages.
// Brand assets and new or changed covers remain in the signed download index.
function changedImages(images){
 const result=Object.fromEntries(Object.entries(images).filter(([key,sha])=>builtIn[key]!==sha));
 assert(Object.keys(result).length<=10000,'Too many images for Android v2');
 return result;
}
module.exports={compact,changedImages};
