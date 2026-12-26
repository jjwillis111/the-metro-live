// ── Closed streets, and traffic ──────────────────────────────────────
// tools/closures.py reads DC police notices and DDOT event permits twice an hour into the "closures" branch.
// The list is never complete, so nothing here may say a street is open, only that no closure is listed.
const CLOSURES='https://raw.githubusercontent.com/jjwillis111/the-metro-live/closures/closures.json';
let roadsOn=store.get('closures',true),closed=[],closedAt=0;
let aheadOn=store.get('closuresAhead',false),aheadNew=false; // what starts later, drawn with its date
map.createPane('closed').style.zIndex=385;map.createPane('closedSigns').style.zIndex=610;
const shutInk=L.svg({pane:'closed',padding:1}); // drawn well past the edges, so none is cut short while zooming out
const shut=L.layerGroup();
const etParts=(ms,o)=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',...o}).format(ms);
const etDay=ms=>etParts(ms,{year:'numeric',month:'numeric',day:'numeric'});
const hourOf=ms=>{const h=etParts(ms,{hour:'numeric',minute:'2-digit'}).replace(':00','');return h==='12 AM'?'Midnight':h==='12 PM'?'Noon':h};
const dayName=ms=>etDay(ms)===etDay(Date.now())?'Today':etDay(ms)===etDay(Date.now()+864e5)?'Tomorrow':etParts(ms,ms-Date.now()<6*864e5?{weekday:'short'}:{month:'short',day:'numeric'});
const when=(ms,c)=>c.days?dayName(ms):`${dayName(ms)==='Today'?'':dayName(ms)+' '}${hourOf(ms)}`;
const live=c=>c.t0<=Date.now()&&Date.now()<c.t1,soon=c=>c.t0>Date.now()&&c.t0-Date.now()<864e5;
const shortSt=s=>s.replace(/ Street$/,' St').replace(/ Avenue$/,' Ave').replace(/ Drive$/,' Dr').replace(/ Circle$/,' Cir').replace(/ Place$/,' Pl');
const stretch=c=>c.block||`${shortSt(c.from).replace(/^(\d+\w\w) St$/,'$1')} to ${shortSt(c.to)}`;
const SOFT={intermittent:'Closing On and Off',local:'Local Traffic Only',partial:'Some Lanes Closed'};
const closedNow=c=>c.src==='permit'?`Event Permit Through ${dayName(c.t1)}`:`${SOFT[c.soft]||'Closed'} ${c.days?'Through':'Until'} ${when(c.t1,c)}`;
const closesAt=c=>c.src==='permit'?`Event Permit ${dayName(c.t0)}`+(etDay(c.t0)===etDay(c.t1)?'':` to ${dayName(c.t1)}`):`${SOFT[c.soft]||(c.days?'Closed':'Closes')} ${c.days?'From ':''}${dayName(c.t0)==='Today'&&!c.days?'at ':''}${when(c.t0,c)} ${c.days?'Through':'Until'} ${when(c.t1,c)}`;
const stateOfRoad=c=>live(c)?closedNow(c):closesAt(c);
// a holiday event's permit that only starts in January is, most likely, for taking it down
const after=c=>c.src==='permit'&&/christmas|holiday/i.test(c.title)&&etParts(c.t0,{month:'numeric'})==='1';
const why=c=>c.unnamed?'Special Event (Police Don\'t Say Which)':after(c)?`${c.title}: Likely Take-Down After the Holidays`:c.title;
const noEntry=(size,later)=>`<svg viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="${later?'#fff':'#c9332a'}" stroke="${later?'#b86e00':'#fff'}" stroke-width="1.600"/>${later?'<path d="M10 5v5.500l3.500 2" fill="none" stroke="#b86e00" stroke-width="1.900" stroke-linecap="round"/>':'<rect x="4.500" y="8.200" width="11" height="3.600" rx=".6" fill="#fff"/>'}</svg>`;

