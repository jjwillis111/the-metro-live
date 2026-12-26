const p=require('puppeteer-core'),fs=require('fs');
const METRO=JSON.parse(fs.readFileSync('/tmp/mock/data/crossings.json')).metro;
const views={potomac:[[38.8748,-77.0412],16],anac:[[38.8968,-76.9645],16]};
(async()=>{const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--ignore-certificate-errors']});
fs.mkdirSync('br',{recursive:true});
for(const m of['fifties','modern'])for(const[n,[c,z]]of Object.entries(views))for(const s of['now','edges','piers','wings']){
const g=await b.newPage();await g.setViewport({width:1000,height:750});
await g.evaluateOnNewDocument((c,z)=>sessionStorage.setItem('metroLive.view',JSON.stringify({c,z})),c,z);
g.on('pageerror',e=>console.log('ERR',e.message));
await g.goto(`http://localhost:8765/index.html?map=${m}`);await new Promise(r=>setTimeout(r,4000));
if(s!=='now')await g.evaluate((METRO,s,dark)=>{
 const z=map.getZoom(),W=lanePx(z)*(z>=14?1:1)+(s==='piers'?8:12);
 map.createPane('deck').style.zIndex=350;const ren=L.svg({pane:'deck'});
 const ink=dark?'#8c9ab8':'#39414a',fill=dark?'#3a4766':'#fffaf0';
 const br=METRO.map(l=>l.map(c=>map.project(c,z)));
 const nearB=q=>br.some(l=>l.some((a,i)=>i&&L.LineUtil.pointToSegmentDistance(q,l[i-1],a)<60*2**(z-16)));
 const runs=[];for(const p of PATHS){const tr=p.pts.map(c=>map.project(c,z));let run=[];
   for(let i=0;i<=p.pts.length;i++){if(i<p.pts.length&&nearB(tr[i]))run.push(map.project(p.xy[i],z));else{if(run.length>2)runs.push(run);run=[]}}}
 const add=(pts,o)=>L.polyline(pts.map(q=>map.unproject(q,z)),{renderer:ren,smoothFactor:.3,lineCap:'butt',opacity:1,...o}).addTo(map);
 const dirAt=(r,i)=>{const a=r[Math.max(0,i-1)],c=r[Math.min(r.length-1,i+1)],l=a.distanceTo(c)||1;return L.point((c.x-a.x)/l,(c.y-a.y)/l)};
 if(s==='piers')for(const r of runs){let acc=20;for(let i=1;i<r.length;i++){acc+=r[i].distanceTo(r[i-1]);if(acc>46){acc=0;const d=dirAt(r,i),nm=L.point(-d.y,d.x),h=W/2+6;add([r[i].add(nm.multiplyBy(h)),r[i].subtract(nm.multiplyBy(h))],{color:ink,weight:7})}}}
 for(const r of runs)add(r,{color:ink,weight:W+4});
 for(const r of runs)add(r,{color:s==='piers'?ink:fill,weight:W});
 if(s==='wings'){ // flared ends at the two ends of the whole bundle
   const ends=[];for(const r of runs)for(const[i,sg]of[[0,-1],[r.length-1,1]]){const d=dirAt(r,i);ends.push({q:r[i],d:d.multiplyBy(sg)})}
   const done=[];for(const e of ends){if(done.includes(e))continue;const grp=ends.filter(f=>f.q.distanceTo(e.q)<60&&f.d.x*e.d.x+f.d.y*e.d.y>.8);done.push(...grp);
     const nm=L.point(-e.d.y,e.d.x),off=grp.map(f=>(f.q.x-e.q.x)*nm.x+(f.q.y-e.q.y)*nm.y);
     for(const[o,sd]of[[Math.max(...off),1],[Math.min(...off),-1]]){const a=e.q.add(nm.multiplyBy(o+sd*(W/2+1)));add([a,a.add(e.d.multiplyBy(11)).add(nm.multiplyBy(sd*11))],{color:ink,weight:2.5,lineCap:'round'})}}}
},METRO,s,m==='modern');
await new Promise(r=>setTimeout(r,600));
await g.screenshot({path:`br/${m}-${n}-${s}.png`});await g.close()}
await b.close()})();
