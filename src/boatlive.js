// ── Real boats, off until switched on ─────────────────────────────
// Positions the boats broadcast themselves (AIS), passed on by Open Waters, free for personal use
// with credit. Mostly larger boats: kayaks and most pleasure craft don't broadcast, so they can't show.
const AIS='https://ais.openwaters.io/v1/vessels?bbox=38.68,-77.13,38.93,-76.93&max_age=30m';
let boatsOn=store.get('boats',false),aisTimer=0,aisMoves=0,aisBusy=false,aisCredit='';
const ships=new Map();
map.createPane('ships').style.zIndex=620;
const underway=a=>a.sog>.7;
const shipArt=t=>t===36?'sail':t>=60&&t<70?'ferry':t===31||t===32||t===52||t===33?'tug':t===35||t===50||t===51||t===55||t===58?'patrol':t===30||t>=70&&t<90?'cargo':'yacht';
const shipKind=t=>t===36?'Sailing Boat':t===37?'Pleasure Boat':t>=60&&t<70?'Passenger Boat':t===31||t===32||t===52?'Tug':t===35?'Military':t===55?'Law Enforcement':t===51?'Search and Rescue':t===50?'Pilot Boat':t===30?'Fishing Boat':t>=70&&t<90?'Cargo Boat':t===33?'Dredger':'Boat';
function shipIcon(s){
  const a=s.a,z=map.getZoom(),moving=underway(a);
  const w=Math.round(Math.max(22,Math.min(44,18+(a.length||14)*.55))*(z<12?.65:z<13?.8:z<14?.9:z<15?1:1.2)*(moving?1:.85)),h=Math.round(w*.85);
  const way=moving&&a.cog<360&&a.cog>180?-1:1,tag=moving&&a.name&&z>=13?`<b>${esc(a.name)}</b>`:'',shipDay=!NIGHT&&LOOK!=='modern',line=shipDay?'#22160d':'#000';
  const wake=moving?`<path d="M-18 9Q-22 7 -26 10M-18 13Q-21 11 -23 14" fill="none" stroke="${shipDay?'#fff':'#96c8f0'}" stroke-width="1.600" stroke-linecap="round"/>`:'';
  const hull=paintParts(SHIPS[shipArt(a.type)],{...SHIP,line},1.3);
  return L.divIcon({className:'ship',iconSize:[w,h],iconAnchor:[w/2,h*.75],popupAnchor:[0,-h*.7],
    html:`<svg viewBox="-21 -21 42 36" width="${w}" height="${h}" overflow="visible"><g transform="scale(${way} 1)">${wake}${hull}</g></svg>${tag}`});
}
function shipHtml(s){
  const a=s.a,row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`;
  return`<div class="popup-title">${esc(a.name||'Boat')}</div>`+row('Type',shipKind(a.type))+row('Speed',underway(a)?Math.round(a.sog*1.15078)+' mph':'Not Moving')+
    (a.destination?row('Headed To',a.destination):'')+(a.length?row('Length',Math.round(a.length*3.28084)+' ft'):'');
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
    if(fresh)s.marker=L.marker(shipAt(s),{pane:'ships',icon:shipIcon(s),alt:a.name||'Boat'}).bindPopup(()=>shipHtml(s),{autoPan:false}).addTo(map),fade(s.marker.getElement(),1);
    else{onward(s.marker,shipAt(s),underway(s.a)&&s.a.cog<360?s.a.cog:NaN,120);wear(s,shipIcon(s));if(s.marker.isPopupOpen())s.marker.getPopup().update()}
  }
  for(const[k,s]of ships)if(!seen.has(k)){ships.delete(k);fade(s.marker.getElement(),0,()=>s.marker.remove())}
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
      if(boatsOn){takeShips(j.features);realBoats=true;creditShips(true);showShips(`${ships.size} Boats`)}
    }catch{ // keep what was last heard for a while, then give the drawn boats back
      if(boatsOn){if([...ships.values()].every(s=>Date.now()-s.heard>1800000)){takeShips([]);realBoats=false;creditShips()}showShips('No Boat Data')}}
    aisBusy=false;
  }
  if(boatsOn)aisTimer=setTimeout(pollShips,30000); // the service allows 20 a minute
}
const shipBtn=L.DomUtil.create('button','lock-btn plane-btn');
const Ships=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(shipBtn);return shipBtn}});map.addControl(new Ships());
const shipSw=switchRow('Real Boats','Live Boats on the Potomac and Anacostia',boatsOn,()=>setBoats(!boatsOn));
function showShips(note){
  shipBtn.innerHTML=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="M3 20H29L24 27H8ZM15 4L25 17H15ZM12 8V17H6Z" fill="${boatsOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`+(boatsOn&&note?`<span>${note.replace(/ Boats$/,'<em> Boats</em>')}</span>`:'');
  shipBtn.title=shipBtn.ariaLabel=boatsOn?'Hide Real Boats':'Show Real Boats';shipBtn.setAttribute('aria-pressed',boatsOn);shipSw.setAttribute('aria-pressed',boatsOn);
}
function setBoats(on){
  boatsOn=on;store.set('boats',on);clearInterval(aisMoves);
  if(on){aisMoves=setInterval(()=>{if(!document.hidden)for(const s of ships.values())if(underway(s.a))onward(s.marker,shipAt(s),s.a.cog<360?s.a.cog:NaN,120)},calm?2000:500);showShips('Looking');pollShips()}
  else{clearTimeout(aisTimer);takeShips([]);realBoats=false;creditShips();showShips()}
}
shipBtn.onclick=()=>setBoats(!boatsOn);
map.on('zoomend',()=>{for(const s of ships.values())wear(s,shipIcon(s))});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollShips()});
setBoats(boatsOn);