function roadHtml(c){
  const row=(k,v)=>`<div class="popup-row"><span>${k}</span><span>${esc(v)}</span></div>`;
  return`<div class="popup-title">${esc(shortSt(c.street))} ${esc(c.quad)}</div>`+row('Where',stretch(c))+row('Status',stateOfRoad(c))+row('Why',why(c))+
    (c.src==='permit'?row('Hours','Not Listed'):'')+(c.url?`<a class="popup-link" href="${esc(c.url)}" target="_blank" rel="noopener">Read the Police Notice ›</a>`:'');
}
function drawClosed(){
  shut.clearLayers();closedSigns=[];if(!roadsOn)return;
  const z=map.getZoom(),w=z>=15?8:z>=14?6.5:z>=13?5:3.5,marked=new Set();
  for(const c of closed){
    const now=live(c);if(!c.line||!now&&(aheadOn||!soon(c)))continue;
    // red and white like a street barricade, so it can't be taken for a train line; amber before it starts
    const faint=now&&!c.soft&&c.src!=='permit'?1:now?.6:.8,o={pane:'closed',renderer:shutInk,lineCap:'butt',smoothFactor:.5,interactive:false};
    shut.addLayer(L.polyline(c.line,{...o,color:'#fff',weight:w,opacity:faint}));
    shut.addLayer(L.polyline(c.line,{...o,color:now?'#c9332a':'#b86e00',weight:w,opacity:faint,dashArray:now?`${w*1.3} ${w}`:`${w*.6} ${w*1.6}`}));
    shut.addLayer(L.polyline(c.line,{pane:'closed',renderer:shutInk,weight:22,opacity:0}).bindPopup(()=>roadHtml(c),{autoPan:false}));
    // zoomed out, one sign speaks for the whole event
    const k=z>=15.5?c.street+c.line[0]:c.title+c.quad;if(z<12||marked.has(k))continue;marked.add(k);
    const s=z>=14?20:16,pos=c.line[c.line.length>>1];
    closedSigns.push({pos,size:s,name:z>=15&&!marked.has(c.title)?c.unnamed?'Special Event':c.title:''});marked.add(c.title); // each event is named once, lettered with the other labels
    L.marker(pos,{pane:'closedSigns',alt:`${c.street} ${stateOfRoad(c)}`,icon:L.divIcon({className:'no-entry',iconSize:[s,s],html:noEntry(s,!now)})}).bindPopup(()=>roadHtml(c),{autoPan:false}).addTo(shut);
  }
  if(aheadOn)drawAhead(z,w);
  aheadNew=false;
}
// Each stretch that is still to come, once, at its first date. A street shut now says only that.
function drawAhead(z,w){
  const at=c=>c.street+c.quad+c.line[0]+c.line.at(-1),taken=new Set(closed.filter(c=>c.line&&live(c)).map(at)),told=new Set(),tags=[];
  const look=aheadNew?'ahead in':'ahead';
  for(const c of closed.filter(c=>c.line&&c.t0>Date.now()).sort((a,b)=>a.t0-b.t0)){
    if(taken.has(at(c)))continue;taken.add(at(c));
    const o={pane:'closed',renderer:shutInk,lineCap:'butt',smoothFactor:.5,interactive:false,className:look};
    shut.addLayer(L.polyline(c.line,{...o,color:'#fff',weight:w,opacity:.85}));
    shut.addLayer(L.polyline(c.line,{...o,color:'#b86e00',weight:w,dashArray:`${w*.8} ${w*.9}`}));
    shut.addLayer(L.polyline(c.line,{pane:'closed',renderer:shutInk,weight:22,opacity:0}).bindPopup(()=>roadHtml(c),{autoPan:false}));
    // one date tag per event and day (close in, per street), moved down if another is in the way
    const k=c.title+etDay(c.t0)+(z>=15.5?c.street:c.quad);if(z<11||told.has(k))continue;told.add(k);
    const pos=c.line[c.line.length>>1],text=dayName(c.t0)==='Today'?c.days?'Starts Today':`Starts ${hourOf(c.t0)}`:`Starts ${dayName(c.t0)}`;
    const wide=Math.round(text.length*6.6)+26,p=map.latLngToLayerPoint(pos);
    let dy=0;while(dy<72&&tags.some(t=>Math.abs(t.x-p.x)<(t.wide+wide)/2&&Math.abs(t.y-p.y-dy)<22))dy+=22;
    tags.push({x:p.x,y:p.y+dy,wide});closedSigns.push({pos,size:22,wide,dy:dy-16,name:''});
    L.marker(pos,{pane:'closedSigns',alt:`${c.street} ${closesAt(c)}`,icon:L.divIcon({className:`soon-tag ${look}`,iconSize:[wide,20],iconAnchor:[wide/2,26-dy],html:`<span>${noEntry(13,true)}${esc(text)}</span>`})}).bindPopup(()=>roadHtml(c),{autoPan:false}).addTo(shut);
  }
}

