// ── Planes overhead, off until switched on ────────────────────────
// Volunteer receivers, open data for personal use with credit. A page can't read them directly,
// so they come through relay/worker.js. Until its address is filled in here, there is no Planes switch.
const RELAY='https://metro-planes.jj-willis11.workers.dev/';
const SOURCES={'flyitalyadsb':'https://flyitalyadsb.com','adsb.fi':'https://adsb.fi','adsb.lol':'https://adsb.lol','airplanes.live':'https://airplanes.live'};
let planesOn=!!RELAY&&store.get('planes',false),skyTimer=0,skyBusy=false,skyCredit='';
const planes=new Map();
// what's flying within reach of the Metro (just past Shady Grove, short of Herndon); on the ground counts at Reagan National
const CORE=[38.878,-77.030],DCA=[38.852,-77.040];
const grounded=a=>a.alt_baro==='ground';
const wanted=a=>{const ll=[a.lat,a.lon];return metres(CORE,ll)<31000&&(!grounded(a)||metres(DCA,ll)<2500)};
map.createPane('planes').style.zIndex=660;
const PLANE_PATHS={ // the button's little jet
  jet:'M16 1.500Q18.200 3.500 18.200 9V12L30 19V21.500L18.200 18V24.500L22 27.500V29.500L16 28L10 29.500V27.500L13.800 24.500V18L2 21.500V19L13.800 12V9Q13.800 3.500 16 1.500Z'};
