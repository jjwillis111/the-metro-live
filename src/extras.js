// ── Find a station (also the map read as a list), service alerts, elevator outages, riding along ──
let incidents=[],elevators=[],found=null,alertsAt=0,liftsAt=0;
const WMATA_OLD=10*60000; // alerts and outages not heard of for this long are taken down, not passed off as current
const finder=document.createElement('section');finder.className='finder';finder.id='finder';finder.hidden=true;finder.setAttribute('aria-label','Stations and Arrivals');
finder.innerHTML='<div class="f-top"><input class="sinput" type="search" placeholder="Search Any Station" aria-label="Search Any Station" autocomplete="off"><button class="small-btn f-close">Close</button></div><div class="f-body" aria-live="polite"></div>';
document.body.append(finder);
const[fInput,fClose]=finder.querySelector('.f-top').children,fBody=finder.querySelector('.f-body');

const lineNames=s=>String(s||'').split(/[;,\s]+/).filter(c=>LINES[c]);
const elevatorsAt=st=>elevators.filter(e=>st.codes.includes(e.StationCode));
const outHtml=st=>elevatorsAt(st).map(e=>`<div class="out"><b>Elevator Out</b> ${esc(e.LocationDescription||'')}</div>`).join('');
const alertsHtml=()=>incidents.length?'<h2>Service Alerts</h2>'+incidents.map(i=>`<p class="al">${lineNames(i.LinesAffected).map(badge).join('')} ${esc(i.Description)}</p>`).join(''):'';
const stationButton=s=>`<button class="f-st" data-st="${esc(s.name)}">${s.lines.map(badge).join('')}<span>${esc(s.name)}</span></button>`;

function arrivalList(st){
  if(!mode)return'<p>Loading…</p>';
  if(mode==='down')return'<p>Live data is unavailable.</p>';
  const rows=arrivals(st);let h='';
  for(const dir of[1,0]){
    if(PATHS.filter(p=>stopOn(p,st)).every(p=>stopOn(p,st)===(dir?p.stops.at(-1):p.stops[0])))continue;
    const r=rows.filter(x=>x.dir===dir).slice(0,innerHeight<680?2:innerHeight<760?3:4);
    h+=`<h3>${esc(dirLabel(st,dir))}</h3>`+(r.length?'<ul>'+r.map(x=>`<li><b class="${minClass(x)}">${minText(x)}</b>${badge(x.line)}<span>${LINES[x.line].name} to ${esc(shortName(x.dest||''))}</span></li>`).join('')+'</ul>':'<p>No trains on the way.</p>');
  }
  return h+`<p class="src">${official()?'WMATA\'s own predictions':'Estimated from where each train is now'}</p>`;
}
let finderWas='';
function renderFinder(){
  if(finder.hidden)return;
  const q=fInput.value.trim().toLowerCase();let h;
  if(found&&!q)h=`<h2>${esc(found.name)}</h2>${outHtml(found)}${arrivalList(found)}<button class="small-btn f-all">All Stations</button>`;
  else if(q){const m=stations.filter(s=>s.name.toLowerCase().includes(q));h=m.length?m.map(stationButton).join(''):'<p>No station by that name.</p>'}
  else h=(!alertsAt||!liftsAt?'<p class="al">Service alerts and elevator outages can\'t be checked right now.</p>':'')+alertsHtml()+(elevators.length?`<h2>Elevator Outages</h2>`+stations.filter(s=>elevatorsAt(s).length).map(stationButton).join(''):'')+
    Object.entries(LINES).map(([l,c])=>`<details><summary>${badge(l)} ${c.name}</summary>${stations.filter(s=>s.lines.includes(l)).map(stationButton).join('')}</details>`).join('');
  if(h===finderWas)return; // rewriting it would close an open line list and make a screen reader start over
  finderWas=h;const open=[...fBody.querySelectorAll('details')].map(d=>d.open);fBody.innerHTML=h;fBody.querySelectorAll('details').forEach((d,i)=>d.open=!!open[i]);
}
function openFinder(on){
  finder.hidden=!on;document.body.classList.toggle('finding',on);
  if(on){if(panelIsOpen())openPanel('');map.closePopup();finderWas='';fInput.value='';renderFinder()}
  showView();
}
function goToStation(s,stay){ // stay: it was tapped on the map, so the zoom, and a locked view, are kept
  found=s;fInput.value='';fInput.blur();finderWas='';stopRide();if(locked&&!stay)setLock(false);
  const z=stay?map.getZoom():Math.max(15,map.getZoom());renderFinder();fBody.scrollTop=0;if(locked)return;
  // the station is set in the clear part of the map, below the card on a phone and beside it on a wide screen
  const b=finder.getBoundingClientRect(),m=map.getContainer().getBoundingClientRect(),narrow=innerWidth<=600;
  const shift=narrow?L.point(0,-Math.max(0,b.bottom-m.top)/2):L.point(-b.width/2,0);
  if(stay){const p=map.latLngToContainerPoint(s.pos),r=b.right-m.left,low=b.bottom-m.top;if(narrow?p.y>low+30&&p.y<m.height-30:p.x>r+30||p.y>low+30)return} // already in plain sight
  map.setView(map.unproject(map.project(s.pos,z).add(shift),z),z);
}
fInput.oninput=()=>renderFinder();
fInput.onkeydown=e=>{if(e.key==='Enter')fBody.querySelector('.f-st')?.click();if(e.key==='Escape')openFinder(false)};
fClose.onclick=()=>openFinder(false);
fBody.onclick=e=>{
  const s=e.target.closest('.f-st');if(s)return goToStation(stations.find(x=>x.name===s.dataset.st));
  if(e.target.closest('.f-all')){found=null;renderFinder()}
};

