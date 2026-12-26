// The District's legal line, from DC GIS ("DC Boundary" layer), thinned to about 20 m. On the
// Potomac it runs along the Virginia shore, not down the middle of the river.
// Pairs are ten-thousandths of a degree north of 38 and east of -77.
function dcLine(){return '9344 -1198,9339 -1190,9321 -1175,9282 -1160,9274 -1149,9247 -1127,9216 -1085,9200 -1068,9176 -1056,9161 -1043,9147 -1036,9133 -1035,9127 -1030,9111 -1007,9076 -966,9034 -881,9023 -828,9025 -792,9011 -734,9012 -706,9003 -687,8992 -676,8981 -676,8972 -672,8945 -660,8937 -652,8911 -645,8903 -638,8896 -644,8885 -642,8840 -609,8807 -590,8803 -579,8803 -553,8797 -541,8789 -538,8790 -535,8766 -515,8739 -517,8716 -502,8713 -492,8720 -465,8724 -462,8730 -465,8740 -464,8749 -472,8756 -458,8731 -424,8712 -405,8697 -395,8667 -380,8651 -377,8643 -379,8637 -404,8637 -425,8634 -428,8632 -417,8624 -404,8627 -399,8632 -398,8633 -381,8613 -376,8611 -368,8598 -354,8577 -342,8550 -328,8523 -323,8501 -322,8501 -320,8445 -331,8428 -339,8401 -346,8394 -368,8393 -389,8395 -418,8398 -430,8406 -434,8402 -439,8402 -447,8412 -461,8413 -479,8406 -475,8405 -464,8401 -459,8399 -465,8385 -454,8361 -451,8358 -456,8358 -451,8335 -442,8332 -445,8334 -438,8315 -433,8311 -427,8315 -419,8333 -426,8337 -419,8321 -391,8302 -378,8246 -388,8236 -401,8234 -411,8221 -407,8215 -396,8207 -400,8200 -397,8193 -388,8189 -391,8156 -381,8148 -361,8006 -392,7916 -390,8929 909,9960 -410,9344 -1198'.split(',').map(p=>{const[a,b]=p.split(' ');return[38+a/1e4,-77+b/1e4]})}
// The ten mile square of 1791, which took in Alexandria and Arlington until 1846. The 1801 map shows it.
const DIAMOND=[[38.9960,-77.0410],[38.8929,-76.9092],[38.7903,-77.0406],[38.8932,-77.1723]];
// The Lincoln Memorial Reflecting Pool, outline from DC GIS ("Waterbodies - 2023"). It is ordinary
// map water, filled and edged like the rest, from the zoom where it is wide enough not to be a sliver.
function poolRing(){return [[38.88964,-77.04115],[38.88952,-77.04824],[38.88908,-77.04824],[38.88917,-77.04168],[38.88915,-77.04116],[38.88918,-77.04111],[38.88962,-77.04112]]}
// Water is stored as steps in hundred-thousandths of a degree.
const unpackWater=r=>{let y=0,x=0;const o=[];for(let i=0;i<r.length;i+=2)o.push([(y+=r[i])/1e5,(x+=r[i+1])/1e5]);return o};
GEO.WATER=GEO.WATER.map(unpackWater);GEO.STREAMS=GEO.STREAMS.map(unpackWater);
// ── Reagan National, drawn like an airfield on a street map (data: tools/airport.py) ──
const AIR=(()=>{const a=GEO.AIR,all=k=>a[k].map(unpackWater);return{field:unpackWater(a.field),aprons:all('aprons'),taxi:all('taxi'),buildings:all('buildings'),
  runways:a.runways.map(([one,two,r])=>({one,two,ends:unpackWater(r)})),gates:a.gates,names:a.names}})();
