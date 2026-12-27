// node tools/flags.js : draws the embassies' flags into one small picture, data/flags.json. Needs: npm i flag-icons@7
const fs=require('fs'),{chromium}=require(process.env.PLAYWRIGHT||'/opt/node-tools/node_modules/playwright');
const dir=(process.env.FLAGS||'node_modules/flag-icons')+'/flags/4x3/';
(async()=>{
  const codes=[...new Set(JSON.parse(fs.readFileSync('data/pois.json')).e.map(e=>e[3]))].sort();
  const uris=codes.map(c=>'data:image/svg+xml;base64,'+fs.readFileSync(dir+c+'.svg').toString('base64'));
  const b=await chromium.launch(),p=await b.newPage();
  const img=await p.evaluate(async uris=>{const c=document.createElement('canvas');c.width=16*64;c.height=Math.ceil(uris.length/16)*48;const g=c.getContext('2d');
    for(let i=0;i<uris.length;i++){const im=new Image();im.src=uris[i];await im.decode();g.drawImage(im,i%16*64,(i/16|0)*48,64,48)}
    return c.toDataURL('image/webp',.85)},uris);
  fs.writeFileSync('data/flags.json',JSON.stringify({codes,img}));console.log(codes.length,img.length);await b.close();
})();
