'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||'public');
assert(!fs.existsSync(out)||fs.readdirSync(out).length===0,'Choose an empty artifact directory');
fs.mkdirSync(out,{recursive:true});
const emit=(name,s)=>fs.writeFileSync(path.join(out,name),s);
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex').slice(0,14);
const copy=(from,to)=>{
 const st=fs.lstatSync(from);assert(!st.isSymbolicLink(),'Unexpected link '+from);
 if(st.isDirectory()){
  fs.mkdirSync(to,{recursive:true});
  for(const name of fs.readdirSync(from))copy(path.join(from,name),path.join(to,name));
 }else if(process.argv.includes('--local'))fs.linkSync(from,to);
 else fs.copyFileSync(from,to);
};
for(const name of fs.readdirSync(root)){
 if(['assets','downloads','js','site.webmanifest','CNAME','.nojekyll'].includes(name)||/^[\w-]+\.css$|^[0-9a-f]{32}\.txt$/.test(name))
   copy(path.join(root,name),path.join(out,name));
}
const count=require('./seo.cjs').compile(out);
const refs=[...read('index.html').matchAll(/(?:src|href)="((?:js\/|assets\/|[\w-]+\.css|site\.webmanifest)[^"?]*)(\?v=[^"]*)?"/g)];
const versions=new Map(refs.map(([,file,version])=>{
 const stamp=sha(fs.readFileSync(path.join(out,file)));
 return [file+(version||''),file+'?v='+stamp];
}));
const release=sha(JSON.stringify([...versions])+read('index.html')+read('tools/seo.cjs'));
const versioned=html=>html.replace(/((?:src|href)=")([^"]+)"/g,(match,pre,url)=>versions.has(url)?pre+versions.get(url)+'"':match);
for(const file of fs.readdirSync(out,{recursive:true})){
 if(file.endsWith('.html'))emit(file,versioned(fs.readFileSync(path.join(out,file),'utf8')));
}
emit('sw.js',read('sw.js').replace('shell-v4a','shell-'+release));
const apk=read('js/install.js').match(/downloads\/[\w.-]+\.apk/)[0];
assert(fs.statSync(path.join(out,apk)).size>500000);
assert(read('index.html').includes('yandex-verification')&&fs.readFileSync(path.join(out,'index.html'),'utf8').includes('yandex-verification'));
assert(!fs.existsSync(path.join(out,'tools')));
console.log('Public assets verified',count,release,apk);
