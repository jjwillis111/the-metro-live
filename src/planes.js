// ── Planes overhead, off until switched on ────────────────────────
// Volunteer receivers, open data for personal use with credit. A page can't read them directly,
// so they come through relay/worker.js. Until its address is filled in here, there is no Planes switch.
const RELAY='https://metro-planes.jj-willis11.workers.dev/';
const SOURCES={'flyitalyadsb':'https://flyitalyadsb.com','adsb.fi':'https://adsb.fi','adsb.lol':'https://adsb.lol','airplanes.live':'https://airplanes.live'};
let planesOn=!!RELAY&&store.get('planes',false),skyTimer=0,skyMoves=0,skyBusy=false,skyCredit='';
const planes=new Map();
// what's flying within reach of the Metro (just past Shady Grove, short of Herndon); on the ground counts at Reagan National
const CORE=[38.878,-77.030],DCA=[38.852,-77.040];
const grounded=a=>a.alt_baro==='ground';
const wanted=a=>{const ll=[a.lat,a.lon];return metres(CORE,ll)<31000&&(!grounded(a)||metres(DCA,ll)<2500)};
map.createPane('planes').style.zIndex=660;
const PLANE_PATHS={ // top view, nose up, in a 32 box
  jet:'M16 1.500Q18.200 3.500 18.200 9V12L30 19V21.500L18.200 18V24.500L22 27.500V29.500L16 28L10 29.500V27.500L13.800 24.500V18L2 21.500V19L13.800 12V9Q13.800 3.500 16 1.500Z',
  prop:'M16 3Q19 4 18.500 10H30Q31.500 12.500 30 15H18L17 24H22V27H17L16 29.500L15 27H10V24H15L14 15H2Q.5 12.500 2 10H13.500Q13 4 16 3Z',
  copter:'M16 8Q21 9 20.500 15Q20 19 17 20V25H20V27.500H12V25H15V20Q12 19 11.500 15Q11 9 16 8ZM3 4.500L4.500 3L29 27.500L27.500 29ZM27.500 3L29 4.500L4.500 29L3 27.500Z'};
