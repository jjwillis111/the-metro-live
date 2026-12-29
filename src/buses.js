// ── Live Metrobuses, off until switched on ────────────────────────
// Every bus WMATA can see, by way of relay/worker.js. There are hundreds, so farther out than zoom 14 each is only a
// small plain bus where it last reported (see farTake), changing into the drawn bus by 14.5. Over a name or a landmark a bus turns see-through; it passes behind Union Station. WMATA hears from each bus
// every 20 to 30 seconds, long enough to turn a corner, so a bus runs along its route's own line from one report to
// the next instead of cutting across blocks. That line is laid onto the streets as this map draws them (layLine), so
// a bus always sits on its street and points along it.
let busesOn=!!RELAY&&store.get('buses',false),busTimer=0,busBusy=false,busAt=0,busGot=0,busList=[],busNote='',busCredit=false;
const buses=new Map(),busGone=new Set(),busRoutes=new Map(),busQueue=[];
const busZoom=()=>Math.max(0,Math.min(1,(map.getZoom()-14)*2));
map.createPane('buses').style.cssText+='z-index:440;pointer-events:none'; // under the landmarks: for those passing behind Union Station
map.createPane('buspicked').style.cssText+='z-index:625;pointer-events:none'; // all the rest, over the names and stations
const busCv=map.getPane('buses').appendChild(document.createElement('canvas')),busInk=busCv.getContext('2d');
const pickCv=map.getPane('buspicked').appendChild(document.createElement('canvas')),pickInk=pickCv.getContext('2d');
const WORLD=156543.03*Math.cos(38.9*Math.PI/180); // metres in one pixel of the whole world at zoom 0

// ── Their pictures: side on, driving toward +x, in a box 40 long ──
const BUS_COLOR={
  modern:pick({line:'#0b1120',body:'#e9ddc3',trim:'#b9a988',glass:'#22304c',wheel:'#0b1120',lamp:'#fff3bf'},{line:'#000',body:'#d8c6b2',trim:'#93806f',glass:'#2b211b',wheel:'#17110d',lamp:'#fff3bf'}),
  pictorial:pick({line:'#22160d',body:'#b98550',trim:'#fbf0d2',glass:'#f7e3a6',wheel:'#efe2c0',lamp:'#f4cf5b'},{line:'#000',body:'#9a6b43',trim:'#d9c08c',glass:'#f7e3a6',wheel:'#6e5a3c',lamp:'#f4cf5b'}),
  survey:pick({line:'#2b1d14',body:'#a56a40',trim:'#f0d8b4',glass:'#2b1d14',wheel:'#d9b68c',lamp:'#5a3a24'},{line:'#000',body:'#a5744a',trim:'#d9b182',glass:'#1a1009',wheel:'#8a6841',lamp:'#c79f72'}),
  fifties:pick({line:'#39414a',body:'#5fb3ad',trim:'#fff6df',glass:'#2b343c',wheel:'#39414a',lamp:'#ffe58a'},{line:'#000',body:'#4a9a96',trim:'#efe6cc',glass:'#ffe9a8',wheel:'#222a30',lamp:'#ffe58a'})}[LOOK];
const busWheel=(x,y,r)=>['wheel',disc(x,y,r)],busPanes=(x,n,y,w,h,gap)=>['glass',Array.from({length:n},(_,i)=>`M${x+i*(w+gap)} ${y}h${w}v${h}h${-w}Z`).join('')];
const BUS_ART={
  modern:[['body','M-19 -9H15Q19 -9 19.5 -4L20 5Q20 7 18 7H-18Q-20 7 -20 5V-7Q-20 -9 -19 -9Z'],['trim','M-20 2.500H20V5H-20Z','flat'],busPanes(-17.5,4,-6,6.4,6,1.2),['glass','M13.5 -6H16.2Q17.6 -6 18 -3L18.4 0H13.5Z'],busWheel(-11.5,6.5,3.2),busWheel(11,6.5,3.2),['lamp',disc(18.6,3.7,1.1),'flat']],
  // 1926: an open-topped double decker with its stair behind
  pictorial:[['body','M-17 -4H8V6H-17Z'],['body','M8 -1H18Q20 0 20 3V6H8Z'],['trim','M-19 -6H10V-3.700H-19Z'],['','M-18 -6V-12H9V-6M-13 -12V-6M-8 -12V-6M-3 -12V-6M2 -12V-6M-17 5L-20 -3'],busPanes(-14.5,4,-2.2,4.2,4,1.2),busWheel(-10.5,6.5,4),busWheel(13.5,6.5,4),['lamp',disc(20,1,1.5)]],
  // 1801: the stage, behind a pair of horses
  survey:[['','M-1 3H13'],['body','M-19 -9Q-9 -12 0 -9L-2 3Q-9 6 -17 3Z'],['trim','M-20 -10.500Q-9 -13.500 1 -10.500L.5 -8.500Q-9 -11.500 -19.500 -8.500Z'],busPanes(-15,2,-6.5,4.4,4.6,2),['lamp','M4 -2Q8 -4 13 -2L16 -8L20 -6L18.5 -4L16.5 1Q15 3 14.5 9H13.2L13 3H7L5.5 9H4.2L4 3Q3 0 4 -2Z'],busWheel(-14.5,5,4.6),busWheel(-3.5,6,3.6)],
  fifties:[['body','M-14 -9H11Q18 -9 19.5 -2L20 5Q20 7 18 7H-18Q-20 7 -20 5V-2Q-20 -9 -14 -9Z'],['trim','M-14 -9H11Q16 -9 18.300 -5.500H-18.500Q-17 -9 -14 -9Z','flat'],['trim','M-20 2H20V3.600H-20Z','flat'],busPanes(-16.5,6,-5,3.9,5,1),['glass','M13.200 -5H16Q18 -3 18.300 0H13.200Z'],busWheel(-11.5,6.5,3.2),busWheel(11,6.5,3.2),['lamp',disc(18.8,4.6,1.2),'flat']]}[LOOK].map(([c,d,flat])=>[BUS_COLOR[c],new Path2D(d),flat]);
const busPics=new Map();
function busPic(l,dpr){ // inked once at each size, then stamped
  const key=l+' '+dpr;let c=busPics.get(key);if(c)return c;
  if(busPics.size>40)busPics.clear();
  const k=l/40*dpr*1.5;c=document.createElement('canvas');c.width=Math.ceil(48*k);c.height=Math.ceil(32*k);
  const g=c.getContext('2d');g.scale(k,k);g.translate(24,16);g.lineJoin=g.lineCap='round';g.strokeStyle=BUS_COLOR.line;
  g.lineWidth=3.2;for(const[f,p,flat]of BUS_ART)if(!flat)g.stroke(p); // a firm edge, to stand clear of the streets
  g.lineWidth=l<24?.8:1.1;for(const[f,p,flat]of BUS_ART){if(f){g.fillStyle=f;g.fill(p)}if(!flat)g.stroke(p)}
  busPics.set(key,c);return c;
}

// ── Farther out ──
// A chip for every bus, under Metro's lines. No route lines are fetched for these: each glides from one reported
// position to the next, which at this scale is within a few pixels of its street.
const farBuses=new Map();
let farTaken=null,farOn=false,farTakenAt=0;
function farTake(){
  const now=Date.now();
  // Panning and zooming call takeBuses too, but the far fleet does not depend on the view.
  if(farTaken===busList&&farOn===busesOn&&now-farTakenAt<15000)return;
  farTaken=busList;farOn=busesOn;farTakenAt=now;
  const t=performance.now(),seen=new Set();
  if(busesOn)for(const[id,lat,lng,route,,,,,age]of busList){
    if(now-busGot+age*1000>240000)continue;
    seen.add(id);const q=map.project([lat,lng],0);let d=farBuses.get(id);
    if(d&&Math.hypot(q.x-d.bx,q.y-d.by)*WORLD>1500){farBuses.set(id+' was',{...d,gone:true});d=null} // somewhere else altogether
    if(!d)farBuses.set(id,d={id,ax:q.x,ay:q.y,bx:q.x,by:q.y,t0:t,takes:1,g:0,show:0});
    else if(q.x!==d.bx||q.y!==d.by){
      const[x,y]=farSpot(d,t),heard=busGot-age*1000;
      if(Math.hypot(q.x-d.bx,q.y-d.by)*WORLD>25)d.g=Math.atan2(q.y-d.by,q.x-d.bx);
      Object.assign(d,{ax:x,ay:y,bx:q.x,by:q.y,t0:t,takes:Math.max(8000,Math.min(32000,heard-d.heard||20000))});
    }
    if(d.sx!==d.bx||d.sy!==d.by){d.sx=d.bx;d.sy=d.by;d.g=farWay(d)} // a new spot: turn it to its street
    d.route=route;d.ll=[lat,lng];d.heard=busGot-age*1000;d.gone=false;
  }
  for(const[id,d]of farBuses)if(!seen.has(id))d.gone=true;
}
// Which way the large street there runs, facing the way it last moved. Off the large streets, the way it moved.
function farWay(d){
  if(!plotted.has(ROADS)){plotted.add(ROADS);plotStreets(ROADS)}
  let near=null;for(const v of streetsBy(d.bx,d.by).values())if(!near||v[4]<near[4])near=v;
  return near?near[3]+(Math.cos(near[3]-d.g)<0?Math.PI:0):d.g;
}
function farSpot(d,now){const u=Math.min(1,(now-d.t0)/d.takes);return[d.ax+(d.bx-d.ax)*u,d.ay+(d.by-d.ay)*u]}
const farPics=new Map();
// Too small for each map's own artwork, so one plain bus in the map's colours: a tall box, a row of windows, two wheels.
const FAR_ART=[['body','M-19 -11H14Q19 -11 20 -5V6Q20 7 18.500 7H-18.500Q-20 7 -20 6V-9.500Q-20 -11 -19 -11Z'],
  busPanes(-16.5,3,-7.5,7,7,2),['glass','M12.500 -7.500H16Q17 -7 17.500 -4L18 -.500H12.500Z'],['wheel',disc(-10.5,7.5,4.6)],['wheel',disc(10.5,7.5,4.6)]].map(([c,d])=>[c,new Path2D(d)]);