const roadSw=switchRow('Road Closures','Events and Street Closings',roadsOn,()=>{roadsOn=!roadsOn;store.set('closures',roadsOn);roadSw.setAttribute('aria-pressed',roadsOn);showRoads();drawLabels()});
$('roadRows').append(roadSw);
const aheadSw=switchRow('Upcoming Closures','Next Two Weeks, With Dates',aheadOn&&roadsOn,()=>{
  const on=!(aheadOn&&roadsOn);store.set('closuresAhead',on);
  if(on){aheadOn=aheadNew=true;if(!roadsOn)return roadSw.click();showRoads();drawLabels();return}
  aheadSw.setAttribute('aria-pressed',false);
  document.querySelectorAll('.ahead').forEach(e=>{e.classList.remove('in');e.classList.add('out')}); // fade before going
  setTimeout(()=>{aheadOn=store.get('closuresAhead',false);showRoads();drawLabels()},320);
});
$('roadRows').append(aheadSw);
const roadList=document.createElement('div');$('roadRows').append(roadList);
const roadChip=document.createElement('button');roadChip.className='alert-chip road-chip';roadChip.hidden=true;document.body.append(roadChip);
roadChip.onclick=()=>{openPanel(true);openSec('roads',true);setTimeout(()=>$('sec-roads').scrollIntoView({behavior:'smooth',block:'start'}),200)};
function pennAve(){ // closed for events more than any other street: its worst closure now, or its next one
  const p=closed.filter(c=>/^pennsylvania ave/i.test(c.street)),rank=c=>(c.src==='permit'?2:0)+(c.soft?1:0);
  const now=p.filter(live).sort((a,b)=>rank(a)-rank(b)||b.t1-a.t1);
  return{now,next:p.filter(c=>c.t0>Date.now()).sort((a,b)=>a.t0-b.t0)};
}
function showRoads(){
  drawClosed();aheadSw.setAttribute('aria-pressed',aheadOn&&roadsOn);
  const stale=Date.now()-closedAt>6*36e5,{now,next}=pennAve(),where=c=>stretch(c)+(c.quad==='NW'?'':' '+c.quad);
  const line=c=>`<div class="pa"><b>${esc(stateOfRoad(c))}</b><span>${esc(why(c))}</span><small>${esc(where(c))}</small></div>`;
  const penn=now.length?now.map(line).join(''):next.length?line(next[0]):stale?'<b>Can\'t Check Right Now</b>':'<b>No Closure Listed</b><small>For the Next Two Weeks</small>';
  // the rest, one entry per event and time
  const groups=new Map();
  for(const c of closed){const k=c.title+c.t0+c.t1+(c.soft||'');groups.has(k)?groups.get(k).push(c):groups.set(k,[c])}
  const rest=[...groups.values()].sort((a,b)=>live(b[0])-live(a[0])||a[0].t0-b[0].t0).slice(0,14);
  roadList.hidden=!roadsOn;
  roadList.innerHTML=`<div class="sd-card penn${now.some(c=>c.src!=='permit')?' shut':''}"><div class="sd-name">Pennsylvania Ave</div>${penn}</div>`+
    rest.map(g=>`<details class="road"><summary>${noEntry(15,!live(g[0]))}<span>${esc(why(g[0]))}<small>${esc(stateOfRoad(g[0]))}</small></span></summary>${g.map(c=>`<button class="f-st" data-c="${closed.indexOf(c)}"${c.line?'':' disabled'}>${esc(shortSt(c.street))} ${esc(c.quad)}, ${esc(stretch(c))}</button>`).join('')}${g[0].url?`<a class="popup-link" href="${esc(g[0].url)}" target="_blank" rel="noopener">Read the Police Notice ›</a>`:''}</details>`).join('')+
    `<div class="src">${closedAt?`Checked ${dayName(closedAt)==='Today'?'':dayName(closedAt)+' '}${hourOf(closedAt)}. `:''}From <a href="https://mpdc.dc.gov/newsroom" target="_blank" rel="noopener">DC police notices</a> and DDOT event permits. Sudden closures, and ones by the Park or Capitol Police, may not be listed.</div>`;
  const hot=now.find(c=>c.src!=='permit')||next.find(c=>c.src!=='permit'&&soon(c));
  roadChip.hidden=!roadsOn||!hot;if(hot)roadChip.innerHTML=`⛔ Penn Ave ${esc(stateOfRoad(hot))}<small>${esc(why(hot))}</small>`;
}
roadList.onclick=e=>{
  const c=closed[e.target.closest('[data-c]')?.dataset.c];if(!c?.line)return;
  if(innerWidth<=600)openPanel(false);
  map.setView(c.line[c.line.length>>1],Math.max(15,map.getZoom()));
  L.popup({autoPan:false}).setLatLng(c.line[c.line.length>>1]).setContent(roadHtml(c)).openOn(map);
};
async function pollClosed(){
  if(document.hidden)return;
  try{
    const r=await fetch(CLOSURES,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error(r.status);
    const d=await r.json(),seen=Date.parse(d.sources?.police?.checked);
    closed=d.closures.map(c=>({...c,t0:Date.parse(c.start),t1:Date.parse(c.end)})).filter(c=>c.t1>Date.now());closedAt=seen||0;
  }catch(e){console.warn('Closures:',e.message);closed=closed.filter(c=>c.t1>Date.now())}
  showRoads();drawLabels();
}
shut.addTo(map);map.on('zoomend',drawClosed);setInterval(pollClosed,600000);showRoads();pollClosed();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollClosed()});

