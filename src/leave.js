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
const tripSw=switchRow('When to Leave','Your Places, Top Right',trip.on,()=>showTrip(!trip.on));
function showTrip(on){trip.on=on;keepTrip();$('leave').hidden=!on;for(const b of[tripSw,$('leaveBtn')])b.setAttribute('aria-pressed',on);$('leaveBtn').classList.toggle('active',on);if(on){findMe();renderLeave()}}
$('leaveBtn').onclick=()=>showTrip(!trip.on);

// Walking is estimated from the straight line: streets add about 30%, at 3 miles an hour.
const WALK=80; // metres a minute
const walkMin=(a,b)=>Math.ceil(metres(a,b)*1.3/WALK);
const origin0=()=>trip.useGps&&here?here:trip.from?.ll||null;
function findMe(){
  if(!trip.on||!trip.useGps||!trip.places.length||gpsState||!navigator.geolocation)return;
  gpsState='asking';
  navigator.geolocation.watchPosition(p=>{gpsState='on';const ll=[p.coords.latitude,p.coords.longitude];if(!here||metres(here,ll)>25){here=ll;renderLeave()}},
    e=>{if(e.code===1){gpsState='denied';renderLeave()}},{enableHighAccuracy:true,maximumAge:30000,timeout:20000});
}

// ── Getting there by Metro ──
const HOP=(a,b)=>(b-a)/21.5/60+1.1,CHANGE=7; // minutes: a ride between stops (fitted to WMATA's timetable), and changing trains with the wait
const LEGS=new Map(); // station -> the stations next to it, by line and direction
for(const p of PATHS)p.stops.forEach((s,i)=>{for(const j of[i-1,i+1]){const n=p.stops[j];if(!n)continue;const list=LEGS.get(s.st)||LEGS.set(s.st,[]).get(s.st);
  list.push({to:n.st,line:p.line,dir:j>i?1:0,min:HOP(Math.min(s.d,n.d),Math.max(s.d,n.d))})}});
const rides=new Map();
function ride(a){ // from station a: the quickest way to every other, keyed by the first train's line and direction
  if(rides.has(a))return rides.get(a);
  const out=new Map();
  for(const first of LEGS.get(a)){
    const key=first.line+first.dir,best=new Map(),todo=[{st:first.to,line:first.line,t:first.min,changes:0,off:first.to}];
    while(todo.length){
      todo.sort((x,y)=>y.t-x.t);const c=todo.pop(),id=c.st.name+c.line;if(best.has(id))continue;best.set(id,c);
      for(const l of LEGS.get(c.st))if(l.to!==a)todo.push({st:l.to,line:l.line,t:c.t+l.min+(l.line===c.line?0:CHANGE),changes:c.changes+(l.line===c.line?0:1),off:!c.changes&&l.line===c.line?l.to:c.off}); // off: where to leave the first train
    }
    for(const c of best.values()){const m=out.get(c.st)||out.set(c.st,new Map()).get(c.st),o=m.get(key);if(!o||c.t<o.t)m.set(key,{line:first.line,dir:first.dir,t:c.t,changes:c.changes,off:c.off})}
  }
  rides.set(a,out);return out;
}
const closest=(ll,n)=>stations.filter(s=>s.lines.some(l=>visible[l])).map(s=>({s,walk:walkMin(ll,s.pos)})).sort((a,b)=>a.walk-b.walk).slice(0,n);

// Does a train bound for dest get as far as the stop where you leave it? Some turn back early.
const reaches=(line,dir,from,off,dest)=>{
  const end=stations.find(s=>s.name===dest);if(!end)return true;
  return PATHS.some(p=>{if(p.line!==line)return false;const a=stopOn(p,from),b=stopOn(p,off),c=stopOn(p,end);return a&&b&&c&&(c.d-b.d)*(dir?1:-1)>=0});
};