function farPic(k,dpr){ // k times 10 pixels long before its outline, the size of the chips it replaced (9e5d52b)
  const key=k+' '+dpr;let c=farPics.get(key);if(c)return c;
  const n=k*dpr*10/40*1.5;c=document.createElement('canvas');c.width=Math.ceil(46*n);c.height=Math.ceil(30*n);
  const g=c.getContext('2d');g.scale(n,n);g.translate(23,15);g.lineJoin='round';g.strokeStyle=BUS_COLOR.line;
  for(const[f,p]of FAR_ART){g.lineWidth=f==='glass'?1:f==='wheel'?3.2:5.2;g.stroke(p);g.fillStyle=f==='wheel'?BUS_COLOR.line:BUS_COLOR[f];g.fill(p)}
  farPics.set(key,c);return c;
}
function drawFarBuses(s,o,W,H,dpr,a){
  const z=map.getZoom(),k=z>=13?1:z>=12?.85:z>=11?.7:.55,pic=farPic(k,dpr),pw=11.5*k,ph=7.5*k,now=performance.now();
  for(const d of farBuses.values()){
    const b=buses.get(d.id);if(!d.show||folded&&d.route!==busOpen?.route||busOpen?.id===d.id&&busOpen.set)continue;
    const alpha=soft(d.show)*(1-a*(b?.set?soft(b.show):0));if(alpha<.02)continue;
    const[wx,wy]=farSpot(d,now),x=wx*s-o.x,y=wy*s-o.y;if(x<-9||y<-9||x>W+9||y>H+9)continue;
    busInk.save();busInk.globalAlpha=alpha;busInk.translate(x,y);busInk.rotate(d.g);busInk.scale(1,Math.cos(d.g)<0?-1:1);busInk.drawImage(pic,-pw/2,-ph/2,pw,ph);busInk.restore();
  }
}

// ── The line each route follows ──
const STEP=8/WORLD; // a point every 8 metres
function busLine(q,temp){ // q: points in pixels of the whole world at zoom 0
  const x=[q[0].x],y=[q[0].y];
  for(let i=1;i<q.length;i++){const X=q[i].x-q[i-1].x,Y=q[i].y-q[i-1].y,k=Math.max(1,Math.ceil(Math.hypot(X,Y)/STEP));for(let j=1;j<=k;j++){x.push(q[i-1].x+X*j/k);y.push(q[i-1].y+Y*j/k)}}
  const n=x.length,d=new Float64Array(n);for(let i=1;i<n;i++)d[i]=d[i-1]+Math.hypot(x[i]-x[i-1],y[i]-y[i-1])*WORLD;
  return{x,y,d,n,temp,mx:Float64Array.from(x),my:Float64Array.from(y),ma:new Float64Array(n).fill(NaN),street:new Array(n)};
}
const lineWay=(L,i)=>{const a=Math.max(0,i-2),b=Math.min(L.n-1,i+2);return Math.atan2(L.y[b]-L.y[a],L.x[b]-L.x[a])};

// ── The streets as drawn, kept in squares for quick looking up ──
const PLOT=80/WORLD,plots=new Map(),plotted=new Set();let loose=0;
function plotStreets(roads){
  for(const r of roads)for(const l of r.lines){const name=r.name||'#'+ ++loose;let a=null;
    for(const c of l.pts){const b=map.project(c,0);
      if(a&&(a.x!==b.x||a.y!==b.y)){const s=[a.x,a.y,b.x,b.y,name];
        for(let i=Math.floor(Math.min(a.x,b.x)/PLOT);i<=Math.floor(Math.max(a.x,b.x)/PLOT);i++)for(let j=Math.floor(Math.min(a.y,b.y)/PLOT);j<=Math.floor(Math.max(a.y,b.y)/PLOT);j++){const k=i*1e6+j;(plots.get(k)||plots.set(k,[]).get(k)).push(s)}}
      a=b}}
}
function gatherStreets(){ // the large streets once, then each square of side streets as it comes
  if(!plotted.has(ROADS)){plotted.add(ROADS);plotStreets(ROADS)}
  const b=map.getBounds().pad(.35);sidesUnder(b.getSouth(),b.getWest(),b.getNorth(),b.getEast());
  for(const[k,t]of sideGot)if(!plotted.has(k)){plotted.add(k);plotStreets(t)}
}
function streetsKnown(ll){const S=GEO.SIDES,k=Math.floor((ll.lat-S.s)/S.ds)+'_'+Math.floor((ll.lng-S.w)/S.dw);return plotted.has(k)||!S.keys.includes(k)}
// the streets within reach of a spot, each at its best fit: [cost, x, y, angle, metres off], by name
function streetsBy(x,y,way,reach=35){
  const by=new Map(),i0=Math.floor(x/PLOT),j0=Math.floor(y/PLOT);
  for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++)for(const s of plots.get(i*1e6+j)||[]){
    const X=s[2]-s[0],Y=s[3]-s[1],t=Math.max(0,Math.min(1,((x-s[0])*X+(y-s[1])*Y)/(X*X+Y*Y))),px=s[0]+t*X,py=s[1]+t*Y,off=Math.hypot(x-px,y-py)*WORLD;
    if(off>reach)continue;
    let a=Math.atan2(Y,X),turn=way===undefined?0:Math.cos(a-way);if(turn<0)a+=Math.PI;
    const bend=way===undefined?0:Math.acos(Math.min(1,Math.abs(turn)))*180/Math.PI;if(bend>55)continue;
    const cost=off+bend*.6,b=by.get(s[4]);if(!b||cost<b[0])by.set(s[4],[cost,px,py,a,off]);
  }
  return by;
}
// Lays a stretch of a line onto the streets. Changing street costs something, so a line rounding a corner goes from
// one street to the other and doesn't try the avenue that happens to slant between them.
const SWAP=45,OFFROAD=40;
function layLine(L,from,to){
  const trail=[];let was=new Map([[from&&L.street[from-1]||'',0]]);
  for(let i=from;i<to;i++){
    const at=streetsBy(L.x[i],L.y[i],lineWay(L,i));at.set('',[OFFROAD]);
    let low='',lowest=1e9;for(const[k,c]of was)if(c<lowest){lowest=c;low=k}
    const now=new Map(),back=new Map();
    for(const[k,v]of at){const stay=was.get(k)??1e9,move=lowest+(low===''||k===''?SWAP/2:SWAP);now.set(k,v[0]+Math.min(stay,move));back.set(k,stay<=move?k:low)}
    trail.push([at,back]);was=now;
  }
  let k='',least=1e9;for(const[n,c]of was)if(c<least){least=c;k=n}
  for(let i=to-1;i>=from;i--){
    const[at,back]=trail[i-from],v=at.get(k);L.street[i]=k;
    if(k){L.mx[i]=v[1];L.my[i]=v[2];L.ma[i]=v[3]}else L.ma[i]=lineWay(L,i);
    k=back.get(k);
  }
}
let layFrom=0; // which line to go on with
function layLines(ms){ // a little at a time, and only what is near the view and has its streets in hand
  const lines=[...new Set([busWay?.line,...[...buses.values()].map(b=>b.line)].filter(Boolean))],until=performance.now()+ms;if(!lines.length)return;
  const box=map.getBounds().pad(.35),a=map.project(box.getNorthWest(),0),c=map.project(box.getSouthEast(),0);
  for(let k=0;k<lines.length;k++){
    const L=lines[(layFrom+k)%lines.length],all=L===busWay?.line;if(L.seen===busLook)continue;
    for(let i=L.next||0;i<L.n;){
      const ready=i=>isNaN(L.ma[i])&&(all||L.x[i]>a.x&&L.x[i]<c.x&&L.y[i]>a.y&&L.y[i]<c.y)&&(i%4||streetsKnown(map.unproject([L.x[i],L.y[i]],0)));
      if(!ready(i)){i++;continue}
      let j=i+1;while(j<L.n&&j<i+150&&ready(j))j++;
      layLine(L,i,j);i=j;if(performance.now()>until){L.next=i;layFrom=(layFrom+k)%lines.length;return}
    }
    L.next=0;L.seen=busLook;
  }
}
let busLook=0; // counts up when the view moves or more streets arrive

