// ── Choosing a map ────────────────────────────────────────────────
$('mapPicks').innerHTML=LOOKS.map(([k,n,d])=>`<button class="pick p-${k}" data-k="${k}" aria-pressed="${k===LOOK}"><i></i><b>${n}</b><small>${d}</small></button>`).join('');
function reopen(){try{sessionStorage.setItem('metroLive.view',JSON.stringify({c:map.getCenter(),z:map.getZoom(),panel:panelIsOpen()}))}catch{}}
$('mapPicks').onclick=e=>{const k=e.target.closest('.pick')?.dataset.k;if(!k||k===LOOK)return;store.set('look',k);reopen();const q=new URLSearchParams(location.search);q.set('map',k);location.search=q};
$('mapsBtn').onclick=()=>{const up=panelIsOpen()&&document.querySelector('.panel-scroll').scrollTop<40;openPanel(!up);openSec('maps',true);document.querySelector('.panel-scroll').scrollTop=0};
function switchRow(name,note,on,click){const b=document.createElement('button');b.className='line-row plain';b.setAttribute('aria-pressed',on);b.innerHTML=`<span class="line-lbl">${name}<small>${note}</small></span><span class="tog"></span>`;b.onclick=()=>click(b);$('mapExtras').append(b);return b}
switchRow(LOOK==='modern'?'Dark Mode':'Night Version','Black Background, for OLED Screens',NIGHT,()=>{store.set('night',!NIGHT);reopen();location.reload()});

// ── Views, and a lock that holds the map still ───────────────────
const lockBtn=L.DomUtil.create('button','lock-btn'),lockIcon=on=>`<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="1.500" ${on?'fill="currentColor"':''}/><path d="${on?'M6.500 9V6.500a3.500 3.500 0 0 1 7 0V9':'M6.500 9V5.500a3.500 3.500 0 0 1 6.800-1.200'}"/></svg>`;
const Lock=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(lockBtn);return lockBtn}});map.addControl(new Lock());
const lockSw=switchRow('Lock This View','Holds the map still, even after a reload',!!locked,()=>setLock(!locked));
function setLock(on){
  locked=on?{c:map.getCenter(),z:map.getZoom()}:null;store.set('locked',locked);showLock();
}
function showLock(){
  const on=!!locked;for(const h of['dragging','touchZoom','doubleClickZoom','scrollWheelZoom','boxZoom','keyboard'])map[h]?.[on?'disable':'enable']();
  document.body.classList.toggle('locked',on);lockBtn.innerHTML=lockIcon(on)+(on?'<span>Locked</span>':'');lockBtn.title=lockBtn.ariaLabel=on?'Unlock the View':'Lock This View';lockBtn.setAttribute('aria-pressed',on);lockSw.setAttribute('aria-pressed',on);
  document.querySelectorAll('#viewPicks button').forEach(b=>b.disabled=on);
}
lockBtn.onclick=()=>setLock(!locked);
// Full screen: the top bar tucks away so the map and its border fill the screen. The same button brings it back.
const barBtn=L.DomUtil.create('button','lock-btn bar-btn');
const Bar=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(barBtn);return barBtn}});map.addControl(new Bar());
function setBar(hide,keep){
  if(keep)store.set('nobar',hide);document.documentElement.classList.toggle('nobar',hide);if(hide)openPanel(false);
  barBtn.innerHTML=`<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${hide?'M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5':'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4'}"/></svg>`;
  barBtn.title=barBtn.ariaLabel=hide?'Show the Top Bar':'Full Screen';barBtn.setAttribute('aria-pressed',hide);
  map.invalidateSize();
}
barBtn.onclick=()=>setBar(!document.documentElement.classList.contains('nobar'),true);
setBar(!!store.get('nobar',false));
const VIEWS={Downtown:[[38.8800,-77.0530],[38.9060,-77.0030]],City:[[38.8450,-77.1000],[38.9500,-76.9500]],'All Lines':[[38.6650,-77.4950],[39.1250,-76.5650]]};
for(const k in VIEWS){const b=document.createElement('button');b.className='small-btn';b.textContent=k;b.onclick=()=>{
  const wide=innerWidth>760,o={paddingTopLeft:[wide?150:0,0],paddingBottomRight:[wide&&panelIsOpen()?300:0,0]},c=L.latLngBounds(VIEWS[k]);
  if(k==='Downtown'){const z=Math.max(14,map.getBoundsZoom(c,false,L.point(o.paddingTopLeft[0]+o.paddingBottomRight[0],0)));map.setView(map.unproject(map.project(c.getCenter(),z).add([(o.paddingBottomRight[0]-o.paddingTopLeft[0])/2,0]),z),z)}else map.fitBounds(c,o);
  if(innerWidth<=600)openPanel(false)};$('viewPicks').append(b)}