// Every way to get there: walk to a station, take a train, walk on. Times are minutes from now.
function ways(from,place){
  const out=[],ends=closest(place.ll,3);
  for(const a of closest(from,3)){
    const walk=Math.max(0,a.walk+trip.nudge),table=ride(a.s),trains0=mode&&mode!=='down'?arrivals(a.s):[];
    for(const b of ends){
      if(a.s===b.s)continue;const opts=table.get(b.s);if(!opts)continue;
      const fastest=Math.min(...[...opts.values()].map(o=>o.t));
      for(const o of opts.values()){
        if(o.t>fastest+8)continue;
        const base={st:a.s,end:b.s,walk,line:o.line,dir:o.dir,ride:o.t,off:b.walk,changes:o.changes};
        const seen=trains0.filter(r=>r.line===o.line&&r.dir===o.dir&&reaches(o.line,o.dir,a.s,o.off,r.dest));
        for(const r of seen)out.push({...base,train:r.min,leave:r.min-walk,arrive:r.min+o.t+b.walk,dest:r.dest});
        out.push({...base,train:null,leave:null,total:walk+5+o.t+b.walk}); // a typical five minute wait
      }
    }
  }
  return out;
}
const clock=m=>new Date(Date.now()+m*60000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
function minutesUntil(hhmm){ // minutes from now to the next time the clock in Washington reads hh:mm
  const p=new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/New_York'}).format(new Date()).split(':'),[h,m]=hhmm.split(':').map(Number);
  let d=h*60+m-(+p[0]*60+ +p[1]);if(d<-30)d+=1440;return d;
}
function plan(from,place){
  const foot=walkMin(from,place.ll),all=ways(from,place),typical=all.filter(w=>w.train===null).sort((a,b)=>a.total-b.total)[0];
  const due=place.by?minutesUntil(place.by):null;
  if(!typical||foot<=typical.total)return{foot,leave:due===null?null:due-foot,total:foot};
  const live=all.filter(w=>w.train!==null&&w.leave>=0);
  if(due!==null){ // the latest train that still gets there in time
    const ok=live.filter(w=>w.arrive<=due).sort((a,b)=>b.leave-a.leave)[0],paper=due-typical.total;
    if(ok&&ok.leave>=paper-6)return{...ok,total:ok.arrive-ok.leave,due};
    if(paper>0)return{...typical,leave:Math.floor(paper),total:typical.total,due,guess:true};
    const next=live.sort((a,b)=>a.arrive-b.arrive)[0];
    return next?{...next,total:next.arrive-next.leave,due,late:Math.ceil(next.arrive-due)}:{...typical,leave:0,due,late:Math.ceil(typical.total-due),guess:true};
  }
  let best=live.sort((a,b)=>a.arrive-b.arrive||b.leave-a.leave)[0];
  if(best&&best.arrive>typical.total+4)best=null; // a quicker way has its train still out of sight
  return best?{...best,total:best.arrive-best.leave,after:live.filter(w=>w.st===best.st&&w.line===best.line&&w.leave>best.leave).sort((a,b)=>a.leave-b.leave)[0]}:{...typical,total:typical.total,waiting:true};
}

// each map draws this card its own way: crest and scrolls, bare lettering, or a roadside sign
const CREST={pictorial:'<svg class="lv-crest" viewBox="0 0 150 52" aria-hidden="true"><g stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"><path fill="#a8371f" d="M56 22L8 12L20 26L4 38L56 42ZM94 22L142 12L130 26L146 38L94 42Z"/><path fill="var(--cream)" d="M58 18L30 14L36 26L28 36L58 36ZM92 18L120 14L114 26L122 36L92 36Z"/><path fill="var(--cream)" d="M55 2H95V27Q95 43 75 50Q55 43 55 27Z"/><path fill="#a8371f" stroke="none" d="M56 19H94V25H56ZM56.500 31H93.500Q92 35 89 38H61Q58 35 56.500 31Z"/><path fill="#a8371f" stroke="none" d="M63 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200ZM75 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200ZM87 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200Z"/></g></svg>',
  survey:'<div class="lv-crest">Table of Departures</div>',
  fifties:'<svg class="lv-crest" viewBox="0 0 60 60" aria-hidden="true"><path fill="#f4bf3a" stroke="#262d35" stroke-width="1.300" stroke-linejoin="round" d="M30 1L32.7 23.6L42.7 17.3L36.4 27.3L59 30L36.4 32.7L42.7 42.7L32.7 36.4L30 59L27.3 36.4L17.3 42.7L23.6 32.7L1 30L23.6 27.3L17.3 17.3L27.3 23.6Z"/><circle cx="30" cy="30" r="4" fill="#fff6df" stroke="#262d35" stroke-width="1.100"/></svg>'}[LOOK]||'';
$('leave').innerHTML=CREST+`<div class="lv-top"><span class="lv-name">When to Leave</span><button class="lv-edit"></button></div><div class="lv-out" aria-live="off"></div><div class="lv-form" hidden></div>`;
const lvq=s=>$('leave').querySelector(s);
let managing=false;
lvq('.lv-edit').onclick=()=>{if(tripForm){tripForm=null;tripPick=null}else managing=!managing;renderForm();renderLeave()};

function card(pl,i){
  const from=origin0(),r=plan(from,pl),head=`<div class="pl-head"><b>${esc(pl.name)}</b>${pl.by?`<span>By ${new Date('2000-01-01T'+pl.by).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</span>`:''}</div>`;
  const go=r.leave===null?null:Math.floor(r.leave);
  const big=r.late?`Leave Now, ${r.late} min Late`:go===null?(r.foot===r.total&&!r.st?`${r.foot} min Walk`:`About ${Math.round(r.total)} min`):go<=0?'Leave Now':go<90?`Leave in ${go} min`:`Leave at ${clock(go)}`;
  let how;
  const step=t=>`<span class="step">${t}</span>`; // one step of the trip to a line
  if(!r.st)how=step(`Walk the whole way, ${r.foot} min`)+step(`Arrive ${clock((go&&go>0?go:0)+r.foot)}`);
  else how=step(`Walk ${r.walk} min to ${esc(niceName(r.st.name))}`)+
    step(`${dirBadge(r.line,r.dir)} ${r.train===null?'Train':`${clock(r.train).replace(/ ?[AP]M/,'')} train`}${r.changes?`, ${r.changes} change${r.changes>1?'s':''}`:''}`)+
    step(`Off at ${esc(niceName(r.end.name))}, walk ${r.off} min`)+
    step(`${Math.round(r.total)} min in all${go===null?'':`, arrive ${clock((go>0?go:0)+r.total)}`}`);
  const note=r.waiting?'Its train is not in sight yet, so this is the usual time.':r.guess?'That train is too far off to see, so this uses the usual wait.':r.after?`Next chance: leave in ${Math.floor(r.after.leave)} min.`:'';
  return`<div class="pl">${head}<div class="lv-go${go!==null&&go<=1?' now':go!==null&&go<=4?' soon':''}">${big}</div><p>${how}</p>${note?`<p class="pl-note">${note}</p>`:''}${managing?`<div class="pl-tools"><button data-edit="${i}">Edit</button><button data-del="${i}">Remove</button></div>`:''}</div>`;
}
function renderLeave(){
  if(!trip.on)return;
  const out=lvq('.lv-out'),edit=lvq('.lv-edit');
  edit.textContent=tripForm?'Cancel':managing?'Done':'Edit';edit.hidden=!tripForm&&!trip.places.length;
  $('leave').classList.toggle('empty',!tripForm&&!trip.places.length);
  if(tripForm){out.innerHTML='';return}
  if(!trip.places.length){out.innerHTML='<p>Save work and a few other places. This shows when to walk out the door for each.</p><button class="lv-add">Add a Place</button>';return}
  const from=origin0();let top='';
  if(!from)top=`<p>${gpsState==='denied'?'Location is turned off for this site.':'Finding where you are…'} You can also set your starting point.</p><button class="lv-add" data-start>Set Starting Point</button>`;
  else top=trip.places.map(card).join('');
  const src=trip.useGps&&here?'From where you are now':trip.from?`From ${esc(trip.from.label)}`:'';
  const html=top+(from?`<div class="pl-foot">${src?`<span>${src}. Walk times are estimates.</span>`:''}${managing?`<div class="pl-tools"><button data-nudge="-1">Walk −1</button><b>${trip.nudge>=0?'+':''}${trip.nudge} min</b><button data-nudge="1">Walk +1</button></div><div class="pl-tools"><button data-start>Change Start</button>${trip.useGps?'':'<button data-gps>Use My Location</button>'}</div>`:''}${trip.places.length<4?'<button class="lv-add">Add a Place</button>':''}</div>`:'');
  if(out.dataset.was!==html||!out.innerHTML){out.innerHTML=html;out.dataset.was=html} // leave buttons alone while nothing changes
}
lvq('.lv-out').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('nudge'in d){trip.nudge=Math.max(-10,Math.min(15,trip.nudge+ +d.nudge));keepTrip()}
  else if('del'in d){trip.places.splice(+d.del,1);if(!trip.places.length)managing=false;keepTrip()}
  else if('gps'in d){trip.useGps=true;keepTrip();findMe()}
  else{tripForm='start'in d?{start:true,label:trip.from?.label||'',ll:trip.from?.ll}:'edit'in d?{i:+d.edit,...trip.places[+d.edit]}:{name:trip.places.length?'':'Work'};renderForm()}
  renderLeave();
};
// ── Adding a place: a station, an address, or a tap on the map ──
function renderForm(){
  const el=lvq('.lv-form'),f=tripForm;el.hidden=!f;if(!f){el.innerHTML='';return}
  el.innerHTML=(f.start?'<p>Where do you start from?</p>':`<input class="sinput f-name" placeholder="Name, Like Work" value="${esc(f.name||'')}" aria-label="Name">`)+
    `<div class="f-where">${f.ll?`Set: ${esc(f.label||'A Spot on the Map')}`:'Where is it?'}</div><form class="f-addr"><input class="sinput" placeholder="Street Address" aria-label="Street Address"><button>Find</button></form><div class="f-hits"></div>
    <div class="pl-tools"><button class="f-map">${tripPick?'Now Tap the Map…':'Tap It on the Map'}</button></div>`+
    (f.start?'':`<label class="f-by">Be There By <input type="time" value="${f.by||''}"> <small>Optional</small></label>`)+`<button class="lv-add f-save"${f.ll?'':' disabled'}>Save</button><p class="pl-note">Kept only in this browser. Find sends the address to OpenStreetMap.</p>`;
  const search=stationSearch('Or a Metro Station',s=>set(s.pos,s.name));el.querySelector('.f-hits').after(search);
  const set=(ll,label)=>{keepDraft();Object.assign(f,{ll,label});renderForm()},keepDraft=()=>{const n=el.querySelector('.f-name'),t=el.querySelector('.f-by input');if(n)f.name=n.value;if(t)f.by=t.value};
  el.querySelector('.f-addr').onsubmit=async e=>{
    e.preventDefault();const q=e.target.querySelector('input').value.trim(),hits=el.querySelector('.f-hits');if(!q)return;hits.textContent='Looking…';
    try{
      const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=4&countrycodes=us&viewbox=-77.6,39.2,-76.8,38.7&bounded=1&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(8000)}),j=await r.json();
      if(!j.length){hits.textContent='No match near Washington. Try a street number and name.';return}
      hits.replaceChildren(...j.map(h=>{const b=document.createElement('button');b.type='button';b.className='sopt';b.textContent=h.display_name.split(',').slice(0,3).join(',');b.onclick=()=>set([+h.lat,+h.lon],b.textContent);return b}));
    }catch{hits.textContent="Address search isn't answering. Pick a station or tap the map."}
  };
  el.querySelector('.f-map').onclick=()=>{keepDraft();tripPick=ll=>{tripPick=null;set(ll,'A Spot on the Map')};renderForm();if(innerWidth<=600){$('leave').classList.add('picking')}};
  el.querySelector('.f-save').onclick=()=>{
    keepDraft();if(!f.ll)return;
    if(f.start){trip.from={ll:f.ll,label:f.label};trip.useGps=false}
    else{const p={name:(f.name||'').trim()||'Place',ll:f.ll,label:f.label,by:f.by||''};f.i===undefined?trip.places.push(p):trip.places[f.i]=p}
    tripForm=tripPick=null;keepTrip();renderForm();findMe();renderLeave();
  };
}
map.on('click',e=>{if(tripPick){$('leave').classList.remove('picking');tripPick([+e.latlng.lat.toFixed(5),+e.latlng.lng.toFixed(5)])}});
setInterval(renderLeave,20000);
showTrip(trip.on);
if(last?.panel)setTimeout(()=>openPanel(true));