function askRoute(id){
  if(busRoutes.has(id))return;busRoutes.set(id,null);busQueue.push(id);if(busQueue.length===1)nextRoute();
}
async function nextRoute(){ // one at a time, well inside WMATA's ten calls a second
  while(busQueue.length){
    const id=busQueue[0];let lines=[];
    try{
      const r=await fetch(RELAY+'buses?stops=2&route='+encodeURIComponent(id),{signal:AbortSignal.timeout(9000)});
      if(r.ok){const j=await r.json();lines=j.shapes.map((s,i)=>{const L=s.length>1?busLine(s.map(p=>map.project(p,0))):null;if(L)L.stops=stopsOn(L,j.stops?.[i]||[]);return L})}
      else if(r.status>=500)setTimeout(()=>busRoutes.delete(id),60000); // asked again later; until then its buses go straight
    }catch{setTimeout(()=>busRoutes.delete(id),60000)}
    busRoutes.set(id,lines);busQueue.shift();
    for(const b of buses.values())if(b.route===id&&!b.set)setBus(b);
    countBuses();
  }
}
// each stop's place along the line. They come in order, so one is looked for from the last one on
function stopsOn(L,list){
  let from=0;return list.map(([name,lat,lng])=>{
    const q=map.project([lat,lng],0);let best=-1,off=60/WORLD;
    for(let i=from;i<L.n;i++){const o=Math.hypot(L.x[i]-q.x,L.y[i]-q.y);if(o<off){off=o;best=i}else if(best>=0&&(i-best)*8>400)break}
    if(best>=0)from=best;return{name:signName(name),i:best,x:q.x,y:q.y};
  });
}
function lineAt(L,d){ // where that is on the street, which way the street runs there, and whether the streets are known yet
  let lo=0,hi=L.n-1;while(hi-lo>1){const m=lo+hi>>1;L.d[m]<=d?lo=m:hi=m}
  const f=Math.max(0,Math.min(1,(d-L.d[lo])/(L.d[hi]-L.d[lo]||1))),i=f<.5?lo:hi,laid=!isNaN(L.ma[i]);
  return[L.mx[lo]+(L.mx[hi]-L.mx[lo])*f,L.my[lo]+(L.my[hi]-L.my[lo])*f,laid?L.ma[i]:lineWay(L,i),laid];
}
// Where on the line a report falls. Routes double back and cross themselves, so with a last known spot to go on, the
// choice is the place a bus could have reached since. Nothing within 45 m means it is off its route.
function onLine(L,x,y,from){
  let best=null,score=1e9;
  for(let i=1;i<L.n;i++){
    const X=L.x[i]-L.x[i-1],Y=L.y[i]-L.y[i-1],s=X*X+Y*Y,t=s?Math.max(0,Math.min(1,((x-L.x[i-1])*X+(y-L.y[i-1])*Y)/s)):0;
    const off=Math.hypot(x-L.x[i-1]-t*X,y-L.y[i-1]-t*Y)*WORLD;if(off>45)continue;
    const d=L.d[i-1]+t*(L.d[i]-L.d[i-1]),gone=from===undefined?0:d-from,v=off+Math.min(400,Math.max(0,-gone-40,gone-900))*.3;
    if(v<score){score=v;best=d}
  }
  return best;
}

// A bus off its route has no line to follow, so it is given one: along the street it is on, or by way of the corner
// where its street meets the next. Where neither fits there is no telling how it went: null, and it fades across.
function wayOver(x0,y0,x1,y1){
  const far=Math.hypot(x1-x0,y1-y0)*WORLD,A=streetsBy(x0,y0),B=streetsBy(x1,y1),p={x:x0,y:y0},q={x:x1,y:y1};
  if(far<20||!A.size&&!B.size)return[p,q];
  for(const k of A.keys())if(B.has(k))return[p,q];
  const first=m=>[...m].sort((a,b)=>a[1][0]-b[1][0]).slice(0,3).map(e=>e[0]),as=first(A),bs=first(B),sa=new Set(),sb=new Set(),pad=150/WORLD;
  for(let i=Math.floor((Math.min(x0,x1)-pad)/PLOT);i<=Math.floor((Math.max(x0,x1)+pad)/PLOT);i++)for(let j=Math.floor((Math.min(y0,y1)-pad)/PLOT);j<=Math.floor((Math.max(y0,y1)+pad)/PLOT);j++)
    for(const s of plots.get(i*1e6+j)||[]){if(as.includes(s[4]))sa.add(s);if(bs.includes(s[4]))sb.add(s)}
  let best=null,least=far*1.7+60;
  for(const s of sa)for(const t of sb){
    const X=s[2]-s[0],Y=s[3]-s[1],U=t[2]-t[0],V=t[3]-t[1],D=X*V-Y*U;if(!D)continue;
    const f=((t[0]-s[0])*V-(t[1]-s[1])*U)/D,g=((t[0]-s[0])*Y-(t[1]-s[1])*X)/D,e=15/WORLD,ef=e/Math.hypot(X,Y),eg=e/Math.hypot(U,V);
    if(f<-ef||f>1+ef||g<-eg||g>1+eg)continue;
    const c={x:s[0]+f*X,y:s[1]+f*Y},l=(Math.hypot(c.x-x0,c.y-y0)+Math.hypot(x1-c.x,y1-c.y))*WORLD;if(l<least){least=l;best=[p,c,q]}
  }
  return best;
}

// Metro lists one path per direction, and for a third of routes one of the two is a short version. A bus running past
// the end of its own is on the street the other direction uses, so it follows that line the other way round.
function linesOf(b,lines){
  const own=lines[b.dir],other=lines[1-b.dir];if(!own||!other)return[own||other];
  return[own,(lines.back??=[])[b.dir]??=busLine(Array.from(other.x,(x,i)=>({x,y:other.y[i]})).reverse())];
}

