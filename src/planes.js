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
// Where a flight is from and going. No free source publishes today's plans, so it is worked out from two records
// for its flight number and held against what the plane itself shows: the flights FlyItalyADSB saw fly under that
// number this past week, and the list Virtual Radar Server users keep (CC0; wrong about one time in five when
// measured on 2026-12-27). Private, police and military flights are in neither.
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
// ── The flights seen under its number this past week ──
const past=new Map(),asking=new Set();
async function pastOf(flight){
  if(past.has(flight)||asking.has(flight)||!/^[A-Z]{3}[0-9A-Z]{1,5}$/.test(flight))return past.get(flight);
  asking.add(flight);
  try{
    const r=await fetch(RELAY+'flights?cs='+flight,{signal:AbortSignal.timeout(9000)});
    if(r.ok){
      const j=await r.json(),legs=await Promise.all((j.usual||[]).filter(u=>u.from&&u.to&&u.from!==u.to).map(async u=>{
        const[from,to]=await Promise.all([airport(u.from),airport(u.to)]);return from&&to?{from,to,count:u.count}:null}));
      past.set(flight,legs.filter(Boolean));
    }
  }catch{}
  asking.delete(flight);return past.get(flight);
}
// Which of these legs is this one? A flight number is often flown several ways in a day, so a record alone can't
// say. In order: whether it is near enough the way, the airport its recorded track started from, whether it is
// climbing from or sinking toward one end, then which way it is heading. If none of those settles it, say so.
function legOf(all,a,origin){
  const here=[a.lat,a.lon],low=grounded(a)||a.alt_baro<10000;
  let legs=[];
  for(const{from,to,count}of all){
    if(from.short===to.short)continue;
    const direct=metres(from.ll,to.ll),off=metres(from.ll,here)+metres(here,to.ll)-direct;
    if(off<Math.max(120000,direct*.15)&&(!low||metres(CORE,from.ll)<80000||metres(CORE,to.ll)<80000))legs.push({from,to,count,off});
  }
  if(!legs.length)return null;
  const least=Math.min(...legs.map(l=>l.off));legs=legs.filter(l=>l.off<least+15000);
  const keep=f=>{const k=legs.filter(f);if(k.length)legs=k;return k.length};
  if(!origin&&legs.length>1&&a.alt_baro<12000&&Math.abs(a.baro_rate)>250){const end=a.baro_rate<0?'to':'from';keep(l=>metres(l[end].ll,here)<60000)}
  if(legs.length>1&&Number.isFinite(a.track)){
    const turn=l=>{const b=Math.atan2((l.to.ll[1]-here[1])*Math.cos(here[0]*Math.PI/180),l.to.ll[0]-here[0])*180/Math.PI;return Math.abs(((b-a.track)%360+540)%360-180)};
    if(legs.every(l=>metres(l.to.ll,here)>80000&&metres(l.from.ll,here)>80000))keep(l=>turn(l)<60);
  }
  if(legs.every(l=>l.from.short===legs[0].from.short&&l.to.short===legs[0].to.short))return legs[0];
  // two ways round the same pair of airports can be named; three or more different places can't
  const ends=new Set(legs.flatMap(l=>[l.from.short,l.to.short]));
  return ends.size===2?{either:[legs[0].from,legs[0].to]}:null;
}
// What this flight has been seen to do here: climb out of one of the three airports, or come down to one.
const FIELDS={KDCA:{short:'DCA',ll:[38.852,-77.040]},KIAD:{short:'IAD',ll:[38.944,-77.456]},KBWI:{short:'BWI',ll:[39.175,-76.668]}};
const NEAR=12000; // how close to an airport a low plane, or the start of a track, counts as that airport
function watch(p){
  const a=p.a;if(grounded(a)||!(a.alt_baro<3500)||!(Math.abs(a.baro_rate)>500))return;
  const field=Object.entries(FIELDS).find(([,f])=>metres(f.ll,[a.lat,a.lon])<NEAR);
  if(field)p[a.baro_rate>0?'left':'arriving']=field[0];
}
// The route, and how much of it this flight has borne out. null: nothing that fits it is known.
function routeFor(p){
  const a=p.a,left=p.left&&FIELDS[p.left],arriving=p.arriving&&FIELDS[p.arriving];
  const startsAt=(x,f)=>x.short===f.short||metres(x.ll,f.ll)<3000;
  const fits=l=>(!left||startsAt(l.from,left))&&(!arriving||startsAt(l.to,arriving))&&(!p.origin||metres(l.from.ll,p.origin)<NEAR)
    &&(!grounded(a)||metres(DCA,l.from.ll)<3000||metres(DCA,l.to.ll)<3000);
  const pick=legs=>legs.length?legOf(legs.filter(fits),a,p.origin):null;
  const flown=pick(p.past||[]),listed=pick((p.stops||[]).slice(1).map((to,i)=>({from:p.stops[i],to})).filter(l=>l.from&&l.to));
  const best=flown&&!flown.either?flown:listed&&!listed.either?listed:flown||listed;
  const seenFrom=x=>!!x&&(!!left&&startsAt(x,left)||!!p.origin&&metres(x.ll,p.origin)<NEAR);
  const seenTo=x=>!!x&&!!arriving&&startsAt(x,arriving);
  if(best?.either)return best;
  if(best)return{from:best.from,to:best.to,count:best===flown?flown.count:0,seenFrom:seenFrom(best.from),seenTo:seenTo(best.to)};
  // nothing on record fits, but an airport it has been seen at is still worth saying
  const end=x=>x&&[p.stops||[],(p.past||[]).flatMap(l=>[l.from,l.to])].flat().find(y=>y&&startsAt(y,x));
  const from=left?end(left)||{short:left.short,name:HOME[p.left],ll:left.ll}:null,to=arriving?end(arriving)||{short:arriving.short,name:HOME[p.arriving],ll:arriving.ll}:null;
  return from||to?{from,to,count:0,seenFrom:!!from,seenTo:!!to}:null;
}
function setRoute(p){
  if(p.stops===undefined)return;
  watch(p);const route=routeFor(p);
  const tag=r=>r?.either?'either':r?[r.from?.short,r.to?.short,r.count,r.seenFrom,r.seenTo].join():'';
  const changed=tag(route)!==tag(p.route)||p.route===undefined;p.route=route;
  if(changed){dress(p);if(p.marker.isPopupOpen())p.marker.getPopup().update()}
}
function findRoute(p){
  const flight=(p.a.flight||'').trim();if(flight===p.flight){setRoute(p);return}
  p.flight=flight;p.route=undefined;p.stops=undefined;p.past=past.get(flight);p.pastTried=0;p.origin=p.left=p.arriving=null;p.asked=false;
  stopsFor(flight).then(stops=>{
    if(p.flight!==flight||planes.get(p.a.hex)!==p)return;
    p.stops=stops;setRoute(p);
  }).catch(()=>{if(p.flight===flight)p.flight=undefined}); // try again on the next update
}
function findPast(p){
  const flight=p.flight;if(!flight||p.past)return;
  pastOf(flight).then(legs=>{if(legs&&p.flight===flight&&planes.get(p.a.hex)===p){p.past=legs;setRoute(p)}});
}