const PLANE_INK={modern:['#f2f6ff','#35e0d0'],pictorial:pick(['#3a2718','#fbf1d8'],['#e0c48e','#000']),survey:pick(['#2b1d14','#f1dcbc'],['#c79f72','#000']),fifties:pick(['#c8382a','#fff6df'],['#e8705c','#000'])}[LOOK];
const planeKind=a=>a.category==='A7'?'copter':LOOK==='pictorial'||LOOK==='survey'?'prop':'jet';
const planeSize=a=>({A1:22,A2:27,A4:38,A5:44,A7:29}[a.category]||34)*(map.getZoom()<12?.8:1)*(grounded(a)?.65:1);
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
async function routeFor(flight,a){
  const m=/^([A-Z]{3})0*(\d[0-9A-Z]*)$/.exec(flight);if(!m)return null;
  const row=(await table(`routes/schema-01/${m[1][0]}/${m[1]}-all.csv`)).get(m[1]+m[2]);if(!row)return null;
  const stops=(await Promise.all(csv(row)[4].split('-').map(airport))),here=[a.lat,a.lon],low=grounded(a)||a.alt_baro<10000;
  // take the leg the plane is actually on; if none fits where it is, the list is out of date, so say nothing
  let best=null,least=Infinity;
  for(let i=1;i<stops.length;i++){
    const from=stops[i-1],to=stops[i];if(!from||!to)continue;
    const direct=metres(from.ll,to.ll),off=metres(from.ll,here)+metres(here,to.ll)-direct;
    if(off<Math.max(120000,direct*.15)&&off<least&&(!low||metres(CORE,from.ll)<80000||metres(CORE,to.ll)<80000)){least=off;best={from,to}}
  }
  return best;
}
function findRoute(p){
  const flight=(p.a.flight||'').trim();if(flight===p.flight)return;
  p.flight=flight;p.route=undefined;
  routeFor(flight,p.a).then(route=>{
    if(p.flight!==flight||planes.get(p.a.hex)!==p)return;
    p.route=route;p.marker.setIcon(planeIcon(p));if(p.marker.isPopupOpen())p.marker.getPopup().update();
  }).catch(()=>{if(p.flight===flight)p.flight=undefined}); // try again on the next update
}
function planeIcon(p){
  const s=Math.round(planeSize(p.a)),tag=p.route&&!grounded(p.a)&&map.getZoom()>=12?`<b>${esc(p.route.from.short)} › ${esc(p.route.to.short)}</b>`:'';
  return L.divIcon({className:'plane',iconSize:[s,s],iconAnchor:[s/2,s/2],popupAnchor:[0,-s/2],
    html:`<svg viewBox="0 0 32 32" width="${s}" height="${s}" style="transform:rotate(${Math.round(p.a.track??p.a.true_heading??0)}deg)"><path d="${PLANE_PATHS[planeKind(p.a)]}" fill="${PLANE_INK[0]}" stroke="${PLANE_INK[1]}" stroke-width="1.400" stroke-linejoin="round"/></svg>${tag}`});
}
function planeHtml(p){
  const a=p.a;
  const row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`,climb=a.baro_rate>200?', climbing':a.baro_rate<-200?', descending':'';
  return`<div class="popup-title">${esc((a.flight||'').trim()||a.r||'Aircraft')}</div>`+(p.route?row('From',p.route.from.name)+row('To',p.route.to.name):p.route===null?row('Route','Not in the free list'):'')+(a.desc||a.t?row('Aircraft',a.desc||a.t):'')+(a.r?row('Tail number',a.r):'')+
    (grounded(a)?row('Altitude','On the ground'):'')+(Number.isFinite(a.alt_baro)?row('Altitude',a.alt_baro.toLocaleString()+' ft'+climb):'')+(a.gs?row('Speed',Math.round(a.gs*1.15078)+' mph'):'')+
    // private and charter flights file plans that only the trackers publish
    (p.route===null&&(a.flight||a.r)?`<a class="popup-link" href="https://www.flightaware.com/live/flight/${encodeURIComponent((a.flight||a.r).trim())}" target="_blank" rel="noopener">Look it up on FlightAware ›</a>`:'');
}
function planeAt(p){ // carry it forward along its heading since it was last heard
  const t=grounded(p.a)?0:Math.min((Date.now()-p.heard)/1000,30),d=(p.a.gs||0)*.514444*t,h=(p.a.track||0)*Math.PI/180;
  return[p.a.lat+d*Math.cos(h)/111320,p.a.lon+d*Math.sin(h)/(111320*Math.cos(p.a.lat*Math.PI/180))];
}
function takePlanes(list){
  const seen=new Set();
  for(const a of list){
    if(!a.hex||!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||a.seen_pos>(grounded(a)?60:30)||/^C/.test(a.category||'')||!wanted(a))continue;
    seen.add(a.hex);let p=planes.get(a.hex);const fresh=!p;if(fresh)planes.set(a.hex,p={});
    p.a=a;p.heard=Date.now()-(a.seen_pos||0)*1000;
    if(fresh)p.marker=L.marker(planeAt(p),{pane:'planes',icon:planeIcon(p),alt:'Plane'}).bindPopup(()=>planeHtml(p),{autoPan:false}).addTo(map);
    else{p.marker.setLatLng(planeAt(p));p.marker.setIcon(planeIcon(p));if(p.marker.isPopupOpen())p.marker.getPopup().update()}
    findRoute(p);
  }
  for(const[k,p]of planes)if(!seen.has(k)){p.marker.remove();planes.delete(k)}
}
function creditSky(source){
  if(skyCredit)map.attributionControl.removeAttribution(skyCredit);
  // the relay names every feed it combined, joined with +
  const from=String(source||'').split('+').filter(n=>SOURCES[n]).map(n=>`<a href="${SOURCES[n]}" target="_blank" rel="noopener">${n}</a>${n==='flyitalyadsb'?' (CC BY-SA 4.0)':''}`);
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
      if(planesOn){takePlanes(j.ac);creditSky(j.source);showPlanes(`${planes.size} planes`)}
    }catch{if(planesOn){creditSky();if([...planes.values()].every(p=>Date.now()-p.heard>60000))takePlanes([]);showPlanes('No plane data')}}
    skyBusy=false;
  }
  if(planesOn)skyTimer=setTimeout(pollSky,10000);
}
const planeBtn=L.DomUtil.create('button','lock-btn plane-btn');
const Planes=RELAY&&L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(planeBtn);return planeBtn}});if(RELAY)map.addControl(new Planes());
const planeSw=RELAY?switchRow('Planes overhead','Live flights around Washington',planesOn,()=>setPlanes(!planesOn)):planeBtn;
function showPlanes(note){
  planeBtn.innerHTML=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="${PLANE_PATHS.jet}" fill="${planesOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`+(planesOn&&note?`<span>${note}</span>`:'');
  planeBtn.title=planeBtn.ariaLabel=planesOn?'Hide planes':'Show planes overhead';planeBtn.setAttribute('aria-pressed',planesOn);planeSw.setAttribute('aria-pressed',planesOn);
}
function setPlanes(on){
  planesOn=on;store.set('planes',on);clearInterval(skyMoves);
  if(on){skyMoves=setInterval(()=>{if(!document.hidden)for(const p of planes.values())p.marker.setLatLng(planeAt(p))},calm?2000:250);showPlanes('Looking');pollSky()}
  else{clearTimeout(skyTimer);takePlanes([]);creditSky();showPlanes()}
}
planeBtn.onclick=()=>setPlanes(!planesOn);
map.on('zoomend',()=>{for(const p of planes.values())p.marker.setIcon(planeIcon(p))});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollSky()});
setPlanes(planesOn);
