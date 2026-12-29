
// ── Lines ─────────────────────────────────────────────────────────
// Every path runs west to east or south to north, so direction 1 is
// north/east (light shade) and direction 0 is south/west (dark shade).
const LINES={
  RD:{name:'Red Line',   line:'#c9332a',shade:['#8f1b13','#ff5549'],ends:['Shady Grove','Glenmont']},
  OR:{name:'Orange Line',line:'#d97f08',shade:['#a55f00','#ffb545'],ends:['Vienna','New Carrollton']},
  SV:{name:'Silver Line',line:'#98a3ab',shade:['#5d6870','#cfd8de'],ends:['Ashburn','Largo or New Carrollton']},
  BL:{name:'Blue Line',  line:'#2560d8',shade:['#1440b0','#5b93ff'],ends:['Franconia','Largo']},
  YL:{name:'Yellow Line',line:'#d9b80f',shade:['#8f7600','#ffe55c'],ends:['Huntington','Mt Vernon Sq or Greenbelt']},
  GR:{name:'Green Line', line:'#00994a',shade:['#00652c','#2fd06f'],ends:['Branch Ave','Greenbelt']},
};
/*THEME*/
/*LETTERS*/
const LANES=['RD','OR','SV','BL','YL','GR']; // side-by-side order where lines share track, left to right
// lines thicken and spread apart up close, growing between zoom 13.5 and 14 so that nothing jumps on the way through
const upClose=z=>Math.max(0,Math.min(1,(z-13.5)*2)),lanePx=z=>T.lane*(1+.6*upClose(z)),lineFat=z=>1+.55*upClose(z);

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{return JSON.parse(localStorage.getItem('metroLive.'+k))??d}catch{return d}},
             set(k,v){try{localStorage.setItem('metroLive.'+k,JSON.stringify(v))}catch{}}};
const metres=(a,b)=>Math.hypot((a[1]-b[1])*86640,(a[0]-b[0])*110990);
const inkOn=hex=>{const n=parseInt(hex.slice(1),16);return ((n>>16)*.3+(n>>8&255)*.59+(n&255)*.11)>140?'#16100c':'#fff'};
// arrivals wear the same light or dark shade as their train on the map
const dirBadge=(l,d)=>`<span class="badge" style="background:${LINES[l].shade[d]};color:${inkOn(LINES[l].shade[d])}">${l}</span>`;
const badge=l=>`<span class="badge" style="background:${LINES[l].line};color:${inkOn(LINES[l].line)}">${l}</span>`;

// ── Stations and paths ────────────────────────────────────────────
const stations=GEO.ST.map(s=>({name:s.n,codes:s.c,lines:LANES.filter(l=>s.l.includes(l))})).sort((a,b)=>a.name.localeCompare(b.name));
const byCode={};stations.forEach(s=>s.codes.forEach(c=>byCode[c]=s));

function makePath(line,codes){
  const pts=[],seg=[],at=[0];
  for(let i=1;i<codes.length;i++){
    const key=codes[i-1]+codes[i],g=GEO.SEG[key];
    for(let j=1;j<g.length;j++){
      const a=g[j-1],b=g[j],n=Math.max(1,Math.ceil(metres(a,b)/60));
      for(let k=pts.length?1:0;k<=n;k++){pts.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);seg.push(key)}
    }
    at.push(pts.length-1);
  }
  // ease the corners, so the lines flow the way a drawn transit map does
  const raw=[0];for(let i=1;i<pts.length;i++)raw.push(raw[i-1]+metres(pts[i-1],pts[i]));
  const soft=pts.map((_,i)=>{let a=0,b=0,n=0;const reach=Math.min(330,raw[i]+1,raw.at(-1)-raw[i]+1); // evenly both ways, so the end stations stay put
    for(let j=i;j>=0&&raw[i]-raw[j]<reach;j--)add(j);for(let j=i+1;j<pts.length&&raw[j]-raw[i]<reach;j++)add(j);
    function add(j){const w=Math.exp(-(((raw[j]-raw[i])/150)**2))*((raw[Math.min(j+1,raw.length-1)]-raw[Math.max(j-1,0)])||1);a+=pts[j][0]*w;b+=pts[j][1]*w;n+=w}
    return[a/n,b/n]});
  soft.forEach((p,i)=>pts[i]=p);
  const dist=[0];for(let i=1;i<pts.length;i++)dist.push(dist[i-1]+metres(pts[i-1],pts[i]));
  const stops=codes.map((c,i)=>({st:byCode[c],i:at[i],d:dist[at[i]]}));
  return{line,pts,seg,dist,stops,len:dist.at(-1),lane:null,xy:null};
}
const order=l=>GEO.LN[l].split(' ');
const PATHS=Object.keys(LINES).map(l=>makePath(l,order(l)));
{ // The Silver Line splits east of Stadium-Armory
  const sv=order('SV'),or=order('OR');
  PATHS.push(makePath('SV',[...sv.slice(0,sv.indexOf('D08')),...or.slice(or.indexOf('D08'))]));
}
{ // How far each line has drawn away from the lines it shares track with, in metres: none on shared track, then
  // growing from the junction on. Tracks that part at a station often run together for a good while beyond it.
  for(const p of PATHS){
    p.near={};
    for(const q of PATHS){
      if(q.line===p.line)continue;
      const has=new Set(q.seg),shared=p.seg.map(k=>has.has(k));if(!shared.includes(true))continue;
      const gap=shared.map(s=>s?0:1e9);
      for(const way of[1,-1])for(let i=way>0?1:p.pts.length-2,far=1e9;p.pts[i];i+=way){
        if(shared[i]){far=0;continue}
        if(far<6000)far=Math.max(far,nearest(q,p.pts[i]).off);else far=1e9;
        gap[i]=Math.min(gap[i],far);
      }
      p.near[q.line]=p.near[q.line]?.map((g,i)=>Math.min(g,gap[i]))||gap;
    }
  }
}
// Every neighbour pushes a line half a lane to its own side, and lets go only once the two are clear of each other
// on the screen, so no line hides another where they join and split.
// Shared track and distant track have fixed offsets. Only junctions need the
// smooth spacing calculation on every frame. Keep neighbour order at junctions.
for(const p of PATHS){
  const me=LANES.indexOf(p.line);
  p.neighbours=Object.entries(p.near).map(([line,gap])=>({gap,side:LANES.indexOf(line)<me?.5:-.5}));
  p.lane=new Float64Array(p.pts.length);p.junctions=[];
  for(let i=0;i<p.lane.length;i++){
    let nearestGap=Infinity;
    for(const {gap,side} of p.neighbours){
      if(gap[i]===0)p.lane[i]+=side;
      else nearestGap=Math.min(nearestGap,gap[i]);
    }
    if(nearestGap<Infinity)p.junctions.push({i,nearestGap});
  }
  p.junctions.sort((a,b)=>a.nearestGap-b.nearestGap);
  p.fixedLane=p.lane.slice();
}
function setLanes(p,z){
  const lane=lanePx(z)*156543*Math.cos(38.9*Math.PI/180)/2**z;
  p.lane.set(p.fixedLane);
  for(const {i,nearestGap} of p.junctions){
    // The easing function below reaches zero contribution at twice the lane width.
    if(nearestGap>2*lane)break;
    let offset=0;
    for(const {gap,side} of p.neighbours){
      const f=Math.min(1,Math.max(0,(gap[i]/lane-.3)/1.7));
      offset+=side*(1-f*f*(3-2*f));
    }
    p.lane[i]=offset;
  }
}
const stopOn=(p,st)=>p.stops.find(s=>s.st===st);
stations.forEach(s=>{const p=PATHS.find(p=>stopOn(p,s));s.pos=p.pts[stopOn(p,s).i]});

function nearest(p,ll){ // closest point on a path: distance along it and distance from it
  let bi=0,bd=1e12;
  p.pts.forEach((q,i)=>{const d=metres(q,ll);if(d<bd){bd=d;bi=i}});
  let best={off:bd,d:p.dist[bi]};
  for(const i of[bi-1,bi]){
    if(i<0||i+1>=p.pts.length)continue;
    const a=p.pts[i],b=p.pts[i+1],X=(b[1]-a[1])*86640,Y=(b[0]-a[0])*110990,x=(ll[1]-a[1])*86640,y=(ll[0]-a[0])*110990;
    const L=X*X+Y*Y;if(!L)continue;
    const t=Math.max(0,Math.min(1,(x*X+y*Y)/L)),off=Math.hypot(x-t*X,y-t*Y);
    if(off<best.off)best={off,d:p.dist[i]+t*(p.dist[i+1]-p.dist[i])};
  }
  return best;
}
// Running time model: 20 m/s cruise, plus 50 s lost per stop to braking, doors and starting
const CRUISE=20,STOP_S=50;
function travel(p,a,b){
  const lo=Math.min(a,b),hi=Math.max(a,b);
  return(hi-lo)/CRUISE+p.stops.filter(s=>s.d>lo+60&&s.d<hi-60).length*STOP_S+(hi-lo>60?STOP_S/2:0);
}