showLock();

// ── When to leave: how long until you walk out the door, for each saved place ──
// Places and the last known spot stay in this browser (localStorage). Nothing about them is in the code.
const trip=Object.assign({on:true,places:[],from:null,useGps:true,nudge:0},store.get('trip',{}));
delete trip.name;delete trip.walk;delete trip.dirs;trip.places||=[];
const keepTrip=()=>store.set('trip',trip);
let here=null,gpsState='',tripForm=null,tripPick=null;
let quick=null,openTrip=null,drawnTrip=false; // a place looked up once; the card that is open; whether its walks are on the map
const tripSw=switchRow('When to Leave','Your Places, Top Right',trip.on,()=>showTrip(!trip.on));
function showTrip(on){trip.on=on;keepTrip();$('leave').hidden=!on;for(const b of[tripSw,$('leaveBtn')])b.setAttribute('aria-pressed',on);$('leaveBtn').classList.toggle('active',on);if(on){findMe();renderLeave()}else drawTrip()}
$('leaveBtn').onclick=()=>showTrip(!trip.on);

const origin0=()=>trip.useGps&&here?here:trip.from?.ll||null;
function findMe(){
  if(!trip.on||!trip.useGps||!(trip.places.length||quick)||gpsState||!navigator.geolocation)return;
  gpsState='asking';
  navigator.geolocation.watchPosition(p=>{gpsState='on';const ll=[p.coords.latitude,p.coords.longitude];if(!here||metres(here,ll)>25){here=ll;renderLeave()}},
    e=>{if(e.code===1){gpsState='denied';renderLeave()}},{enableHighAccuracy:true,maximumAge:30000,timeout:20000});
}

