const fs=require('fs'),path=require('path');
const F=[['lobster','Lobster','lobster-latin-400','lobster-cyrillic-400','Lobster'],
['pacifico','Pacifico','pacifico-latin-400','pacifico-cyrillic-400','Pacifico'],
['greatvibes','Great Vibes','great-vibes-latin-400','great-vibes-cyrillic-400','Vibes'],
['moc','Mountains of Christmas','mountains-of-christmas-latin-700',null,'Mountains'],
['berkshire','Berkshire Swash','berkshire-swash-latin-400',null,'Berkshire'],
['cinzel','Cinzel Decorative','cinzel-decorative-latin-700',null,'Cinzel'],
['dancing','Dancing Script','dancing-script-latin-700',null,'Dancing'],
['kaushan','Kaushan Script','kaushan-script-latin-400',null,'Kaushan'],
['marck','Marck Script','marck-script-latin-400','marck-script-cyrillic-400','Marck'],
['caveat','Caveat','caveat-latin-700','caveat-cyrillic-700','Caveat'],
['comfortaa','Comfortaa','comfortaa-latin-700','comfortaa-cyrillic-700','Comfortaa'],
['fredoka','Fredoka','fredoka-latin-600',null,'Fredoka'],
['rubik','Rubik Bold','rubik-latin-700','rubik-cyrillic-700','Rubik'],
['russo','Russo One','russo-one-latin-400','russo-one-cyrillic-400','Russo']];
const data={}, list=[];
for(const [id,name,a,b,sample] of F){ const files=[];
 for(const n of [a,b]){ if(!n) continue; const p=path.join(__dirname,'..','fonts',n+'-normal.woff'); data[n]=fs.readFileSync(p).toString('base64'); files.push(n);}
 list.push({id,name,files,cyr:!!b,sample});}
let html=fs.readFileSync(path.join(__dirname,'template.html'),'utf8');
html=html.replace('/*FONTS*/',()=>JSON.stringify({list,data})).replace('/*PROFILE*/',()=>{const d=path.join(__dirname,'..','profiles');const f=fs.readdirSync(d).find(x=>x.endsWith('.json'));return JSON.stringify(JSON.parse(fs.readFileSync(path.join(d,f),'utf8'))).replace(/</g,'\\u003c');}).replace('/*GEOM*/',()=>fs.readFileSync(path.join(__dirname,'geom.js'),'utf8'));
fs.writeFileSync(path.join(__dirname,'..','index.html'),html); console.log('bytes',html.length);