// ── State ─────────────────────────────────────────────────────────
const visible=Object.assign(Object.fromEntries(Object.keys(LINES).map(l=>[l,true])),store.get('lines',{}));
const slots=[0,1,2].map(i=>{const s=store.get('slots',[])[i]||{};return{st:stations.find(x=>x.name===s.name)||null,dirs:s.dirs||[true,true],open:false}});
let timing=store.get('timing',{y:7,r:5});
let key=PREVIEW?'':store.get('key','');
// The Metro Trains switch, and the header's count of everything live that is switched on. Another kind of vehicle
// joins the count with liveLayers.push(()=>how many it has on the map now) and calls countLive() when that changes.
let trainsOn=store.get('trains',true),showTrains=()=>{};
const trainShown=t=>trainsOn&&visible[t.line],liveLayers=[];
let riding=null; // the train being followed (extras.js); a remembered view can move trains before that file runs
let mode='',trains=new Map(),predictions=null,predAt=0,keyError='',alerts={},feedTime=0,movedAt=0;

// ── Map ───────────────────────────────────────────────────────────
// Nothing on the page should pop in or vanish: this fades an element in, or out and then calls back
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
function fade(el,on,then){
  if(!el||still||document.hidden)return then?.();
  el.animate({opacity:on?[0,1]:[1,0]},{duration:on?500:350,easing:'ease-in-out',fill:on?'none':'forwards'});
  if(then)setTimeout(()=>{then();el.getAnimations().forEach(a=>a.playState==='finished'&&a.cancel())},360); // not onfinish: that waits while the tab is hidden
}
const ease=(now,to,step)=>still?to:now<to?Math.min(to,now+step):Math.max(to,now-step),soft=x=>x*x*(3-2*x);
let locked=store.get('locked',null); // a view the visitor chose to hold on to
// The spot and open panel carry over the reload that switching maps makes, and no further: read once, then thrown away.
const heldView=(()=>{try{const v=JSON.parse(sessionStorage.getItem('metroLive.view'));sessionStorage.removeItem('metroLive.view');return v}catch{return null}})();
const last=locked||heldView;
const map=L.map('map',{center:last?.c||T.center,zoom:last?.z||13,zoomControl:false,minZoom:9,zoomSnap:.5,wheelPxPerZoomLevel:90});
map.createPane('river').style.zIndex=150;
map.attributionControl.setPrefix(false); // Leaflet's licence notice travels with its code
// The credits are always one line: all of them where they fit, else the short form (.cr-x hidden, in paper.css),
// and tapping the line opens the rest. Feeds switched on later (boats, planes) are extras, part of "the rest".
map.attributionControl._update=function(){
  const [base,...more]=Object.keys(this._attributions).filter(k=>this._attributions[k]);
  this._container.innerHTML=(base||'')+more.map(m=>m.includes('cr-keep')?`, ${m}`:`<span class="cr-x">, ${m}</span>`).join('');
};
map.attributionControl.addAttribution('Trains: WMATA<span class="cr-x">. Map: Open Data DC, MWCOG, US Census, Mapzen/USGS,</span><span class="cr-p"> ·</span><span class="cr-x"> Overture Maps,</span> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a><span class="cr-x"> contributors. Not affiliated with WMATA</span>');
function fitCredits(){
  const el=map.attributionControl.getContainer(),c=el.classList;c.remove('short');
  if(!c.contains('all')&&(matchMedia('(max-width:760px)').matches||el.scrollWidth>el.clientWidth+1))c.add('short');
}
map.attributionControl.getContainer().addEventListener('click',e=>{const c=e.currentTarget.classList;if(!e.target.closest('a')&&(c.contains('short')||c.contains('all'))){c.toggle('all');fitCredits()}});
new MutationObserver(fitCredits).observe(map.attributionControl.getContainer(),{childList:true});
addEventListener('resize',fitCredits);document.fonts?.ready.then(fitCredits);fitCredits();
map.createPane('casing').style.cssText+='z-index:390;pointer-events:none';
// ── Zooming ──
// Leaflet zooms by stretching what is already drawn and swapping in the new drawing at the end, which made the train
// lines swell and then snap back. Here the map really passes through every zoom in between, a frame at a time, the
// way a pinch does, so the lines can be drawn right for each one.
const zooming=()=>!!(map._animatingZoom||map.touchZoom?._zooming&&map.touchZoom._moved);
// One camera animation owns the current view. Retarget from the last painted
// frame instead of letting Leaflet discard wheel events during the glide.
let glide=null;
map._animateZoom=function(center,zoom,fromLeaflet,snap,wheel=false){
  if(glide)cancelAnimationFrame(glide.frame);
  const startZ=this.getZoom(),from=this.project(this.getCenter(),0),to=this.project(center,0);
  const dz=zoom-startZ,ratio=2**(-dz);
  const duration=calm?0:Math.min(245,125+Math.abs(dz)*57);
  const motion=glide={zoom,wheel,start:performance.now(),frame:0};
  this._animatingZoom=true;
  inkAhead=null;
  const step=now=>{
    if(glide!==motion)return;
    const elapsed=Math.max(0,now-motion.start);
    if(elapsed>=duration){
      glide=null;this._animatingZoom=false;
      this._move(center,zoom,{pinch:true});this._moveEnd(true);return;
    }
    const f=1-(1-elapsed/duration)**2.3,z=startZ+dz*f;
    // Interpolate in log zoom, preserving the geographic point under the cursor.
    const mix=Math.abs(dz)<1e-7?f:(1-2**(startZ-z))/(1-ratio);
    const c=from.add(to.subtract(from).multiplyBy(mix));
    this._move(this.unproject(c,0),z,{pinch:true});
    motion.frame=requestAnimationFrame(step);
    // Do not prepare a succession of obsolete maps in a wheel burst.
    if(!motion.prepared&&(!wheel||elapsed>=54)){
      motion.prepared=true;lookAhead(center,zoom);
    }
  };
  motion.frame=requestAnimationFrame(step);
};
// Keep Leaflet's wheel normalization, debounce, lock switch and zoom limits.
const mapWheel=map.scrollWheelZoom;
const defaultWheel=mapWheel._performZoom;
let wheelRemainder=0;
mapWheel._performZoom=function(){
  if(!this.enabled()||map.touchZoom?._zooming){this._delta=0;this._startTime=null;return}
  if(!map._zoomAnimated||calm)return defaultWheel.call(this);
  const delta=this._delta,point=this._lastMousePos;
  this._delta=0;this._startTime=null;
  if(!delta)return;
  map._stop();
  const current=map.getZoom(),dir=Math.sign(delta),snap=map.options.zoomSnap;
  const raw=4*Math.log2(2/(1+Math.exp(-Math.abs(delta)/(4*map.options.wheelPxPerZoomLevel))));
  const onward=glide?.wheel&&Math.sign(glide.zoom-current)===dir;
  // Trackpad inertia can deliver many tiny deltas. Do not round each tail
  // event up to another half level while the previous step is in flight.
  if(!onward||raw>=snap)wheelRemainder=0;
  let amount=snap?Math.ceil(raw/snap)*snap:raw;
  if(onward&&raw<snap){
    wheelRemainder+=raw;
    if(wheelRemainder<snap)return;
    wheelRemainder-=snap;amount=snap;
  }
  const base=onward?glide.zoom:current;
  const target=map._limitZoom(current+dir*Math.min(3,Math.abs(base-current)+amount));
  if(onward&&target===glide.zoom||!glide&&target===current)return;
  const mid=map.getSize().divideBy(2);
  const offset=point.subtract(mid).multiplyBy(1-2**(current-target));
  const c=map.options.scrollWheelZoom==='center'?map.getCenter():map.containerPointToLatLng(mid.add(offset));
  const center=map._limitCenter(c,target,map.options.maxBounds);
  if(!glide)map._moveStart(true,false);
  map._animateZoom(center,target,true,snap,true);
};
{ // Leaflet puts everything on whole pixels, each thing on its own, so they all trembled against each other in a zoom
  const origin=map._getNewPixelOrigin,point=map.latLngToLayerPoint;
  map._getNewPixelOrigin=function(c,z){return zooming()?this.project(c,z).subtract(this.getSize().divideBy(2)).add(this._getMapPanePos()):origin.call(this,c,z)};
  map.latLngToLayerPoint=function(c){return zooming()?this.project(L.latLng(c)).subtract(this.getPixelOrigin()):point.call(this,c)};
  L.Marker.include({update(){if(this._icon&&this._map){const p=this._map.latLngToLayerPoint(this._latlng);this._setPos(zooming()?p:p.round())}return this}});
}
L.control.zoom({position:'bottomright',zoomInText:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M4 10h12M10 4v12"/></svg>',zoomOutText:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M4 10h12"/></svg>'}).addTo(map);

// A finger's touch belongs to whatever it came down on. If that is redrawn or taken away under it (a plane, a boat, a
// closure sign), the page never hears the finger move or lift, and the map would be left stuck halfway through a pinch.
map.getContainer().addEventListener('touchstart',e=>{
  const el=e.target,z=map.touchZoom;
  const pass=ev=>{if(!el.isConnected&&z?._zooming)ev.type==='touchmove'?z._onTouchMove(ev):z._onTouchEnd(ev);if(ev.type!=='touchmove'&&!ev.targetTouches.length)for(const n of['touchmove','touchend','touchcancel'])el.removeEventListener(n,pass)};
  for(const n of['touchmove','touchend','touchcancel'])el.addEventListener(n,pass,{passive:false});
},{capture:true,passive:true});
// runs something as though the map were at another view, and puts it back
function asIf(center,zoom,run){
  const was=[map._zoom,map._lastCenter,map._pixelOrigin];
  map._zoom=zoom;map._lastCenter=center;map._pixelOrigin=map._getNewPixelOrigin(center,zoom);
  try{return run()}finally{[map._zoom,map._lastCenter,map._pixelOrigin]=was}
}
// ── The lines, on a canvas of their own ──
for(const p of PATHS){ // where each point is on the whole world at zoom 0, and which way is sideways there
  const q=p.pts.map(c=>map.project(c,0)),n=q.length;
  p.wx=q.map(c=>c.x);p.wy=q.map(c=>c.y);p.sx=new Float64Array(n);p.sy=new Float64Array(n);
  p.side=q.map((_,i)=>{const a=q[Math.max(0,i-2)],b=q[Math.min(n-1,i+2)],l=Math.hypot(b.x-a.x,b.y-a.y)||1;return[-(b.y-a.y)/l,(b.x-a.x)/l]});
}
function setOut(p,z){ // screen-space lane offset, so shared track shows every line at any zoom
  if(p.screenZoom===z)return;
  p.screenZoom=z;
  const s=2**z,lane=lanePx(z);setLanes(p,z);
  for(let i=0;i<p.wx.length;i++){const o=p.lane[i]*lane;p.sx[i]=p.wx[i]*s+p.side[i][0]*o;p.sy[i]=p.wy[i]*s+p.side[i][1]*o}
}
function layPath(p){
  const z=map.getZoom();
  setOut(p,z);
  // The destination was often prepared during the glide. Intermediate frames
  // update sx/sy only, so the geographic points can still be reused.
  if(p.geoZoom===z)return;
  p.xy=p.pts.map((_,i)=>map.unproject([p.sx[i],p.sy[i]],z));
  p.geoZoom=z;
}
function placeOn(p,d){
  let lo=0,hi=p.dist.length-1;while(hi-lo>1){const m=lo+hi>>1;p.dist[m]<=d?lo=m:hi=m}
  const f=Math.max(0,Math.min(1,(d-p.dist[lo])/(p.dist[hi]-p.dist[lo]||1))),a=p.xy[lo],b=p.xy[hi];
  return[a.lat+(b.lat-a.lat)*f,a.lng+(b.lng-a.lng)*f];
}
PATHS.forEach(p=>{p.from=PATHS.find(q=>q.line===p.line)===p?0:p.stops.find(s=>s.st===byCode.D08).i});
const lcv=map.getPane('casing').appendChild(document.createElement('canvas')),lineInk=lcv.getContext('2d');
const lineShow=Object.fromEntries(Object.keys(LINES).map(l=>[l,visible[l]?1:0])); // how far each line has faded in
let linesAt=null; // where the canvas lies among the map's layers
// A drag includes the momentum after the pointer is released.
let panning=false;
map.on('dragstart',()=>{panning=true});
map.on('moveend zoomstart',()=>{panning=false});
const lineRoom=()=>map.getSize().multiplyBy(.2).round(); // drawn this far past every edge, for dragging
function drawLines(){
  const size=map.getSize();if(!size.x)return;
  const room=lineRoom(),W=size.x+2*room.x,H=size.y+2*room.y,dpr=Math.min(devicePixelRatio||1,3),z=map.getZoom(),w=Math.round(W*dpr),h=Math.round(H*dpr);
  if(lcv.width!==w||lcv.height!==h){lcv.width=w;lcv.height=h;lcv.style.width=W+'px';lcv.style.height=H+'px'}
  linesAt=map.containerPointToLayerPoint([-room.x,-room.y]);L.DomUtil.setPosition(lcv,linesAt);
  const o=map.getPixelOrigin().add(linesAt),g=lineInk,ink=new Map();
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.setTransform(dpr,0,0,dpr,0,0);g.lineJoin=g.lineCap='round';
  for(const p of PATHS){
    if(!lineShow[p.line])continue;
    setOut(p,z);const t=new Path2D(),n=p.sx.length;let down=false,ax=p.sx[p.from]-o.x,ay=p.sy[p.from]-o.y;
    for(let i=p.from+1;i<n;i++){
      const x=p.sx[i]-o.x,y=p.sy[i]-o.y;
      if(i<n-1&&Math.abs(x-ax)+Math.abs(y-ay)<.6)continue; // too close to the last point to see
      if(Math.max(x,ax)<-20||Math.max(y,ay)<-20||Math.min(x,ax)>W+20||Math.min(y,ay)>H+20)down=false;
      else{if(!down)t.moveTo(ax,ay);t.lineTo(x,y);down=true}
      ax=x;ay=y;
    }
    ink.set(p,t);
  }
  for(const k of T.stroke)for(const[p,t]of ink){g.globalAlpha=soft(lineShow[p.line]);g.strokeStyle=k.color||LINES[p.line].line;g.lineWidth=k.weight*lineFat(z);g.stroke(t)}
  g.globalAlpha=1;
}
let lineFade=0;
function fadeLines(){ // a line switched on or off comes and goes softly
  cancelAnimationFrame(lineFade);let was=performance.now();
  lineFade=requestAnimationFrame(function step(now){
    let more=false;for(const l in lineShow){const to=visible[l]?1:0;lineShow[l]=ease(lineShow[l],to,Math.max(0,now-was)/450);more||=lineShow[l]!==to}
    was=now;drawLines();if(more)lineFade=requestAnimationFrame(step);
  });
}
map.on('zoom viewreset resize',drawLines);
map.on('move moveend',e=>{ // dragging carries the canvas along; draw again before its edge comes into view
  if(!linesAt||zooming())return;
  const room=lineRoom(),at=map.containerPointToLayerPoint([-room.x,-room.y]).subtract(linesAt),far=e.type==='move'?.72:.65;
  if(Math.abs(at.x)>room.x*far||Math.abs(at.y)>room.y*far)drawLines();
});
function layAll(){const z=map.getZoom();$('map').classList.toggle('far',z<11);document.body.classList.toggle('near',z>=14);PATHS.forEach(layPath);moveTrains(true)}
// a frame apart from the rest of what a zoom sets off (see the labels), so no one frame carries it all
map.on('zoomend',()=>requestAnimationFrame(layAll));

stations.forEach(s=>{
  s.marker=L.marker(s.pos,{zIndexOffset:-100,title:'',alt:s.name,icon:L.divIcon({className:'',html:`<div class="stop-hit"><div class="stop-dot${s.lines.length>1&&s.codes.length>1||s.name==='Rosslyn'?' xfer':''}"></div></div>`,iconSize:[20,20],iconAnchor:[10,10]})});
  s.marker.bindTooltip(()=>`<div class="tt-name">${esc(s.name)}</div>${arrivalsHtml(s,3)}`,{className:'stop-tooltip',direction:'auto',offset:[8,0],opacity:1});
  s.marker.on('click',()=>{s.marker.closeTooltip();openFinder(true);goToStation(s,true)});
});
function showStations(){stations.forEach(s=>{const on=s.lines.some(l=>visible[l]);on?s.marker.addTo(map):s.marker.remove()});markWatched()}
function markWatched(){stations.forEach(s=>s.marker.getElement()?.querySelector('.stop-dot').classList.toggle('watched',slots.some(x=>x.st===s)))}

// ── Arrivals ──────────────────────────────────────────────────────
const official=()=>!!predictions&&Date.now()-predAt<90000;
function headingTo(line,st,dest){ // 1, 0 or null
  for(const p of PATHS){if(p.line!==line)continue;const a=stopOn(p,st),b=dest&&stopOn(p,dest);if(a&&b&&a!==b)return b.d>a.d?1:0}
  return null;
}
function estimates(st){
  const out=[];
  for(const t of trains.values()){
    const s=stopOn(t.path,st);if(!s||!st.lines.includes(t.line))continue;
    const left=(s.d-t.d)*(t.dir?1:-1);if(left<-80)continue;
    const end=t.dest&&stopOn(t.path,t.dest);if(end&&(end.d-s.d)*(t.dir?1:-1)<-80)continue;
    const sec=travel(t.path,t.d,s.d);
    out.push({dir:t.dir,min:Math.round(sec/60),here:left<80,line:t.line,dest:t.destName,cars:t.cars,id:t.id});
  }
  return out.sort((a,b)=>a.min-b.min);
}
// WMATA often sends a destination only as a short name ("Shady Grv", "NewCrlton", "MT VERNON SQ"): the station on
// that line whose name has those letters in that order
const namedStation=(line,text)=>{const flat=x=>String(x||'').toLowerCase().replace(/[^a-z]/g,''),t=flat(text);if(t.length<4)return null;
  return stations.filter(s=>s.lines.includes(line)).filter(s=>{const n=flat(s.name);let i=0;for(const ch of n)if(ch===t[i])i++;return n[0]===t[0]&&i===t.length}).sort((a,b)=>a.name.length-b.name.length)[0]||null};
function arrivals(st){
  const est=estimates(st);
  if(!official())return est;
  const used=new Set(),out=[];
  for(const p of predictions){
    if(!st.codes.includes(p.LocationCode)||!LINES[p.Line])continue;
    const now=p.Min==='BRD'||p.Min==='ARR',min=now?0:parseInt(p.Min,10);if(isNaN(min))continue;
    const to=byCode[p.DestinationCode]||namedStation(p.Line,p.DestinationName||p.Destination),dir=headingTo(p.Line,st,to)??(p.Group==='1'?1:0);
    out.push({dir,min,here:p.Min==='BRD',word:p.Min==='ARR'?'Arriving':'',line:p.Line,dest:to?.name||p.DestinationName||p.Destination,cars:p.Car});
  }
  out.sort((a,b)=>a.min-b.min);
  // WMATA's predictions carry no train number, so pair them with trains on the map in order.
  for(const r of out){const m=est.find(e=>!used.has(e.id)&&e.line===r.line&&e.dir===r.dir&&Math.abs(e.min-r.min)<=5);if(m){used.add(m.id);r.id=m.id}}
  return out;
}
const minText=r=>r.word||(r.here?'Here':r.min<=0?'Now':r.min+' min');
const minClass=r=>r.here||r.min<=0?'now':r.min<=2?'soon':'';
const shortName=n=>n.replace('Franconia-Springfield','Franconia').replace(/\/Fairfax-GMU$/,'').replace(/^Downtown /,'');
// a station's name without its second name, so it sits on one line in a card
const niceName=n=>shortName(n).replace(/ \((DCA|IAD)\)|-(GWU|CUA|UDC|AU|GMU|MU|Howard U|Gallaudet U|Brentwood|U of Md|Ballpark|Seat Pleasant|Merrifield)$/,'').replace('Gallery Pl-Chinatown','Gallery Place');
function dirLabel(st,dir){
  // only the ends of the line that lie ahead: from Landover, Silver trains can't be going to Largo
  const ahead=(l,n)=>PATHS.some(p=>{if(p.line!==l)return false;const a=stopOn(p,st),b=p.stops.find(s=>s.st.name.includes(n));return a&&b&&(b.d-a.d)*(dir?1:-1)>0});
  const names=st?[...new Set(st.lines.flatMap(l=>LINES[l].ends[dir].split(' or ').filter(n=>ahead(l,n))))]:[dir?'North or East':'South or West'];
  return st?names.length?'To '+names.join(', '):'End of the Line':names[0];
}
function arrivalsHtml(st,max){
  if(!mode)return'<div class="none">Loading…</div>';
  if(mode==='down')return'<div class="none">Live data is unavailable</div>';
  const rows=arrivals(st);let h='';
  for(const dir of[1,0]){
    const end=PATHS.filter(p=>stopOn(p,st)).every(p=>stopOn(p,st)===(dir?p.stops.at(-1):p.stops[0]));if(end)continue;
    const r=rows.filter(x=>x.dir===dir).slice(0,max);
    h+=`<div class="dir-lbl">${st.lines.map(l=>`<i class="shade" style="background:${LINES[l].shade[dir]}"></i>`).join('')}${esc(dirLabel(st,dir))}</div>`+(r.length?r.map(x=>`<div class="row"><span class="time ${minClass(x)}">${minText(x)}</span>${dirBadge(x.line,x.dir)}<span class="dest">${esc(shortName(x.dest||''))}</span></div>`).join(''):'<div class="none">No trains on the way</div>');
  }
  return h;
}

// ── Alerts ────────────────────────────────────────────────────────
function updateAlerts(){
  alerts={};
  slots.forEach(s=>{
    s.next=null;s.color='';if(!s.st)return;
    for(const r of arrivals(s.st)){
      if(!s.dirs[r.dir])continue;
      s.next??=r;
      if(!r.id||r.min>timing.y||!visible[r.line])continue;
      const a=alerts[r.id]??={cls:'',rows:[]},red=r.min<=timing.r;
      a.rows.push([s.st.name,minText(r)]);
      if(red||!a.cls)a.cls=red?'alert-red':'alert-yellow';
      if(red||!s.color)s.color=red?'#FF2222':'#FFD700';
    }
  });
}

// ── Trains ────────────────────────────────────────────────────────
function take(list){ // list: {id,line,ll|(path,d),trip,destCode,destName,cars,desc}
  const seen=new Set(),now=Date.now();
  for(const r of list){
    if(retired.has(r.id)){ // the feed goes on listing a train's old number for a while after giving it a new one
      const w=retired.get(r.id),heir=trains.get(w.to);
      if(heir&&(!r.ll||metres(r.ll,heir.path.pts[heir.path.dist.findIndex(x=>x>=heir.d)]||r.ll)<900)){w.at=now;continue}
      retired.delete(r.id);
    }
    if(!r.ll&&!r.path){ // listed, but with no position for the moment: it is still out there, so it stays on the map
      const t=trains.get(r.id);if(t&&now-t.seen<90000){seen.add(r.id);t.desc=r.desc||'';calling(t,now)}
      continue;
    }
    let path=r.path,d=r.d;const dest=byCode[r.destCode]||null;
    if(!path){
      const rank=ps=>ps.map(p=>({p,...nearest(p,r.ll)})).sort((a,b)=>a.off-b.off||(dest&&stopOn(b.p,dest)?1:0)-(dest&&stopOn(a.p,dest)?1:0));
      let c=rank(PATHS.filter(p=>p.line===r.line));
      const headed=c.find(x=>dest&&stopOn(x.p,dest)&&x.off<=c[0].off+30);
      const had=trains.get(r.id)?.path,same=c.find(x=>x.p===had&&x.off<=c[0].off+30&&(!dest||stopOn(x.p,dest)||!headed));
      let best=same||headed||c[0];
      if(best.off>400){best=rank(PATHS)[0];if(best.off>400)continue} // a yard, not the main line
      path=best.p;d=best.d;
    }
    // a train at a platform covers two of the feed's blocks, and its spot hops 130 m or more between them while it stands there;
    // the station's name, "motion" and the doors say that it is still in
    if(r.desc){
      const c=trains.get(r.id)?.call,s=path.stops.reduce((a,b)=>Math.abs(b.d-d)<Math.abs(a.d-d)?b:a);
      if(Math.abs(s.d-d)<300&&(/motion|doors open/i.test(r.desc)||c?.s===s&&!c.opened))d=s.d;
    }
    const end=dest&&stopOn(path,dest);
    const dir=end&&Math.abs(end.d-d)>300?(end.d>d?1:0):end===path.stops.at(-1)?1:end===path.stops[0]?0:(r.trip===2?0:1);
    seen.add(r.id);
    let t=trains.get(r.id);
    // A new number in the very place of a train going the same way is that train, renumbered. Not near the end of a run,
    // where one train can wait behind another.
    if(!t&&d>800&&path.len-d>800&&!(end&&Math.abs(end.d-d)<800)){
      const old=[...trains.values()].find(o=>o.path===path&&o.dir===dir&&Math.abs(o.d-d)<350);
      if(old){trains.delete(old.id);seen.delete(old.id);retired.set(old.id,{to:r.id,at:now});if(riding===old.id)riding=r.id;old.id=r.id;trains.set(r.id,t=old)}
    }
    if(!t||t.path!==path||Math.abs(t.shown-d)>3000){
      // on a change of route, the drawn spot carries across where the two run together, so nothing hops
      const was=t&&t.path!==path&&nearest(path,placeOn(t.path,t.shown));
      if(t&&!(was&&was.off<150&&Math.abs(was.d-d)<1500))leaveGhost(t);
      t=Object.assign(t||{id:r.id},{show:was&&was.off<150&&Math.abs(was.d-d)<1500?t.show:0,shown:was&&was.off<150&&Math.abs(was.d-d)<1500?was.d:d,unmoved:true,call:null,held:0,hist:[],recent:[],fresh:true});
    }else if(t.dir===dir&&!/doors open/i.test(r.desc||'')){
      // the feed often steps a train back a block and then forward again, so a step back has to be repeated
      const back=(t.d-d)*(dir?1:-1);
      if(back>0&&back<600&&++t.held<3)d=t.d;else t.held=0;
    }
    // which way it is really going beats what the destination sign suggests
    const then=t.path===path&&t.hist[0],gone=then?d-then[1]:0,way=Math.abs(gone)>400&&Math.abs(gone)<3000?(gone>0?1:0):dir;
    if(t.since&&Math.abs(t.d-d)>5)t.unmoved=false;
    if(!t.since||Math.abs(t.d-d)>5)t.since=now; // when the feed last had it somewhere else
    Object.assign(t,{line:r.line,path,d,dir:way,dest,destName:dest?.name||r.destName||'',cars:r.cars,desc:r.desc||'',mute:r.desc===undefined,seen:now}); // mute: WMATA's official positions have no words on doors or motion
    if(!t.hist.length||t.hist.at(-1)[1]!==d){t.hist.length===1&&t.fresh?(t.hist=[[now,d]],t.fresh=false):t.hist.push([now,d]);movedAt=now}
    while(t.hist.length>2&&now-t.hist[1][0]>60000)t.hist.shift();
    calling(t,now);
    t.recent.push([now,d]);while(now-t.recent[0][0]>17000)t.recent.shift(); // every look at the feed, for the speed right now
    trains.set(r.id,t);
  }
  for(const[id,t]of trains)if(!seen.has(id)&&now-t.seen>25000)letGo(id,t)
  for(const[id,w]of retired)if(now-w.at>60000)retired.delete(id);
  refreshView();
}
const retired=new Map(); // old train number -> the number that took its place
// A call at a station, as the feed tells it. The feed puts a train on the platform's mark the moment it comes in, about
// 28 seconds before its doors open, and says "motion" while it is still rolling. So a train on the mark is only
// arriving until that word is dropped or the doors open.
function calling(t,now){
  const s=t.path.stops.find(s=>Math.abs(s.d-t.d)<60);if(!s){if(t.call)t.left=now;t.call=null;return}
  const rolling=/motion/i.test(t.desc),open=/doors open/i.test(t.desc);
  // one just come into view with a station's name and no "motion" is most likely standing
  if(t.call?.s!==s)t.call={s,at:now,rolled:false,opened:false,shut:0,off:0,stopped:t.unmoved&&!!t.desc&&!rolling};
  const c=t.call;
  if(open){c.opened=c.stopped=true;c.shut=0}
  else if(c.opened){
    // it pulls out a few seconds after its doors close, but the feed only shows that once it is a block away
    c.shut=c.shut||now;c.stopped=s.st===t.dest||!rolling&&now-c.shut<2500||now-c.shut>25000;
    if(!c.stopped)c.off=c.off||now;else c.off=0;
  }else if(rolling){c.rolled=true;c.stopped=false}
  else if(!c.stopped&&(c.rolled||now-c.at>(t.mute?6000:35000)))c.stopped=true;
  c.open=open;
}
// how fast it has been coming along lately, in metres a second, from the reports of its last half minute
function paceOf(t){
  const run=t.hist.filter(h=>h[0]>=(t.left||0)),b=run.at(-1);if(!b)return 12; // since it left its last station
  const a=run.findLast(h=>b[0]-h[0]>=12000)||run[0],secs=(b[0]-a[0])/1000;
  return secs>=4?Math.max(6,Math.min(30,Math.abs(b[1]-a[1])/secs)):12;
}
// where it should be by now: on from the last report at that pace, but never into a station before the feed has it there
function reckon(t,now){
  const way=t.dir?1:-1;
  if(t.call?.off)return t.d+way*Math.min(100,.6*((now-t.call.off)/1000)**2);
  if(t.call||t.unmoved)return t.d;
  const secs=Math.min(16,(now-t.since)/1000+2.5); // a report is two or three seconds old when it gets here
  return t.d+way*Math.min(paceOf(t)*secs,roomFor(t,t.d));
}
// how far a train at d can run on before the platform of its next station, or the end of the line
function roomFor(t,d){
  const way=t.dir?1:-1;let room=(t.dir?t.path.len-d:d);
  for(const s of t.path.stops)if((s.d-t.d)*way>60)room=Math.min(room,(s.d-d)*way-85);
  return Math.max(0,room);
}
function speedOf(t){ // the speed right now: how far it has come in the last 15 seconds or so
  if(t.call)return t.call.stopped?'Stopped':t.call.opened?'Starting':'Slowing';
  const first=t.recent[0],last=t.recent.at(-1),secs=first?(last[0]-first[0])/1000:0;
  if(secs<8)return'Measuring';
  const mph=Math.round(Math.abs(last[1]-first[1])/secs*2.237);
  return mph>75?'Measuring':mph<3?standing(t)?'Stopped':'Measuring':mph+' mph'; // 75 is Metro's top speed, so anything above it is a jump in the feed
}
// Standing at a platform or held on the line, on a feed that is still moving. Between stations the feed often goes
// quiet for 10 or 15 seconds under a moving train, so standing there takes longer to believe.
const atPlatform=t=>!!t.call;
function standing(t){
  const now=Date.now();if(now-movedAt>120000||Math.abs(t.shown-t.d)>150)return false;
  return t.call?t.call.stopped:now-t.since>20000;
}
function whereIs(t){
  const c=t.call,way=t.dir?1:-1;
  if(c?.stopped)return`At ${c.s.st.name}${c.open?', Doors Open':''}`;
  if(c&&!c.opened)return`Arriving at ${c.s.st.name}`;
  const next=t.path.stops.filter(s=>(s.d-t.d)*way>60).sort((a,b)=>(a.d-b.d)*way)[0];
  return next?`Next: ${next.st.name}`:'On the Line';
}
function placeRow(t,row){
  const w=whereIs(t),m=w.match(/^(At|Arriving at|Next:) (.*?)(, Doors Open)?$/);
  return m?row(m[3]?'Doors Open':m[1]==='At'?'At':m[1]==='Next:'?'Next Stop':'Arriving',niceName(m[2])):row('Where',w);
}
function popupHtml(t){
  const row=(a,b)=>`<div class="popup-row"><span>${a}</span><span>${esc(b)}</span></div>`,a=alerts[t.id];
  return`<div class="popup-title">${LINES[t.line].name}</div>`+(t.destName?row('To',shortName(t.destName)):'')+placeRow(t,row)+row('Speed',speedOf(t))+(t.cars?row('Cars',t.cars):'')+row('Train',t.id)+(a?a.rows.map(r=>row(esc(r[0]),r[1])).join(''):'');
}
function drawTrain(t){ // the drawing is on the canvas; this unseen marker takes the taps
  if(!t.marker)t.marker=L.marker([0,0],{zIndexOffset:500,alt:'Train',icon:L.divIcon({className:'',iconSize:[34,34],iconAnchor:[17,17],popupAnchor:[0,-14],html:'<div class="train-hit"></div>'})}).bindPopup(()=>popupHtml(t),{offset:[0,-4],autoPan:false});
  const on=trainShown(t);
  if(on!==map.hasLayer(t.marker)){if(on){place(t);t.marker.addTo(map)}else t.marker.remove()}
  if(t.marker.isPopupOpen())t.marker.getPopup().update();
}
function place(t){t.marker.setLatLng(placeOn(t.path,t.shown));t.placed=t.shown}
const ghosts=new Set(); // trains gone from the feed, still fading from the map
const leaveGhost=t=>{if((t.show||0)>.05)ghosts.add({...t,marker:null})}; // it fades where it was while it comes up where it is
function letGo(id,t){t.marker?.remove();trains.delete(id);if((t.show||0)>.05)ghosts.add(t)}
// Trains are redrawn 60 times a second, or 30 on a machine that is having trouble keeping up
let lastMove=0,lastFrame=0,pace=16,slowTill=0;
function tick(now){
  const gap=now-lastFrame;lastFrame=now;if(gap<250)pace+=(gap-pace)*.03;if(pace>21)slowTill=now+15000;
  moveTrains();
}
function moveTrains(force){ // each train runs on at its own pace from the last report, so it is drawn where it is and not where it was
  const now=performance.now(),dt=(now-lastMove)/1000;if(!force&&dt<(now<slowTill?.03:.0145))return;lastMove=now;const s=Math.min(dt,1),wall=Date.now();
  for(const t of ghosts){t.show=ease(t.show,0,s/.7);if(!t.show)ghosts.delete(t)}
  for(const t of trains.values()){
    const on=trainShown(t);
    if(on&&!t.show&&t.marker){t.shown=reckon(t,wall);t.sp=0;place(t)} // coming back after being switched off: fade in where it is now
    t.show=ease(t.show||0,on?1:0,s/.7);
    if(!t.marker||!on)continue;
    const goal=reckon(t,wall),way=t.dir?1:-1;let gap=goal-t.shown;
    // Everything a train does eases in and out of these: how far its steam is up (halt) and, at a platform, its doors
    // are open (open), how hard it is running, and how brightly it is lit for an alert. It opens up once it has rolled to a stop,
    // and shuts its doors before it pulls away.
    const at=standing(t)&&(Math.abs(gap)<4||gap*(t.dir?1:-1)<0||t.halt>0),lit=alerts[t.id]?.cls;
    t.halt=ease(t.halt||0,at?1:0,s/1.2);t.open=ease(t.open||0,at&&t.call?.open?1:0,s/1.2);t.run=ease(t.run||0,t.moving?1:0,s/1.1);
    if(lit)t.lit=lit;t.glow=ease(t.glow||0,lit?1:0,s/.8);
    if((at||t.halt>.04)&&Math.abs(gap)<600){t.sp=0;t.moving=false;if(force)place(t);continue}
    if(Math.abs(gap)<1&&(t.call||goal===t.goal)){t.sp=0;t.moving=false;if(!force)continue}
    // Trains are never drawn rolling backwards. One a little ahead of its report slows and lets it catch up;
    // a long way off means the drawing was wrong, or the silence long, so it fades across.
    const ahead=gap*way,c=t.call,was=t.goal,run=!c&&goal!==was;t.goal=goal; // a goal that has stopped moving is one to pull up at
    if(ahead<-600||ahead>2500){leaveGhost(t);t.shown=goal;t.show=0;t.sp=0}
    else{
      // Into a station it brakes evenly, to stop as the real one does; on the line it keeps its pace, a little
      // over or under to close on where it should be. It pulls away and brakes rather than changing speed all at once.
      const far=Math.max(0,ahead),left=c&&!c.stopped&&!c.opened?Math.max(3,26-(wall-c.at)/1000):3;
      const want=run?paceOf(t)+ahead/3:!far?0:c&&!c.off?Math.max(.6,2*far/left):c&&goal!==was?far/1.5+1:Math.sqrt(3*far)+.5;
      t.sp=(t.sp||0)+Math.max(-6*s,Math.min(3*s,Math.max(0,Math.min(38,want))-(t.sp||0)));
      t.shown+=way*Math.min(run?roomFor(t,t.shown):far,t.sp*s);
      t.moving=t.sp>.3;if(t.moving)t.turn=(t.turn||0)+s*Math.min(3.2,.3+t.sp*.28); // wheels turn with the speed
    }
    if(force||Math.abs(t.shown-(t.placed??1e9))*2>mpp)place(t); // the tap target only follows by whole pixels
  }
  // Keep simulation and ride tracking live while the train and boat canvases
  // are hidden. trainStage restores them and paints the latest positions.
  if(tcv.style.opacity!=='0'){if(stageDue)trainStage();else drawTrains()}
  followRide();
}

function countLive(){
  const n=[...trains.values()].filter(trainShown).length,all=liveLayers.reduce((sum,f)=>sum+f(),n),down=trainsOn&&mode==='down'&&!all,wait=trainsOn&&!mode;
  $('trainCount').textContent=down?'Offline':wait?'Loading':all;
  $('countWord').textContent=down||wait?'':trainsOn&&mode==='sample'?'With Sample Trains':'Live';
  showTrains(n);
}
function refreshView(){
  updateAlerts();renderLeave();trains.forEach(drawTrain);moveTrains(true);renderSlots();
  stations.forEach(s=>{if(s.marker.isTooltipOpen())s.marker.getTooltip().update()});
  countLive();
  $('dot').className='pulse-dot'+(mode==='down'?' off':mode==='sample'?' sample':'');
  $('updated').textContent=mode==='sample'?'These are sample trains.':feedTime?'Trains last heard from at '+new Date(feedTime).toLocaleTimeString('en-US',{timeZone:'America/New_York'}):'';
  $('keyState').textContent=keyError||(official()?'Arrival times are WMATA\'s own predictions.':key&&mode!=='sample'?'Waiting for WMATA\'s predictions.':'Arrival times are estimated from where each train is now.');
}

// ── Feeds ─────────────────────────────────────────────────────────
// Positions come from the server behind WMATA's own train map. It needs no key, but it
// sends no CORS header, so it is read as JSONP. It is undocumented; if it stops answering
// and a key is saved, the official Train Positions API takes over.
const GIS='https://gisservices.wmata.com/gisservices/rest/services/Public/TRAIN_LOC_WMS_PUB/MapServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=json';
const API='https://api.wmata.com/';
const GIS_LINE={Red:'RD',Orange:'OR',Silver:'SV',Blue:'BL',Yellow:'YL',Green:'GR'};
let seq=0;
function jsonp(url){
  return new Promise((ok,no)=>{
    const name='__metro'+(++seq),s=document.createElement('script');
    const done=(f,v)=>{clearTimeout(t);s.remove();window[name]=()=>{};setTimeout(()=>delete window[name],60000);f(v)};
    const t=setTimeout(()=>done(no,new Error('timed out')),9000);
    window[name]=v=>done(ok,v);s.onerror=()=>done(no,new Error('blocked or offline'));
    s.src=url+'&callback='+name;document.head.append(s);
  });
}
async function api(path){
  const r=await fetch(API+path+(path.includes('?')?'&':'?')+'api_key='+encodeURIComponent(key),{signal:AbortSignal.timeout(12000)});
  if(!r.ok){const e=new Error('WMATA answered '+r.status);e.status=r.status;throw e}
  return r.json();
}
const eastern=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'America/New_York'})).getTime();
async function fromGis(){
  const j=await jsonp(GIS);if(!Array.isArray(j?.features))throw new Error('unexpected reply');
  let newest=0;
  const list=j.features.flatMap(({attributes:a,geometry:g})=>{
    const time=Date.parse(a.DATE_TIME);if(time>newest)newest=time;
    const line=GIS_LINE[a.TRACKLINE];
    // a train the server has lost for a few seconds comes with the position 0, 0
    return line?[{id:String(a.ITT),line,ll:g&&g.y>38&&g.y<40?[g.y,g.x]:null,trip:+a.TRIP_DIRECTION,destCode:a.DESTSTATIONCODE,destName:a.DEST_STATION,cars:+a.CARNO||0,desc:a.DESCRIPTION}]:[];
  });
  const age=newest?Math.max(0,eastern()-newest):0;
  if(age>300000)throw new Error('positions are old');
  feedTime=Date.now()-age;return list;
}
let circuits=null;
async function loadCircuits(){ // track circuit id -> spot on a path, spaced evenly between stations
  const m=new Map();
  for(const r of(await api('TrainPositions/StandardRoutes?contentType=json')).StandardRoutes){
    const p=PATHS.find(p=>p.line===r.LineCode);if(!p)continue;
    const c=[...r.TrackCircuits].sort((a,b)=>a.SeqNum-b.SeqNum),marks=[];
    c.forEach((x,i)=>{const s=x.StationCode&&byCode[x.StationCode]&&stopOn(p,byCode[x.StationCode]);if(s)marks.push([i,s.d])});
    c.forEach((x,i)=>{
      if(m.has(x.CircuitId)||!marks.length)return;
      let k=marks.findIndex(q=>q[0]>=i);
      const b=k<0?marks.at(-1):marks[k],a=k>0?marks[k-1]:b;
      m.set(x.CircuitId,{path:p,d:a===b?b[1]:a[1]+(b[1]-a[1])*(i-a[0])/(b[0]-a[0])});
    });
  }
  return m;
}
async function fromApi(){
  circuits??=await loadCircuits();
  const j=await api('TrainPositions/TrainPositions?contentType=json');feedTime=Date.now();
  return j.TrainPositions.flatMap(t=>{
    const c=circuits.get(t.CircuitId);if(!c||!LINES[t.LineCode])return[];
    const{path,d}=c,i=path.dist.findIndex(x=>x>=d);
    return[{id:String(t.TrainId),line:t.LineCode,ll:path.pts[Math.max(0,i)],trip:t.DirectionNum,destCode:t.DestinationStationCode,cars:t.CarCount}];
  });
}
function sample(){ // a made-up timetable for looking around without the live feed
  const now=Date.now()/1000,out=[],HEAD={RD:360,OR:660,SV:1320,BL:720,YL:480,GR:480};
  PATHS.forEach((p,pi)=>{
    p.clock??=(()=>{let t=0;return p.stops.map((s,i)=>{if(i)t+=(s.d-p.stops[i-1].d)/CRUISE+STOP_S/2;const a=t;t+=STOP_S/2;return[a,t]})})();
    const total=p.clock.at(-1)[1],h=HEAD[p.line];
    for(const dir of[0,1])for(let n=Math.floor((now-pi*170-dir*95)/h);;n--){
      const age=now-pi*170-dir*95-n*h;if(age>total)break;
      const t=dir?age:total-age;let i=p.clock.findIndex(c=>t<=c[1]);if(i<0)i=p.stops.length-1;
      let d=p.stops[i].d;if(i&&t<p.clock[i][0]){const a=p.clock[i-1][1],f=(t-a)/(p.clock[i][0]-a);d=p.stops[i-1].d+(d-p.stops[i-1].d)*f}
      const end=dir?p.stops.at(-1).st:p.stops[0].st;
      out.push({id:String(100+pi*100+dir*50+(n%50)),line:p.line,path:p,d,trip:dir?1:2,destCode:end.codes[0],cars:n%3?8:6});
    }
  });
  return out;
}