// Traffic, off until switched on. Needs a free TomTom key, limited to this site's address in TomTom's
// settings (a key used by a web page is always visible). Until it is filled in, there is no Traffic switch.
const TOMTOM='';
if(TOMTOM){
  map.createPane('traffic').style.cssText+='z-index:380;pointer-events:none';
  // "relative-delay" colours only the streets that are slower than usual, which keeps the map calm
  const tiles=L.tileLayer(`https://{s}.api.tomtom.com/traffic/map/4/tile/flow/relative-delay/{z}/{x}/{y}.png?key=${TOMTOM}&tileSize=512&thickness=5`,
    {subdomains:'abcd',tileSize:512,zoomOffset:-1,minZoom:10,maxZoom:22,pane:'traffic',opacity:.85,attribution:'Traffic © <a href="https://www.tomtom.com" target="_blank" rel="noopener">TomTom</a>'});
  let on=store.get('traffic',false);
  const note=t=>sw.querySelector('small').textContent=t,sw=switchRow('Traffic','Streets Slower Than Usual',on,()=>{on=!on;store.set('traffic',on);sw.setAttribute('aria-pressed',on);on?tiles.addTo(map):tiles.remove()});
  $('roadRows').prepend(sw);
  tiles.on('tileerror',()=>note('Not Available Right Now')).on('tileload',()=>note('Streets Slower Than Usual'));
  if(on)tiles.addTo(map);
  setInterval(()=>{if(on&&!document.hidden)tiles.redraw()},300000);
}