// ── Getting there by Metro ──
// Each station's street doors and the minutes from each to each platform come with the timetable.
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const doorsOf=s=>{const list=s.codes.flatMap(c=>TT.doors[c]||[]);return list.length?list.map(([la,lo,name,mins])=>Object.assign([la,lo,median(Object.values(mins))],{mins,name})):[Object.assign([...s.pos,2],{mins:{},name:''})]};
// the nearest stations on foot: the five closest as the crow flies, then ranked by the real walk to a door
function closest(ll,n){
  const near=stations.filter(s=>s.lines.some(l=>visible[l])).map(s=>{const doors=doorsOf(s);return{s,doors,d:Math.min(...doors.map(d=>metres(ll,d)))}}).sort((a,b)=>a.d-b.d).slice(0,5);
  const w=walks(ll,near.map(x=>({id:x.s.name,doors:x.doors})));
  return near.map(x=>{const r=w[x.s.name],door=x.doors.reduce((a,b)=>metres(r.door,b)<metres(r.door,a)?b:a);return{...r,s:x.s,door}}).sort((a,b)=>a.min+a.door[2]-b.min-b.door[2]).slice(0,n);
}
const minsAt=(door,plat)=>door.mins[plat]??door[2];
// Every way to get there: walk to a station, take a train (changing if need be), walk on.
// Times are minutes since midnight. With a time to be there by, trains around that time are looked at.
function ways(from,place,now,due){
  const out=[],ends=closest(place.ll,3),starts=closest(from,3);
  for(const a of starts){
    const walk=Math.max(0,a.min+trip.nudge),least=now+walk+1,begin=due===null?least:Math.max(least,due-100);
    const trains0=ttTrains(a.s,begin,due===null?least+45:Math.max(due,least+45)),seen={};
    for(const tr of trains0){
      const down=minsAt(a.door,tr.hop.trip.stops[tr.hop.i]),leave=tr.dep-walk-down;if(leave<now)continue;
      const key=tr.hop.trip.line+tr.hop.trip.dest?.name;if(due===null&&(seen[key]=(seen[key]||0)+1)>3)continue;
      const got=ttReach(tr);
      for(const b of ends){
        const x=b.s!==a.s&&got.get(b.s);if(!x)continue;
        const up=minsAt(b.door,x.plat),walkOn=Math.max(0,b.min),end=x.t+up+walkOn;
        out.push({st:a.s,end:b.s,walk,down,up,walkOn,leave,arrive:end,total:end-leave,legs:x.legs,pathA:a.path,pathB:b.path,doorA:a.door,doorB:b.door,guess1:a.guess||b.guess});
      }
    }
  }
  return out;
}
const clock=m=>new Date(Date.now()+(m-ttNow())*60000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
function minutesUntil(hhmm){ // minutes from now to the next time the clock in Washington reads hh:mm
  const[h,m]=hhmm.split(':').map(Number);let d=h*60+m-ttNow();if(d<-30)d+=1440;return d;
}
function plan(from,place){
  const on=walks(from,[{id:'@'+place.ll,doors:[place.ll]}])['@'+place.ll],foot=Math.max(0,on.min+trip.nudge),now=ttNow(),due=place.by?now+minutesUntil(place.by):null;
  const onFoot=extra=>({foot,walkOnly:true,leave:due===null?null:due-foot,total:foot,arrive:(due===null?now+foot:due),pathA:on.path,guess1:on.guess,late:due!==null&&now+foot>due?now+foot-due:0,...extra});
  if(!TT){ttLoad();return onFoot({wait:true})}
  const all=ways(from,place,now,due);
  // soonest there, then the latest you can leave; a change has to save more than a minute to be worth it
  const soonest=(a,b)=>a.arrive+a.legs.length-b.arrive-b.legs.length||b.leave-a.leave;
  let best,late=0;
  if(due===null)best=all.sort(soonest)[0];
  else{
    best=all.filter(w=>w.arrive<=due).sort((a,b)=>b.leave-a.leave||soonest(a,b))[0];
    if(!best){best=all.sort(soonest)[0];if(best)late=best.arrive-due}
  }
  if(!best||(due===null?now+foot<=best.arrive:foot<=best.total))return onFoot({noTrain:!best,train:best&&foot<=best.total+10?best:null}); // the train is still named when it is nearly as quick
  const after=due===null?all.filter(w=>w.st===best.st&&w.end===best.end&&w.legs[0].dep>best.legs[0].dep&&w.arrive>best.arrive).sort((a,b)=>a.legs[0].dep-b.legs[0].dep)[0]:null;
  return{...best,foot,late,after};
}

// each map draws this card its own way: crest and scrolls, bare lettering, or a roadside sign
const CREST={pictorial:'<svg class="lv-crest" viewBox="0 0 150 52" aria-hidden="true"><g stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"><path fill="#a8371f" d="M56 22L8 12L20 26L4 38L56 42ZM94 22L142 12L130 26L146 38L94 42Z"/><path fill="var(--cream)" d="M58 18L30 14L36 26L28 36L58 36ZM92 18L120 14L114 26L122 36L92 36Z"/><path fill="var(--cream)" d="M55 2H95V27Q95 43 75 50Q55 43 55 27Z"/><path fill="#a8371f" stroke="none" d="M56 19H94V25H56ZM56.500 31H93.500Q92 35 89 38H61Q58 35 56.500 31Z"/><path fill="#a8371f" stroke="none" d="M63 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200ZM75 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200ZM87 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200Z"/></g></svg>',
  survey:'<div class="lv-crest">Table of Departures</div>',
  fifties:'<svg class="lv-crest" viewBox="0 0 60 60" aria-hidden="true"><path fill="#f4bf3a" stroke="#262d35" stroke-width="1.300" stroke-linejoin="round" d="M30 1L32.7 23.6L42.7 17.3L36.4 27.3L59 30L36.4 32.7L42.7 42.7L32.7 36.4L30 59L27.3 36.4L17.3 42.7L23.6 32.7L1 30L23.6 27.3L17.3 17.3L27.3 23.6Z"/><circle cx="30" cy="30" r="4" fill="#fff6df" stroke="#262d35" stroke-width="1.100"/></svg>'}[LOOK]||'';
$('leave').innerHTML=CREST+`<div class="lv-top"><span class="lv-name">When to Leave</span><span class="lv-acts"><button class="lv-min" hidden></button><button class="lv-edit"></button></span></div><div class="lv-out" aria-live="off"></div><div class="lv-form" hidden></div>`;
const lvq=s=>$('leave').querySelector(s);
let managing=false;
lvq('.lv-min').onclick=()=>setMini(!trip.mini);
lvq('.lv-edit').onclick=()=>{if(tripForm){tripForm=null;tripPick=null}else managing=!managing;renderForm();renderLeave()};

const hhmm=t=>new Date('2000-01-01T'+t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
// whether a time is WMATA's live one or only the timetable's
const ttTag=live=>live?'<i class="live">Live</i>':'<i class="sched">Scheduled</i>';
const delayed=legs=>[...new Set(legs.map(l=>l.line))].filter(c=>incidents.some(i=>/delay/i.test(i.IncidentType+' '+i.Description)&&String(i.LinesAffected).split(/[;\s,]+/).includes(c)));
// everything shrunk to two lines a place: when to leave, when you get there, and the next chance
function mini(pl,i){
  const r=plan(origin0(),pl),now=ttNow(),go=r.leave===null?null:r.leave-now,lead=r.legs?.[0];
  const big=r.late?'Leave Now':go===null?`${r.foot} min Walk`:go<=0?'Leave Now':go<60?`Leave in ${go} min`:`Leave at ${clock(r.leave)}`;
  const arrive=r.wait?'Getting train times…':`Arrive ${clock(r.arrive+(r.walkOnly?r.late:0))}${r.late?' (late)':''}`;
  const next=r.after?`Next ${r.after.leave-now<60?`in ${r.after.leave-now} min`:clock(r.after.leave)}`:r.walkOnly&&!r.wait?'On foot':'';
  return`<button class="pl mini" data-open="${i}"><span class="m1"><b>${esc(pl.name)}</b><em class="lv-go${go!==null&&go<=1?' now':go!==null&&go<=4?' soon':''}">${big}</em></span><span class="m2"><span>${arrive}</span>${next?`<span>${next}</span>`:''}${lead?ttTag(lead.live):''}${delayed(r.legs||[]).length?'<i class="warn">⚠</i>':''}</span></button>`;
}
// the change of size is eased
function setMini(on){
  const box=lvq('.lv-out'),was=box.offsetHeight;trip.mini=on;if(on){drawnTrip=false;managing=false}keepTrip();renderLeave();
  box.animate([{height:was+'px',opacity:.35,overflow:'hidden'},{height:box.offsetHeight+'px',opacity:1,overflow:'hidden'}],{duration:320,easing:'cubic-bezier(.4,0,.2,1)'});
}
function card(pl,i){ // i is its place in the list, or 'q' for one that is only being looked up
  const r=plan(origin0(),pl),open=openTrip===i,now=ttNow(),go=r.leave===null?null:r.leave-now;
  const big=r.late?`Leave Now, ${r.late} min Late`:go===null?`${r.foot} min Walk`:go<=0?'Leave Now':go<60?`Leave in ${go} min`:`Leave at ${clock(r.leave)}`;
  const state=go!==null&&go<=1?' now':go!==null&&go<=4?' soon':'';
  const lead=r.legs?.[0],sub=r.wait?'':lead?`${clock(lead.dep)} ${LINES[lead.line].name.split(' ')[0]} Line, ${esc(niceName(r.st.name))} ${ttTag(lead.live)}${delayed(r.legs).length?' <i class="warn">⚠ Delays</i>':''}`:r.leave===null?'':'Walk the whole way';
  const head=`<button class="pl-head" data-open="${i}" aria-expanded="${open}"><b>${esc(pl.name)}</b>${open?(pl.by?`<span>By ${hhmm(pl.by)}</span>`:''):`<em class="lv-go${state}">${big}</em>${sub?`<small>${sub}</small>`:''}`}</button>`;
  if(!open)return`<div class="pl shut">${head}</div>`;
  const step=t=>`<span class="step">${t}</span>`; // one step of the trip to a line
  let how;
  if(r.wait)how=step(ttState==='down'?"Train times aren't loading. Trying again.":'Getting train times…')+step(`Walking takes ${r.foot} min`);
  else if(r.walkOnly){const t=r.train,l=t?.legs[0];how=step(`${r.noTrain?'No train is running for this. ':''}Walk the whole way, ${r.foot} min`)+step(`Arrive ${clock(r.arrive+r.late)}`)+(t?step(`By train: leave ${clock(t.leave)} for the ${clock(l.dep)} ${LINES[l.line].name.split(' ')[0]} Line at ${esc(niceName(t.st.name))}, arrive ${clock(t.arrive)}`):'')}
  else{
    how=step(`${go>0?`Leave ${clock(r.leave)}, walk`:'Walk'} ${r.walk} min to ${esc(niceName(r.st.name))}, ${r.down} down to the train`);
    r.legs.forEach((l,n)=>{
      if(n)how+=step(`Change at ${esc(niceName(l.from.name))}, wait ${l.dep-r.legs[n-1].arr} min`);
      how+=step(`${dirBadge(l.line,headingTo(l.line,l.from,l.dest)??0)} ${clock(l.dep)} to ${esc(niceName(l.dest.name))}, ${l.arr-l.dep} min ${ttTag(l.live)}`);
    });
    how+=step(`Off at ${esc(niceName(r.end.name))}, walk ${r.up+r.walkOn} min`)+`<span class="step pl-arrive">Arrive ${clock(r.arrive)} <small>${r.total} min</small></span>`;
  }
  const notes=[];
  for(const code of delayed(r.legs||r.train?.legs||[]))notes.push(`<b class="warn">⚠ ${LINES[code].name} has a service alert, so times may slip.</b>`);
    if(!r.walkOnly&&!r.wait&&r.foot<=r.total+10)notes.push(`Walking all the way takes ${r.foot} min.`);
  if(r.guess1)notes.push('Walk estimated from distance.');
  const tools=i==='q'?`<div class="pl-tools"><button data-keep>Save</button><button data-clear>Clear</button></div>`:managing?`<div class="pl-tools"><button data-edit="${i}">Edit</button><button data-del="${i}">Remove</button></div>`:'';
  const next=r.after?`<div class="pl-next">Next chance: ${r.after.leave-now<60?`leave in ${r.after.leave-now} min`:`leave at ${clock(r.after.leave)}`}</div>`:'';
  return`<div class="pl">${head}<div class="lv-go${state}">${big}</div><p>${how}</p>${next}${notes.length?`<p class="pl-note">${notes.join(' ')}</p>`:''}${tools}</div>`;
}
// ── The walks of the open trip, drawn on the map ──
map.createPane('walk').style.zIndex=600;
const walkInk=L.svg({pane:'walk',padding:1}),walkLayer=L.layerGroup().addTo(map);
let drawnWas='';
const openPlace=()=>openTrip==='q'?quick:trip.places[openTrip];
function drawTrip(){
  const from=origin0(),pl=openPlace(),r=drawnTrip&&trip.on&&from&&pl?plan(from,pl):null;
  const legs=r?(r.st?[r.pathA,r.pathB]:[r.pathA]):[],key=r?JSON.stringify([from,pl.ll,legs]):'';
  if(key===drawnWas)return;drawnWas=key;walkLayer.clearLayers();if(!r)return;
  const line=(p,cls,w)=>L.polyline(p,{renderer:walkInk,className:cls,weight:w,interactive:false,pane:'walk'}).addTo(walkLayer);
  for(const p of legs){line(p,'walk-edge',7);line(p,'walk-line',3.5)}
  const pin=(ll,cls,html,size,anchor)=>L.marker(ll,{icon:L.divIcon({className:cls,html,iconSize:size,iconAnchor:anchor}),interactive:false,keyboard:false,zIndexOffset:900}).addTo(walkLayer);
  if(r.st)for(const[d,st]of[[r.doorA,r.st],[r.doorB,r.end]])L.marker(d,{icon:L.divIcon({className:'walk-door',html:`<b>${esc(niceName(st.name))} Entrance</b>`,iconSize:[0,0]}),interactive:false,keyboard:false,zIndexOffset:850}).addTo(walkLayer);
  pin(from,'walk-start','<i></i>',[14,14],[7,7]);
  pin(pl.ll,'walk-end','<svg viewBox="0 0 24 32" width="24" height="32"><path d="M12 31C5 21 2 17 2 11.500a10 10 0 0 1 20 0C22 17 19 21 12 31Z"/><circle cx="12" cy="11.500" r="3.800"/></svg>',[24,32],[12,31]);
}
function fitTrip(){ // bring the whole trip into view, clear of the card
  const from=origin0(),pl=openPlace();if(!from||!pl||locked)return;
  const b=L.latLngBounds([from,pl.ll]),r=plan(from,pl);if(r.st){b.extend(r.st.pos);b.extend(r.end.pos)}
  const wide=innerWidth>600,h=$('leave').offsetHeight;
  map.fitBounds(b,{paddingTopLeft:[40,wide?110:Math.min(h+90,innerHeight*.55)],paddingBottomRight:[wide?$('leave').offsetWidth+60:40,60],maxZoom:16});
}
function showWalks(i){openTrip=i;drawnTrip=true;renderLeave();setTimeout(fitTrip,250)}
const startName=()=>trip.useGps&&here?'Where You Are':trip.from?.label||'';
function renderLeave(){
  if(!trip.on)return;
  const out=lvq('.lv-out'),edit=lvq('.lv-edit'),none=!tripForm&&!trip.places.length&&!quick;
  edit.textContent=tripForm?'Cancel':managing?'Done':'Edit';edit.hidden=!tripForm&&!trip.places.length;
  lvq('.lv-name').textContent=tripPick?'Tap the Map':!tripForm?'When to Leave':tripForm.start?'Start From':tripForm.quick?'Where To?':'Your Place';
  $('leave').classList.toggle('empty',none);
  const small=!!trip.mini&&!tripForm&&!none,min=lvq('.lv-min');min.hidden=!!tripForm||none;min.textContent=small?'Show All':'Minimize';min.setAttribute('aria-expanded',!small);
  $('leave').classList.toggle('minied',small);if(small)edit.hidden=true;
  if(tripForm){out.innerHTML='';drawTrip();return}
  if(openTrip===null||!openPlace())openTrip=quick?'q':0;
  if(none){out.innerHTML='<p>Look up anywhere, or save work and a few other places. This shows when to walk out the door.</p><div class="pl-tools"><button class="lv-add" data-quick>Where To?</button><button class="lv-add">Save a Place</button></div>';out.dataset.was='';drawTrip();return}
  const from=origin0();let html;
  if(!from)html=`<p>${gpsState==='denied'?'Location is turned off for this site.':'Finding where you are…'} You can also type where you start.</p><div class="pl-tools"><button data-start>Set Starting Point</button></div>`;
  else if(small)html=(quick?mini(quick,'q'):'')+trip.places.map(mini).join('');
  else html=(quick?card(quick,'q'):'')+trip.places.map(card).join('')+
    `<div class="pl-foot"><button class="lv-from" data-start>From <u>${esc(startName())}</u></button>${managing?`<div class="pl-tools"><button data-nudge="-1">Walk −1</button><b>${trip.nudge>=0?'+':''}${trip.nudge} min</b><button data-nudge="1">Walk +1</button></div>`:''}<div class="pl-tools"><button data-quick>Where To?</button>${trip.places.length<4?'<button class="lv-add">Save a Place</button>':''}</div></div>`;
  if(out.dataset.was!==html||!out.innerHTML){out.innerHTML=html;out.dataset.was=html} // leave buttons alone while nothing changes
  drawTrip();
}
lvq('.lv-out').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('open'in d){const i=d.open==='q'?'q':+d.open;if(trip.mini){openTrip=null;setMini(false);showWalks(i);return}if(openTrip===i&&drawnTrip){drawnTrip=false;renderLeave()}else showWalks(i);return}
  if('nudge'in d){trip.nudge=Math.max(-10,Math.min(15,trip.nudge+ +d.nudge));keepTrip()}
  else if('del'in d){trip.places.splice(+d.del,1);if(!trip.places.length)managing=false;openTrip=null;drawnTrip=false;keepTrip()}
  else if('clear'in d){quick=null;openTrip=null;drawnTrip=false}
  else{tripForm='start'in d?{start:true}:'quick'in d?{quick:true}:'keep'in d?{name:'',ll:quick.ll,label:quick.label,fromQuick:true}:'edit'in d?{i:+d.edit,...trip.places[+d.edit]}:{name:trip.places.length?'':'Work'};renderForm()}
  renderLeave();
};
// ── Saying where: a name, a station, an address, or a tap on the map ──
function setStart(ll,label){trip.from={ll,label};trip.useGps=false;keepTrip()}
function lookUp(ll,label){trip.mini=false;keepTrip();quick={name:label,ll,label};findMe();tripForm=tripPick=null;renderForm();showWalks('q')}
function renderForm(){
  const el=lvq('.lv-form'),f=tripForm;el.hidden=!f;if(!f){el.innerHTML='';return}
  const save=!f.start&&!f.quick;
  el.innerHTML=(save?`<input class="sinput f-name" placeholder="Name, Like Work" value="${esc(f.name||'')}" aria-label="Name"><div class="f-where">${f.ll?`Set: ${esc(f.label||'A Spot on the Map')}`:'Where is it?'}</div>`:'')+
    `<form class="f-addr"><input class="sinput" type="search" placeholder="Place or Address" aria-label="Place or Address" autocomplete="off" enterkeyhint="search"><button>Find</button></form><div class="f-hits"></div>
    <div class="pl-tools"><button class="f-map">${tripPick?'Now Tap the Map…':'Tap It on the Map'}</button>${f.start&&navigator.geolocation?'<button class="f-gps">Use My Location</button>':''}</div>`+
    (save?`<label class="f-by">Be There By <input type="time" value="${f.by||''}"> <small>Optional</small></label><button class="lv-add f-save"${f.ll?'':' disabled'}>Save</button>`:'')+`<p class="pl-note">${save?'Saved only in this browser. ':''}Find looks up a street address with OpenStreetMap.</p>`;
  const keepDraft=()=>{const n=el.querySelector('.f-name'),t=el.querySelector('.f-by input');if(n)f.name=n.value;if(t)f.by=t.value};
  const set=(ll,label)=>{
    if(f.quick)return lookUp(ll,label);
    if(f.start){setStart(ll,label);tripForm=tripPick=null;renderForm();if(openPlace())showWalks(openTrip);else renderLeave();return}
    keepDraft();Object.assign(f,{ll,label});renderForm();renderLeave();
  };
  const form=el.querySelector('.f-addr'),box=form.querySelector('input'),hits=el.querySelector('.f-hits');
  let asked=0,wait;
  const show=(list,empty)=>{
    hits.replaceChildren(...list.map(h=>{const b=document.createElement('button');b.type='button';b.className='sopt';b.innerHTML=`${h.lines?h.lines.map(badge).join(''):''}<span>${esc(h.name)}${h.addr?`<small>${esc(h.addr)}</small>`:''}</span>`;b.onclick=()=>set(h.ll,h.name);return b}));
    if(!list.length&&empty)hits.textContent=empty;
  };
  // names appear as you type, matched here in the browser
  async function byName(q){
    const low=q.toLowerCase(),st=stations.filter(s=>s.name.toLowerCase().includes(low)).slice(0,2).map(s=>({name:s.name,ll:s.pos,lines:s.lines}));
    return[...st,...await findPlaces(q,4-st.length,here||[map.getCenter().lat,map.getCenter().lng])];
  }
  box.oninput=()=>{clearTimeout(wait);const n=++asked,q=box.value.trim();if(q.length<2){hits.textContent='';return}
    wait=setTimeout(async()=>{try{const l=await byName(q);if(n===asked)show(l,'No name like that. Press Find to look it up as an address.')}catch{if(n===asked)hits.textContent="Name search isn't answering. Press Find, or tap the map."}},180)};
  // Find also asks OpenStreetMap, for street addresses
  form.onsubmit=async e=>{
    e.preventDefault();const q=box.value.trim(),n=++asked;clearTimeout(wait);if(!q)return;box.blur();hits.textContent='Looking…';
    let names=[],addr=[],down=false;
    try{names=await byName(q)}catch{}
    try{
      const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=4&countrycodes=us&viewbox=-77.6,39.2,-76.8,38.7&bounded=1&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(8000)});
      addr=(await r.json()).map(h=>{const p=h.display_name.split(', ');return{name:p.slice(0,/^\d+$/.test(p[0])?2:1).join(' '),addr:p.slice(/^\d+$/.test(p[0])?2:1).slice(0,2).join(', '),ll:[+h.lat,+h.lon]}});
    }catch{down=true}
    if(n!==asked)return;
    const list=/\d/.test(q)?[...addr.slice(0,3),...names.slice(0,2)]:[...names.slice(0,3),...addr.filter(a=>!names.some(m=>metres(m.ll,a.ll)<150)).slice(0,2)];
    show(list,down?"Address search isn't answering. Try a name, or tap the map.":'Nothing near Washington by that. Try a street number and name.');
  };
  el.querySelector('.f-map').onclick=()=>{keepDraft();tripPick=ll=>{tripPick=null;$('leave').classList.remove('picking');set(ll,'A Spot on the Map')};renderForm();renderLeave();if(innerWidth<=600)$('leave').classList.add('picking')};
  const gps=el.querySelector('.f-gps');if(gps)gps.onclick=()=>{trip.useGps=true;keepTrip();tripForm=tripPick=null;renderForm();findMe();renderLeave()};
  const ok=el.querySelector('.f-save');if(ok)ok.onclick=()=>{
    keepDraft();if(!f.ll)return;
    const p={name:(f.name||'').trim()||'Place',ll:f.ll,label:f.label,by:f.by||''};f.i===undefined?trip.places.push(p):trip.places[f.i]=p;
    if(f.fromQuick)quick=null;openTrip=f.i??trip.places.length-1;
    tripForm=tripPick=null;keepTrip();renderForm();findMe();renderLeave();
  };
}
const tapped=p=>[+p.lat.toFixed(5),+p.lng.toFixed(5)];
map.on('click',e=>{if(tripPick)tripPick(tapped(e.latlng))});
// press and hold (or right-click) anywhere on the map to start there or go there
let asked=0;
function askSpot(latlng){
  if(tripPick||Date.now()-asked<900)return;asked=Date.now(); // a phone's own long press and ours can both arrive
  const ll=tapped(latlng),el=document.createElement('div');el.className='spot-pop';
  el.innerHTML='<button data-go>Go Here</button><button data-from>Start Here</button>';
  const pop=L.popup({autoPan:false,closeButton:false,closeOnClick:false,className:'spot'}).setLatLng(latlng).setContent(el).openOn(map);
  const shut=()=>{if(Date.now()-asked<700)return;map.off('click movestart',shut);map.closePopup(pop)};map.on('click movestart',shut); // not by the tap that ends the hold
  el.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;map.closePopup(pop);if(!trip.on)showTrip(true);
    if('go'in b.dataset)lookUp(ll,'A Spot on the Map');
    else{setStart(ll,'A Spot on the Map');tripForm=tripPick=null;renderForm();if(openPlace())showWalks(openTrip);else{tripForm={quick:true};renderForm();renderLeave()}}};
}
map.on('contextmenu',e=>askSpot(e.latlng));
{ // not every phone browser reports a long press, so time it here as well
  const box=map.getContainer();let t,x,y;const drop=()=>clearTimeout(t);
  box.addEventListener('touchstart',e=>{drop();if(e.touches.length!==1||e.target.closest('.leaflet-control,.leaflet-popup,.leaflet-marker-icon'))return;const p=e.touches[0];x=p.clientX;y=p.clientY;
    t=setTimeout(()=>askSpot(map.mouseEventToLatLng({clientX:x,clientY:y})),600)},{passive:true});
  box.addEventListener('touchmove',e=>{const p=e.touches[0];if(e.touches.length!==1||Math.hypot(p.clientX-x,p.clientY-y)>10)drop()},{passive:true});
  for(const n of['touchend','touchcancel'])box.addEventListener(n,drop,{passive:true});
}
setInterval(renderLeave,20000);
setTimeout(()=>showTrip(trip.on)); // once the whole page has run: the card draws with parts that come later in it
if(last?.panel)setTimeout(()=>openPanel(true));