let wantSample=PREVIEW||new URLSearchParams(location.search).has('sample'),fails=0,busy=false,timer=0,goodAt=0; // goodAt: a short gap in the feed doesn't clear the map
async function poll(){
  clearTimeout(timer);
  if(!busy&&!document.hidden){
    busy=true;
    try{
      let list;
      if(wantSample){list=sample();if(mode!=='sample')clearTrains();mode='sample'}
      else{
        try{list=await fromGis()}catch(e){if(!key)throw e;list=await fromApi()}
        if(wantSample)list=null;
        else{if(mode==='sample')clearTrains();mode='live'}
      }
      if(list){fails=0;goodAt=Date.now();take(list)}
    }catch(e){
      console.warn('Train feed:',e.message);
      if(++fails>=2&&!wantSample&&Date.now()-goodAt>45000){mode='down';clearTrains();refreshView()}
    }
    busy=false;notice();
  }
  timer=setTimeout(poll,wantSample?1000:mode==='down'?20000:fails?2000:riding!==null||[...trains.values()].some(t=>t.marker?.isPopupOpen())?3000:5000);
}
async function pollPredictions(){
  if(key&&!wantSample&&!document.hidden){
    try{predictions=(await api('StationPrediction.svc/json/GetPrediction/All')).Trains;predAt=Date.now();keyError=''}
    catch(e){if(e.status===401||e.status===403){predictions=null;keyError='WMATA rejected this key. Arrival times are estimated from train positions for now.'}}
    if(mode)refreshView();
  }
}
setInterval(pollPredictions,20000);
function clearTrains(){trains.forEach((t,id)=>letGo(id,t))}
function notice(){
  const still=mode==='live'&&trains.size>4?Math.floor((Date.now()-movedAt)/60000):0,show=mode==='down'||still>=2||(wantSample&&!PREVIEW);$('notice').hidden=!show;if(!show)return;
  $('noticeText').textContent=wantSample?'These are sample trains, not live ones.':mode==='live'?`WMATA's feed hasn't shown any train move for ${still} minutes. Trains may be held, or the feed may be stuck.`:'WMATA\'s live train feed isn\'t answering. Trying again every 20 seconds.';
  $('noticeBtn').textContent=wantSample?'Go Live':'Show Sample Trains';
}
$('noticeBtn').onclick=()=>{wantSample=!wantSample;predictions=null;fails=0;if(!wantSample){clearTrains();mode='';refreshView();pollPredictions()}poll()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){poll();pollPredictions()}});