// ── Where it has been ──
// The relay passes on FlyItalyADSB's recorded track for the flight under way. It confirms where the flight
// took off from, and draws the path when a plane is tapped. Without it, the path is what has been seen here.
// The history feed is optional. A busy relay or missing key must not disable tracks for the whole tab.
let trackHold=0,trackBusy=null;
const canTrack=p=>!trackBusy&&Date.now()>=trackHold&&Date.now()-(p.trackAt||0)>=60000;
async function fetchTrack(p){
  if(!canTrack(p)){if(trackBusy!==p&&!p.traced)traced(p);return}
  p.trackAt=Date.now();p.asked=true;trackBusy=p;
  const hex=p.a.hex;
  try{
    const r=await fetch(RELAY+'track?hex='+encodeURIComponent(hex),{signal:AbortSignal.timeout(9000)});
    if(!r.ok){
      if(r.status===429)trackHold=Date.now()+30000;
      else if(r.status===503||r.status===403)trackHold=Date.now()+120000;
      else if(r.status>=500)trackHold=Date.now()+15000;
      return;
    }
    const j=await r.json();if(!Array.isArray(j.points)){trackHold=Date.now()+120000;return}
    // Do not let an old or empty reply overwrite a good track. The live trail remains available.
    const points=j.points.filter(q=>Array.isArray(q)&&q.length>=3&&q.slice(0,3).every(Number.isFinite));
    const last=points.at(-1);
    if(!last||Date.now()/1000-last[0]>1200||planes.get(hex)!==p)return;
    p.track=points;
    const first=points[0];
    if(first[3]==='ground'||Number.isFinite(first[3])&&first[3]<2500)p.origin=[first[1],first[2]];
    setRoute(p);
  }catch{trackHold=Date.now()+15000}
  finally{trackBusy=null;traced(p)}
}
// the recorded track has answered, one way or the other: now the path can be drawn once, in its right shape
function traced(p){p.traced=true;if(planes.get(p.a.hex)===p&&p.marker.isPopupOpen()){p.marker.getPopup().update();drawPath()}}
// one new flight every few seconds, so the free feed's limit is never near: first its number's past week, then its track
setInterval(()=>{if(!planesOn||document.hidden)return;const all=[...planes.values()];
  // An open aircraft takes priority. Retry when the relay recovers rather than leaving a partial path forever.
  if(flownOf&&planes.get(flownOf.a.hex)===flownOf&&recent(flownOf).length<2&&canTrack(flownOf)){fetchTrack(flownOf);return}
  const q=all.find(p=>p.flight&&!p.past&&!(Date.now()-p.pastTried<60000));if(q){q.pastTried=Date.now();findPast(q);return}
  const p=all.find(p=>!p.asked&&p.stops!==undefined&&p.flight&&canTrack(p));if(p)fetchTrack(p)},4000);