function airPath(g,at,rings,shut){g.beginPath();for(const r of rings){r.forEach((c,i)=>{const p=at(...c);i?g.lineTo(...p):g.moveTo(...p)});if(shut)g.closePath()}}
function drawAirfield(g,z,at,s){ // widths are the real ones in metres, turned into pixels
  if(z<12)return;const px=m=>m*2**z/121900,o=at(...AIR.field[0]);if(Math.abs(o[0])>6000||Math.abs(o[1])>6000)return;
  g.save();g.lineJoin='round';g.lineCap='butt';
  if(z>=13){airPath(g,at,AIR.aprons,true);g.fillStyle=s.apron;g.fill();g.strokeStyle=s.edge;g.lineWidth=.7;g.stroke();
    airPath(g,at,AIR.taxi);g.lineWidth=Math.max(1,px(23))+1.4;g.stroke();g.strokeStyle=s.apron;g.lineWidth=Math.max(1,px(23));g.stroke();
    if(z>=15){g.strokeStyle=s.lead;g.lineWidth=1;g.stroke()}}
  for(const r of AIR.runways){const w=Math.max(2,px(46));airPath(g,at,[r.ends]);g.strokeStyle=s.edge;g.lineWidth=w+1.6;g.stroke();g.strokeStyle=s.runway;g.lineWidth=w;g.stroke();
    if(z>=13.5){g.strokeStyle=s.paint;g.lineWidth=Math.max(.8,px(2));g.setLineDash([px(36),px(24)]);g.stroke();g.setLineDash([])}}
  const text=(t,x,y,size,turn=0)=>{g.save();g.translate(x,y);g.rotate(turn);g.font=`700 ${size}px ${s.font}`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=3;g.strokeStyle=s.halo;g.strokeText(t,0,0);g.fillStyle=s.text;g.fillText(t,0,0);g.restore()};
  if(z>=14)for(const r of AIR.runways){const p=r.ends.map(c=>at(...c)),turn=Math.atan2(p[1][0]-p[0][0],p[0][1]-p[1][1]),d=12,ux=Math.sin(turn),uy=-Math.cos(turn);
    text(r.one,p[0][0]-ux*d,p[0][1]-uy*d,11,turn);text(r.two,p[1][0]+ux*d,p[1][1]+uy*d,11,turn+Math.PI)}
  if(z>=13){airPath(g,at,AIR.buildings,true);g.fillStyle=s.building;g.fill();g.strokeStyle=s.wall;g.lineWidth=1;g.stroke()}
  if(z>=15){const taken=[],size=z>=17?11:9; // a gate's number is left off where it would sit on another
    for(const[y,x,n]of AIR.gates){const p=at(y,x);g.fillStyle=s.text;g.beginPath();g.arc(...p,z>=16?2.4:1.6,0,7);g.fill();
      const w=n.length*size*.62;if(z<16||taken.some(q=>Math.abs(q[0]-p[0])<(q[2]+w)/2+1&&Math.abs(q[1]-p[1])<size))continue;taken.push([...p,w]);text(n,p[0],p[1]-8,size)}
    for(const[y,x,n]of AIR.names){const p=at(y,x);text(n,p[0]+(z<16?36:0),p[1],z>=16?14:11)}} // clear of the rails beside them
  g.restore();
}
// ── The background is inked off to one side ──
// The background is thousands of lines, and drawing them on the page held it still for about a second at
// every zoom. So the strokes are only noted down here, a worker draws them on a canvas of its own, on the
// processor, and hands back the finished picture. Until then the last picture stays up, stretched to fit.
class Trace{ // a path as plain numbers, one list for each unbroken line
  lines=[];
  moveTo(x,y){this.lines.push([x,y])}
  lineTo(x,y){this.lines.at(-1)?.push(x,y)}
  real(){const p=new Path2D();for(const l of this.lines){p.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)p.lineTo(l[i],l[i+1])}return p}
}
// plays the noted strokes back onto a real canvas; also runs inside the worker, so it must stand alone
function replay(g,job,grain){
  const made=job.paths.map(lines=>{const p=new Path2D();for(const l of lines){p.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)p.lineTo(l[i],l[i+1])}return p});
  let paper;
  for(const[name,...a]of job.ops){
    if(name==='='){g[a[0]]=a[1]?.grain?(paper??=g.createPattern(grain,a[1].grain)):a[1];continue}
    g[name](...a.map(v=>v?.path===undefined?v:made[v.path]));
  }
}
function inker(canvas){
  let ops=[],paths=[],seen=new Map(),busy=false,next=null,drawn=null,worker=null,grain=null;
  const pen={};
  for(const n of'save restore scale translate rotate setTransform beginPath closePath moveTo lineTo arc rect fill stroke clip fillRect strokeRect fillText strokeText setLineDash'.split(' '))
    pen[n]=(...a)=>{ops.push([n,...a.map(v=>{if(!(v instanceof Trace))return v;if(!seen.has(v))seen.set(v,paths.push(v.lines)-1);return{path:seen.get(v)}})])};
  for(const n of'fillStyle strokeStyle lineWidth lineJoin lineCap globalAlpha font textAlign textBaseline letterSpacing'.split(' '))
    Object.defineProperty(pen,n,{set:v=>{ops.push(['=',n,v])}});
  pen.createPattern=(image,repeat)=>{grain=image;return{grain:repeat}};
  pen.begin=()=>{ops=[];paths=[];seen=new Map()};
  // where the picture on screen belongs, at whatever zoom the map is now
  const spot=()=>map.latLngToLayerPoint(drawn.nw);
  const place=()=>{if(drawn)L.DomUtil.setTransform(canvas,spot().round(),map.getZoomScale(map.getZoom(),drawn.z))};
  map.on('zoom viewreset',place);
  map.on('zoomanim',e=>{if(drawn)L.DomUtil.setTransform(canvas,map._latLngToNewLayerPoint(drawn.nw,e.zoom,e.center),map.getZoomScale(e.zoom,drawn.z))});
  canvas.classList.add('leaflet-zoom-animated');
  const show=(picture,job)=>{
    canvas.width=picture.width;canvas.height=picture.height;canvas.style.width=job.W+'px';canvas.style.height=job.H+'px';
    canvas.getContext('2d').drawImage(picture,0,0);picture.close?.();drawn=job.at;place();canvas.dataset.inked=1;
  };
  const here=job=>{const c=document.createElement('canvas');c.width=job.W*job.dpr;c.height=job.H*job.dpr;replay(c.getContext('2d'),job,grain);show(c,job)};
  const send=job=>{
    if(!worker)return here(job);
    busy=job;let skin=null;
    if(grain&&!job.sentGrain)skin=grain.getContext('2d').getImageData(0,0,grain.width,grain.height);
    worker.postMessage({W:job.W,H:job.H,dpr:job.dpr,ops:job.ops,paths:job.paths,skin});
  };
  try{
    if(typeof OffscreenCanvas!=='function'||!window.createImageBitmap)throw 0;
    const code=`${replay};let grain;onmessage=({data:job})=>{
      if(job.skin){grain=new OffscreenCanvas(job.skin.width,job.skin.height);grain.getContext('2d').putImageData(job.skin,0,0)}
      const c=new OffscreenCanvas(job.W*job.dpr,job.H*job.dpr),g=c.getContext('2d',{willReadFrequently:true});
      replay(g,job,grain);const picture=c.transferToImageBitmap();postMessage(picture,[picture])}`;
    worker=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
    worker.onmessage=e=>{const job=busy;busy=false;if(next){const n=next;next=null;send(n)}
      if(job)show(e.data,job)};
    worker.onerror=()=>{const job=next||busy;worker=null;busy=next=null;if(job)here(job)}; // draw on the page instead
  }catch{worker=null}
  // the strokes are all noted: draw them. Only the newest waits if the worker is still on the last one.
  pen.end=(W,H,dpr,nw)=>{const job={W,H,dpr,ops,paths,at:{nw,z:map.getZoom()}};busy?next=job:send(job)};
  return pen;
}