// ── Panel ─────────────────────────────────────────────────────────
// One panel with four parts, one shown at a time. A phone picks from the bar along the bottom. A computer has the layers,
// Style and Go To as buttons down the right side (see dock, at the end) and Menu in the top bar.
const onPhone=()=>matchMedia('(max-width:600px)').matches,panelIsOpen=()=>!$('panel').classList.contains('hidden'),panelView=()=>panelIsOpen()&&$('panel').dataset.view;
function openPanel(view){
  if(view==='layers'&&!onPhone())view=''; // a computer has the layers as buttons down the side, not in a panel
  const p=$('panel'),was=panelIsOpen()&&onPhone()&&view?p.offsetHeight:0;
  if(view){p.dataset.view=view;openFinder(false);if(onPhone())map.closePopup()}
  p.classList.toggle('hidden',!view);document.body.classList.toggle('panel-open',!!view);
  if(was&&!calm&&p.offsetHeight!==was)p.animate({height:[was+'px',p.offsetHeight+'px']},{duration:280,easing:'ease'}); // from one part to the next
  if(view)document.querySelector('.panel-scroll').scrollTop=0;
  showView();
}
function showView(){
  const v=panelView();
  for(const b of [$('panelBtn'),...document.querySelectorAll('.side-only')]){const on=v===(b.dataset.view||'menu');b.classList.toggle('active',on);b.setAttribute('aria-expanded',on)}
  for(const b of $('bar').children){const on=b.dataset.view===(v||(document.body.classList.contains('finding')?'search':''));b.classList.toggle('active',on);b.setAttribute('aria-expanded',on)}
}
$('panelBtn').onclick=()=>openPanel(panelView()==='menu'?'':'menu');
$('closeBtn').onclick=()=>openPanel('');
function openAbout(on){$('about').hidden=!on;if(on){const s=document.querySelector('.about-scroll');s.scrollTop=0;s.focus({preventScroll:true})}else $('aboutBtn').focus({preventScroll:true})}
$('aboutBtn').onclick=()=>openAbout(true);
$('aboutShut').onclick=()=>openAbout(false);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('about').hidden){e.stopImmediatePropagation();openAbout(false)}},true);
$('bar').onclick=e=>{const v=e.target.closest('button')?.dataset.view;if(!v)return;if(v==='search')openFinder(finder.hidden);else openPanel(panelView()===v?'':v)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&panelIsOpen())openPanel('')});
map.on('click popupopen',()=>{if(onPhone()&&panelIsOpen())openPanel('')}); // a tapped train's card would open behind the sheet
{ // the sheet can be pulled down by its handle
  const grip=document.querySelector('.panel-drag'),p=$('panel');let y0=0,dy=0;
  grip.onpointerdown=e=>{y0=e.clientY;dy=0;grip.setPointerCapture(e.pointerId);p.style.transition='none'};
  grip.onpointermove=e=>{if(!y0)return;dy=Math.max(0,e.clientY-y0);p.style.translate=`0 ${dy}px`};
  grip.onpointerup=grip.onpointercancel=()=>{if(!y0)return;y0=0;p.style.transition='';p.style.translate='';if(!calm&&dy)p.animate({translate:[`0 ${dy}px`,'0 0']},{duration:280,easing:'ease'});if(dy>60||dy<4)openPanel('')};
}
// A layer's tile: its drawing and count go in .face, which the layer repaints; the name stays put
const LAYERS=['Metro','Buses','Amtrak, MARC, VRE','Planes','Boats','Traffic','Closures','Weather'];
function layerTile(name,click){
  const b=document.createElement('button');b.className='tile';b.innerHTML=`<span class="face"></span><span class="lbl">${name}</span>`;b.face=b.firstChild;b.n=LAYERS.indexOf(name);b.onclick=click;
  $('tiles').insertBefore(b,[...$('tiles').children].find(o=>o.n>b.n)||null);return b;
}
function openSec(k,on){const b=document.querySelector(`[data-sec=${k}]`);b.setAttribute('aria-expanded',on);$('body-'+k).hidden=!on}
document.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>openSec(b.dataset.sec,b.getAttribute('aria-expanded')!=='true'));