// ── Each bus ──
function busSpot(b){ // where its journey has got to, in pixels of the whole world at zoom 0, and which way it points
  const u=b.takes?Math.min(1,(performance.now()-b.left)/b.takes):1,f=.6*u+.4*soft(u);b.going=u<1;
  if(b.line){b.d=b.d0+(b.d1-b.d0)*f;[b.nx,b.ny,b.want,b.laid]=lineAt(b.line,b.d);return}
  b.laid=streetsKnown(map.unproject([b.x1,b.y1],0));b.nx=b.x1;b.ny=b.y1; // seen once, away from its route: on the nearest street
  let near=null;for(const v of streetsBy(b.x1,b.y1).values())if(!near||v[0]<near[0])near=v;
  if(near){b.nx=near[1];b.ny=near[2];b.want=near[3];if(b.g!==undefined&&Math.cos(b.want-b.g)<0)b.want+=Math.PI}
}
function setBus(b){ // a new report, or its route's line has come
  const lines=busRoutes.get(b.route);if(!lines)return; // hold it back until it can face the right way
  const q=map.project(b.ll,0),was=b.set&&b.line&&!b.line.temp?b.line:null,now=performance.now();
  let line=null,d=null,d0=null;const mine=linesOf(b,lines);if(b.own)mine.unshift(b.own);
  for(const L of b.own?[b.own,was,...mine]:[was,...mine]){if(!L||L===was&&!mine.includes(was))continue;d=onLine(L,q.x,q.y,L===was?b.d1:undefined);if(d!==null){line=L;break}}
  let glide=b.set&&b.show>0&&Math.hypot(q.x-b.x,q.y-b.y)*WORLD<1500;
  if(glide){
    busSpot(b);
    if(line&&line===was){d0=b.d;if(b.d-d>150)glide=false;else d=Math.max(d,b.d)} // a step back is the noise in its position, so it waits
    else{
      if(line){d0=onLine(line,b.x,b.y);if(d0===null||d0>d+30||d-d0>2500)line=null;else d=Math.max(d,d0)} // onto its line from off it, or over to the other direction
      if(!line){const way=wayOver(b.x,b.y,q.x,q.y);if(way){line=busLine(way,true);d0=0;d=line.d[line.n-1]}else glide=false}
    }
  }
  if(!glide){ // new here, or somewhere else altogether: fade up there
    line=null;for(const L of mine)if(L&&(d=onLine(L,q.x,q.y))!==null){line=L;break}
    if(b.show>0){const g={...b,lost:true};busGone.add(g)}
    b.show=0;b.ox=b.oy=0;b.px=undefined;b.since=now;d0=d;
  }
  b.takes=glide?Math.max(8000,Math.min(32000,b.gap||20000)):0;b.left=now;b.set=true;b.line=line;
  if(line){b.d0=d0;b.d1=d}else{b.x1=q.x;b.y1=q.y}
  if(line&&line.temp)layLine(line,0,line.n);else busLook++;
  busSpot(b);if(!glide){b.x=b.nx;b.y=b.ny}
}
// Anything that would make it hop (its line laid onto the street, a change of line) is let go smoothly instead.
function moveBus(b,s){
  busSpot(b);
  if(b.px!==undefined&&b.show>0&&Math.hypot(b.nx-b.px,b.ny-b.py)*WORLD>6+30*s){b.ox+=b.px-b.nx;b.oy+=b.py-b.ny}
  b.px=b.nx;b.py=b.ny;const k=Math.exp(-s*2.5);b.ox=(b.ox||0)*k;b.oy=(b.oy||0)*k;b.x=b.nx+b.ox;b.y=b.ny+b.oy;
}
function takeBuses(){ // only those in view or just outside it are followed
  farTake();
  const near=map.getBounds().pad(.35),now=Date.now(),seen=new Set();
  const close=busZoom()>0;if(busesOn&&(close||busOpen)){gatherStreets();busLook++}
  if(busesOn)for(const[id,lat,lng,route,sign,late,trip,dir,age]of busList){
    if(id!==busOpen?.id&&(!close||!near.contains([lat,lng]))||now-busGot+age*1000>240000)continue;
    seen.add(id);let b=buses.get(id);if(!b)buses.set(id,b={id,show:0});
    const moved=!b.ll||b.ll[0]!==lat||b.ll[1]!==lng,turned=b.route!==route||b.dir!==dir,heard=busGot-age*1000;
    Object.assign(b,{route,sign,late,dir});
    if(b.trip!==trip){b.trip=trip;b.told=false;b.own=null;if(b===busOpen)askTrip(b)}
    if(moved){if(b.heard)b.gap=heard-b.heard;b.ll=[lat,lng]}
    b.heard=heard;askRoute(route);
    if(moved||turned&&b.set)setBus(b);
  }
  for(const[id,b]of buses)if(!seen.has(id)){buses.delete(id);if(b.show>0)busGone.add(b)}
  countBuses();
}
const busInView=b=>{const s=map.getSize(),p=busPoint(b);return p.x>0&&p.y>0&&p.x<s.x&&p.y<s.y};
const busPoint=b=>map.latLngToContainerPoint(map.unproject([b.x,b.y],0));
function countBuses(){
  if(!busesOn)return;
  let n=0,looking=!busGot;
  if(busZoom()<1){const box=map.getBounds();for(const d of farBuses.values())if(!d.gone&&box.contains(d.ll))n++}
  else{for(const b of buses.values())if(b.set&&busInView(b))n++;looking=busQueue.length&&!n}
  busSeen=n;
  showBuses(busNote||(looking?'Looking':`${n} ${n===1?"Bus":"Buses"}`));
}