map.createPane('flown').style.zIndex=640;
let flown=null,flownOf=null;
// does going on to c mean turning back the way a to b came, over a short hop?
function doublesBack(a,b,c){
  if(!a||!b)return false;const k=Math.cos(b[0]*Math.PI/180);
  return(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*k*(c[1]-b[1])*k<0&&metres(b,c)<3000;
}
// the recorded track, unless it stopped long before the plane was last heard: then it is some earlier flight's
const recent=p=>{const k=p.track||[];return k.length&&(p.heard??Date.now())/1000-k.at(-1)[0]>1200?[]:k};
function pathOf(p,until=Infinity){
  const seen=p.trail||[],track=recent(p).filter(q=>q[0]<until),last=track.at(-1),line=track.map(q=>[q[1],q[2]]);
  // The two sources time their reports a little differently, so one "after" the track can lie back along it.
  for(const q of last?seen.filter(q=>q[0]>last[0]):seen)if(!doublesBack(line.at(-2),line.at(-1),[q[1],q[2]]))line.push([q[1],q[2]]);
  return line;
}
// The line drawn. Its end has to be on the picture, which is up to a few seconds' guess ahead of the reports and a little to
// either side of them, and hopping from report to picture made the end wobble. So the last stretch is where the picture
// went, and as reports come in each point settles, too slowly to see, onto the way really flown.
function lineOf(p){
  const d=p.drawn||[],from=d[0]?.t??Infinity,now=Date.now()/1000,cut=l=>(l||[]).filter(q=>q[0]<from);
  return[...pathOf({...p,trail:cut(p.trail)},from),...d.map(q=>{
    if(!q.real)return q.at;const k=soft(Math.min(1,(now-q.known)/25));
    return[q.at[0]+(q.real[0]-q.at[0])*k,q.at[1]+(q.real[1]-q.at[1])*k];
  })];
}
// notes each second where the picture is, and, once the reports have passed that moment, the way it really went
function trace(p){
  const now=Date.now()/1000,d=p.drawn??=[];if(!p.at||p.hop||now-d.at(-1)?.t<1)return;
  d.push({t:now,at:p.at});if(d.length>900)d.shift();
  const last=p.log.at(-1).t/1000,first=p.log[0].t/1000;
  for(let i=d.length-1;i>=0&&!d[i].real;i--){
    const q=d[i];if(q.t+8>last||q.t<first)continue;
    // the nearest spot on the way flown, not where it was that second: the picture can be ahead or behind along it
    let best=null,off=Infinity;for(let k=-8;k<=8;k++){const g=poseOf(p,(q.t+k)*1000),m=metres(g[0],q.at);if(q.t+k>=first&&m<off){off=m;best=g}}
    const on=onward(best[0],q.at,best[1]);q.real=Math.abs(on)<150?carryTo(best[0],on,best[1]):best[0];q.known=now;
  }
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
  const step=now=>{if(flownOf!==mine||!flown)return;const t=Math.min(1,Math.max(0,(now-began)/1500));grown=t<.5?2*t*t:1-2*(1-t)*(1-t);drawPath();if(t<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
}
// Leaflet lays a line out on whole pixels, which made a row of close points jagged; this keeps the fractions.
function unrounded(lls,out,bounds){const o=map.getPixelOrigin();out.push(lls.map(q=>{const at=map.project(q)._subtract(o);bounds.extend(at);return at}))}
// A flight can have hundreds of miles of track behind it, and close up that is a dashed line a hundred screens long,
// which Chrome worked through dot by dot at every redraw (10 frames a second). So only the stretches within a screen
// of the view are drawn. Each starts a whole number of dash patterns along the line, so the dots never shift.
function nearView(){
  const view=this._renderer._bounds,pad=Math.max(...Object.values(map.getSize())),x0=view.min.x-pad,y0=view.min.y-pad,x1=view.max.x+pad,y1=view.max.y+pad;
  const every=this.options.dashArray.split(' ').reduce((t,d)=>t+ +d,0);
  this._parts=[];
  for(const ring of this._rings){
    const at=[0],spans=[];
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],len=a.distanceTo(b);at.push(at[i-1]+len);
      let from=0,to=1; // the part of this piece inside the box, as fractions of it
      for(const[d,room]of[[a.x-b.x,a.x-x0],[b.x-a.x,x1-a.x],[a.y-b.y,a.y-y0],[b.y-a.y,y1-a.y]]){
        if(!d){if(room<0)to=-1}else if(d<0)from=Math.max(from,room/d);else to=Math.min(to,room/d);
      }
      if(from>=to)continue;
      const s=Math.floor((at[i-1]+from*len)/every)*every,e=at[i-1]+to*len,last=spans.at(-1);
      if(last&&s<=last[1])last[1]=Math.max(last[1],e);else spans.push([s,e]);
    }
    let i=1;const spot=s=>{const f=(s-at[i-1])/(at[i]-at[i-1]||1);return L.point(ring[i-1].x+(ring[i].x-ring[i-1].x)*f,ring[i-1].y+(ring[i].y-ring[i-1].y)*f)};
    for(const[s,e]of spans){
      while(at[i]<s)i++;const part=[spot(s)];
      while(i<ring.length-1&&at[i]<e)part.push(ring[i++]);
      part.push(spot(e));this._parts.push(part);
    }
  }
}
function drawPath(){
  if(!flownOf||!planes.has(flownOf.a.hex))return clearPath();
  if(!flownOf.traced)return; // nothing until then, rather than a guess that jumps
  const end=flownOf.marker.getLatLng(),line=[...lineOf(flownOf),end];
  const first=!flown;if(first)grown=calm?1:0;
  const shown=grown<1?firstPart(line,grown):line;
  if(!flown)flown=PATH_STYLE.map(o=>L.polyline(shown,{pane:'flown',lineCap:'round',smoothFactor:0,interactive:false,...o})).map(l=>(l._projectLatlngs=unrounded,l._clipPoints=nearView,l.addTo(map))); // nearView, not Leaflet's clipping, which made the dots crawl on a drag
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
map.on('popupopen',e=>{const p=[...planes.values()].find(p=>p.marker===e.popup._source);if(!p)return;clearPath();flownOf=p;findPast(p);fetchTrack(p);drawPath()});
map.on('popupclose',e=>{if(flownOf&&e.popup._source===flownOf.marker)clearPath()});
map.getContainer().addEventListener('click',e=>{
  const btn=e.target.closest?.('.flight-toggle');
  if(!btn||!flownOf)return;
  e.stopPropagation();
  flownOf.details=btn.getAttribute('aria-expanded')!=='true';
  const popup=flownOf.marker.getPopup();popup.update();positionFlight(popup,true);
  popup.getElement()?.querySelector('.flight-toggle')?.focus({preventScroll:true});
},true);
function planeIcon(p){
  const s=Math.round(planeSize(p.a)),tag=p.route?.to&&p.route.from&&(p.route.seenFrom||p.route.seenTo)&&!grounded(p.a)&&map.getZoom()>=12?`<b>${esc(p.route.from.short)} › ${esc(p.route.to.short)}</b>`:'';
  return L.divIcon({className:'plane',iconSize:[s,s],iconAnchor:[s/2,s/2],popupAnchor:[0,-s/2],
    html:planeSvg(p.a,s)+tag});
}
// a plane that sends no flight or tail number is called by what it does send, and the card says so; nothing is guessed
const KINDS={A1:'Light Aircraft',A2:'Small Aircraft',A3:'Large Aircraft',A4:'Large Aircraft',A5:'Heavy Aircraft',A6:'High-Performance Aircraft',B1:'Glider',B2:'Balloon or Blimp',B4:'Ultralight',B6:'Drone'};
// Planes send their altitude as if the air pressure were always 29.92 inches, so near the ground it can be hundreds of
// feet out, even below zero. As pilots do under 18,000 ft, it is put right with Reagan's own pressure: the National
// Weather Service's reading, or until that comes, the setting most planes here have dialled in themselves.
let pressure=0,pressureAt=0,dialled=0; // hPa
async function askPressure(){
  if(Date.now()-pressureAt<900000)return;pressureAt=Date.now();
  try{
    const r=await fetch('https://api.weather.gov/stations/KDCA/observations?limit=8',{signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error(r.status);
    const o=(await r.json()).features.map(f=>f.properties).filter(o=>o.barometricPressure?.value>90000&&Date.now()-Date.parse(o.timestamp)<10800000).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))[0];
    pressure=o?o.barometricPressure.value/100:0;
  }catch{pressureAt-=780000} // again in two minutes
}
function noteDialled(list){
  const q=list.filter(a=>a.nav_qnh>940&&a.nav_qnh<1060&&a.alt_baro<10000&&metres(DCA,[a.lat,a.lon])<40000).map(a=>a.nav_qnh).sort((a,b)=>a-b);
  if(q.length>2)dialled=q[q.length>>1];
}
function feet(a){
  if(!Number.isFinite(a.alt_baro))return NaN;const q=pressure||dialled;
  return a.alt_baro>=18000||!q?a.alt_baro:a.alt_baro+145366*(1-(1013.25/q)**.190284);
}
const heightOf=a=>{const f=Math.round(feet(a)/25)*25;return f<100?'Under 100 ft':f.toLocaleString()+' ft'};
function planeHtml(p){
  const a=p.a,flight=(a.flight||'').trim(),type=a.desc||a.t,named=flight||a.r,kind=type||(isCopter(a)?'Helicopter':KINDS[a.category]);
  const row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`,climb=a.baro_rate>200?', Climbing':a.baro_rate<-200?', Descending':'';
  const expanded=p.details??(innerWidth>600&&innerHeight>510);
  return`<div class="popup-title"><button type="button" class="flight-toggle" aria-expanded="${expanded}">${esc(named||kind||'Unidentified Aircraft')}<span>${expanded?'Minimize':'Details'}</span></button></div>`+(named?'':`<div class="popup-note">No flight or tail number is being sent.${/^tisb/.test(a.type||'')?' Its position comes from FAA ground stations.':''}</div>`)+(p.route?.either?row('Route',`${p.route.either[0].name} and ${p.route.either[1].name}, Direction Unknown`):p.route?row('From',p.route.from?.name||'Not Known')+row('To',p.route.to?.name||'Not Known'):p.route===null&&flight?row('Route','Not Known'):'')+(type&&named?row('Aircraft',type):'')+(a.r?row('Tail Number',a.r):'')+
    (grounded(a)?row('Altitude','On the Ground'):'')+(Number.isFinite(a.alt_baro)?row('Altitude',heightOf(a)+climb):'')+(a.gs?row('Speed',Math.round(a.gs*1.15078)+' mph'):'')+(!p.traced?row('Path','Loading'):recent(p).length>1?row('Path','Recorded Flight Track'):pathOf(p).length>1?row('Path','Observed on This Map'):row('Path','History Not Available'))+
    // private and charter flights file plans that only the trackers publish
    (p.route===null&&(a.flight||a.r)?`<a class="popup-link" href="https://www.flightaware.com/live/flight/${encodeURIComponent((a.flight||a.r).trim())}" target="_blank" rel="noopener">Look It Up on FlightAware ›</a>`:'');
}
// ── Where each plane is drawn ──
// A plane is carried forward from its last report to where it should be by now. At the airport, where planes brake
// hard, turn off and stop, one that came down is slowed as they really slow, and the next report is reached by a curve
// from where it is drawn, or waited for, so it never has to back up.
const KT=.514444,DEG=Math.PI/180;
// Which way it points. A plane that has landed goes on sending the runway's "track" for up to a minute while it taxis
// off another way, so on the ground its own heading comes first.
const wayOf=a=>grounded(a)?a.true_heading??a.track:a.track??a.true_heading;
const nearField=a=>grounded(a)||a.alt_baro<2500&&metres(DCA,[a.lat,a.lon])<12000;
const braking=a=>grounded(a)||nearField(a)&&feet(a)<60&&!(a.baro_rate>100||a.geom_rate>100);
const carryTo=(ll,m,way)=>[ll[0]+m*Math.cos(way*DEG)/111320,ll[1]+m*Math.sin(way*DEG)/(111320*Math.cos(ll[0]*DEG))];
const north=(a,b)=>[(b[0]-a[0])*111320,(b[1]-a[1])*111320*Math.cos(a[0]*DEG)]; // metres north and east from a to b
const onward=(a,b,way)=>{const[n,e]=north(a,b);return n*Math.cos(way*DEG)+e*Math.sin(way*DEG)};
const turnTo=(from,to)=>((to-from)%360+540)%360-180;
// the metres covered in t seconds from a report: steady in the air, slowing to a stop on the ground
function carried(a,t){
  const v=(a.gs||0)*KT;if(!braking(a))return v*Math.min(t,30);
  const b=v>20?2.3:1,x=Math.min(Math.abs(t),v/b);return Math.sign(t)*(v*x-b*x*x/2);
}
// One stretch between two reports: a curve that leaves and arrives pointing the way the plane said it pointed, and
// a pace that starts and ends at the speeds it gave, never backwards.
function curveOf(A,B){
  const[n,e]=north(A.ll,B.ll),len=Math.hypot(n,e),swing=turnTo(A.way,B.way);
  if(len<3)return u=>[[A.ll[0]+(B.ll[0]-A.ll[0])*u,A.ll[1]+(B.ll[1]-A.ll[1])*u],A.way+swing*u];
  const dir=w=>[Math.cos(w*DEG),Math.sin(w*DEG)],a=dir(A.way),b=dir(B.way);
  // pushed back from a gate, a plane really does move tail first
  const back=n*(a[0]+b[0])+e*(a[1]+b[1])<0&&(A.a.gs||0)<15&&(B.a.gs||0)<15?-1:1,m=len*back;
  const at=u=>{const p=u*u*(3-2*u),q=u*(1-u)*(1-u)*m,r=u*u*(u-1)*m;return[p*n+q*a[0]+r*b[0],p*e+q*a[1]+r*b[1]]};
  const sum=[0];let was=[0,0];for(let i=1;i<=16;i++){const q=at(i/16);sum.push(sum[i-1]+Math.hypot(q[0]-was[0],q[1]-was[1]));was=q}
  const all=sum[16],dt=(B.t-A.t)/1000,pace=x=>Math.min(3,(x.a.gs||0)*KT*dt/all),v0=pace(A),v1=pace(B);
  return x=>{
    const d=all*(x*x*(3-2*x)+x*(1-x)*(1-x)*v0+x*x*(x-1)*v1);
    let i=1;while(i<16&&sum[i]<d)i++;
    const u=(i-1+(d-sum[i-1])/(sum[i]-sum[i-1]||1))/16,q=at(u),k=at(Math.min(1,u+.01)),h=at(Math.max(0,u-.01));
    const way=Math.atan2((k[1]-h[1])*back,(k[0]-h[0])*back)/DEG;
    return[[A.ll[0]+q[0]/111320,A.ll[1]+q[1]/(111320*Math.cos(A.ll[0]*DEG))],way];
  };
}
function poseOf(p,t=Date.now()){ // where it is at that time, and which way it points
  const log=p.log,i=log.findLastIndex(q=>q.t<=t),q=log[Math.max(i,0)],next=i<0?null:log[i+1];
  if(next){next.from??=curveOf(q,next);return next.from(Math.min(1,(t-q.t)/(next.t-q.t)))}
  // in a turn it goes on turning at the rate it has been, for a while: carried straight on, it ran wide of every bend
  const s=(t-q.t)/1000,bend=grounded(q.a)?0:(q.bend||0)*6*(1-Math.exp(-Math.max(0,s)/6)),h=bend/2*DEG;
  return[carryTo(q.ll,carried(q.a,s)*(h?Math.sin(h)/h:1),q.way+bend/2),q.way+bend];
}
const planeAt=(p,t)=>poseOf(p,t)[0];
// Take in a report heard at time t. False if it is one already known, or older than what is known.
function hear(p,a,t){
  const L=p.log?.at(-1),ll=[a.lat,a.lon],way=wayOf(a)??L?.way??0;
  if(!L){p.log=[{t,raw:t,real:ll,ll,way,a}];return true}
  const still=ll[0]===L.real[0]&&ll[1]===L.real[1],far=metres(L.real,ll),gap=(t-L.raw)/1000;
  if(gap<=0||gap<1.5&&!grounded(a)||still&&(!grounded(a)||a.gs===L.a.gs&&way===L.way&&grounded(L.a)))return false;
  if(a.gs>40&&grounded(a)===grounded(L.a)&&far<3000&&gap<20&&onward(L.real,ll,way)<0)return false; // the other feed running late
  // The airport is heard only every couple of minutes at times. What happened between isn't known, so rather than
  // slide straight across the grass and buildings, it fades out where it was and in where it is.
  const fast=Math.max(a.gs||0,L.a.gs||0)*KT;
  if((grounded(a)||grounded(L.a))&&gap>30&&far>60||far>1.6*fast*gap+150){
    p.log=[{t,raw:t,real:ll,ll,way,a}];p.off=[0,0];p.hop=true;return true;
  }
  const now=Date.now(),B={t,raw:t,real:ll,ll,way,a};
  if(now>L.t&&grounded(a)){ // already past the last report: go on from where it is drawn (in the air, steer() makes up the difference)
    const[at,w0]=poseOf(p,now),w=grounded(L.a)?w0:p.way??w0,spot=p.marker?.getLatLng(),here=spot?[spot.lat,spot.lng]:at,was=carried(L.a,(now-L.t)/1000)-carried(L.a,(now-L.t)/1000-.5);
    // it has slowed more than expected and hasn't come this far yet: wait for it
    if(onward(L.real,ll,way)>0&&onward(here,ll,way)<0){
      if((a.gs||0)*KT>20&&gap<15)return false; // still rolling fast: let it go on slowing, rather than stop dead on the runway
      B.ll=here;
    }
    p.log[p.log.length-1]={...L,t:now,ll:here,way:w,a:{...L.a,gs:was/.5/KT}};p.off=[0,0];
    B.t=Math.max(t,now+1000+metres(here,B.ll)/Math.max(5,fast)*800);
  }else if(grounded(a))B.t=Math.max(t,L.t+1000+far/Math.max(5,fast)*800); // still catching up: no dash to make up the time
  if(!grounded(a)&&!grounded(L.a)&&gap<25)B.bend=Math.max(-4,Math.min(4,turnTo(L.way,way)/gap)); // degrees a second
  p.log.push(B);if(p.log.length>12)p.log.shift();
  return true;
}
// the report that goes with where it is drawn, so its card, size and speed keep step with the picture
function current(p){
  const t=Date.now(),q=p.log.findLast(q=>q.t<=t)||p.log[0];
  if(p.a?.raw===q.raw)return false;p.a={...q.a,raw:q.raw};return true;
}
// Planes and boats move every frame: where the last report puts them by now, plus what was left over when that
// report came in. The leftover eases away, so a report never makes one jump, stop or slide backwards.
function correct(v,to){ // call with the new reckoning, before the icon is next moved
  const at=v.marker.getLatLng(),n=(at.lat-to[0])*111320,e=(at.lng-to[1])*111320*Math.cos(to[0]*Math.PI/180);
  v.off=Math.hypot(n,e)<3000?[n,e]:[0,0]; // further than that, as after a tab left hidden, start afresh
}
function move(v,to,dt,speed,least){ // least: metres a second it may ease by even when slow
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
// In the air a plane only ever moves the way it points. When a report shows it a little off to one side or behind,
// it steers back and speeds up or slows, as a real one would; sliding it over looked like drifting sideways.
function steer(p,to,way,dt){
  const here=p.at||to,[n,e]=north(here,to),q=p.log.at(-1),v=(q.a.gs||0)*KT;
  // Far out of place, as when the tab was in the background for a while, chasing the real one looked like flying the
  // wrong way: fade it out there and in where it belongs.
  if(p.at&&!calm&&Math.hypot(n,e)>500){p.hop=true;return}
  if(calm||!p.at){p.at=to;move(p,to,0,0,0);p.way=way;turnPlane(p,way,0);return}
  const ahead=n*Math.cos(way*DEG)+e*Math.sin(way*DEG),right=e*Math.cos(way*DEG)-n*Math.sin(way*DEG);
  const now=braking(q.a)?Math.max(0,v-2.3*Math.max(0,Date.now()-q.t)/1000):v;
  const aim=way+Math.max(-35,Math.min(35,Math.atan2(right,Math.max(now,15)*4)/DEG));
  p.way+=turnTo(p.way,aim)*(1-Math.exp(-dt/.9));
  const pace=now+Math.max(-.5*now,Math.min(.5*now,ahead/5));
  p.at=carryTo(here,pace*dt,p.way);move(p,p.at,0,0,0);turnPlane(p,p.way,0);
}
function fly(p,dt){
  if(p.hop){
    if(p.hop===true){p.hop=1;fade(p.marker.getElement(),0,()=>{p.hop=0;p.way=p.at=p.drawn=undefined;current(p);dress(p);fly(p,0);fade(p.marker.getElement(),1)})}
    return;
  }
  if(current(p)){dress(p);if(p.marker.isPopupOpen())p.marker.getPopup().update()}
  const[to,way]=poseOf(p);
  if(grounded(p.a)||grounded(p.log.at(-1).a)){p.at=to; // on the ground, or on the curve that leads there
    move(p,to,dt,0,0);turnPlane(p,way,dt)}else steer(p,to,way,dt);
  trace(p);
}
let stepped=0;
function moveAll(now){
  requestAnimationFrame(moveAll);
  const dt=Math.max(0,Math.min((now-stepped)/1000,calm?2:.5));if(calm&&dt<2)return;
  if(now-stepped>1500)for(const p of planes.values())p.at=p.drawn=null; // nothing was drawn meanwhile: start from where each should be
  stepped=now;
  for(const p of planes.values())fly(p,dt);
  for(const s of ships.values())move(s,shipAt(s),dt,(s.a.sog||0)*.514444,2);
  rideCard(dt);tieEnd();
}
requestAnimationFrame(moveAll);
// a new picture only when it has changed, so nothing already moving starts over
function wear(v,icon){const h=icon.options.html+icon.options.iconSize;if(v.worn===h)return false;v.worn=h;v.marker.setIcon(icon);return true}
function turnPlane(p,way,dt){ // the short way round, and never all at once
  p.way=p.way===undefined||calm?way:p.way+turnTo(p.way,way)*(1-Math.exp(-dt/.5));
  if(Math.abs(p.way-p.shown)<.3)return;
  p.shown=p.way;const e=(p.turn??=p.marker.getElement()?.querySelector('.turn'));if(e)e.style.transform=`rotate(${p.way.toFixed(1)}deg)`;
}
function dress(p){
  p.way??=poseOf(p)[1];
  const icon=planeIcon(p),look=icon.options.html.replace(/rotate\(-?[\d.]+deg\)/,'')+icon.options.iconSize;
  if(look===p.worn)return;
  p.worn=look;p.marker.setIcon(icon);p.turn=null;p.shown=NaN;turnPlane(p,p.way,0);spin(p);
}
// rotors run up to speed on leaving the ground and wind down after landing
function spin(p){
  if(calm||!isCopter(p.a))return;
  const to=grounded(p.a)?0:1;p.spun??=to;clearInterval(p.spinning);
  const set=()=>p.marker.getElement()?.querySelectorAll('.rotor,.screw').forEach(e=>e.getAnimations().forEach(a=>a.playbackRate=p.spun));
  set();if(p.spun!==to)p.spinning=setInterval(()=>{p.spun=ease(p.spun,to,.025);set();if(p.spun===to)clearInterval(p.spinning)},100);
}
// How old a report is. The relay's two feeds are not equally fresh: adsb.lol's copy can be 2 minutes old, and its
// planes, unlike the other feed's, carry their distance from the middle ("dst").
const ageOf=(a,feeds)=>(a.seen_pos||0)+((a.dst===undefined?feeds?.flyitalyadsb:feeds?.['adsb.lol'])?.age||0);
function dropPlane(k,p){planes.delete(k);clearInterval(p.spinning);fade(p.marker.getElement(),0,()=>p.marker.remove())}
function takePlanes(list,feeds){
  const now=Date.now(),listed=new Set();
  // (braking: one just touching down that is heard no more fades while it rolls, not after a minute stopped on the runway)
  for(const a of list){
    if(!a.hex||!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||a.seen_pos>(grounded(a)?60:braking(a)?24:90)||/^C/.test(a.category||'')||!wanted(a))continue;
    listed.add(a.hex);let p=planes.get(a.hex);const fresh=!p;if(fresh)planes.set(a.hex,p={});
    p.listed=now;
    if(hear(p,a,now-ageOf(a,feeds)*1000)){
      const trail=p.trail??=[],q=p.log.at(-1);p.heard=q.raw;
      if(p.log.length<2)trail.length=0; // the way between isn't known, so no line is drawn through it
      if(trail.at(-1)?.[1]!==a.lat||trail.at(-1)?.[2]!==a.lon){trail.push([q.raw/1000,a.lat,a.lon]);if(trail.length>500)trail.shift()}
    }
    if(fresh){current(p);p.marker=L.marker(planeAt(p),{pane:'planes',icon:planeIcon(p),alt:'Plane'}).bindPopup(()=>planeHtml(p),{autoPan:false,className:'flight-card'}).addTo(map);dress(p);fade(p.marker.getElement(),1)}
    findRoute(p);
  }
  // One missing from the list is gone, but at the airport the feeds come and go:
  // let it finish what it was doing, and leave a parked one a while.
  for(const[k,p]of planes)if(!listed.has(k)){
    const q=p.log.at(-1),stay=planesOn&&nearField(q.a)&&!list.some(a=>a.hex===k)&&(grounded(q.a)&&!(q.a.gs>30)?now-p.listed<(q.a.gs>2?20000:150000):now<q.t+8000);
    if(!stay)dropPlane(k,p);
  }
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
      const r=await fetch(RELAY,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error(r.status);
      const j=await r.json();if(!Array.isArray(j.ac))throw new Error('unexpected reply');
      if(planesOn){askPressure();noteDialled(j.ac);takePlanes(j.ac,j.feeds);creditSky(j.source);showPlanes(`${planes.size} Planes`)}
    }catch{if(planesOn){creditSky();if([...planes.values()].every(p=>Date.now()-p.heard>60000))takePlanes([]);showPlanes('No Data')}}
    skyBusy=false;
  }
  if(planesOn)skyTimer=setTimeout(pollSky,10000);
}
const planeBtn=layerTile('Planes',()=>setPlanes(!planesOn));
function showPlanes(note){
  planeBtn.face.innerHTML=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="${PLANE_PATHS.jet}" fill="${planesOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`+(planesOn&&note?`<span>${note.replace(/ Planes$/,'<em> Planes</em>')}</span>`:'');
  planeBtn.title=planeBtn.ariaLabel=planesOn?'Hide Planes':'Show Planes Overhead';planeBtn.setAttribute('aria-pressed',planesOn);
  countLive();
}
function setPlanes(on){
  planesOn=on;store.set('planes',on);
  if(on){showPlanes('Looking');pollSky()}
  else{clearTimeout(skyTimer);takePlanes([]);creditSky();showPlanes()}
}

map.on('zoomend',()=>{for(const p of planes.values())dress(p)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollSky()});
liveLayers.push(()=>planesOn?planes.size:0);
setPlanes(planesOn);