for(const[l,c]of Object.entries(LINES)){
  const b=document.createElement('button');b.className='chip-btn';b.title=`${c.ends[0]} to ${c.ends[1]}`;b.setAttribute('aria-pressed',visible[l]);
  b.innerHTML=`<i style="background:linear-gradient(90deg,${c.shade[0]} 50%,${c.shade[1]} 50%)"></i><span class="lbl">${c.name.replace(' Line','')}</span>`;
  b.onclick=()=>{visible[l]=!visible[l];b.setAttribute('aria-pressed',visible[l]);store.set('lines',visible);fadeLines();showStations();refreshView();drawLabels()};
  $('lineRows').append(b);
}

function stationSearch(label,onPick){
  const w=document.createElement('div');w.className='search-wrap';
  w.innerHTML=`<input class="sinput" type="text" placeholder="${label}" aria-label="${label}" autocomplete="off"><div class="sdrop" hidden></div>`;
  const[inp,drop]=w.children;
  const list=()=>{
    const q=inp.value.trim().toLowerCase(),m=stations.filter(s=>s.name.toLowerCase().includes(q));
    drop.replaceChildren(...m.map(s=>{const b=document.createElement('button');b.className='sopt';b.innerHTML=s.lines.map(badge).join('')+`<span>${esc(s.name)}</span>`;b.onclick=()=>{drop.hidden=true;inp.value=s.name;onPick(s)};return b}));
    drop.hidden=!m.length;
  };
  inp.onfocus=()=>{inp.select();const v=inp.value;inp.value='';list();inp.value=v;inp.select()};inp.oninput=list;
  inp.onkeydown=e=>{if(e.key==='Enter')drop.querySelector('button')?.click();if(e.key==='Escape')drop.hidden=true;if(e.key==='ArrowDown'){e.preventDefault();drop.querySelector('button')?.focus()}};
  document.addEventListener('click',e=>{if(!w.contains(e.target))drop.hidden=true});
  w.input=inp;return w;
}
const saveSlots=()=>store.set('slots',slots.map(s=>({name:s.st?.name,dirs:s.dirs})));
slots.forEach((s,i)=>{ // built once and updated in place, so typing is never interrupted by a refresh
  const el=document.createElement('div');el.className='alert-slot';
  el.innerHTML='<button class="slot-hdr" aria-expanded="false"><span class="slot-badge"></span><span class="slot-lbl"></span><span class="slot-next"></span><span class="chev">▾</span></button><div class="slot-body" hidden><div class="dir-row"><button class="dir-btn"></button><button class="dir-btn"></button></div><button class="slot-clear">Clear</button></div>';
  const[hdr,body]=el.children,search=stationSearch('Search for a Station',st=>{s.st=st;change()});body.prepend(search);
  const[b1,b0]=body.querySelectorAll('.dir-btn'),clear=body.querySelector('.slot-clear');
  const change=()=>{saveSlots();markWatched();refreshView();drawLabels()};
  hdr.onclick=()=>{s.open=!s.open;renderSlots()};
  [[b1,1],[b0,0]].forEach(([b,d])=>b.onclick=()=>{s.dirs[d]=!s.dirs[d];change()});
  clear.onclick=()=>{s.st=null;s.dirs=[true,true];search.input.value='';change()};
  if(s.st)search.input.value=s.st.name;
  s.render=()=>{
    hdr.setAttribute('aria-expanded',s.open);body.hidden=!s.open;
    const[dot,lbl,next]=hdr.children;
    dot.style.background=s.color||(s.st?'var(--btn-b)':'var(--bdr)');lbl.textContent=s.st?s.st.name:`Choose Station ${i+1}`;lbl.classList.toggle('empty',!s.st);
    next.textContent=s.st&&s.next?minText(s.next):'';clear.hidden=!s.st;
    [[b1,1],[b0,0]].forEach(([b,d])=>{b.textContent=dirLabel(s.st,d);b.setAttribute('aria-pressed',s.dirs[d])});
  };
  $('slots').append(el);
});
function renderSlots(){slots.forEach(s=>s.render());const on=slots.filter(s=>s.st);$('say-alerts').textContent=on.length?on.map(s=>s.st.name).join(', '):'Mark Trains Nearing a Station You Pick'}