// ── Drawing ──
let busOrigin=null,busDrawn=0,busVeiled=0,busFaded=false,busOpen=null;
function drawBuses(){
  const z=map.getZoom(),a=soft(busZoom()),size=map.getSize(),far=a<1&&farBuses.size;busDrawn=performance.now();
  map.getPane('buses').style.zIndex=a?440:383; // the chips go under Metro's lines
  if(!size.x||!far&&(!a&&!busOpen||!buses.size&&!busGone.size)){if(!busFaded){busFaded=true;for(const[k,c]of[[busInk,busCv],[pickInk,pickCv]]){k.setTransform(1,0,0,1,0,0);k.clearRect(0,0,c.width,c.height)}}return}
  busFaded=false;
  const room=lineRoom(),W=size.x+2*room.x,H=size.y+2*room.y,dpr=Math.min(devicePixelRatio||1,2),w=Math.round(W*dpr),h=Math.round(H*dpr);
  busOrigin=map.containerPointToLayerPoint([-room.x,-room.y]);
  for(const c of[busCv,pickCv]){if(c.width!==w||c.height!==h){c.width=w;c.height=h;c.style.width=W+'px';c.style.height=H+'px'}L.DomUtil.setPosition(c,busOrigin)}
  let g=busInk;const o=map.getPixelOrigin().add(busOrigin),s=2**z,l=Math.round(z<=14.5?17:z<=17?17+(z-14.5)*6:32),pic=busPic(l,dpr),pw=pic.width/dpr/1.5,ph=pic.height/dpr/1.5,tags=[];
  for(const k of[busInk,pickInk]){k.setTransform(dpr,0,0,dpr,0,0);k.clearRect(0,0,W,H)}
  const dt=Math.min(.2,(busDrawn-busVeiled)/1000),box=unionOn(busOrigin);busVeiled=busDrawn;
  const tagged=z>=15.75;
  // In route overview retain other buses with the selected route number, not the whole network.
  if(far)drawFarBuses(s,o,W,H,dpr,a);
  const fleet=[...busGone,...[...buses.values()].filter(b=>b!==busOpen),...(busOpen?[busOpen]:[])];
  for(const b of fleet){
    if(!b.set||!b.show||folded&&b.route!==busOpen?.route||!a&&b!==busOpen)continue;
    const x=b.x*s-o.x,y=b.y*s-o.y;if(x<-40||y<-40||x>W+40||y>H+40)continue;
    // Over a name it eases to see-through; behind Union Station it goes on the lower sheet. While the map is being
    // lettered anew it stays as it was.
    let over=b.veiled||0;
    if(nameGrid&&nameGrid.z===z){
      const c=Math.cos(b.g),n=Math.sin(b.g),px=x+busOrigin.x,py=y+busOrigin.y;
      b.behind=!!box&&unionCovers(box,x,y,l*.5);
      over=0;
      if(!b.behind){let hit=0;for(const k of[-.42,-.2,0,.2,.42])for(const q of[-.16,.12])hit+=nameAt(px+c*l*k-n*l*q,py+n*l*k+c*l*q);
        if(tagged)for(const k of[-.25,0,.25])hit+=nameAt(px+l*k,py-l*.55)*.7;
        over=hit>=2?1:0}
    }
    b.veiled=over;b.veil=b.veil===undefined?over:ease(b.veil,over,dt/.35);
    b.alpha=(b===busOpen?1:a*(1-.65*soft(b.veil)))*soft(b.show);
    g=b===busOpen||!b.behind?pickInk:busInk;g.save();g.globalAlpha=b.alpha;g.translate(x,y);g.rotate(b.g);g.scale(1,rollOf(b,b.g));g.drawImage(pic,-pw/2,-ph/2,pw,ph);g.restore();
    tags.push([b,x,y]);
  }
  const t=Math.max(0,Math.min(1,(z-15.5)*2)),fs=z>=16.5?11.5:10.5,taken=[]; // route numbers, once there is room for them
  for(const k of[busInk,pickInk]){k.font=`700 ${fs}px ${F}`;k.textAlign='center';k.textBaseline='middle';k.lineWidth=1}
  tags.sort((p,q)=>(q[0]===busOpen)-(p[0]===busOpen));
  for(const[b,x,y]of tags){
    const on=b===busOpen?1:folded?0:t;if(!on)continue;g=b===busOpen||!b.behind?pickInk:busInk;
    const bw=g.measureText(b.route).width+8,bh=fs+4,cx=x,cy=y-l*(.3+.2*Math.abs(Math.sin(b.g)))-bh/2-1;
    if(taken.some(q=>Math.abs(q[0]-cx)<(q[2]+bw)/2+1&&Math.abs(q[1]-cy)<bh+1))continue;taken.push([cx,cy,bw]);
    g.globalAlpha=b.alpha*on;g.beginPath();g.roundRect(cx-bw/2,cy-bh/2,bw,bh,3);g.fillStyle=BUS_COLOR.line==='#000'?'#16100c':BUS_COLOR.line;g.fill();g.strokeStyle=BUS_COLOR.trim;g.stroke();g.fillStyle='#fff6e0';g.fillText(b.route,cx,cy+.5);
  }
  if(!folded&&busWay&&z>=16)nameStops(busInk,s,o,W,H,taken);
  busInk.globalAlpha=pickInk.globalAlpha=1;
}
let busTick=0,busCardAt='';
function runBuses(now){
  if(busesOn||busGone.size||buses.size||farBuses.size)requestAnimationFrame(runBuses);else busTick=0;
  runWay(now);if(zooming()||!busZoom()&&busFaded&&!busOpen&&!farBuses.size)return;
  // up close they cross a few pixels a second, farther out hardly one, so they are redrawn only as often as shows
  const z=map.getZoom(),dt=now-busDrawn;let quick=busGone.size>0;
  if(!quick&&busZoom()<1)for(const d of farBuses.values())if((!folded||d.route===busOpen?.route)&&(d.gone||d.show<1)){quick=true;break}
  if(!quick)for(const b of buses.values())if((!folded||b.route===busOpen?.route)&&b.set&&(b.show<1||Math.abs(turnOf(b))>.02||Math.abs(b.ox)+Math.abs(b.oy)>1e-5||Math.abs((b.veil||0)-(b.veiled||0))>.02)){quick=true;break}
  if(dt<(quick?15:calm?1000:!busZoom()?200:Math.max(28,Math.min(110,WORLD/2**z/9*300))))return;
  layLines(panning?1:4);stepBuses(Math.min(dt,250)/1000);drawBuses();
  if(busOpen){if(buses.get(busOpen.id)!==busOpen)map.closePopup(busCard);else{const p=map.unproject([busOpen.x,busOpen.y],0),q=map.latLngToLayerPoint(p).round()+'';if(q!==busCardAt){busCardAt=q;busCard.setLatLng(p);replace()}}}
}
const turnOf=b=>b.want===undefined?0:((b.want-b.g)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;
function stepBuses(s){
  for(const b of busGone){b.show=ease(b.show,0,s/.7);if(!b.show)busGone.delete(b)}
  for(const[id,d]of farBuses){d.show=ease(d.show,d.gone?0:1,s/.7);if(d.gone&&!d.show)farBuses.delete(id)}
  for(const b of buses.values()){
    if(!b.set)continue;moveBus(b,s);
    if(b.g===undefined||!b.show)b.g=b.want||0;else{const t=turnOf(b);b.g+=Math.sign(t)*Math.min(Math.abs(t),s*3.5)}
    if(b.show||b.laid||performance.now()-b.since>3000)b.show=ease(b.show,1,s/.7); // not until it is on its street
  }
}
const startBuses=()=>{if(!busTick)busTick=requestAnimationFrame(runBuses)};
map.on('zoom viewreset resize',()=>{if(busesOn)drawBuses();drawWay()});
map.on('move',()=>{ // draw again before a drag brings the sheet's edge into view
  if(!busesOn||!busOrigin||zooming())return;const room=lineRoom(),at=map.containerPointToLayerPoint([-room.x,-room.y]).subtract(busOrigin);
  if(Math.abs(at.x)>room.x*.9||Math.abs(at.y)>room.y*.9){drawBuses();drawWay()}
});
map.on('moveend',()=>{if(!busesOn)return;takeBuses();drawBuses();drawWay();if(Date.now()-busAt>9000)pollBuses()});

// ── The route of the bus that was tapped, with its stops ──
// Drawn on its own sheet under the names. What is behind the bus is fainter than what is still ahead. It waits until the
// whole line has been laid onto the streets, then draws itself out from its start.
map.createPane('busway').style.cssText+='z-index:395;pointer-events:none';
const wayCv=map.getPane('busway').appendChild(document.createElement('canvas')),wayInk=wayCv.getContext('2d');
const WAY_COLOR={modern:pick('#f0d9a6','#e6d8c9'),pictorial:pick('#6b3f1d','#e0b77c'),survey:pick('#4a2a17','#d9b182'),fifties:pick('#14636b','#7fd0ca')}[LOOK];
let busWay=null,wayDrawn=0,wayBlank=true;
function openWay(b){
  if(!b.told){askTrip(b);return} // comes back once its trip is known
  const line=b.own||(b.line&&!b.line.temp?b.line:null)||busRoutes.get(b.route)?.[b.dir];if(!line)return;
  if(busWay?.line===line&&!busWay.shut){busWay.bus=b;return}
  busWay={bus:b,line,out:0,show:1,asked:performance.now()};busLook++;
  const S=GEO.SIDES,seen=new Set();
  for(let i=0;i<line.n;i+=5){const q=map.unproject([line.x[i],line.y[i]],0),k=Math.floor((q.lat-S.s)/S.ds)+'_'+Math.floor((q.lng-S.w)/S.dw);if(!seen.has(k)){seen.add(k);sidesUnder(q.lat,q.lng,q.lat,q.lng)}}
}
const wayReady=w=>w.ready||=!w.line.ma.some(isNaN)||performance.now()-w.asked>8000;
// its points, with a proper corner where it turns from one street into another
function wayPoints(w){
  if(w.pts)return w.pts;const L=w.line,p=[];
  for(let i=0;i<L.n;i++){
    p.push([L.mx[i],L.my[i],L.d[i]]);
    if(i<L.n-1&&L.street[i]&&L.street[i+1]&&L.street[i]!==L.street[i+1]){
      const a=L.ma[i],b=L.ma[i+1],D=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b);if(Math.abs(D)<.3)continue;
      const X=L.mx[i+1]-L.mx[i],Y=L.my[i+1]-L.my[i],f=(X*Math.sin(b)-Y*Math.cos(b))/D,c=[L.mx[i]+f*Math.cos(a),L.my[i]+f*Math.sin(a)];
      if(Math.abs(f)*WORLD<30&&Math.hypot(c[0]-L.mx[i+1],c[1]-L.my[i+1])*WORLD<30)p.push([...c,L.d[i]]);
    }
  }
  return w.pts=p;
}
function runWay(now){
  if(!busWay)return;
  if(!wayReady(busWay)){if(now-(busWay.look||0)>300){busWay.look=now;gatherStreets();busLook++}layLines(6);return}
  const s=Math.min(.1,(now-(busWay.at||now))/1000),b=busWay;b.at=now;
  const moving=b.out<1||b.shut;b.out=ease(b.out,1,s/1.2);if(b.shut){b.show=ease(b.show,0,s/.4);if(!b.show)busWay=null}
  if(!zooming()&&(moving||now-wayDrawn>1000))drawWay();
}
function drawWay(){
  const w=busWay&&busWay.ready?busWay:null;wayDrawn=performance.now();
  if(!w){if(!wayBlank){wayBlank=true;wayInk.setTransform(1,0,0,1,0,0);wayInk.clearRect(0,0,wayCv.width,wayCv.height)}return}
  const size=map.getSize(),room=lineRoom(),W=size.x+2*room.x,H=size.y+2*room.y,dpr=Math.min(devicePixelRatio||1,2),pw=Math.round(W*dpr),ph=Math.round(H*dpr);if(!size.x)return;
  wayBlank=false;if(wayCv.width!==pw||wayCv.height!==ph){wayCv.width=pw;wayCv.height=ph;wayCv.style.width=W+'px';wayCv.style.height=H+'px'}
  const at=map.containerPointToLayerPoint([-room.x,-room.y]);L.DomUtil.setPosition(wayCv,at);
  const g=wayInk,z=map.getZoom(),o=map.getPixelOrigin().add(at),s=2**z,pts=wayPoints(w),end=soft(w.out)*pts.at(-1)[2],here=w.bus.line===w.line?w.bus.d:0;
  const behind=new Path2D(),ahead=new Path2D();let ax=null,ay,was=null;
  for(const[wx,wy,d]of pts){
    if(d>end)break;const x=wx*s-o.x,y=wy*s-o.y,t=d<=here?behind:ahead;
    if(ax!==null){if(t===was&&d<end-9&&Math.abs(x-ax)+Math.abs(y-ay)<.7)continue;
      if(Math.max(x,ax)>-20&&Math.min(x,ax)<W+20&&Math.max(y,ay)>-20&&Math.min(y,ay)<H+20){t.moveTo(ax,ay);t.lineTo(x,y)}}
    ax=x;ay=y;was=t;
  }
  const fat=z<13?3:z<15?3.6:z<16?4.4:5.4;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);g.setTransform(dpr,0,0,dpr,0,0);g.lineJoin=g.lineCap='round';
  g.strokeStyle=BUS_COLOR.line;g.lineWidth=fat+2.4;for(const t of[behind,ahead])g.stroke(t);
  g.strokeStyle=WAY_COLOR;g.lineWidth=fat;g.stroke(ahead);
  g.strokeStyle=BUS_COLOR.trim;g.globalAlpha=.55;g.stroke(behind);g.globalAlpha=1;
  const gap=pts.at(-1)[2]/WORLD*s/(w.line.stops?.length||1); // with the whole route in view its stops show too, as long as they stay apart
  const r=z<12.5?folded&&gap>5?1.5:0:z<14?1.9:z<15?2.8:z<16?3.6:4.6;
  if(r){g.lineWidth=r<1.8?.9:1.3;g.strokeStyle=BUS_COLOR.line;for(const p of w.line.stops||[]){
    if(p.i>=0&&w.line.d[p.i]>end)continue;const x=(p.i<0?p.x:w.line.mx[p.i])*s-o.x,y=(p.i<0?p.y:w.line.my[p.i])*s-o.y;if(x<-9||y<-9||x>W+9||y>H+9)continue;
    g.fillStyle='#fffaf0';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke()}}
  wayCv.style.opacity=soft(w.show);
}
function nameStops(g,s,o,W,H,taken){ // the stops' names, once there is room for them
  const w=busWay;if(!w.ready||!w.line.stops)return;g.font=T.street.font(12);g.textAlign='left';g.lineJoin='round';g.lineWidth=3.5;
  const dark=LOOK==='modern'||NIGHT;
  for(const p of w.line.stops){
    const x=(p.i<0?p.x:w.line.mx[p.i])*s-o.x+9,y=(p.i<0?p.y:w.line.my[p.i])*s-o.y;if(x<0||y<0||x>W||y>H)continue;
    const tw=g.measureText(p.name).width,cx=x+tw/2;if(taken.some(q=>Math.abs(q[0]-cx)<(q[2]+tw)/2+4&&Math.abs(q[1]-y)<15))continue;taken.push([cx,y,tw]);
    g.globalAlpha=soft(w.out)*soft(w.show);g.strokeStyle=dark?'#0b1120':T.halo;g.strokeText(p.name,x,y);g.fillStyle=dark?'#f5ecd7':'#22160d';g.fillText(p.name,x,y);
  }
}
// The whole route in view at once. The card would lie across it, so it folds into a strip along the bottom, and the
// route goes where nothing covers it: as large as it can be with every bit of it clear of the panels and buttons.
const busStrip=document.createElement('div');busStrip.className='ride-bar bus-strip';busStrip.hidden=true;
busStrip.innerHTML='<button class="strip-open" title="Show the Bus\'s Details"><b></b><span></span></button><button class="strip-shut" aria-label="Close"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.500 4.500l11 11M15.500 4.500l-11 11"/></svg></button>';document.body.append(busStrip);
function seeWay(){
  if(!busWay)return;if(locked)setLock(false);stopRide();foldCard(true);
  const line=busWay.line,box=map.getContainer().getBoundingClientRect(),W=box.width,H=box.height,step=Math.max(1,Math.floor(line.n/160)),pts=[];
  for(let i=0;i<line.n;i+=step)pts.push([line.x[i],line.y[i]]);pts.push([line.x[line.n-1],line.y[line.n-1]]);
  // Sampling is enough for avoiding controls, but even a short spur must fit.
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(let i=0;i<line.n;i++){x0=Math.min(x0,line.x[i]);x1=Math.max(x1,line.x[i]);y0=Math.min(y0,line.y[i]);y1=Math.max(y1,line.y[i])}
  const inWay=[busStrip,...document.querySelectorAll('#leave:not([hidden]),#panel:not(.hidden),.alert-chip:not([hidden]),.leaflet-bottom.leaflet-right .leaflet-control:not(.leaflet-control-attribution),.title-block')].map(e=>e.getBoundingClientRect()).filter(q=>q.width&&q.height).map(q=>[q.left-box.left-12,q.top-box.top-12,q.right-box.left+12,q.bottom-box.top+12]);
  const M=26,low=map.getMinZoom();let at=null;
  for(let z=16;z>low&&!at?.clear;z-=.5){
    const s=2**z,w=(x1-x0)*s,h=(y1-y0)*s,spareX=W-2*M-w,spareY=H-2*M-h;if(spareX<0||spareY<0)continue;
    for(let i=0;i<=12;i++)for(let j=0;j<=12;j++){
      const X=M+spareX*i/12-x0*s,Y=M+spareY*j/12-y0*s;let hid=0;
      for(const[x,y]of pts){const a=x*s+X,b=y*s+Y;if(inWay.some(q=>a>q[0]&&a<q[2]&&b>q[1]&&b<q[3]))hid++}
      const off=hid*1e4+Math.hypot(i-6,j-6);if(!at||off<at.off)at={off,z,clear:!hid,x:(W/2-X)/s,y:(H/2-Y)/s};
    }
  }
  if(at)map.setView(map.unproject([at.x,at.y],0),at.z,{animate:true});else map.setView(map.unproject([(x0+x1)/2,(y0+y1)/2],0),low,{animate:true});
}
// The card shrinks into the strip, or grows back out of it
let folded=false;
function foldCard(on){
  const el=busCard.getElement();if(folded===on)return;folded=on;
  const from=el?.firstChild.getBoundingClientRect();
  if(on)tellStrip();busStrip.hidden=!on;document.body.classList.toggle('way-open',on);if(busesOn){drawBuses();drawWay()}if(!el||!busCard.isOpen())return;
  if(on)document.body.classList.remove('sheet-open');
  else{el.classList.remove('docked','folded');if(el.parentNode!==map.getPane('popupPane'))map.getPane('popupPane').append(el);busCard.setLatLng(map.unproject([busOpen.x,busOpen.y],0));dockPopup(busCard)}
  const card=on?from:el.firstChild.getBoundingClientRect(),bar=busStrip.getBoundingClientRect();
  if(on)el.classList.add('folded');if(calm)return;
  const small={opacity:0,transformOrigin:'0 0',transform:`translate(${bar.left-card.left}px,${bar.top-card.top}px) scale(${bar.width/card.width},${bar.height/card.height})`},full={opacity:1,transformOrigin:'0 0',transform:'none'};
  el.firstChild.animate(on?[full,small]:[small,full],{duration:320,easing:'cubic-bezier(.3,0,.2,1)'});
}
function tellStrip(){
  const b=busOpen;if(!b)return;const next=nextStop(b),[top,under]=busStrip.firstChild.children,late=Math.abs(b.late)<2?'On Time':`${Math.abs(b.late)} min ${b.late>0?'Late':'Early'}`;
  const h=b.route+(b.sign?' to '+signName(b.sign):' Bus'),t=late+(next?' · Next Stop: '+next.name:'');
  if(top.textContent!==h)top.textContent=h;if(under.textContent!==t)under.textContent=t;
}
busStrip.firstChild.onclick=()=>foldCard(false);
busStrip.lastChild.onclick=()=>map.closePopup(busCard);