const findBtn=L.DomUtil.create('button','lock-btn find-btn');
findBtn.innerHTML=`<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8.500" cy="8.500" r="6"/><path d="M13 13l4.500 4.500"/></svg>`;
findBtn.title=findBtn.ariaLabel='Find a Station';
const Find=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(findBtn);return findBtn}});map.addControl(new Find());
findBtn.onclick=()=>openFinder(finder.hidden);
// for screen readers and keyboards: the first thing on the page
const skip=document.createElement('button');skip.className='skip';skip.textContent='Stations and Arrivals as a List';skip.onclick=()=>{openFinder(true);fInput.focus()};document.body.prepend(skip);

// Alerts and elevator outages show on the map itself
const chip=document.createElement('button');chip.className='alert-chip alert-icon';chip.hidden=true;document.body.append(chip);
chip.onclick=()=>{found=null;openFinder(true)};
const outMarks=L.layerGroup();
function showOutages(){
  chip.hidden=!incidents.length;chip.innerHTML='<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.500L18 17H2zM10 7.800v4.200M10 14.400v.1"/></svg>';chip.title=`${incidents.length} Service Alert${incidents.length===1?'':'s'}`;chip.setAttribute('aria-label',chip.title);
  outMarks.clearLayers();
  for(const s of stations)if(elevatorsAt(s).length)L.marker(s.pos,{alt:'Elevator out at '+s.name,title:'Elevator out at '+s.name,icon:L.divIcon({className:'lift-out',iconSize:[15,15],iconAnchor:[-3,18],
    html:'<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect width="16" height="16" rx="3" fill="#c9332a" stroke="#fff"/><path d="M5 6.500L8 3l3 3.500zM5 9.500L8 13l3-3.500z" fill="#fff"/></svg>'})}).on('click',()=>{openFinder(true);goToStation(s)}).addTo(outMarks);
}
const zoomOutages=()=>map.getZoom()>=13?outMarks.addTo(map):outMarks.remove();map.on('zoomend',zoomOutages);zoomOutages();