function blackBase(){
// ── Base map: parks, water and large streets, drawn from data in this file ──
// These are inked in the worker with everything else in the background: as map layers of their own they
// were redrawn on the page at every zoom, which held it still for up to two seconds.
function styleRoads(){} // drawn afresh with the rest each time
const roadSets=[r=>r[1],r=>!r[1]&&GRAND.test(r[0]),r=>!r[1]&&!GRAND.test(r[0])&&MALL.test(r[0]),r=>!r[1]&&!GRAND.test(r[0])&&!MALL.test(r[0])].map((f,i)=>({least:[0,12,14,16][i],lines:GEO.ROADS.filter(f).flatMap(r=>r[2])}));
function* ground(g,z,W,H,at){
  const trace=(rings,shut)=>{const t=new Trace();for(const r of rings){const q=r.map(c=>at(...c));let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of q){a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])}
    if(c<-20||d<-20||a>W+20||b>H+20)continue;q.forEach((p,i)=>i?t.lineTo(...p):t.moveTo(...p));if(shut)t.lineTo(...q[0])}return t};
  const fill=(rings,color,rule)=>{g.fillStyle=color;g.fill(trace(rings,true),rule||'nonzero')};
  g.lineJoin=g.lineCap='round';
  if(MOD.dcFill)fill([dcLine()],MOD.dcFill);
  fill(GEO.PARKS.flat(),MOD.park,'evenodd');
  const w=z<11?.6:z<12?.8:z<13?1:z<14?1.7:z<15?3.4:5;
  if(labelsOn.streets&&z>=13){g.strokeStyle=MOD.road[0];g.lineWidth=w;g.setLineDash([w*1.2+2,w+3]);g.lineCap='butt';g.stroke(trace(GEO.TUNNELS));g.setLineDash([]);g.lineCap='round'}
  yield;fill(GEO.WATER,MOD.water,'evenodd');yield;
  if(z>=14)fill([poolRing()],MOD.water);
  if(z>=13){g.strokeStyle=MOD.water;g.lineWidth=z<14?1:z<15?1.6:z<16?2.5:4;g.stroke(trace(GEO.STREAMS))}
  if(labelsOn.streets)roadSets.forEach(({least,lines},i)=>{if(z<least)return;g.strokeStyle=MOD.road[i];g.lineWidth=i?w:w*1.3;g.stroke(trace(lines))});
  if(labelsOn.streets){g.lineCap='butt'; // bridges: a dark edge lifts the deck off the water
    for(const hw of[0,1]){if(!hw&&z<12)continue;const t=trace(GEO.BRIDGES.filter(b=>b[0]===hw).map(b=>b[1])),d=hw?w*1.3:w;
      g.strokeStyle=MOD.land;g.lineWidth=d+(z<13?1.2:2.4);g.stroke(t);g.strokeStyle=MOD.road[0];g.lineWidth=d;g.stroke(t)}
    for(const o of GEO.OVER){const t=trace([o[1]]),d=o[0]?w*1.3:w;g.strokeStyle=MOD.land;g.lineWidth=d+4;g.stroke(t);g.strokeStyle=MOD.road[0];g.lineWidth=d;g.stroke(t)}
    const r=trace(GEO.RAIL),q=z<14?4:7;g.strokeStyle='#8c9ab8';g.lineWidth=q+2;g.stroke(r);g.strokeStyle=MOD.land;g.lineWidth=q;g.stroke(r);g.strokeStyle='#8c9ab8';g.setLineDash([2,4]);g.stroke(r);g.setLineDash([]);
    const m=trace(GEO.METRO),mw=z<14?20:z<15?28:36;g.strokeStyle='#8c9ab8';g.lineWidth=mw+3;g.stroke(m);g.strokeStyle='#46557a';g.lineWidth=mw;g.stroke(m);
    g.lineCap='round'}
  yield;
}
const dc=map.createPane('decor').appendChild(document.createElement('canvas')),dx=inker(dc);
map.getPane('decor').style.cssText+='z-index:160;pointer-events:none';
function* drawDecor(W,H,dpr,at){ // the airfield and the District line
  dx.begin();dx.setTransform(dpr,0,0,dpr,0,0);
  const z=map.getZoom();yield*ground(dx,z,W,H,at);
  const s=NIGHT?{grass:'#10170d',apron:'#1c1c1c',edge:'#3a322c',lead:'#6d5a20',runway:'#3b3b3b',paint:'#cfc9c2',building:'#2e2823',wall:'#6b5a4d',text:'#d8cfc6',halo:'#000'}
    :{grass:'#1d4038',apron:'#2e3b58',edge:'#60709a',lead:'#b39a4c',runway:'#4d5976',paint:'#e8edf7',building:'#48577a',wall:'#93a2c6',text:'#fbf4e2',halo:'#121a2b'};
  if(z>=12){airPath(dx,at,[AIR.field],true);dx.globalAlpha=.5;dx.fillStyle=s.grass;dx.fill();dx.globalAlpha=1;drawAirfield(dx,z,at,{...s,font:'system-ui,sans-serif'})}
  dx.strokeStyle=MOD.dc;dx.lineWidth=1.2;dx.setLineDash([2,6]);dx.lineCap='round';dx.beginPath();dcLine().forEach((c,i)=>{const p=at(...c);i?dx.lineTo(...p):dx.moveTo(...p)});dx.stroke();
}
  return{dc,dx,styleRoads,drawDecor};
}
function paperBase(){
// ── Base map: paper, city blocks, woods and water, engraved on one canvas ──
const dc=map.createPane('decor').appendChild(document.createElement('canvas')),dx=inker(dc);
map.getPane('decor').style.cssText+='z-index:160;pointer-events:none';
function styleRoads(){} // roads are part of the engraving
const BLOCKS=GEO.BLOCKS.map(r=>{let y=0,x=0;const o=[];for(let i=0;i<r.length;i+=2)o.push([(y+=r[i])/1e5,(x+=r[i+1])/1e5]);return o});
const within=(rings,y,x)=>{let c=false;for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][0]>y!==r[j][0]>y&&x<(r[j][1]-r[i][1])*(y-r[i][0])/(r[j][0]-r[i][0])+r[i][1])c=!c;return c};
let rn=7;const rnd=()=>(rn=rn*16807%2147483647)/2147483647;
const TREES=[];
const WET=GEO.WATER.map(r=>{let a=90,b=180,c=-90,d=-180;for(const[y,x]of r){a=Math.min(a,y);c=Math.max(c,y);b=Math.min(b,x);d=Math.max(d,x)}return{r,a,b,c,d}});
const wet=(y,x)=>within(WET.filter(w=>y>=w.a&&y<=w.c&&x>=w.b&&x<=w.d).map(w=>w.r),y,x);
GEO.PARKS.forEach(p=>{const q=p[0],ys=q.map(c=>c[0]),xs=q.map(c=>c[1]);if(metres([Math.min(...ys),Math.min(...xs)],[Math.max(...ys),Math.max(...xs)])<700)return;
  for(let y=Math.min(...ys);y<Math.max(...ys);y+=.0012)for(let x=Math.min(...xs);x<Math.max(...xs);x+=.0016){const a=y+rnd()*.0009,b=x+rnd()*.0013;if(within(p,a,b)&&!wet(a,b)&&!(a>38.8888&&a<38.8900&&b>-77.0486&&b<-77.0408)&&Math.sin(a*900)+Math.sin(b*700+a*300)>-.35)TREES.push([a,b,rnd()])}});