function showTiming(){$('sy').value=timing.y;$('sr').value=timing.r;$('vy').textContent=`≤ ${timing.y} min`;$('vr').textContent=`≤ ${timing.r} min`}
$('sy').oninput=()=>{const y=+$('sy').value;timing={y,r:Math.min(timing.r,y-1)};retime()};
$('sr').oninput=()=>{const r=+$('sr').value;timing={r,y:Math.max(timing.y,r+1)};retime()};
function retime(){store.set('timing',timing);showTiming();refreshView()}

/*SCHED*/
/*WALK*/
/*FIND*/
/*LEAVE*/
/*ART*/
/*LANDMARKS*/
/*BARS*/
/*VEHICLES*/
/*BOATS*/
/*LABELS*/
/*POIS*/
/*PLANES*/
/*BOATLIVE*/
/*BUSES*/
const trainBtn=layerTile('Metro',()=>setTrains(!trainsOn));
let trainSaid='';
showTrains=n=>{
  const h=`<svg class="train-i" viewBox="0 .9 32 32" width="18" height="18" aria-hidden="true"><path d="M6 15Q6 4 16 4T26 15V22Q26 25 23 25H9Q6 25 6 22Z" fill="${trainsOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round"/><path d="M10.500 12H21.500V17H10.500Z" fill="${trainsOn?'var(--btn)':'none'}" stroke="${trainsOn?'none':'currentColor'}" stroke-width="2"/><path d="M11 21H13M19 21H21" stroke="${trainsOn?'var(--btn)':'currentColor'}" stroke-width="2.600" stroke-linecap="round"/><path d="M11 26L7 30M21 26L25 30M10 28.500H22" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>`+(trainsOn?`<span>${!mode?'…':mode==='down'&&!n?'No Data':n}<em> Train${n===1&&mode?'':'s'}</em></span>`:'');
  if(h===trainSaid)return;trainSaid=h;trainBtn.face.innerHTML=h;
  trainBtn.title=trainBtn.ariaLabel=trainsOn?'Hide Metro Trains':'Show Metro Trains';trainBtn.setAttribute('aria-pressed',trainsOn);
};
function setTrains(on){
  trainsOn=on;store.set('trains',on);
  if(!on)stopRide();
  trains.forEach(drawTrain);moveTrains(true);countLive();
}
countLive();
/*RAIL*/
/*BEASTS*/
/*EXTRAS*/
/*CLOSURES*/
/*TRAFFIC*/
/*WEATHER*/

