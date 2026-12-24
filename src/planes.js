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
function planeIcon(p){
  const s=Math.round(planeSize(p.a));
  return L.divIcon({className:'plane',iconSize:[s,s],iconAnchor:[s/2,s/2],popupAnchor:[0,-s/2],
    html:`<svg viewBox="0 0 32 32" width="${s}" height="${s}" style="transform:rotate(${Math.round(p.a.track??p.a.true_heading??0)}deg)"><path d="${PLANE_PATHS[planeKind(p.a)]}" fill="${PLANE_INK[0]}" stroke="${PLANE_INK[1]}" stroke-width="1.400" stroke-linejoin="round"/></svg>`});
}
function planeHtml(a){
  const row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}</span></div>`,climb=a.baro_rate>200?', climbing':a.baro_rate<-200?', descending':'';
  return`<div class="popup-title">${esc((a.flight||'').trim()||a.r||'Aircraft')}</div>`+(a.desc||a.t?row('Aircraft',a.desc||a.t):'')+(a.r?row('Tail number',a.r):'')+
    (grounded(a)?row('Altitude','On the ground'):'')+(Number.isFinite(a.alt_baro)?row('Altitude',a.alt_baro.toLocaleString()+' ft'+climb):'')+(a.gs?row('Speed',Math.round(a.gs*1.15078)+' mph'):'');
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
    if(fresh)p.marker=L.marker(planeAt(p),{pane:'planes',icon:planeIcon(p),alt:'Plane'}).bindPopup(()=>planeHtml(p.a),{autoPan:false}).addTo(map);
    else{p.marker.setLatLng(planeAt(p));p.marker.setIcon(planeIcon(p));if(p.marker.isPopupOpen())p.marker.getPopup().update()}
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
