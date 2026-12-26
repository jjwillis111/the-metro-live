// node tools/zoomcheck.js [map] [phone]: zooms the built page in every way people do, and says how long each picture takes to be
// sharp again, or NEVER. Run it after adding anything drawn on a canvas. Needs Playwright and Chrome. TomTom's tiles are
// faked from the map's own roads, since the key only works on the live site.
const fs=require('fs'),path=require('path'),{chromium}=require(process.env.PLAYWRIGHT||'/opt/node-tools/node_modules/playwright'),http=require('http');
const ROOT=path.join(__dirname,'..'),net=JSON.parse(fs.readFileSync(ROOT+'/data/network.json'));
const un=t=>{const o=[];let i=0,y=0,x=0;const st=()=>{let v=0,s=0,c;do{c=t.charCodeAt(i++)-63;v|=(c&31)<<s;s+=5}while(c>=32);return v&1?~(v>>1):v>>1};while(i<t.length){y+=st();x+=st();o.push([39+y*net.q,-77+x*net.q])}return o};
const W=([a,b])=>{const s=Math.sin(a*Math.PI/180);return[(b+180)/360,.5-Math.log((1+s)/(1-s))/(4*Math.PI)]};
const roads=net.net.flatMap(([rank,,,,,ls],n)=>ls.map((l,i)=>({rank,lv:[.1,.4,.6,.9][(n*7+i)%4],p:un(l).map(W)})));
const vi=(o,v)=>{while(v>127){o.push(v%128|128);v=Math.floor(v/128)}o.push(v)},zz=v=>v<0?-v*2-1:v*2;
const ld=(o,f,b)=>{vi(o,f<<3|2);vi(o,b.length);for(const x of b)o.push(x)};
function tile(z,x,y){const n=2**z,layer=[],E=4096;ld(layer,1,Buffer.from('Traffic flow'));
  for(const r of roads){if(r.rank>1&&z<12)continue;const q=r.p.map(([a,b])=>[Math.round((a*n-x)*E),Math.round((b*n-y)*E)]);if(!q.some(([a,b])=>a>-200&&b>-200&&a<E+200&&b<E+200))continue;
    const g=[];let px=0,py=0;q.forEach(([a,b],i)=>{if(!i)vi(g,9);if(i===1)vi(g,(q.length-1)<<3|2);vi(g,zz(a-px));vi(g,zz(b-py));px=a;py=b});
    const f=[];ld(f,2,[0,[.1,.4,.6,.9].indexOf(r.lv)]);vi(f,24);vi(f,2);ld(f,4,g);ld(layer,2,f)}
  ld(layer,3,Buffer.from('traffic_level'));for(const v of[.1,.4,.6,.9]){const b=Buffer.alloc(9);b[0]=25;b.writeDoubleLE(v,1);ld(layer,4,b)}
  vi(layer,40);vi(layer,E);const o=[];ld(o,3,layer);return Buffer.from(o)}
const h={};
h.start=async({html,port=8123,mobile=false,dpr=1.5,map='pictorial',night=false,tileDelay=300,store={}})=>{
  const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=u==='/index.html'?html:ROOT+u;fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png'}[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(port);
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
  const cx=await br.newContext(mobile?{viewport:{width:400,height:820},deviceScaleFactor:2.6,hasTouch:true,isMobile:true}:{viewport:{width:1450,height:690},deviceScaleFactor:dpr});
  const pg=await cx.newPage(),st={asked:0,errs:[]};pg.on('pageerror',e=>st.errs.push(e.message.slice(0,200)));
  await pg.route(u=>u.hostname!=='localhost',async r=>{const u=r.request().url(),m=u.match(/relative\/(\d+)\/(\d+)\/(\d+)\.pbf/);if(!m)return r.abort();st.asked++;await new Promise(d=>setTimeout(d,st.delay??tileDelay));r.fulfill({body:tile(+m[1],+m[2],+m[3]),headers:{'access-control-allow-origin':'*'}}).catch(()=>{})});
  await pg.goto(`http://localhost:${port}/?map=${map}`);
  st.keys=await pg.evaluate(()=>Object.keys(localStorage));
  return{pg,cx,br,st,srv,stop:async()=>{await br.close();srv.close()}};
};
// each visible picture's own points per screen point (1 = sharp)
h.probe=pg=>pg.evaluate(()=>{let best=0;const out={z:+map.getZoom().toFixed(2)};
  for(const c of document.querySelectorAll('.leaflet-map-pane canvas')){const r=c.getBoundingClientRect(),pane=c.closest('.leaflet-pane')?.className.match(/leaflet-(\w+)-pane/)?.[1]||'?';
    if(c===document.querySelector('.leaflet-decor-pane canvas'))continue; // the far picture, always underneath
    let o=1;for(let e=c;e&&e.id!=='map';e=e.parentElement)o*=+getComputedStyle(e).opacity;if(!o||!r.width||(c.width===300&&c.height===150)||r.right<0||r.bottom<0||r.left>innerWidth||r.top>innerHeight||getComputedStyle(c).display==='none')continue;
    const s=+(c.width/r.width/Math.min(devicePixelRatio,99)).toFixed(2);const k=pane;(out[k]??=[]).includes(s)||out[k].push(s);if(k==='decor'&&r.left<=20&&r.right>=innerWidth-20&&r.top<=110&&r.bottom>=innerHeight-20&&o>.9)best=Math.max(best,s)}
  if(best)out.decor=[best];
  return out});