// One WMATA key, held by the relay, serves every visitor. A visitor's own saved key still wins.
let relayOff=false; // a relay without the key, or without this route, is asked once a visit and no more
function dropOld(){
  const now=Date.now();let gone=false;
  if(alertsAt&&now-alertsAt>WMATA_OLD){alertsAt=0;incidents=[];gone=true}
  if(liftsAt&&now-liftsAt>WMATA_OLD){liftsAt=0;elevators=[];gone=true}
  if(gone){showOutages();renderFinder()}
}
async function pollWmata(){
  dropOld();
  if(relayOff||!RELAY||document.hidden||wantSample)return;
  try{
    const r=await fetch(RELAY+'wmata',{signal:AbortSignal.timeout(9000)});if(!r.ok){relayOff=r.status===503||r.status===403;return}
    const d=await r.json();if(!d.at){relayOff=true;return}
    if(Array.isArray(d.predictions)&&!key){predictions=d.predictions;predAt=Math.min(Date.now(),d.at||Date.now())}
    if(Array.isArray(d.incidents)){incidents=d.incidents;alertsAt=Date.now()}
    if(Array.isArray(d.elevators)){elevators=d.elevators.filter(e=>e.UnitType==='ELEVATOR');liftsAt=Date.now()}
    showOutages();if(mode)refreshView();renderFinder();
  }catch{} // no relay, no alerts; arrival times are still estimated from the trains
}
setInterval(pollWmata,20000);setInterval(renderFinder,5000);pollWmata();
const arrivalsPlain=arrivalsHtml;arrivalsHtml=(st,max)=>outHtml(st)+arrivalsPlain(st,max);

// Larger Text makes the cards and buttons larger too, not only the names on the map
function bigText(){const r=document.documentElement;r.style.removeProperty('--fs');if(labelsOn.large)r.style.setProperty('--fs',(parseFloat(getComputedStyle(r).getPropertyValue('--fs'))||1)*1.18)}
$('labelRows').addEventListener('click',bigText);bigText();

// Ride along: the map stays with one train and names each stop
const rideBar=document.createElement('div');rideBar.className='ride-bar';rideBar.hidden=true;rideBar.innerHTML='<span role="status"><b></b><span></span></span><button class="small-btn">Stop</button>';document.body.append(rideBar);
const[rideText,rideStop]=rideBar.children;
const popupPlain=popupHtml;popupHtml=t=>popupPlain(t)+`<button class="small-btn ride-btn" data-ride="${esc(t.id)}">Ride Along</button>`;
let rideTimer=0,rideDrift=0;
function stopRide(){if(riding!==null&&rideDrift)map.fire('moveend');rideDrift=0;riding=null;clearInterval(rideTimer);rideBar.hidden=true}
function rideStep(){
  const t=trains.get(riding);if(!t?.marker){rideText.textContent='That train has left the map.';clearInterval(rideTimer);return}
  const[top,under]=rideText.children,w=whereIs(t).match(/^(At|Arriving at|Next:) (.*?)(, Doors Open)?$/);
  const head=`${LINES[t.line].name}${t.destName?' to '+niceName(t.destName):''}`,where=w?`${w[3]?'Doors Open at':w[1]} ${niceName(w[2]).replace(/ /g,'\u00a0')}`:whereIs(t);
  if(top.textContent!==head)top.textContent=head;
  if(under.textContent!==where)under.textContent=where;
}
// every time the train moves, the map moves with it; names are redrawn once it has come a fair way
function followRide(){
  if(riding===null||map._animatingZoom||map.touchZoom?._zooming)return;
  const t=trains.get(riding);if(!t?.marker)return;
  const off=map.latLngToContainerPoint(t.marker.getLatLng()).subtract(map.getSize().divideBy(2)).round();
  if(!off.x&&!off.y)return;
  map._rawPanBy(off);map.fire('move');rideDrift+=Math.hypot(off.x,off.y);
  if(rideDrift>Math.min(map.getSize().x,map.getSize().y)*.2){rideDrift=0;map.fire('moveend')}
}
document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-ride]');if(!b)return;
  const t=trains.get(b.dataset.ride);if(!t?.marker)return;
  if(locked)setLock(false);openFinder(false);map.closePopup();stopRide();riding=t.id;rideBar.hidden=false;
  map.setView(t.marker.getLatLng(),Math.max(15,map.getZoom()),{animate:false});rideStep();rideTimer=setInterval(rideStep,1000);
},true);
rideStop.onclick=stopRide;map.on('dragstart',stopRide);
