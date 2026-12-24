// ── Real boats, off until switched on ─────────────────────────────
// Positions the boats broadcast themselves (AIS), passed on by Open Waters, free for personal use
// with credit. Mostly larger boats: kayaks and most pleasure craft don't broadcast, so they can't show.
const AIS='https://ais.openwaters.io/v1/vessels?bbox=38.68,-77.13,38.93,-76.93&max_age=30m';
let boatsOn=store.get('boats',false),aisTimer=0,aisMoves=0,aisBusy=false,aisCredit='';
const ships=new Map();
map.createPane('ships').style.zIndex=620;
const underway=a=>a.sog>.7;
const shipKind=t=>t===36?'Sailing boat':t===37?'Pleasure boat':t>=60&&t<70?'Passenger boat':t===31||t===32||t===52?'Tug':t===35?'Military':t===55?'Law enforcement':t===51?'Search and rescue':t===50?'Pilot boat':t===30?'Fishing boat':t>=70&&t<90?'Cargo boat':t===33?'Dredger':'Boat';
const shipInk={modern:['#7cc4f2','#000'],pictorial:pick(['#fffaf0','#22160d'],['#d9c9a4','#000']),survey:pick(['#f1dcbc','#2b1d14'],['#c79f72','#000']),fifties:pick(['#fff6df','#2f5578'],['#e8d9b4','#000'])}[LOOK];
function shipIcon(s){
  const a=s.a,z=map.getZoom(),h=Math.round(Math.max(14,Math.min(30,12+(a.length||12)*.4))*(z<12?.7:z<14?.85:1.1)*(underway(a)?1:.8));
  const way=a.heading<360?a.heading:underway(a)&&a.cog<360?a.cog:0,tag=underway(a)&&a.name&&z>=13?`<b>${esc(a.name)}</b>`:'';
  return L.divIcon({className:'ship',iconSize:[h,h],iconAnchor:[h/2,h/2],popupAnchor:[0,-h/2],
    html:`<svg viewBox="0 0 32 32" width="${h}" height="${h}" style="transform:rotate(${Math.round(way)}deg)">${underway(a)?'<path d="M11 27L7 32M21 27L25 32" stroke="#cfe6f5" stroke-width="2" stroke-linecap="round"/>':''}<path d="M16 1Q23 8 23 15V28H9V15Q9 8 16 1Z" fill="${shipInk[0]}" stroke="${shipInk[1]}" stroke-width="2" stroke-linejoin="round"/><rect x="12" y="15" width="8" height="8" rx="1.500" fill="${shipInk[1]}"/></svg>${tag}`});
}
function shipHtml(s){
  const a=s.a,row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`;
  return`<div class="popup-title">${esc(a.name||'Boat')}</div>`+row('Type',shipKind(a.type))+row('Speed',underway(a)?Math.round(a.sog*1.15078)+' mph':'Not moving')+
    (a.destination?row('Headed to',a.destination):'')+(a.length?row('Length',Math.round(a.length*3.28084)+' ft'):'');
}
function shipAt(s){ // carry a moving boat forward along its course, for at most a minute
  const t=underway(s.a)&&s.a.cog<360?Math.min((Date.now()-s.heard)/1000,60):0,d=(s.a.sog||0)*.514444*t,h=(s.a.cog||0)*Math.PI/180;
  return[s.ll[0]+d*Math.cos(h)/111320,s.ll[1]+d*Math.sin(h)/(111320*Math.cos(s.ll[0]*Math.PI/180))];
}
function takeShips(list){
  const seen=new Set();
  for(const f of list){
    const a=f.properties,[lon,lat]=f.geometry?.coordinates||[];if(a.kind!=='vessel'||!Number.isFinite(lat)||!Number.isFinite(lon))continue;
    seen.add(a.mmsi);let s=ships.get(a.mmsi);const fresh=!s;if(fresh)ships.set(a.mmsi,s={});
    s.a=a;s.ll=[lat,lon];s.heard=Date.parse(a.seen)||Date.now();
    if(fresh)s.marker=L.marker(shipAt(s),{pane:'ships',icon:shipIcon(s),alt:a.name||'Boat'}).bindPopup(()=>shipHtml(s),{autoPan:false}).addTo(map);
    else{s.marker.setLatLng(shipAt(s));s.marker.setIcon(shipIcon(s));if(s.marker.isPopupOpen())s.marker.getPopup().update()}
  }
  for(const[k,s]of ships)if(!seen.has(k)){s.marker.remove();ships.delete(k)}
}
function creditShips(on){
  if(aisCredit)map.attributionControl.removeAttribution(aisCredit);
  aisCredit=on?'Boats: <a href="https://openwaters.io/ais/" target="_blank" rel="noopener">Open Waters AIS</a>, <a href="https://www.aishub.net" target="_blank" rel="noopener">AISHub</a>':'';
  if(aisCredit)map.attributionControl.addAttribution(aisCredit);
}
async function pollShips(){
  clearTimeout(aisTimer);if(!boatsOn||aisBusy)return;
  if(!document.hidden){
    aisBusy=true;
    try{
      const r=await fetch(AIS,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error(r.status);
      const j=await r.json();if(!Array.isArray(j.features))throw new Error('unexpected reply');
      if(boatsOn){takeShips(j.features);realBoats=true;creditShips(true);showShips(`${ships.size} boats`)}
    }catch{ // keep what was last heard for a while, then give the drawn boats back
      if(boatsOn){if([...ships.values()].every(s=>Date.now()-s.heard>1800000)){takeShips([]);realBoats=false;creditShips()}showShips('No boat data')}}
    aisBusy=false;
  }
  if(boatsOn)aisTimer=setTimeout(pollShips,30000); // the service allows 20 a minute
}
const shipBtn=L.DomUtil.create('button','lock-btn plane-btn');
const Ships=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(shipBtn);return shipBtn}});map.addControl(new Ships());
const shipSw=switchRow('Real boats','Live boats on the Potomac and Anacostia',boatsOn,()=>setBoats(!boatsOn));
function showShips(note){
  shipBtn.innerHTML=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="M3 20H29L24 27H8ZM15 4L25 17H15ZM12 8V17H6Z" fill="${boatsOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`+(boatsOn&&note?`<span>${note}</span>`:'');
  shipBtn.title=shipBtn.ariaLabel=boatsOn?'Hide real boats':'Show real boats';shipBtn.setAttribute('aria-pressed',boatsOn);shipSw.setAttribute('aria-pressed',boatsOn);
}
function setBoats(on){
  boatsOn=on;store.set('boats',on);clearInterval(aisMoves);
  if(on){aisMoves=setInterval(()=>{if(!document.hidden)for(const s of ships.values())if(underway(s.a))s.marker.setLatLng(shipAt(s))},calm?2000:500);showShips('Looking');pollShips()}
  else{clearTimeout(aisTimer);takeShips([]);realBoats=false;creditShips();showShips()}
}
shipBtn.onclick=()=>setBoats(!boatsOn);
map.on('zoomend',()=>{for(const s of ships.values())s.marker.setIcon(shipIcon(s))});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollShips()});
setBoats(boatsOn);
