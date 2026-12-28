'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||'public');
assert(!fs.existsSync(out)||fs.readdirSync(out).length===0,'Choose an empty artifact directory');
fs.mkdirSync(out,{recursive:true});
const emit=(name,s)=>fs.writeFileSync(path.join(out,name),s);
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex').slice(0,14);
const seo=require('./seo.cjs'),paper=seo.publishedPaper();
const copy=(from,to)=>{
 if(from===path.join(root,'js','paper-en.js'))return emit('js/paper-en.js',paper.client);
 const st=fs.lstatSync(from);assert(!st.isSymbolicLink(),'Unexpected link '+from);
 if(st.isDirectory()){
  fs.mkdirSync(to,{recursive:true});
  for(const name of fs.readdirSync(from))copy(path.join(from,name),path.join(to,name));
 }else if(process.argv.includes('--local'))fs.linkSync(from,to);
 else fs.copyFileSync(from,to);
};
for(const name of fs.readdirSync(root)){
 if(['assets','venue-photos','downloads','js','site.webmanifest','CNAME','.nojekyll'].includes(name)||/^[\w-]+\.css$|^[0-9a-f]{32}\.txt$/.test(name))
   copy(path.join(root,name),path.join(out,name));
}
emit('catalog-sources.txt',read('catalog-sources.txt'));
const refs=[...read('index.html').matchAll(/(?:src|href)="((?:js\/|assets\/|[\w-]+\.css|site\.webmanifest)[^"?]*)(\?v=[^"]*)?"/g)];
const versions=new Map(refs.map(([,file,version])=>{
 const stamp=sha(fs.readFileSync(path.join(out,file)));
 return [file+(version||''),file+'?v='+stamp];
}));
// Inject only in public HTML. The Android WebView and standalone local sources stay offline.
const source=read('tools/metrika.html').replace(/\r\n/g,'\n').trim();
const metrics=source.match(/<script>([\s\S]+?)<\/script>/)[1];
emit('js/metrics.js',metrics);
const counter=source.replace(/<script>[\s\S]*?<\/script>/,'<script src="js/metrics.js?v='+sha(metrics)+'"></script>');
const release=sha(JSON.stringify([...versions])+read('index.html')+read('tools/seo.cjs')+counter);
const versioned=html=>html.replace(/((?:src|href)=")([^"]+)"/g,(match,pre,url)=>versions.has(url)?pre+versions.get(url)+'"':match);
const count=seo.compile(out,(raw,file)=>{
  if(raw.includes('<meta http-equiv="refresh"'))return raw; // count only the destination
  const html=versioned(raw).replace('<body>',()=>'<body>\n'+counter);
  assert.equal(html.split('<!-- Yandex.Metrika counter -->').length,2,'Expected one Metrika counter in '+file);
  return html;
},paper);
emit('sw.js',read('sw.js').replace('shell-v4a','shell-'+release));
const apk=read('js/install.js').match(/downloads\/[\w.-]+\.apk/)[0];
assert(fs.statSync(path.join(out,apk)).size>500000);
assert(read('index.html').includes('yandex-verification')&&fs.readFileSync(path.join(out,'index.html'),'utf8').includes('yandex-verification'));
assert(!fs.existsSync(path.join(out,'tools')));
console.log('Public assets verified',count,release,apk);