// ── Start ─────────────────────────────────────────────────────────
showTiming();styleRoads();layAll();drawLines();trainStage();drawLabels();(function loop(now){tick(now||performance.now());requestAnimationFrame(loop)})();showStations();refreshView();poll();pollPredictions();

// ── Down the right side, on a computer ───────────────────────────
// The layer buttons, Style and Go To stand above the other map buttons; a phone has them back in its sheets, and Street
// Closures with them. A short window gets a second column, and "When to Leave" steps aside only when the two would meet.
{
  const wide=matchMedia('(min-width:601px)'),side=L.DomUtil.create('div','side-tools');
  const Side=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(side);L.DomEvent.disableScrollPropagation(side);return side}});map.addControl(new Side());
  const extra=['style','goto'].map(view=>{
    const b=document.createElement('button'),name=view==='style'?'Map Style':'Go To';b.className='tile side-only';b.dataset.view=view;b.title=b.ariaLabel=name;b.setAttribute('aria-controls','panel');
    b.innerHTML=`<span class="face">${document.querySelector(`#bar [data-view=${view}] svg`).outerHTML}</span>`;b.onclick=()=>openPanel(panelView()===view?'':view);return b});
  const fit=()=>{
    const root=document.documentElement.style;if(!wide.matches){root.removeProperty('--side');return}
    const box=side.parentElement,m=map.getContainer().getBoundingClientRect(),low=box.getBoundingClientRect().bottom-side.getBoundingClientRect().bottom-parseFloat(getComputedStyle(side).marginBottom); // what the buttons under these take
    root.setProperty('--rows',Math.max(1,Math.min(side.children.length,Math.floor((m.height-low-4)/40))));
    const card=$('leave'),meet=!card.hidden&&card.offsetTop+card.offsetHeight+12>side.getBoundingClientRect().top;
    root.setProperty('--side',meet?side.offsetWidth+4+'px':'0px');
  };
  const dock=()=>{
    const tiles=[...$('tiles').children,...side.querySelectorAll('.tile:not(.side-only)')].sort((a,b)=>a.n-b.n),roads=$('sec-roads');
    if(wide.matches){for(const b of tiles)(b.n===LAYERS.indexOf('Closures')?$('tiles'):side).append(b);side.append(...extra);$('menuRows').after(roads)}
    else{$('tiles').append(...tiles);extra.forEach(b=>b.remove());document.querySelector('.t-layers').append(roads)}
    if(panelIsOpen())openPanel('');showRoads();showView();fit();
  };
  wide.addEventListener('change',dock);dock();
  const watch=new ResizeObserver(fit);for(const el of[$('leave'),side,map.getContainer()])watch.observe(el);
}