const planeSize=a=>(isCopter(a)?29:{A1:22,A2:27,A4:38,A5:44}[a.category]||34)*(map.getZoom()<12?.8:1)*(grounded(a)?.65:1);
// Where a flight is from and going: the usual route for its flight number, from the open (CC0) list
// that Virtual Radar Server users keep. Private, police and military flights aren't in it.
const ROUTE_DATA='https://raw.githubusercontent.com/vradarserver/standing-data/main/',tables=new Map();
const HOME={KDCA:'Washington, DC (Reagan)',KIAD:'Washington, DC (Dulles)',KBWI:'Baltimore, Maryland (BWI)'};
const US='AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,DC:DC,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming';
const STATE=Object.fromEntries(US.split(',').map(x=>x.split(':')));
const stateOf=Object.fromEntries(Object.entries(GEO.STATES).flatMap(([st,codes])=>codes.split(' ').map(c=>[c,STATE[st]])));
const countries=new Intl.DisplayNames(['en'],{type:'region'});
const country=c=>{try{return countries.of(c)}catch{return c}};
const csv=line=>(line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)||[]).map(f=>f.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"'));
function table(path){
  if(!tables.has(path))tables.set(path,fetch(ROUTE_DATA+path,{signal:AbortSignal.timeout(15000)}).then(async r=>{
    if(r.status===404)return new Map();if(!r.ok)throw new Error(r.status);
    return new Map((await r.text()).split(/\r?\n/).map(l=>[l.slice(0,l.indexOf(',')),l]));
  }).catch(e=>{tables.delete(path);throw e}));
  return tables.get(path);
}
async function airport(code){
  const row=(await table(`airports/schema-01/${code[0]}/${code.slice(0,2)}.csv`)).get(code);if(!row)return null;
  const f=csv(row),iata=f[3]||code;
  const region=stateOf[code]||(f[5]&&f[5]!=='US'?country(f[5]):'');
  return{short:iata,name:HOME[code]||[f[4]||f[1],region].filter(Boolean).join(', '),ll:[+f[6],+f[7]]};
}
async function stopsFor(flight){
  const m=/^([A-Z]{3})0*(\d[0-9A-Z]*)$/.exec(flight);if(!m)return null;
  const row=(await table(`routes/schema-01/${m[1][0]}/${m[1]}-all.csv`)).get(m[1]+m[2]);if(!row)return null;
  return Promise.all(csv(row)[4].split('-').map(airport));
}
// Which leg of the listed route is this one? A flight number is often used both ways (DCA, Sarasota, DCA),
// so the list alone can't say. In order: the airport its recorded track started from, then whether it is
// climbing from or sinking toward one end, then which way it is heading. If none of those settles it, say so.
function legOf(stops,a,origin){
  const here=[a.lat,a.lon],low=grounded(a)||a.alt_baro<10000;
  let legs=[];
  for(let i=1;i<stops.length;i++){
    const from=stops[i-1],to=stops[i];if(!from||!to||from.short===to.short)continue;
    const direct=metres(from.ll,to.ll),off=metres(from.ll,here)+metres(here,to.ll)-direct;
    if(off<Math.max(120000,direct*.15)&&(!low||metres(CORE,from.ll)<80000||metres(CORE,to.ll)<80000))legs.push({from,to,off});
  }
  if(!legs.length)return null; // the list is out of date for this flight
  const least=Math.min(...legs.map(l=>l.off));legs=legs.filter(l=>l.off<least+15000);
  const keep=f=>{const k=legs.filter(f);if(k.length)legs=k;return k.length};
  let sure=false;
  if(origin){if(keep(l=>metres(l.from.ll,origin)<8000))sure=true;else keep(l=>metres(l.to.ll,origin)>=8000)}
  if(!sure&&legs.length>1&&a.alt_baro<12000&&Math.abs(a.baro_rate)>250){const end=a.baro_rate<0?'to':'from';keep(l=>metres(l[end].ll,here)<60000)}
  if(!sure&&legs.length>1&&Number.isFinite(a.track)){
    const turn=l=>{const b=Math.atan2((l.to.ll[1]-here[1])*Math.cos(here[0]*Math.PI/180),l.to.ll[0]-here[0])*180/Math.PI;return Math.abs(((b-a.track)%360+540)%360-180)};
    if(legs.every(l=>metres(l.to.ll,here)>80000&&metres(l.from.ll,here)>80000))keep(l=>turn(l)<60);
  }
  const one=legs.every(l=>l.from.short===legs[0].from.short&&l.to.short===legs[0].to.short);
  return one?legs[0]:{either:[legs[0].from,legs[0].to]};
}
function setRoute(p){
  if(p.stops===undefined)return;
  const route=p.stops&&legOf(p.stops,p.a,p.origin);
  const tag=r=>r?.either?'':r?r.from.short+r.to.short:'';
  const changed=tag(route)!==tag(p.route)||p.route===undefined;p.route=route;
  if(changed){dress(p);if(p.marker.isPopupOpen())p.marker.getPopup().update()}
}
function findRoute(p){
  const flight=(p.a.flight||'').trim();if(flight===p.flight){setRoute(p);return}
  p.flight=flight;p.route=undefined;p.stops=undefined;p.origin=null;p.asked=false;
  stopsFor(flight).then(stops=>{
    if(p.flight!==flight||planes.get(p.a.hex)!==p)return;
    p.stops=stops;setRoute(p);
  }).catch(()=>{if(p.flight===flight)p.flight=undefined}); // try again on the next update
}

// ── Where it has been ──
// The relay passes on FlyItalyADSB's recorded track for the flight under way. It confirms where the flight
// took off from, and draws the path when a plane is tapped. Without it, the path is what has been seen here.
let trackOff=false;
async function fetchTrack(p){
  if(trackOff){p.traced=true;return}if(Date.now()-(p.trackAt||0)<60000)return;p.trackAt=Date.now();p.asked=true;
  try{
    const r=await fetch(RELAY+'track?hex='+encodeURIComponent(p.a.hex),{signal:AbortSignal.timeout(9000)});
    if(!r.ok){trackOff=r.status===503||r.status===403;traced(p);return}
    const j=await r.json();if(!Array.isArray(j.points)){trackOff=true;traced(p);return} // a relay without this route
    p.track=j.points;
    const first=j.points[0]; // a track that begins on the ground or just above it began at an airport
    if(first&&(first[3]==='ground'||first[3]<4000))p.origin=[first[1],first[2]];
    if(planes.get(p.a.hex)===p)setRoute(p);
  }catch{}
  traced(p);
}
// the recorded track has answered, one way or the other: now the path can be drawn once, in its right shape
function traced(p){p.traced=true;if(planes.get(p.a.hex)===p&&p.marker.isPopupOpen()){p.marker.getPopup().update();drawPath()}}
// one unconfirmed flight every few seconds, so the free feed's limit is never near
setInterval(()=>{if(!planesOn||document.hidden)return;const p=[...planes.values()].find(p=>!p.asked&&p.stops);if(p)fetchTrack(p)},5000);
map.createPane('flown').style.zIndex=640;
let flown=null,flownOf=null;
// does going on to c mean turning back the way a to b came, over a short hop?
function doublesBack(a,b,c){
  if(!a||!b)return false;const k=Math.cos(b[0]*Math.PI/180);
  return(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*k*(c[1]-b[1])*k<0&&metres(b,c)<3000;
}
function pathOf(p){
  const track=p.track||[],seen=p.trail||[],last=track.at(-1),line=track.map(q=>[q[1],q[2]]);
  // The two sources time their reports a little differently, so one "after" the track can lie back along it.
  for(const q of last?seen.filter(q=>q[0]>last[0]):seen)if(!doublesBack(line.at(-2),line.at(-1),[q[1],q[2]]))line.push([q[1],q[2]]);
  return line;
}
// Dotted like a journey marked on an old map: short sepia pen strokes on 1801, brown dots edged in cream on the
// 1926 and road maps, cream dots on the modern one. Layers go bottom first.
const PATH_STYLE=(()=>{const dots=(color,weight)=>({color,weight,opacity:1,dashArray:'0.1 9'});
  if(LOOK==='modern')return[dots('#000',8.5),dots('#f7efdc',4.8)];
  if(LOOK==='survey')return[{color:NIGHT?'#d3aa7c':'#5a3418',weight:3,opacity:.95,dashArray:'6 8 4.5 9 7 8.5'}];
  return[dots(NIGHT?'#000':'#fdf3da',7.4),dots(NIGHT?'#e8a27a':'#7a3b1e',5)];
})();
// The path draws itself out toward the plane. The line itself grows, since the usual dash trick would undo the dots.
let grown=1;
function firstPart(line,k){
  const at=line.map(q=>L.latLng(q)),len=at.slice(1).map((q,i)=>metres([at[i].lat,at[i].lng],[q.lat,q.lng]));
  let left=len.reduce((t,d)=>t+d,0)*k;const out=[at[0]];
  for(let i=0;i<len.length;i++){
    if(len[i]>=left){const f=len[i]?left/len[i]:0;out.push(L.latLng(at[i].lat+(at[i+1].lat-at[i].lat)*f,at[i].lng+(at[i+1].lng-at[i].lng)*f));break}
    out.push(at[i+1]);left-=len[i];
  }
  return out;
}
function growPath(){
  const began=performance.now(),mine=flownOf;grown=0;
  const step=now=>{if(flownOf!==mine||!flown)return;const t=Math.min(1,Math.max(0,(now-began)/1100));grown=t<.5?2*t*t:1-2*(1-t)*(1-t);drawPath();if(t<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
}
function drawPath(){
  if(!flownOf||!planes.has(flownOf.a.hex))return clearPath();
  if(!flownOf.traced)return; // nothing until then, rather than a guess that jumps
  // The newest reports can lie ahead of an icon still easing toward them; going out to them and back drew a hook.
  const end=flownOf.marker.getLatLng(),past=pathOf(flownOf),h=flownOf.a.track*Math.PI/180;
  const ahead=q=>(q[0]-end.lat)*Math.cos(h)+(q[1]-end.lng)*Math.cos(end.lat*Math.PI/180)*Math.sin(h)>0&&metres([end.lat,end.lng],q)<1500;
  if(flownOf.a.gs>40&&Number.isFinite(h))while(past.length&&ahead(past.at(-1)))past.pop();
  const line=[...past,end];
  const first=!flown;if(first)grown=calm?1:0;
  const shown=grown<1?firstPart(line,grown):line;
  if(!flown)flown=PATH_STYLE.map(o=>L.polyline(shown,{pane:'flown',lineCap:'round',smoothFactor:0,noClip:true,interactive:false,...o}).addTo(map)); // noClip: clipping at the screen's edge made the dots crawl on a drag
  else flown.forEach(l=>l.setLatLngs(shown));
  if(first&&!calm)growPath();
  // Mid-zoom Leaflet only stretches the drawing it has, so new points would land in the wrong place: lay the
  // whole drawing out again for the zoom as it is now.
  if(zooming()){const r=flown[0]._renderer,was=map._animatingZoom;map._animatingZoom=false;r._reset();map._animatingZoom=was}
}
// keeps the end of the line on the icon, redrawing only when one has moved against the other
let endAt='';
function tieEnd(){
  if(!flown||!flownOf||!planes.has(flownOf.a.hex))return;
  const e=map.latLngToLayerPoint(flownOf.marker.getLatLng()),now=`${map.getZoom()} ${e.x} ${e.y}`;
  if(now!==endAt){endAt=now;drawPath()}
}
map.on('zoom',tieEnd);
function clearPath(){flown?.forEach(l=>fade(l.getElement(),0,()=>l.remove()));flown=null;flownOf=null}
map.on('popupopen',e=>{const p=[...planes.values()].find(p=>p.marker===e.popup._source);if(!p)return;clearPath();flownOf=p;fetchTrack(p);drawPath()});
map.on('popupclose',e=>{if(flownOf&&e.popup._source===flownOf.marker)clearPath()});
function planeIcon(p){
  const s=Math.round(planeSize(p.a)),tag=p.route?.from&&!grounded(p.a)&&map.getZoom()>=12?`<b>${esc(p.route.from.short)} › ${esc(p.route.to.short)}</b>`:'';
  return L.divIcon({className:'plane',iconSize:[s,s],iconAnchor:[s/2,s/2],popupAnchor:[0,-s/2],
    html:planeSvg(p.a,s)+tag});
}
// a plane that sends no flight or tail number is called by what it does send, and the card says so; nothing is guessed
const KINDS={A1:'Light Aircraft',A2:'Small Aircraft',A3:'Large Aircraft',A4:'Large Aircraft',A5:'Heavy Aircraft',A6:'High-Performance Aircraft',B1:'Glider',B2:'Balloon or Blimp',B4:'Ultralight',B6:'Drone'};
function planeHtml(p){
  const a=p.a,flight=(a.flight||'').trim(),type=a.desc||a.t,named=flight||a.r,kind=type||(isCopter(a)?'Helicopter':KINDS[a.category]);
  const row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`,climb=a.baro_rate>200?', Climbing':a.baro_rate<-200?', Descending':'';
  return`<div class="popup-title">${esc(named||kind||'Unidentified Aircraft')}</div>`+(named?'':`<div class="popup-note">No flight or tail number is being sent.${/^tisb/.test(a.type||'')?' Its position comes from FAA ground stations.':''}</div>`)+(p.route?.either?row('Route',`${p.route.either[0].name} and ${p.route.either[1].name}, Direction Unknown`):p.route?row('From',p.route.from.name)+row('To',p.route.to.name):p.route===null&&flight?row('Route','Not in the Free List'):'')+(type&&named?row('Aircraft',type):'')+(a.r?row('Tail Number',a.r):'')+
    (grounded(a)?row('Altitude','On the Ground'):'')+(Number.isFinite(a.alt_baro)?row('Altitude',a.alt_baro.toLocaleString()+' ft'+climb):'')+(a.gs?row('Speed',Math.round(a.gs*1.15078)+' mph'):'')+(!p.traced?row('Path','Loading'):pathOf(p).length>1?row('Path',p.track?.length?'This Flight So Far':'Since You Opened the Site'):'')+
    // private and charter flights file plans that only the trackers publish
    (p.route===null&&(a.flight||a.r)?`<a class="popup-link" href="https://www.flightaware.com/live/flight/${encodeURIComponent((a.flight||a.r).trim())}" target="_blank" rel="noopener">Look It Up on FlightAware ›</a>`:'');
}
function planeAt(p){ // carry it forward along its heading since it was last heard
  const t=grounded(p.a)?0:Math.min((Date.now()-p.heard)/1000,30),d=(p.a.gs||0)*.514444*t,h=(p.a.track||0)*Math.PI/180;
  return[p.a.lat+d*Math.cos(h)/111320,p.a.lon+d*Math.sin(h)/(111320*Math.cos(p.a.lat*Math.PI/180))];
}
// Planes and boats move every frame: where the last report puts them by now, plus what was left over when that
// report came in. The leftover eases away, so a report never makes one jump, stop or slide backwards.
function correct(v,to){ // call with the new reckoning, before the icon is next moved
  const at=v.marker.getLatLng(),n=(at.lat-to[0])*111320,e=(at.lng-to[1])*111320*Math.cos(to[0]*Math.PI/180);
  v.off=Math.hypot(n,e)<3000?[n,e]:[0,0]; // further than that, as after a tab left hidden, start afresh
}
function move(v,to,dt,speed,least){
  const icon=v.marker._icon;if(!icon)return;
  let[n,e]=v.off||[0,0];const left=Math.hypot(n,e);
  if(left>.3){ // no faster than a part of its own speed, so one that is ahead only slows down
    const keep=1-Math.min(left*(1-Math.exp(-dt/2.5)),Math.max(.6*speed,least)*dt)/left;
    v.off=[n*=keep,e*=keep];
  }
  const ll=L.latLng(to[0]+n/111320,to[1]+e/(111320*Math.cos(to[0]*Math.PI/180)));
  const at=map.project(ll)._subtract(map.getPixelOrigin()); // not rounded to whole pixels, or a slow one ticks along
  if(at.distanceTo(L.DomUtil.getPosition(icon))<.05)return;
  v.marker._latlng=ll;L.DomUtil.setPosition(icon,at);
}
let stepped=0;
function moveAll(now){
  requestAnimationFrame(moveAll);
  const dt=Math.min((now-stepped)/1000,calm?2:.5);if(calm&&dt<2)return;stepped=now;
  for(const p of planes.values())move(p,planeAt(p),dt,(p.a.gs||0)*.514444,15);
  for(const s of ships.values())move(s,shipAt(s),dt,(s.a.sog||0)*.514444,2);
  rideCard(dt);tieEnd();
}
requestAnimationFrame(moveAll);
// a new picture only when it has changed, so nothing already moving starts over
function wear(v,icon){const h=icon.options.html+icon.options.iconSize;if(v.worn===h)return false;v.worn=h;v.marker.setIcon(icon);return true}
function dress(p){
  const way=Math.round(p.a.track??p.a.true_heading??0);
  p.way=p.way===undefined?way:p.way+((way-p.way)%360+540)%360-180; // the short way round
  const icon=planeIcon(p),look=icon.options.html.replace(/rotate\(-?\d+deg\)/,'')+icon.options.iconSize,el=p.marker.getElement();
  const turn=()=>{const e=el?.querySelector('.turn');if(e)e.style.transform=`rotate(${p.way}deg)`};
  if(look===p.worn)return turn();
  p.worn=look;p.marker.setIcon(icon);turn();spin(p);
}
// rotors run up to speed on leaving the ground and wind down after landing
function spin(p){
  if(calm||!isCopter(p.a))return;
  const to=grounded(p.a)?0:1;p.spun??=to;clearInterval(p.spinning);
  const set=()=>p.marker.getElement()?.querySelectorAll('.rotor,.screw').forEach(e=>e.getAnimations().forEach(a=>a.playbackRate=p.spun));
  set();if(p.spun!==to)p.spinning=setInterval(()=>{p.spun=ease(p.spun,to,.025);set();if(p.spun===to)clearInterval(p.spinning)},100);
}
function takePlanes(list){
  const seen=new Set();
  for(const a of list){
    if(!a.hex||!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||a.seen_pos>(grounded(a)?60:90)||/^C/.test(a.category||'')||!wanted(a))continue;
    seen.add(a.hex);let p=planes.get(a.hex);const fresh=!p;if(fresh)planes.set(a.hex,p={});
    let heard=Date.now()-(a.seen_pos||0)*1000;const was=p.a;
    // A repeat of the same position is a cached copy, and one that lies behind the last is the other feed running
    // late: keep the newer position and its time.
    if(was){
      const h=a.track*Math.PI/180,back=a.gs>40&&!grounded(a)&&(a.lat-was.lat)*Math.cos(h)+(a.lon-was.lon)*Math.cos(a.lat*Math.PI/180)*Math.sin(h)<0&&metres([was.lat,was.lon],[a.lat,a.lon])<3000&&Date.now()-p.heard<20000;
      if(back||a.lat===was.lat&&a.lon===was.lon){a.lat=was.lat;a.lon=was.lon;heard=Math.min(heard,p.heard)}
    }
    p.a=a;p.heard=heard;
    const trail=p.trail??=[],spot=[p.heard/1000,a.lat,a.lon];
    if(trail.at(-1)?.[1]!==a.lat||trail.at(-1)?.[2]!==a.lon){trail.push(spot);if(trail.length>500)trail.shift()}
    if(fresh)p.marker=L.marker(planeAt(p),{pane:'planes',icon:planeIcon(p),alt:'Plane'}).bindPopup(()=>planeHtml(p),{autoPan:false}).addTo(map),dress(p),fade(p.marker.getElement(),1);
    else{correct(p,planeAt(p));dress(p);if(p.marker.isPopupOpen())p.marker.getPopup().update()}
    findRoute(p);
  }
  for(const[k,p]of planes)if(!seen.has(k)){planes.delete(k);clearInterval(p.spinning);fade(p.marker.getElement(),0,()=>p.marker.remove())}
  if(flownOf)drawPath();
}
function creditSky(source){
  if(skyCredit)map.attributionControl.removeAttribution(skyCredit);
  // the relay names every feed it combined, joined with +
  const from=String(source||'').split('+').filter(n=>SOURCES[n]).map(n=>`<a href="${SOURCES[n]}" target="_blank" rel="noopener">${n}</a>${n==='flyitalyadsb'?'<span class="cr-x"> (CC BY-SA 4.0)</span>':n==='adsb.lol'?'<span class="cr-x"> (ODbL)</span>':''}`);
  skyCredit=from.length?`Planes: ${from.join(', ')}`:'';
  if(skyCredit)map.attributionControl.addAttribution(skyCredit);
}
async function pollSky(){
  clearTimeout(skyTimer);if(!planesOn||skyBusy)return;
  if(!document.hidden){
    skyBusy=true;
    try{
      const r=await fetch(RELAY,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error(r.status);
      const j=await r.json();if(!Array.isArray(j.ac))throw new Error('unexpected reply');
      if(planesOn){takePlanes(j.ac);creditSky(j.source);showPlanes(`${planes.size} Planes`)}
    }catch{if(planesOn){creditSky();if([...planes.values()].every(p=>Date.now()-p.heard>60000))takePlanes([]);showPlanes('No Plane Data')}}
    skyBusy=false;
  }
  if(planesOn)skyTimer=setTimeout(pollSky,10000);
}
const planeBtn=L.DomUtil.create('button','lock-btn plane-btn');
const Planes=RELAY&&L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(planeBtn);return planeBtn}});if(RELAY)map.addControl(new Planes());
const planeSw=RELAY?switchRow('Planes Overhead','Live Flights Around Washington',planesOn,()=>setPlanes(!planesOn)):planeBtn;
function showPlanes(note){
  planeBtn.innerHTML=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="${PLANE_PATHS.jet}" fill="${planesOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`+(planesOn&&note?`<span>${note.replace(/ Planes$/,'<em> Planes</em>')}</span>`:'');
  planeBtn.title=planeBtn.ariaLabel=planesOn?'Hide Planes':'Show Planes Overhead';planeBtn.setAttribute('aria-pressed',planesOn);planeSw.setAttribute('aria-pressed',planesOn);
  countLive();
}
function setPlanes(on){
  planesOn=on;store.set('planes',on);
  if(on){showPlanes('Looking');pollSky()}
  else{clearTimeout(skyTimer);takePlanes([]);creditSky();showPlanes()}
}
planeBtn.onclick=()=>setPlanes(!planesOn);
map.on('zoomend',()=>{for(const p of planes.values())dress(p)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollSky()});
liveLayers.push(()=>planesOn?planes.size:0);
setPlanes(planesOn);