// ── The trip a tapped bus is on ──
// Metro's route line can be a short version of the route, and its stop list can be empty, so a tapped bus gets the stops
// of its own trip from today's schedule. The path is Metro's own line wherever that runs from one stop to the next.
// Its gaps were checked against OpenStreetMap's bus routes, which are kept in data/busgaps.json where they go another way
// than the shortest way along the streets, the choice for the rest.
let stopsKnown=null;const tripsKnown=new Map(),tripLines=new Map();
const fromRelay=async q=>{const r=await fetch(RELAY+'buses?'+q,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error(r.status);return r.json()};
const allStops=()=>stopsKnown||=fromRelay('near=38.95,-77.05,40000').then(j=>new Map(j.Stops.map(s=>[s.StopID,{name:s.Name,lat:s.Lat,lng:s.Lon,routes:s.Routes,...xy(map.project([s.Lat,s.Lon],0))}]))).catch(e=>{stopsKnown=null;throw e});
const xy=p=>({x:p.x,y:p.y}),apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*WORLD;
// a route's trips today, as [direction, sign, stops, minute at each stop]
function tripsOf(id){
  if(!tripsKnown.has(id))tripsKnown.set(id,fromRelay('trips='+encodeURIComponent(id)).then(j=>[0,1].flatMap(d=>(j['Direction'+d]||[]).map(t=>[d,t.TripHeadsign,t.StopTimes.map(s=>s.StopID),t.StopTimes.map(s=>Date.parse(s.Time+'Z')/60000)]))).catch(e=>{tripsKnown.delete(id);throw e}));
  return tripsKnown.get(id);
}
// Its trip number isn't one the schedule knows, so it is told by its direction, its sign and where it should be by now.
function tripFor(b,trips,stops){
  const same=trips.filter(t=>t[0]===b.dir&&t[1]===b.sign),list=same.length?same:trips.filter(t=>t[0]===b.dir);
  const q=map.project(b.ll,0),clock=Date.parse(new Date(b.heard).toLocaleString('sv-SE',{timeZone:'America/New_York'}).replace(' ','T')+'Z')/60000-b.late;
  let best=null,least=same.length?1500:300;const count=new Map();
  for(const t of list){
    const k=t[2].join(),m=t[3];count.set(k,(count.get(k)||0)+1);if(clock<m[0]-5||clock>m.at(-1)+5)continue;
    let i=1;while(i<m.length-1&&m[i]<clock)i++;const a=stops.get(t[2][i-1]),c=stops.get(t[2][i]);if(!a||!c)continue;
    const f=Math.max(0,Math.min(1,(clock-m[i-1])/(m[i]-m[i-1]||1))),off=apart(q,{x:a.x+(c.x-a.x)*f,y:a.y+(c.y-a.y)*f});if(off<least){least=off;best=t}
  }
  if(!best&&!same.length)return null;
  return(best||list.sort((a,c)=>count.get(c[2].join())-count.get(a[2].join()))[0])[2];
}
// Where a line passes a stop: once for each time it comes by
function passes(L,s,reach){
  const at=[];let best=-1,off=reach;for(let i=0;i<L.n;i++){const o=Math.hypot(L.x[i]-s.x,L.y[i]-s.y)*WORLD;if(o<off){off=o;best=i}else if(best>=0&&o>reach){at.push(best);best=-1;off=reach}}
  if(best>=0)at.push(best);return at;
}
function alongLine(L,a,b,reach,back){ // the piece of a line from one stop to the next
  if(!L)return null;const far=apart(a,b)*2+300;let best=null,least=far;
  const A=passes(L,a,reach),B=A.length?passes(L,b,reach):[];
  for(const i of A)for(const j of B){const d=(L.d[j]-L.d[i])*(back?-1:1);if(d>0&&d<least){least=d;best=[i,j]}}
  if(!best)return null;const out=[];for(let i=best[0];back?i>=best[1]:i<=best[1];i+=back?-1:1)out.push({x:L.x[i],y:L.y[i]});return out;
}
// The shortest way along the streets as drawn, where each change of street counts as 40 metres more
function alongStreets(a,b){
  const pad=Math.max(200,apart(a,b)*.35)/WORLD,segs=new Set(),x0=Math.min(a.x,b.x)-pad,x1=Math.max(a.x,b.x)+pad,y0=Math.min(a.y,b.y)-pad,y1=Math.max(a.y,b.y)+pad,cells=[];
  for(let i=Math.floor(x0/PLOT);i<=Math.floor(x1/PLOT);i++)for(let j=Math.floor(y0/PLOT);j<=Math.floor(y1/PLOT);j++){const c=plots.get(i*1e6+j);if(c){cells.push(c);for(const s of c)segs.add(s)}}
  const nodes=[],grid=new Map(),G=4/WORLD,cuts=new Map([...segs].map(s=>[s,[]]));
  const node=(x,y)=>{const i=Math.floor(x/G),j=Math.floor(y/G);for(let k=i-1;k<=i+1;k++)for(let l=j-1;l<=j+1;l++)for(const n of grid.get(k+'_'+l)||[])if(Math.hypot(nodes[n].x-x,nodes[n].y-y)<G)return n;
    nodes.push({x,y,to:[]});const k=i+'_'+j;(grid.get(k)||grid.set(k,[]).get(k)).push(nodes.length-1);return nodes.length-1};
  const cut=(s,t)=>{t=Math.max(0,Math.min(1,t));const n=node(s[0]+(s[2]-s[0])*t,s[1]+(s[3]-s[1])*t);cuts.get(s).push([t,n]);return n};
  for(const s of segs){cut(s,0);cut(s,1)}
  const done=new Set(),ids=new Map([...segs].map((s,i)=>[s,i])),e=6/WORLD;
  for(const c of cells)for(let i=0;i<c.length;i++)for(let j=i+1;j<c.length;j++){
    const s=c[i],t=c[j],k=ids.get(s)*1e5+ids.get(t);if(s[4]===t[4]||done.has(k))continue;done.add(k);
    const X=s[2]-s[0],Y=s[3]-s[1],U=t[2]-t[0],V=t[3]-t[1],D=X*V-Y*U,S=Math.hypot(X,Y),T=Math.hypot(U,V);if(Math.abs(D)<.05*S*T)continue;
    const f=((t[0]-s[0])*V-(t[1]-s[1])*U)/D,g=((t[0]-s[0])*Y-(t[1]-s[1])*X)/D;if(f<-e/S||f>1+e/S||g<-e/T||g>1+e/T)continue;
    const m=cut(s,f),n=cut(t,g);if(m!==n){const d=apart(nodes[m],nodes[n]);nodes[m].to.push([n,d,t[4]]);nodes[n].to.push([m,d,s[4]])}
  }
  const ends=p=>[...segs].map(s=>{const X=s[2]-s[0],Y=s[3]-s[1],t=Math.max(0,Math.min(1,((p.x-s[0])*X+(p.y-s[1])*Y)/(X*X+Y*Y)));return[Math.hypot(p.x-s[0]-t*X,p.y-s[1]-t*Y)*WORLD,s,t]}).filter(c=>c[0]<35).sort((m,n)=>m[0]-n[0]).slice(0,4).map(c=>[c[0],cut(c[1],c[2]),c[1][4]]);
  const from=ends(a),to=new Map(ends(b).map(c=>[c[1]+' '+c[2],c[0]]));if(!from.length||!to.size)return null;
  for(const[s,l]of cuts){l.sort((m,n)=>m[0]-n[0]);for(let i=1;i<l.length;i++){const m=l[i-1][1],n=l[i][1];if(m===n)continue;const d=apart(nodes[m],nodes[n]);nodes[m].to.push([n,d,s[4]]);nodes[n].to.push([m,d,s[4]])}}
  const cost=new Map(),back=new Map(),open=from.map(c=>[c[0]*3,c[1],c[2]]),shut=new Set();for(const c of open)cost.set(c[1]+' '+c[2],c[0]);
  let last=null,least=apart(a,b)*2.5+300;
  while(open.length){
    let k=0;for(let i=1;i<open.length;i++)if(open[i][0]<open[k][0])k=i;const[c,n,street]=open.splice(k,1)[0],key=n+' '+street;if(c>=least)break;if(shut.has(key))continue;shut.add(key);
    if(to.has(key)&&c+to.get(key)*3<least){least=c+to.get(key)*3;last=key}
    for(const[m,d,s]of nodes[n].to){const v=c+d+(s===street?0:40),q=m+' '+s;if(v<(cost.get(q)??1e9)){cost.set(q,v);back.set(q,key);open.push([v,m,s])}}
  }
  if(!last)return null;const out=[];for(let k=last;k;k=back.get(k)){const n=nodes[+k.split(' ')[0]];out.push({x:n.x,y:n.y})}
  return out.reverse();
}
const allStreets=pts=>pts.every(p=>streetsKnown(map.unproject([p.x,p.y],0)));
const gapWay=k=>{const v=GEO.BUSGAPS[k];if(!v)return null;let a=0,o=0;const p=[];for(let i=0;i<v.length;i+=2){a+=v[i];o+=v[i+1];p.push(xy(map.project([a/1e5,o/1e5],0)))}return p};
async function tripLine(way,own,other,ids,stops){ // way: route/direction
  ids=ids.filter(i=>stops.has(i));const at=ids.map(i=>stops.get(i)),out=[],late=performance.now()+7000;if(at.length<2)return null;
  const rest=()=>new Promise(r=>setTimeout(r,0));let since=performance.now(),whole=!!own;
  const add=pts=>{for(const p of pts)if(!out.length||apart(p,out.at(-1))>1)out.push(p)};
  for(let i=1;i<at.length;i++){
    if(performance.now()-since>6){await rest();since=performance.now()}
    const a=at[i-1],b=at[i];if(a===b)continue;let piece=alongLine(own,a,b,30)||(apart(a,b)>800?alongLine(own,a,b,250):null);if(piece){add(piece);continue}
    whole=false;if(piece=gapWay(way+'/'+ids[i-1]+'/'+ids[i])){add(piece);continue}
    
    sidesUnder(Math.min(a.lat,b.lat)-.002,Math.min(a.lng,b.lng)-.002,Math.max(a.lat,b.lat)+.002,Math.max(a.lng,b.lng)+.002);
    for(gatherStreets();!allStreets([a,b])&&performance.now()<late;gatherStreets())await new Promise(r=>setTimeout(r,80));
    piece=(apart(a,b)<3000?alongStreets(a,b):null)||alongLine(other,a,b,60,true)||[a,b];add(piece);
  }
  const list=at.map(s=>[s.name,s.lat,s.lng]);
  if(whole&&apart(at[0],{x:own.x[0],y:own.y[0]})<150&&apart(at.at(-1),{x:own.x[own.n-1],y:own.y[own.n-1]})<150)return{...own,stops:stopsOn(own,list)};
  const L=busLine(out);L.stops=stopsOn(L,list);return L;
}
async function askTrip(b){ // then its route is drawn, from the schedule or, failing that, from Metro's route line
  const trip=b.trip;if(b.asked===trip)return;b.asked=trip;let line=null;
  try{
    const[trips,stops]=await Promise.all([tripsOf(b.route),allStops()]),ids=tripFor(b,trips,stops),key=ids&&b.route+b.dir+ids.join(),lines=busRoutes.get(b.route)||[];
    if(ids)tripLines.set(key,line=tripLines.get(key)||await tripLine(b.route+'/'+b.dir,lines[b.dir],lines[1-b.dir],ids,stops));
  }catch{}
  if(line){const q=map.project(b.ll,0),L=busRoutes.get(b.route)?.[b.dir];if(onLine(line,q.x,q.y)===null&&L&&onLine(L,q.x,q.y)!==null)line=null} // on Metro's line but not this one: not its trip
  if(b.trip!==trip||buses.get(b.id)!==b)return;
  b.own=line;b.told=true;if(line)setBus(b);if(busOpen===b){openWay(b);busCard.setContent(busHtml(b))}
}

// ── A bus's card ──
const BUS_SIGN={AV:'Ave',ST:'St',BL:'Blvd',RD:'Rd',SQ:'Square',CIR:'Circle',CTR:'Center',HTS:'Heights',XING:'Crossing',PKWY:'Parkway',PLZ:'Plaza',WASH:'Washington',IKEA:'IKEA',N:'North',E:'East',W:'West',S:'South',VIA:'via',LEDROIT:'LeDroit',MCPHERSON:'McPherson',NE:'NE',NW:'NW',SE:'SE',SW:'SW'};
const signName=s=>String(s||'').replace(/^\d+ - /,'').replace(/(\d)(ST|ND|RD|TH)\b/g,(m,n,e)=>n+e.toLowerCase()).replace(/(?<!\bP) ?\+ ?/g,' & ').replace(/\b(\d+) (?=St\b)/gi,(m,n)=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th')+' ').replace(/(?<!\d)[A-Za-z']+/g,w=>BUS_SIGN[w.toUpperCase()]||w.replace(/^(.)('?)(.)(.*)$/,(m,a,q,c,r)=>a.toUpperCase()+q+(q?c.toUpperCase():c.toLowerCase())+r.toLowerCase()));
const nextStop=b=>b.line&&b.line.stops?.find(p=>p.i>=0&&b.line.d[p.i]>b.d+12);
function busRows(b){
  const row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`,age=Math.max(0,Math.round((Date.now()-b.heard)/1000));
  const next=nextStop(b);
  return(b.sign?row('To',signName(b.sign)):'')+(next?row('Next Stop',next.name):'')+row('Schedule',Math.abs(b.late)<2?'On Time':`${Math.abs(b.late)} min ${b.late>0?'Late':'Early'}`)+row('Bus',b.id)+row('Last Heard',age<90?`${age} sec Ago`:`${Math.round(age/60)} min Ago`);
}
const busHtml=b=>`<div class="popup-title">${esc(b.route)} Bus</div><div class="bus-rows">${busRows(b)}</div>`+(busRoutes.get(b.route)?.length?'<button class="popup-link bus-fit">See the Whole Route ›</button>':'');
const busCard=L.popup({autoPan:false,offset:[0,-4]});
map.on('popupclose',e=>{if(e.popup===busCard){foldCard(false);busCard.getElement()?.classList.remove('folded');busOpen=null;if(busWay)busWay.shut=true}});
map.getContainer().addEventListener('click',e=>{if(e.target.closest('.bus-fit'))seeWay()});
setInterval(()=>{if(busOpen&&!document.hidden){const el=busCard.getElement()?.querySelector('.bus-rows'),h=busRows(busOpen);if(el&&el.innerHTML!==h)el.innerHTML=h;if(folded)tellStrip();if(busCard.isOpen())replace()}},1000);
function busUnder(e){
  if(!busesOn||folded)return null;const mouse=e.originalEvent?.pointerType==='mouse'||matchMedia('(hover:hover)').matches;let best=null,near=mouse?15:22;
  if(busZoom()<.5){
    near=mouse?9:16;
    for(const d of farBuses.values()){if(d.gone||!d.show)continue;const p=busPoint(farXY(d)),far=Math.hypot(p.x-e.containerPoint.x,p.y-e.containerPoint.y);if(far<near){near=far;best=d}}
    return best;
  }
  for(const b of buses.values()){if(!b.set||!b.show)continue;const p=busPoint(b),d=Math.hypot(p.x-e.containerPoint.x,p.y-e.containerPoint.y);if(d<near){near=d;best=b}}
  return best;
}
let busPicking=false;map.on('preclick',()=>busPicking=$('leave').classList.contains('picking')); // that tap is choosing a place
const farXY=d=>{const[x,y]=farSpot(d,performance.now());return{x,y}};
let farAsked=null;
async function openFar(d){ // a tapped chip: its route is fetched first, then it is a bus like any other
  farAsked=d.id;askRoute(d.route);
  for(let i=0;i<60&&!busRoutes.get(d.route);i++)await new Promise(r=>setTimeout(r,100));
  if(farAsked!==d.id||!busesOn||!busRoutes.get(d.route))return;
  map.closePopup(busCard);
  const b=buses.get(d.id)||{id:d.id,show:0};buses.set(d.id,b);busOpen=b;takeBuses();if(!b.set){busOpen=null;return}
  b.show=1;busCard.setLatLng(map.unproject([b.x,b.y],0)).setContent(busHtml(b)).openOn(map);busOpen=b;openWay(b);drawBuses();
}
map.on('click',e=>{farAsked=null;const b=!busPicking&&busUnder(e);if(!b)return;if(busZoom()<.5)return openFar(b);busOpen=b;busCard.setLatLng(map.unproject([b.x,b.y],0)).setContent(busHtml(b)).openOn(map);busOpen=b;openWay(b)});
map.on('mousemove',e=>{if(busesOn&&!panning&&!zooming()&&!e.originalEvent?.buttons)map.getContainer().style.cursor=busUnder(e)?'pointer':''});

// ── The feed and the switch ──
async function pollBuses(){
  clearTimeout(busTimer);if(!busesOn)return;
  if(!document.hidden&&!busBusy){
    busBusy=true;busAt=Date.now();
    try{
      const r=await fetch(RELAY+'buses',{signal:AbortSignal.timeout(9000)});if(!r.ok)throw new Error(r.status);
      const j=await r.json();if(!Array.isArray(j.buses))throw new Error('unexpected reply');
      busList=j.buses;busGot=Date.now();busNote='';
    }catch{busNote='No Data'} // those on the map stay until their last report is four minutes old
    busBusy=false;if(!busesOn)return;takeBuses();
  }
  clearTimeout(busTimer);busTimer=setTimeout(pollBuses,10000);
}
const busBtn=layerTile('Buses',()=>setBuses(!busesOn));
let busSaid='',busSeen=0;
liveLayers.push(()=>busesOn?busSeen:0);
function showBuses(note){
  const h=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="M6 7Q6 4 9 4H23Q26 4 26 7V25H6Z" fill="${busesOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round"/><path d="M9.500 9H22.500V16H9.500Z" fill="${busesOn?'var(--btn)':'none'}" stroke="${busesOn?'none':'currentColor'}" stroke-width="2"/><path d="M9 25V29M23 25V29M10 20.500H12.500M19.500 20.500H22" stroke="${busesOn?'var(--btn)':'currentColor'}" stroke-width="2.400" stroke-linecap="round"/><path d="M9 26V29M23 26V29" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`+(busesOn&&note?`<span>${note.replace(/ Bus(es)?$/,'<em>$&</em>')}</span>`:'');
  if(h===busSaid)return;busSaid=h;busBtn.face.innerHTML=h;
  busBtn.title=busBtn.ariaLabel=busesOn?'Hide Buses':'Show Live Buses';busBtn.setAttribute('aria-pressed',busesOn);
  countLive();
}
function setBuses(on){
  busesOn=on;store.set('buses',on);readNames();
  if(on!==busCredit){busCredit=on;map.attributionControl[on?'addAttribution':'removeAttribution']('Buses: WMATA')}
  if(on){busNote='';showBuses('Looking');startBuses();pollBuses()}
  else{clearTimeout(busTimer);busList=[];if(busOpen)map.closePopup(busCard);takeBuses();map.getContainer().style.cursor='';showBuses()}
}

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&busesOn)pollBuses()});
if(RELAY)setBuses(busesOn);
