// ── Live Metrobuses, off until switched on ────────────────────────
// Every bus WMATA can see, by way of relay/worker.js. There are hundreds, so they show only from zoom 14 in, faded up
// by 14.5, on a sheet of their own under the names, stations and trains. WMATA hears from each bus every 20 to 30 seconds, long enough to
// turn a corner, so a bus runs along its route's own line from one report to the next instead of cutting across blocks.
let busesOn=!!RELAY&&store.get('buses',false),busTimer=0,busBusy=false,busAt=0,busGot=0,busList=[],busNote='',busCredit=false;
const buses=new Map(),busGone=new Set(),busRoutes=new Map(),busQueue=[];
const busZoom=()=>Math.max(0,Math.min(1,(map.getZoom()-14)*2));
map.createPane('buses').style.cssText+='z-index:440;pointer-events:none';
const busCv=map.getPane('buses').appendChild(document.createElement('canvas')),busInk=busCv.getContext('2d');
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

// ── The line each route follows ──
function busLine(pts){
  const n=pts.length,x=new Float64Array(n),y=new Float64Array(n),d=new Float64Array(n);
  pts.forEach((p,i)=>{const q=map.project(p,0);x[i]=q.x;y[i]=q.y;if(i)d[i]=d[i-1]+Math.hypot(x[i]-x[i-1],y[i]-y[i-1])*WORLD});
  return{x,y,d,n};
}
function askRoute(id){
  if(busRoutes.has(id))return;busRoutes.set(id,null);busQueue.push(id);if(busQueue.length===1)nextRoute();
}
async function nextRoute(){ // one at a time, well inside WMATA's ten calls a second
  while(busQueue.length){
    const id=busQueue[0];let lines=[];
    try{
      const r=await fetch(RELAY+'buses?route='+encodeURIComponent(id),{signal:AbortSignal.timeout(9000)});
      if(r.ok)lines=(await r.json()).shapes.map(s=>s.length>1?busLine(s):null);
      else if(r.status>=500)setTimeout(()=>busRoutes.delete(id),60000); // asked again later; until then its buses go straight
    }catch{setTimeout(()=>busRoutes.delete(id),60000)}
    busRoutes.set(id,lines);busQueue.shift();
    for(const b of buses.values())if(b.route===id&&!b.set)setBus(b);
    countBuses();
  }
}
function lineAt(L,d){
  let lo=0,hi=L.n-1;while(hi-lo>1){const m=lo+hi>>1;L.d[m]<=d?lo=m:hi=m}
  const f=Math.max(0,Math.min(1,(d-L.d[lo])/(L.d[hi]-L.d[lo]||1)));return[L.x[lo]+(L.x[hi]-L.x[lo])*f,L.y[lo]+(L.y[hi]-L.y[lo])*f];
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

// ── Each bus ──
function busSpot(b){ // where it is drawn, in pixels of the whole world at zoom 0, and which way it points
  const u=b.takes?Math.min(1,(performance.now()-b.left)/b.takes):1,f=.6*u+.4*soft(u);b.going=u<1;
  if(b.line){
    b.d=b.d0+(b.d1-b.d0)*f;const a=lineAt(b.line,Math.max(0,b.d-9)),c=lineAt(b.line,Math.min(b.line.d[b.line.n-1],b.d+9)),p=lineAt(b.line,b.d);
    b.x=p[0];b.y=p[1];if(a[0]!==c[0]||a[1]!==c[1])b.want=Math.atan2(c[1]-a[1],c[0]-a[0]);
  }else{b.x=b.x0+(b.x1-b.x0)*f;b.y=b.y0+(b.y1-b.y0)*f;if(Math.hypot(b.x1-b.x0,b.y1-b.y0)*WORLD>15)b.want=Math.atan2(b.y1-b.y0,b.x1-b.x0)}
}
function setBus(b){ // a new report, or its route's line has come
  const lines=busRoutes.get(b.route);if(!lines)return; // hold it back until it can face the right way
  const q=map.project(b.ll,0),was=b.set?b.line:null,now=performance.now();
  let line=null,d=null;
  for(const L of[was,lines[b.dir],lines[1-b.dir]]){if(!L||L===was&&was!==lines[b.dir])continue;d=onLine(L,q.x,q.y,L===was?b.d1:undefined);if(d!==null){line=L;break}}
  if(b.set){busSpot(b);
    const far=Math.hypot(q.x-b.x,q.y-b.y)*WORLD,back=line&&line===was?b.d-d:0;
    b.takes=Math.max(8000,Math.min(32000,b.gap||20000));b.left=now;
    if(far>1500||back>150){b.show=0;b.takes=0} // somewhere else altogether: fade up there
    else if(back>0)d=b.d; // a step back is the noise in its position, so it waits
    if(line&&line!==was&&b.takes){ // onto its line from off it, or over to the other direction
      const s=onLine(line,b.x,b.y);if(s!==null&&s<=d&&d-s<2500)b.d=s;else line=null;
    }
  }else b.takes=0;
  b.line=line;
  if(line){b.d0=b.takes?b.d:d;b.d1=d}
  else{b.x0=b.takes?b.x:q.x;b.y0=b.takes?b.y:q.y;b.x1=q.x;b.y1=q.y}
  if(!b.set){b.set=true;b.show=0;b.left=now}
  busSpot(b);
}
function takeBuses(){ // only those in view or just outside it are followed
  const near=map.getBounds().pad(.35),now=Date.now(),seen=new Set();
  if(busesOn&&busZoom()>0)for(const[id,lat,lng,route,sign,late,trip,dir,age]of busList){
    if(!near.contains([lat,lng])||now-busGot+age*1000>240000)continue;
    seen.add(id);let b=buses.get(id);if(!b)buses.set(id,b={id,show:0});
    const moved=!b.ll||b.ll[0]!==lat||b.ll[1]!==lng,turned=b.route!==route||b.dir!==dir,heard=busGot-age*1000;
    Object.assign(b,{route,sign,late,dir});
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
  let n=0;for(const b of buses.values())if(b.set&&busInView(b))n++;
  busSeen=busZoom()>0?n:0;
  showBuses(busZoom()<=0?'Zoom In':busNote||(busQueue.length&&!n?'Looking':`${n} Buses`));
}

// ── Drawing ──
let busOrigin=null,busDrawn=0,busFaded=false,busOpen=null;
function drawBuses(){
  const z=map.getZoom(),a=soft(busZoom()),size=map.getSize();busDrawn=performance.now();
  if(!a||!size.x||!buses.size&&!busGone.size){if(!busFaded){busFaded=true;busInk.setTransform(1,0,0,1,0,0);busInk.clearRect(0,0,busCv.width,busCv.height)}return}
  busFaded=false;
  const room=lineRoom(),W=size.x+2*room.x,H=size.y+2*room.y,dpr=Math.min(devicePixelRatio||1,2),w=Math.round(W*dpr),h=Math.round(H*dpr);
  if(busCv.width!==w||busCv.height!==h){busCv.width=w;busCv.height=h;busCv.style.width=W+'px';busCv.style.height=H+'px'}
  busOrigin=map.containerPointToLayerPoint([-room.x,-room.y]);L.DomUtil.setPosition(busCv,busOrigin);
  const g=busInk,o=map.getPixelOrigin().add(busOrigin),s=2**z,l=Math.round(z<=14.5?17:z<=17?17+(z-14.5)*6:32),pic=busPic(l,dpr),pw=pic.width/dpr/1.5,ph=pic.height/dpr/1.5,tags=[];
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  for(const b of[...busGone,...buses.values()]){
    if(!b.set||!b.show)continue;
    const x=b.x*s-o.x,y=b.y*s-o.y;if(x<-40||y<-40||x>W+40||y>H+40)continue;
    g.save();g.globalAlpha=a*soft(b.show);g.translate(x,y);g.rotate(b.g);g.scale(1,rollOf(b,b.g));g.drawImage(pic,-pw/2,-ph/2,pw,ph);g.restore();
    tags.push([b,x,y]);
  }
  const t=Math.max(0,Math.min(1,(z-15.5)*2)),fs=z>=16.5?11.5:10.5,taken=[]; // route numbers, once there is room for them
  g.font=`700 ${fs}px ${F}`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=1;
  tags.sort((p,q)=>(q[0]===busOpen)-(p[0]===busOpen));
  for(const[b,x,y]of tags){
    const on=b===busOpen?1:t;if(!on)continue;
    const bw=g.measureText(b.route).width+8,bh=fs+4,cx=x,cy=y-l*(.3+.2*Math.abs(Math.sin(b.g)))-bh/2-1;
    if(taken.some(q=>Math.abs(q[0]-cx)<(q[2]+bw)/2+1&&Math.abs(q[1]-cy)<bh+1))continue;taken.push([cx,cy,bw]);
    g.globalAlpha=a*soft(b.show)*on;g.beginPath();g.roundRect(cx-bw/2,cy-bh/2,bw,bh,3);g.fillStyle=BUS_COLOR.line==='#000'?'#16100c':BUS_COLOR.line;g.fill();g.strokeStyle=BUS_COLOR.trim;g.stroke();g.fillStyle='#fff6e0';g.fillText(b.route,cx,cy+.5);
  }
  g.globalAlpha=1;
}
let busTick=0,busCardAt='';
function runBuses(now){
  if(busesOn||busGone.size||buses.size)requestAnimationFrame(runBuses);else busTick=0;
  if(zooming()||!busZoom()&&busFaded)return;
  // up close they cross a few pixels a second, farther out hardly one, so they are redrawn only as often as shows
  const z=map.getZoom(),dt=now-busDrawn;let quick=busGone.size>0;
  if(!quick)for(const b of buses.values())if(b.set&&(b.show<1||Math.abs(turnOf(b))>.02)){quick=true;break}
  if(dt<(quick?15:calm?1000:Math.max(28,Math.min(110,WORLD/2**z/9*300))))return;
  stepBuses(Math.min(dt,250)/1000);drawBuses();
  if(busOpen){if(buses.get(busOpen.id)!==busOpen)map.closePopup(busCard);else{const p=map.unproject([busOpen.x,busOpen.y],0),q=map.latLngToLayerPoint(p).round()+'';if(q!==busCardAt){busCardAt=q;busCard.setLatLng(p);replace()}}}
}
const turnOf=b=>b.want===undefined?0:((b.want-b.g)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;
function stepBuses(s){
  for(const b of busGone){b.show=ease(b.show,0,s/.7);if(!b.show)busGone.delete(b)}
  for(const b of buses.values()){
    if(!b.set)continue;busSpot(b);
    if(b.g===undefined||!b.show)b.g=b.want||0;else{const t=turnOf(b);b.g+=Math.sign(t)*Math.min(Math.abs(t),s*3.5)}
    b.show=ease(b.show,1,s/.7);
  }
}
const startBuses=()=>{if(!busTick)busTick=requestAnimationFrame(runBuses)};
map.on('zoom viewreset resize',()=>{if(busesOn)drawBuses()});
map.on('move',()=>{ // draw again before a drag brings the sheet's edge into view
  if(!busesOn||!busOrigin||zooming())return;const room=lineRoom(),at=map.containerPointToLayerPoint([-room.x,-room.y]).subtract(busOrigin);
  if(Math.abs(at.x)>room.x*.9||Math.abs(at.y)>room.y*.9)drawBuses();
});
map.on('moveend',()=>{if(!busesOn)return;takeBuses();drawBuses();if(busZoom()>0&&Date.now()-busAt>9000)pollBuses()});

// ── A bus's card ──
const BUS_SIGN={AV:'Ave',ST:'St',RD:'Rd',SQ:'Square',CIR:'Circle',CTR:'Center',HTS:'Heights',XING:'Crossing',PKWY:'Parkway',PLZ:'Plaza',WASH:'Washington',IKEA:'IKEA',N:'North',E:'East',W:'West',S:'South',VIA:'via',LEDROIT:'LeDroit',MCPHERSON:'McPherson',NE:'NE',NW:'NW',SE:'SE',SW:'SW'};
const signName=s=>String(s||'').replace(/^\d+ - /,'').replace(/[A-Za-z']+/g,w=>BUS_SIGN[w.toUpperCase()]||w.replace(/^(.)('?)(.)(.*)$/,(m,a,q,c,r)=>a.toUpperCase()+q+(q?c.toUpperCase():c.toLowerCase())+r.toLowerCase()));
function busHtml(b){
  const row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`,age=Math.max(0,Math.round((Date.now()-b.heard)/1000));
  return`<div class="popup-title">${esc(b.route)} Bus</div>`+(b.sign?row('To',signName(b.sign)):'')+row('Schedule',Math.abs(b.late)<2?'On Time':`${Math.abs(b.late)} min ${b.late>0?'Late':'Early'}`)+row('Bus',b.id)+row('Last Heard',age<90?`${age} sec Ago`:`${Math.round(age/60)} min Ago`);
}
const busCard=L.popup({autoPan:false,offset:[0,-4]});
map.on('popupclose',e=>{if(e.popup===busCard)busOpen=null});
setInterval(()=>{if(busOpen&&!document.hidden){busCard.setContent(busHtml(busOpen));replace()}},1000);
function busUnder(e){
  if(!busesOn||busZoom()<.5)return null;let best=null,near=e.originalEvent?.pointerType==='mouse'||matchMedia('(hover:hover)').matches?15:22;
  for(const b of buses.values()){if(!b.set||!b.show)continue;const p=busPoint(b),d=Math.hypot(p.x-e.containerPoint.x,p.y-e.containerPoint.y);if(d<near){near=d;best=b}}
  return best;
}
let busPicking=false;map.on('preclick',()=>busPicking=$('leave').classList.contains('picking')); // that tap is choosing a place
map.on('click',e=>{const b=!busPicking&&busUnder(e);if(!b)return;busOpen=b;busCard.setLatLng(map.unproject([b.x,b.y],0)).setContent(busHtml(b)).openOn(map);busOpen=b});
map.on('mousemove',e=>{if(busesOn)map.getContainer().style.cursor=busUnder(e)?'pointer':''});

// ── The feed and the switch ──
async function pollBuses(){
  clearTimeout(busTimer);if(!busesOn)return;
  if(!document.hidden&&busZoom()>0&&!busBusy){
    busBusy=true;busAt=Date.now();
    try{
      const r=await fetch(RELAY+'buses',{signal:AbortSignal.timeout(9000)});if(!r.ok)throw new Error(r.status);
      const j=await r.json();if(!Array.isArray(j.buses))throw new Error('unexpected reply');
      busList=j.buses;busGot=Date.now();busNote='';
    }catch{busNote='No Bus Data'} // those on the map stay until their last report is four minutes old
    busBusy=false;if(!busesOn)return;takeBuses();
  }
  clearTimeout(busTimer);busTimer=setTimeout(pollBuses,10000);
}
const busBtn=L.DomUtil.create('button','lock-btn plane-btn');
const Buses=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(busBtn);return busBtn}});map.addControl(new Buses());
const busSw=switchRow('Live Buses','Every Metrobus, Once You Zoom In',busesOn,()=>setBuses(!busesOn));
let busSaid='',busSeen=0;
liveLayers.push(()=>busesOn?busSeen:0);
function showBuses(note){
  const h=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="M6 7Q6 4 9 4H23Q26 4 26 7V25H6Z" fill="${busesOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round"/><path d="M9.500 9H22.500V16H9.500Z" fill="${busesOn?'var(--btn)':'none'}" stroke="${busesOn?'none':'currentColor'}" stroke-width="2"/><path d="M9 25V29M23 25V29M10 20.500H12.500M19.500 20.500H22" stroke="${busesOn?'var(--btn)':'currentColor'}" stroke-width="2.400" stroke-linecap="round"/><path d="M9 26V29M23 26V29" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`+(busesOn&&note?`<span>${note.replace(/ Buses$/,'<em> Buses</em>')}</span>`:'');
  if(h===busSaid)return;busSaid=h;busBtn.innerHTML=h;
  busBtn.title=busBtn.ariaLabel=busesOn?'Hide Buses':'Show Live Buses';busBtn.setAttribute('aria-pressed',busesOn);busSw.setAttribute('aria-pressed',busesOn);
  countLive();
}
function setBuses(on){
  busesOn=on;store.set('buses',on);
  if(on!==busCredit){busCredit=on;map.attributionControl[on?'addAttribution':'removeAttribution']('Buses: WMATA')}
  if(on){busNote='';showBuses(busZoom()>0?'Looking':'Zoom In');startBuses();pollBuses()}
  else{clearTimeout(busTimer);busList=[];if(busOpen)map.closePopup(busCard);takeBuses();map.getContainer().style.cursor='';showBuses()}
}
busBtn.onclick=()=>setBuses(!busesOn);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&busesOn)pollBuses()});
if(RELAY)setBuses(busesOn);