TREES.sort((a,b)=>b[0]-a[0]);
const grain=document.createElement('canvas');grain.width=grain.height=320;{const g=grain.getContext('2d');for(let i=0;i<900;i++){g.globalAlpha=rnd()*(NIGHT?.1:.16);g.fillStyle=C.speck;const r=rnd()<.02?1.6:.8;g.fillRect(rnd()*320,rnd()*320,r*(1+rnd()*3),r)}}
function rose(g,x,y,r){
  const star=(n,o,i,turn,a,b)=>{for(let k=0;k<n;k++){const t=turn+k*2*Math.PI/n,p=[x+Math.sin(t)*o,y-Math.cos(t)*o];for(const s of[-1,1]){const q=t+s*Math.PI/n;g.fillStyle=s<0?a:b;g.beginPath();g.moveTo(x,y);g.lineTo(...p);g.lineTo(x+Math.sin(q)*i,y-Math.cos(q)*i);g.closePath();g.fill();g.stroke()}}};
  g.save();g.lineWidth=.9;g.strokeStyle=C.ink;g.lineJoin='round';
  for(const[k,f]of[[1,C.cream],[.9,C.red],[.8,C.cream]]){g.fillStyle=f;g.beginPath();g.arc(x,y,r*k,0,7);g.fill();g.stroke()}
  for(let k=0;k<32;k++){const t=k*Math.PI/16;g.beginPath();g.moveTo(x+Math.sin(t)*r*.8,y-Math.cos(t)*r*.8);g.lineTo(x+Math.sin(t)*r*.9,y-Math.cos(t)*r*.9);g.stroke()}
  star(8,r*.66,r*.2,Math.PI/8,'#3c6491',C.cream);star(4,r*.76,r*.2,Math.PI/4,C.red,C.cream);star(4,r*1.12,r*.2,0,NIGHT?C.ink:'#22160d',C.cream);
  g.fillStyle='#d9a93c';g.beginPath();g.arc(x,y,r*.1,0,7);g.fill();g.stroke();
  g.fillStyle=C.red;g.beginPath();const n=y-r*1.12;g.moveTo(x,n-r*.42);g.quadraticCurveTo(x+r*.16,n-r*.2,x,n-r*.02);g.quadraticCurveTo(x-r*.16,n-r*.2,x,n-r*.42);g.fill();g.stroke();
  for(const s of[-1,1]){g.beginPath();g.moveTo(x,n-r*.06);g.quadraticCurveTo(x+s*r*.1,n-r*.3,x+s*r*.24,n-r*.24);g.quadraticCurveTo(x+s*r*.28,n-r*.12,x+s*r*.16,n-r*.1);g.quadraticCurveTo(x+s*r*.1,n-r*.14,x,n-r*.02);g.fill();g.stroke()}
  g.restore();
}
function star8(g,x,y,r){ // the plain black and white star of a surveyor's map
  g.save();g.strokeStyle=g.fillStyle=C.ink;g.lineWidth=.9;g.lineJoin='round';
  for(const[turn,o]of[[Math.PI/4,.72],[0,1.1]])for(let k=0;k<4;k++){const t=turn+k*Math.PI/2;for(const s of[-1,1]){const q=t+s*Math.PI/4;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(t)*r*o,y-Math.cos(t)*r*o);g.lineTo(x+Math.sin(q)*r*.24,y-Math.cos(q)*r*.24);g.closePath();g.fillStyle=s>0?C.ink:C.cream;g.fill();g.stroke()}}
  g.fillStyle=C.ink;g.textAlign='center';g.textBaseline='middle';g.font=`600 ${Math.max(10,r*.36)}px ${ROMAN}`;[['N',0,-1],['E',1,0],['S',0,1],['W',-1,0]].forEach(([n,a,b])=>g.fillText(n,x+a*r*1.36,y+b*r*1.36));g.restore();
}
function atom(g,x,y,r){ // a starburst, straight off a motel sign
  g.save();g.lineCap='round';g.strokeStyle=C.ink;g.lineWidth=1.4;
  for(let k=0;k<16;k++){const t=k*Math.PI/8,o=k%4?(k%2?.62:.85):1.12;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(t)*r*o,y-Math.cos(t)*r*o);g.stroke();if(k%2){g.fillStyle=k%4===1?'#f4bf3a':C.red;g.beginPath();g.arc(x+Math.sin(t)*r*o,y-Math.cos(t)*r*o,r*.075,0,7);g.fill()}}
  for(let k=0;k<4;k++){const t=k*Math.PI/2;g.fillStyle=k?'#2b8f96':C.red;g.beginPath();g.moveTo(x+Math.sin(t)*r*1.12,y-Math.cos(t)*r*1.12);g.lineTo(x+Math.cos(t)*r*.15,y+Math.sin(t)*r*.15);g.lineTo(x-Math.cos(t)*r*.15,y-Math.sin(t)*r*.15);g.fill()}
  g.fillStyle=C.cream;g.beginPath();g.arc(x,y,r*.16,0,7);g.fill();g.stroke();
  g.fillStyle=C.ink;g.textAlign='center';g.textBaseline='middle';g.font=`700 ${Math.max(11,r*.4)}px ${JOST}`;g.fillText('N',x,y-r*1.42);g.restore();
}
function* drawDecor(W,H,dpr,at){
  dx.begin();dx.setTransform(dpr,0,0,dpr,0,0);
  const g=dx,z=map.getZoom(),k=2**(z-13);
  g.lineJoin=g.lineCap='round';g.fillStyle=C.land;g.fillRect(0,0,W,H);
  const near=q=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of q){a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])}return c>-20&&d>-20&&a<W+20&&b<H+20};
  const path=(rings,shut)=>{const p=new Trace();for(const r of rings){const q=r.map(c=>at(...c));if(!near(q))continue;q.forEach((c,i)=>i?p.lineTo(...c):p.moveTo(...c));if(shut)p.lineTo(...q[0])}return p};
  const parks=path(GEO.PARKS.flat(),true);yield;const water=path(z>=14?[...GEO.WATER,poolRing()]:GEO.WATER,true);
  // blocks first, then every street as an ink line with a paper line laid inside it
  yield;const blocks=path(BLOCKS,true),close=z>=14,sw=close?2.2:Math.max(.7,2.1*k);
  g.fillStyle=C.block;g.fill(blocks);yield;
  if(z>=12){airPath(g,at,[AIR.field],true);g.fillStyle=C.park;g.fill()}
  const roads=labelsOn.streets?[0,1].map(big=>path(GEO.ROADS.filter(r=>(r[1]||GRAND.test(r[0])||close&&MALL.test(r[0])?1:0)===big&&(big||z>=12&&!close)).flatMap(r=>r[2]))):[],rw=close?6*k**.35:Math.max(1.1,2.6*k**.8);
  if(z>=12){g.strokeStyle=C.ink;g.lineWidth=sw+(close?.7:z>=13?1.1:.5);g.globalAlpha=close?T.outline*.3:z>=13?T.outline:T.outline/2;g.stroke(blocks);g.globalAlpha=1}
  if(z>=12){g.strokeStyle=C.street;g.lineWidth=sw;g.stroke(blocks)}
  g.fillStyle=C.park;g.fill(parks,'evenodd');g.strokeStyle=C.faint;g.lineWidth=.8;g.stroke(parks);
  roads.forEach((r,i)=>{g.strokeStyle=C.ink;g.globalAlpha=C.road?.22:.7;g.lineWidth=rw*(i?1.25:.8)+1.1;g.stroke(r);g.globalAlpha=1});
  g.strokeStyle=C.street;
  roads.forEach((r,i)=>{g.strokeStyle=i&&C.road||C.street;g.lineWidth=rw*(i?1.25:.8);g.stroke(r)});
  // tunnels: a broken line, drawn before the water so that pools and rivers lie over it
  if(labelsOn.streets&&z>=13){const t=path(GEO.TUNNELS);g.lineCap='butt';g.setLineDash([rw+2,rw*.8+2]);g.strokeStyle=C.road||C.ink;g.globalAlpha=C.road?.6:.3;g.lineWidth=rw*.8;g.stroke(t);g.globalAlpha=1;g.setLineDash([]);g.lineCap='round'}
  yield;
  // water, with engraver's lines echoing the shore
  g.fillStyle=C.water;g.fill(water,'evenodd');
  if(z>=13){ // creeks and canals, inked on both banks
    const runs=path(GEO.STREAMS),k=z<14?1:z<15?1.5:z<16?2.4:3.8;g.strokeStyle=C.ink;g.lineWidth=k+1.2;g.stroke(runs);g.strokeStyle=C.water;g.lineWidth=k;g.stroke(runs)}
  g.save();g.clip(water,'evenodd');
  for(let i=z>=12?4:2;i>0;i--){const o=i*(z>=14?5:3.6)+i*i*.5;g.strokeStyle=C.wave;g.globalAlpha=(1.05-i*.2)*T.waves;g.lineWidth=2*o+1;g.stroke(water);g.globalAlpha=1;g.strokeStyle=C.water;g.lineWidth=2*o-1;g.stroke(water)}
  g.restore();
  g.strokeStyle=C.ink;g.lineWidth=1.3;g.stroke(water);
  if(labelsOn.streets){ // bridges go on after the water, inked on both sides
    g.lineCap='butt';
    for(const big of[0,1]){if(!big&&z<12)continue;const t=path(GEO.BRIDGES.filter(b=>+!!(b[0]||GRAND.test(b[2]))===big).map(b=>b[1])),d=rw*(big?1.25:.8);
      g.strokeStyle=C.ink;g.lineWidth=d+(z<13?1.4:2.2);g.stroke(t);g.strokeStyle=big&&C.road||C.street;g.lineWidth=d;g.stroke(t)}
    g.lineCap='round'}
  { g.lineCap='butt';
    if(labelsOn.streets){for(const o of GEO.OVER){const big=+!!(o[0]||GRAND.test(o[2]));if(close&&!big)continue;const t=path([o[1]]),d=rw*(big?1.25:.8);
      g.strokeStyle=C.ink;g.lineWidth=d+3;g.stroke(t);g.strokeStyle=big&&C.road||C.street;g.lineWidth=d;g.stroke(t)}}
    const r=path(GEO.RAIL),w=z<14?4:7;g.strokeStyle=C.ink;g.lineWidth=w+2.4;g.stroke(r);g.strokeStyle=C.land;g.lineWidth=w;g.stroke(r);g.strokeStyle=C.ink;g.setLineDash([2,4]);g.stroke(r);g.setLineDash([]);
    const m=path(GEO.METRO),mw=z<14?20:z<15?28:36;g.strokeStyle=C.ink;g.lineWidth=mw+3;g.stroke(m);g.strokeStyle=C.cream;g.lineWidth=mw;g.stroke(m);
    g.lineCap='round'}
  drawAirfield(g,z,at,{apron:C.street,edge:C.ink,lead:C.faint,runway:C.ink,paint:C.cream,building:C.red,wall:C.ink,text:C.ink,halo:C.land,font:'Georgia,serif'});
  yield;
  if(z>=12){ // woods: little round trees, shaded on the right
    const s=z>=15?2.5:z>=14?1.8:z>=13?1:.7;
    for(const[a,b,v]of TREES){if(z<13&&v>.4)continue;const[x,y]=at(a,b);if(x<0||y<0||x>W||y>H)continue;const r=(2+v*1.3)*s;
      g.fillStyle=C.park;g.strokeStyle=C.tree;g.lineWidth=.9;g.beginPath();g.moveTo(x-r,y);g.arc(x,y-r*.5,r,Math.PI*.9,Math.PI*2.1);g.fill();g.stroke();
      g.beginPath();g.moveTo(x+r*.45,y-r*1.1);g.lineTo(x+r*.45,y-r*.1);g.moveTo(x+r*.05,y-r*.7);g.lineTo(x+r*.05,y);g.moveTo(x,y);g.lineTo(x,y+r*.6);g.stroke()}
  }
  g.strokeStyle=C.red;g.globalAlpha=.75;g.lineWidth=1.6;g.setLineDash([9,4,2,4]);g.stroke(path([LOOK==='survey'?DIAMOND:dcLine()],true));g.setLineDash([]);g.globalAlpha=1;
  g.fillStyle=g.createPattern(grain,'repeat');g.fillRect(0,0,W,H);
}
  return{dc,dx,styleRoads,drawDecor,compassArt:({rose,atom,star:star8})[T.compass]};
}
const{dc,dx:baseInk,styleRoads,drawDecor,compassArt}=(LOOK==='modern'?blackBase:paperBase)();