const[,,maps='pictorial',phone]=process.argv,mob=phone?'1':'0',html=ROOT+'/index.html',port=8100+Math.floor(Math.random()*800),night=false;(async()=>{
for(const mp of maps.split(',')){const mobile=mob==='1',x=await h.start({html,map:mp,mobile,port:+port});const{pg,cx,st}=x;await pg.waitForTimeout(3500);
await pg.evaluate(n=>{localStorage.setItem('metroLive.traffic','true');localStorage.setItem('metroLive.buses','true');localStorage.setItem('metroLive.rail','true');if(n)localStorage.setItem('metroLive.night','true')},night);await pg.reload();await pg.waitForTimeout(3500);
const mid=mobile?[200,450]:[600,350],cdp=await cx.newCDPSession(pg);
const pinch=async(a,b,ms)=>{const pts=d=>[{x:mid[0]-d/2,y:mid[1],id:1},{x:mid[0]+d/2,y:mid[1],id:2}],n=Math.round(ms/25);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(a)});for(let i=1;i<=n;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(a+(b-a)*i/n)});await pg.waitForTimeout(25)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
const go=z=>pg.evaluate(z=>map.setView([38.9108,-77.0055],z,{animate:false}),z);
const btn=async(d,n,gap)=>{for(let i=0;i<n;i++){await pg.evaluate(d=>document.querySelector('.leaflet-control-zoom-'+d).click(),d);await pg.waitForTimeout(gap)}};
const acts={
 'button in x1':[16,()=>btn('in',1,0)],'buttons in fast x6':[14,()=>btn('in',6,120)],'buttons out fast x5':[17,()=>btn('out',5,120)],
 'set view 14 to 17.5':[14,()=>pg.evaluate(()=>map.setView([38.9068,-77.0035],17.5))],
 'trip fit':[13,()=>pg.evaluate(()=>map.fitBounds([[38.9128,-77.0071],[38.8973,-77.0064]],{maxZoom:16}))],
 'jump far':[16,()=>pg.evaluate(()=>map.setView([38.88,-77.10],16.5))],
 'zoom while dragging after':[15,async()=>{await btn('in',2,150);await pg.mouse.move(...mid);await pg.mouse.down();await pg.mouse.move(mid[0]-150,mid[1]-60,{steps:8});await pg.mouse.up()}],
 'out to widest':[13,()=>btn('out',6,200)],
 ...(mobile?{'pinch in':[15,()=>pinch(80,220,500)],'pinch in deep':[14.5,async()=>{await pinch(60,330,600);await pinch(60,330,600)}],'pinch out':[17,()=>pinch(320,90,500)],'pinch in small':[16,()=>pinch(100,130,400)],'double tap':[16,async()=>{await pg.touchscreen.tap(...mid);await pg.waitForTimeout(80);await pg.touchscreen.tap(...mid)}]}
 :{'wheel in':[16,async()=>{await pg.mouse.move(...mid);await pg.mouse.wheel(0,-100)}],'wheel in x5':[14,async()=>{await pg.mouse.move(...mid);for(let i=0;i<5;i++){await pg.mouse.wheel(0,-100);await pg.waitForTimeout(180)}}],'wheel out x4':[17,async()=>{await pg.mouse.move(...mid);for(let i=0;i<4;i++){await pg.mouse.wheel(0,100);await pg.waitForTimeout(180)}}],'wheel in out':[16,async()=>{await pg.mouse.move(...mid);await pg.mouse.wheel(0,-150);await pg.waitForTimeout(300);await pg.mouse.wheel(0,150)}],'double click':[16,()=>pg.mouse.dblclick(...mid)]})};
for(const[k,[z,run]]of Object.entries(acts)){await go(z);await pg.waitForTimeout(1800);await run();const t0=Date.now();let last={},bad={};
  while(Date.now()-t0<4500){const p=await h.probe(pg);bad={};for(const[n,v]of Object.entries(p))if(n!=='z'&&Math.min(...v)<(n==='decor'||n==='labels'?.66:.7)){bad[n]=v;last[n]=Date.now()-t0}last.z=p.z;if(!Object.keys(bad).length&&Date.now()-t0>1500+Math.max(0,...Object.entries(last).filter(e=>e[0]!=='z').map(e=>e[1])))break;await pg.waitForTimeout(60)}
  const{z:zz,...l}=last;console.log(mp,k.padEnd(26),'z'+z+'>'+zz,'sharp after ms',JSON.stringify(l),Object.keys(bad).length?'NEVER '+JSON.stringify(bad):'')}
console.log(mp,'tiles asked',st.asked,st.errs);await x.stop()}})()
