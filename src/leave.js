// ── Choosing a map ────────────────────────────────────────────────
$('mapPicks').innerHTML=LOOKS.map(([k,n,d])=>`<button class="pick p-${k}" data-k="${k}" aria-pressed="${k===LOOK}"><i></i><b>${n}</b><small>${d}</small></button>`).join('');
function reopen(){try{sessionStorage.setItem('metroLive.view',JSON.stringify({c:map.getCenter(),z:map.getZoom(),panel:panelView(),once:true}))}catch{}}
$('mapPicks').onclick=e=>{const k=e.target.closest('.pick')?.dataset.k;if(!k||k===LOOK)return;store.set('look',k);reopen();const q=new URLSearchParams(location.search);q.set('map',k);location.search=q};
function switchRow(where,name,note,on,click){const b=document.createElement('button');b.className='line-row plain';b.setAttribute('aria-pressed',on);b.innerHTML=`<span class="line-lbl">${name}<small>${note}</small></span><span class="tog"></span>`;b.onclick=()=>click(b);$(where).append(b);return b}
switchRow('styleRows',LOOK==='modern'?'Dark Mode':'Night Version','Black Background, for OLED Screens',NIGHT,()=>{store.set('night',!NIGHT);reopen();location.reload()});

// ── Views, and a lock that holds the map still ───────────────────
const lockBtn=L.DomUtil.create('button','lock-btn'),lockIcon=on=>`<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="1.500" ${on?'fill="currentColor"':''}/><path d="${on?'M6.500 9V6.500a3.500 3.500 0 0 1 7 0V9':'M6.500 9V5.500a3.500 3.500 0 0 1 6.800-1.200'}"/></svg>`;
const Lock=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(lockBtn);return lockBtn}});map.addControl(new Lock());
const lockSw=switchRow('menuRows','Lock This View','Holds the map still, even after a reload',!!locked,()=>setLock(!locked));
function setLock(on){
  locked=on?{c:map.getCenter(),z:map.getZoom()}:null;store.set('locked',locked);showLock();
}
function showLock(){
  const on=!!locked;for(const h of['dragging','touchZoom','doubleClickZoom','scrollWheelZoom','boxZoom','keyboard'])map[h]?.[on?'disable':'enable']();
  document.body.classList.toggle('locked',on);lockBtn.hidden=!on;lockBtn.innerHTML=lockIcon(on)+'<span class="lbl">Locked</span>';lockBtn.title=lockBtn.ariaLabel=on?'Unlock the View':'Lock This View';lockBtn.setAttribute('aria-pressed',on);lockSw.setAttribute('aria-pressed',on);
  document.querySelectorAll('#viewPicks button').forEach(b=>b.disabled=on);
}
lockBtn.onclick=()=>setLock(!locked);
// Full screen: the top bar tucks away so the map and its border fill the screen. The same button brings it back.
const barBtn=L.DomUtil.create('button','lock-btn bar-btn');
const Bar=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(barBtn);return barBtn}});map.addControl(new Bar());
function setBar(hide,keep){
  if(keep)store.set('nobar',hide);document.documentElement.classList.toggle('nobar',hide);if(hide&&panelIsOpen())openPanel('');
  barBtn.innerHTML=`<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${hide?'M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5':'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4'}"/></svg>`;
  barBtn.title=barBtn.ariaLabel=hide?'Show the Top Bar':'Full Screen';barBtn.setAttribute('aria-pressed',hide);
  map.invalidateSize();
}
barBtn.onclick=()=>setBar(!document.documentElement.classList.contains('nobar'),true);
setBar(!!store.get('nobar',false));
const VIEWS={Downtown:[[38.8800,-77.0530],[38.9060,-77.0030]],City:[[38.8450,-77.1000],[38.9500,-76.9500]],'All Lines':[[38.6650,-77.4950],[39.1250,-76.5650]]};
for(const k in VIEWS){const b=document.createElement('button');b.className='small-btn';b.textContent=k;b.onclick=()=>{
  const wide=innerWidth>760,o={paddingTopLeft:[wide?150:0,0],paddingBottomRight:[wide&&panelIsOpen()?$('panel').offsetWidth:0,0]},c=L.latLngBounds(VIEWS[k]);
  if(k==='Downtown'){const z=Math.max(14,map.getBoundsZoom(c,false,L.point(o.paddingTopLeft[0]+o.paddingBottomRight[0],0)));map.setView(map.unproject(map.project(c.getCenter(),z).add([(o.paddingBottomRight[0]-o.paddingTopLeft[0])/2,0]),z),z)}else map.fitBounds(c,o);
  if(onPhone())openPanel('')};$('viewPicks').append(b)}
showLock();

// ── When to leave: how long until you walk out the door, for each saved place ──
// Places and the last known spot stay in this browser (localStorage). Nothing about them is in the code.
const trip=Object.assign({on:true,places:[],from:null,useGps:true,nudge:0},store.get('trip',{}));
delete trip.name;delete trip.walk;delete trip.dirs;trip.places||=[];
const keepTrip=()=>store.set('trip',trip);
let here=null,gpsState='',tripForm=null,tripPick=null;
let quick=null,openTrip=null,drawnTrip=false; // a place looked up once; the card that is open; whether its walks are on the map
function showTrip(on){trip.on=on;keepTrip();$('leave').hidden=!on;$('leaveBtn').setAttribute('aria-pressed',on);$('leaveBtn').classList.toggle('active',on);if(on){findMe();renderLeave()}else drawTrip()}
$('leaveBtn').onclick=()=>{const under=onPhone()&&(panelIsOpen()||!finder.hidden);if(under){openPanel('');openFinder(false)}showTrip(under||!trip.on)}; // under a sheet, it brings the card back into view

const origin0=()=>trip.useGps&&here?here:trip.from?.ll||null;
function findMe(){
  if(!trip.on||!trip.useGps||!(trip.places.length||quick)||gpsState||!navigator.geolocation)return;
  gpsState='asking';
  navigator.geolocation.watchPosition(p=>{gpsState='on';const ll=[p.coords.latitude,p.coords.longitude];if(!here||metres(here,ll)>25){here=ll;renderLeave()}},
    e=>{if(e.code===1){gpsState='denied';renderLeave()}},{enableHighAccuracy:true,maximumAge:30000,timeout:20000});
}

//<decide>  (tools/leavecheck.js runs this part as it is, minute by minute, against the rules below)
// ── Getting there by Metro ──
// What the card must say, whatever the moment:
//  1. A train you can still walk to is the answer. The walk all the way is a side note, however quick, unless no
//     train is running, or the ride would save you hardly any walking (you are nearly there already).
//  2. Leave times come from the early side: trains can come before their time, so each line has minutes to spare on
//     the platform (EARLY), more where trains run less true. "Leave Now" may use them up, all but the last:
//     the train stays on the card until it is gone, and only then does the next one take its place.
//  3. The next chance is a train you would still catch after missing this one: it leaves at least GAP minutes
//     later and gets there later. With none left tonight the card says this is the last, and when they start again.
//  4. The steps add up to the minute, and the full and small views are worded from the same answer.
//  5. The answer changes only for a reason: its train has gone, was retimed, or another gets there clearly sooner.
//  6. A time nobody is tracking is marked Scheduled. With no timetable there is no guess, only "getting times".
const GAP=4,SOONER=3,SOON=90; // minutes
// Minutes to be on the platform before the time given for a train: how early 1 train in 20 really comes, by line,
// for a live time and for the timetable's (tools/leavecheck.js real).
// Set from real trains on the night of 2026-12-26 and the Sunday after, during track work: 323 of 333 trips caught.
// Blue 23 of 26 and Silver 34 of 38 fell short, some because a listed train never came, so the card says so. Weekday rush
// hours were never watched, and the card says that too.
// LATE: how many minutes past its time a ride ends, at worst, 19 times in 20. "Arrive by" is that late end.
const LATE={RD:6,GR:7,YL:5,SV:4,OR:3,BL:5};
const EARLY={RD:[4,5],GR:[4,4],YL:[3,6],SV:[4,5],OR:[4,5],BL:[5,8]},spareOf=(line,live)=>EARLY[line][live?0:1];
// Each station's street doors and the minutes from each to each platform come with the timetable.
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
let doorsFor=null;const doorsHad=new Map(); // kept until the timetable changes
const doorsOf=s=>{if(doorsFor!==TT){doorsFor=TT;doorsHad.clear()}let r=doorsHad.get(s);if(!r)doorsHad.set(s,r=doorsRead(s));return r};
const doorsRead=s=>{const list=s.codes.flatMap(c=>TT.doors[c]||[]);return list.length?list.map(([la,lo,name,mins])=>Object.assign([la,lo,median(Object.values(mins))],{mins,name})):[Object.assign([...s.pos,2],{mins:{},name:''})]};
// the nearest stations on foot: the five closest as the crow flies, then ranked by the real walk to a door.
// Lines hidden on the map still run, so they count here.
function closest(ll,n){
  const near=stations.map(s=>{const doors=doorsOf(s);return{s,doors,d:Math.min(...doors.map(d=>metres(ll,d)))}}).sort((a,b)=>a.d-b.d).slice(0,5);
  const w=walks(ll,near.map(x=>({id:x.s.name,doors:x.doors})));
  return near.map(x=>{const r=w[x.s.name],door=x.doors.reduce((a,b)=>metres(r.door,b)<metres(r.door,a)?b:a);return{...r,s:x.s,door}}).sort((a,b)=>a.min+a.door[2]-b.min-b.door[2]).filter((x,i,l)=>x.min<=l[0].min+25).slice(0,n); // no hike to a far one while another is close
}
const minsAt=(door,plat)=>door.mins[plat]??door[2];
// Every way to get there: walk to a station, take a train (changing if need be), walk on.
// Times are minutes since midnight. You set out between begin and until.
function ways(starts,ends,begin,until,each){
  const out=[],goals=ends.map(b=>b.s);
  for(const a of starts){
    const walk=Math.max(0,a.min+trip.nudge),seen={};
    for(const tr of ttTrains(a.s,begin+walk,until+walk+20)){
      const down=minsAt(a.door,tr.hop.trip.stops[tr.hop.i]),spare=spareOf(tr.hop.trip.line,tr.live),leave=tr.dep-spare-down-walk;if(leave<begin||leave>until)continue;
      const key=tr.hop.trip.line+tr.hop.trip.dest?.name;if((seen[key]=(seen[key]||0)+1)>each)continue;
      const got=ttReach(tr,goals);
      for(const b of ends){
        const x=b.s!==a.s&&got.get(b.s);if(!x)continue;
        const up=minsAt(b.door,x.plat),walkOn=Math.max(0,b.min),end=x.t+up+walkOn;
        out.push({st:a.s,end:b.s,walk,down,spare,up,walkOn,leave,arrive:end,total:end-leave,legs:x.legs,pathA:a.path,pathB:b.path,doorA:a.door,doorB:b.door,guess1:a.guess||b.guess});
      }
    }
  }
  return out;
}
const clock=m=>new Date(Date.now()+(m-ttNow())*60000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
function minutesUntil(hhmm){ // minutes from now to the next time the clock in Washington reads hh:mm
  const[h,m]=hhmm.split(':').map(Number);let d=h*60+m-ttNow();if(d<-30)d+=1440;return d;
}
const ttExact=()=>ttNow()+Date.now()%60000/60000; // with the seconds
const surely=w=>w.arrive+LATE[w.legs.at(-1).line]; // the late end of the arrival
const cost=w=>w.arrive+w.legs.length; // a change has to save more than a minute to be worth it
const soonest=(a,b)=>cost(a)-cost(b)||b.leave-a.leave;
// One answer for one place: {kind:'train', ...the way, next, last, late, foot} or {kind:'walk', why, train, next}
// or {kind:'wait'|'down', foot}. was: what was said last time, so the answer keeps to its train.
function decide(from,place,was){
  const now=ttNow(),due=place.by?now+minutesUntil(place.by):null;
  const on=walks(from,[{id:'@'+place.ll,doors:[place.ll]}])['@'+place.ll],foot=Math.max(0,on.min+trip.nudge);
  const base={foot,now,due,pathF:on.path};
  if(!TT){ttLoad();return{...base,kind:ttState==='down'?'down':'wait'}}
  if(!TT.days[ttDate(0)])ttLoad(); // a page left open for weeks outlives its timetable
  const starts=closest(from,3),ends=closest(place.ll,3);
  if([on,...starts,...ends].some(w=>w.pending))return{...base,kind:'wait'}; // walks being worked out: a guess now would only change in a moment
  const worth=w=>w.walk+w.walkOn<=foot-3; // a ride that saves no walking is no help
  const look=(a,b,each)=>ways(starts,ends,a,b,each).filter(worth);
  const soon=due===null||due<=now+50,open=soon?now-1:Math.max(now-1,due-110); // for a time to be there by, only the trains around it: nobody sets out the night before
  let all=soon?look(open,now+50,6):look(open,due,99);
  if(!all.some(w=>soon?w.leave>=now+GAP+1&&w.st===starts[0].s:w.leave>=now))all=all.concat(look(soon?now+50:open,open+540,2)); // late at night: on to the morning's first
  const first=Math.min(...all.filter(w=>w.leave>=now&&w.st===starts[0].s).map(w=>w.leave));
  if(soon&&first<1e9&&first>now+25)all=look(now-1,first+50,4); // nothing soon close by: weigh everything around that train, or a hike to a farther station would win
  let pick=null;
  const can=all.filter(w=>w.leave>=now),onTime=due===null?[]:can.filter(w=>surely(w)<=due);
  if(onTime.length)pick=onTime.sort((a,b)=>b.leave-a.leave||soonest(a,b))[0]; // the latest you can leave
  else pick=can.sort(soonest)[0]||null;
  // keep to the train already named, unless it has gone or another is clearly better
  if(was?.kind==='train'){
    all=all.concat(look(was.leave-3,was.leave+3,6).filter(w=>w.leave>now-w.spare)); // the last answer's train is always weighed again
    const old=was.legs[0],off=w=>Math.abs(w.legs[0].dep-old.dep);
    const same=all.filter(w=>w.st===was.st&&w.legs[0].line===old.line&&off(w)<=2).sort((a,b)=>off(a)-off(b)||soonest(a,b))[0];
    if(same&&(!pick||(onTime.length?surely(same)<=due&&pick.leave<same.leave+SOONER:cost(pick)>cost(same)-SOONER)))pick=same;
  }
  const byFoot=(why,x)=>({...base,kind:'walk',why,leave:due===null?null:due-foot,arrive:due===null?now+foot:Math.max(due,now+foot),late:due===null?0:Math.max(0,now+foot-due),guess1:on.guess,legs:[],...x});
  if(!pick){const any=due===null&&ways(starts,ends,now,now+90,1).length;return byFoot(any?'near':'none')}
  const idle=pick.leave-now>SOON&&(due===null||due-now<SOON); // nothing runs for a long while
  if(idle&&foot<=SOON)return byFoot('none',{next:pick});
  if(foot<=10&&foot<=pick.total&&due===null&&now+foot<=pick.arrive)return byFoot('near',{train:pick});
  const later=all.filter(w=>w.leave>=Math.max(pick.leave+GAP,now+GAP-1)&&w.arrive>pick.arrive).sort((a,b)=>cost(a)-cost(b)+((a.st!==pick.st)-(b.st!==pick.st))*SOONER||b.leave-a.leave);
  let next=later[0]||null;
  if(!next)next=look(Math.max(pick.leave+GAP,now+GAP-1),pick.leave+540,2).filter(w=>w.arrive>pick.arrive).sort(soonest)[0]||null;
  const last=!idle&&(!next||next.leave-pick.leave>120);
  return{...pick,...base,kind:'train',idle,next,last,by:surely(pick),late:due===null?0:Math.max(0,pick.arrive-due)};
}
// Both views and the map ask here, so they can't disagree. Worked out afresh at each drawing.
let planned=new Map();const said=new Map();
function plan(from,place){
  const key=JSON.stringify([from,place.ll,place.by||'',trip.nudge]);let r=planned.get(key);
  if(!r){r=decide(from,place,said.get(key));if(r.kind!=='wait'&&r.kind!=='down'){planned.set(key,r);said.set(key,r)}}
  return r;
}
// The answer in words, for both views: the big line, when you arrive, and what comes after.
function words(r){
  const exact=ttExact(),at=m=>(m>=1680?'Tomorrow ':'')+clock(m),mins=m=>Math.floor(m-exact); // whole minutes left, never rounded up
  const when=m=>mins(m)<60?`in ${Math.max(0,mins(m))} min`:m>=1680?at(m):`at ${clock(m)}`,lead=w=>`leave ${when(w.leave)}, arrive by ${clock(surely(w))}${r.due!==null&&w.arrive>r.due?', late':''}`;
  if(r.kind==='wait'||r.kind==='down')return{big:r.kind==='down'?'Train Times Not Loading':'Getting Train Times…',state:'',arrive:r.kind==='down'?'Trying again.':'',next:'',nextLong:'',side:r.kind==='down'?`Walking all the way takes ${r.foot} min.`:''};
  const late=r.late?` (${r.late} min late)`:'';
  if(r.kind==='walk'){
    if(r.foot>180)return{big:'No Train Found',state:'',arrive:'',next:'',nextLong:'',side:'Neither end is near a station with a train.'};
    const none=r.why==='none',t=r.next||r.train;
    return{big:`${r.foot} min Walk`,state:'',arrive:`Arrive ${clock(r.arrive)}${late}`,next:none?t?`Trains ${clock(t.leave)}`:'No Trains':'Quickest',
      nextLong:none?t?`No train now. Next: ${lead(t)}`:'No train is running for this.':'',side:!none&&t?`By train: ${lead(t)}.`:r.leave!==null?`Leave by ${at(r.leave)}.`:''};
  }
  const go=mins(r.leave),shaky=[...new Set(r.legs.map(l=>l.line))].filter(l=>l==='BL'||l==='SV').map(l=>LINES[l].name.split(' ')[0]);
  const day=new Date(ttDate(Math.floor(r.leave/1440)).replace(/(....)(..)(..)/,'$1-$2-$3T12:00Z')).getUTCDay(),t=r.leave%1440,rush=day>0&&day<6&&(t>=300&&t<570||t>=900&&t<1140);
  const doubt=shaky.length?`${shaky.join(' and ')} trains miss their time about 1 trip in 10. Allow for the next chance. `:rush?'Not checked in weekday rush hours yet. Leave a little early. ':'';
  return{big:go<=0?'Leave Now':go<60?`Leave in ${go} min`:r.leave>=1680?at(r.leave):`Leave at ${clock(r.leave)}`,state:go<=1?' now':go<=4?' soon':'',go,
    arrive:`Arrive by ${clock(r.by)}${r.late?', late':''}`,likely:`likely ${clock(r.arrive).replace(/ .M/,'')}${r.late?`, ${r.late} min late`:''}`,next:r.last?'Last Train':r.next?`Next ${mins(r.next.leave)<60?when(r.next.leave):clock(r.next.leave)}`:'',
    nextLong:r.last?`Last train for now.${r.next?` After it: ${lead(r.next)}`:''}`:r.next?`Next chance: ${lead(r.next)}`:'',
    side:(r.idle?'No train until then. ':'')+doubt+(r.foot<=r.total+10?`Walking all the way takes ${r.foot} min.`:'')};
}
//</decide>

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
const warnOf=r=>delayed(r.legs?.length?r.legs:r.train?.legs||[]);
// a place in three short lines: when to leave; when you get there and the next chance; which train
function tripRow(pl,i){
  const r=plan(origin0(),pl),w=words(r),lead=r.kind==='train'&&r.legs[0];
  return`<button class="pl mini" data-open="${i}"${trip.mini?'':' aria-expanded="false"'}><span class="m1"><b>${esc(pl.name)}</b><em class="lv-go${w.state}">${w.big}</em></span><span class="m2">${w.arrive?`<span>${w.arrive}</span>`:''}${w.next?`<span>${w.next}</span>`:''}</span>${lead?`<span class="m3">${dirBadge(lead.line,headingTo(lead.line,lead.from,lead.dest)??0)}<span>${clock(lead.dep)} at ${esc(niceName(r.st.name))}</span>${ttTag(lead.live)}${warnOf(r).length||pl.unsure?'<i class="warn">⚠</i>':''}</span>`:''}</button>`;
}
// the change of size is eased
function setMini(on){
  const box=lvq('.lv-out'),was=box.offsetHeight;trip.mini=on;if(on){drawnTrip=false;managing=false}keepTrip();renderLeave();
  box.animate([{height:was+'px',opacity:.35,overflow:'hidden'},{height:box.offsetHeight+'px',opacity:1,overflow:'hidden'}],{duration:320,easing:'cubic-bezier(.4,0,.2,1)'});
}
function card(pl,i){ // i is its place in the list, or 'q' for one that is only being looked up
  if(openTrip!==i)return tripRow(pl,i);
  const r=plan(origin0(),pl),w=words(r),step=t=>`<span class="step">${t}</span>`; // one step of the trip to a line
  let how='';
  if(r.kind==='train'){
    const ride=(l,on)=>step(`${dirBadge(l.line,headingTo(l.line,l.from,l.dest)??0)} ${clock(l.dep)} to ${esc(niceName(l.dest.name))} ${ttTag(l.live)}`)+step(`Ride ${l.arr-l.dep} min to ${esc(niceName(l.to.name))}, ${on}`);
    how=step(`${clock(r.leave)} walk ${r.walk} min to ${esc(niceName(r.st.name))}`)+step(`${r.down} min down, ${r.spare} to spare`);
    r.legs.forEach((l,n)=>how+=ride(l,n<r.legs.length-1?`${r.legs[n+1].dep-l.arr} min to change`:`walk ${r.up+r.walkOn}`));
  }
  if(w.arrive)how+=`<span class="step pl-arrive">${w.arrive}${r.kind==='train'?` <small>${w.likely}</small>`:''}</span>`;
  const notes=[];
  for(const code of warnOf(r))notes.push(`<b class="warn">⚠ ${LINES[code].name} has a service alert, so times may slip.</b>`);
  if(pl.unsure)notes.push('<b class="warn">Location not confirmed. Check the pin on the map.</b>');
  if(w.side)notes.push(w.side);
  if(r.kind==='train'&&!official())notes.push("Live times aren't coming in, so these are from the timetable.");
  if(r.guess1)notes.push('Walk estimated from distance.');
  const tools=i==='q'?`<div class="pl-tools"><button data-keep>Save</button><button data-clear>Clear</button></div>`:managing?`<div class="pl-tools"><button data-edit="${i}">Edit</button><button data-del="${i}">Remove</button></div>`:'';
  return`<div class="pl"><button class="pl-head" data-open="${i}" aria-expanded="true"><b>${esc(pl.name)}</b>${pl.by?`<span>By ${hhmm(pl.by)}</span>`:''}</button><div class="lv-go${w.state}">${w.big}</div>${how?`<p>${how}</p>`:''}${w.nextLong?`<div class="pl-next">${w.nextLong.replace(/, (arrive .*)$/,' <small>$1</small>')}</div>`:''}${notes.length?`<p class="pl-note">${notes.join(' ')}</p>`:''}${tools}</div>`;
}
// ── The walks of the open trip, drawn on the map ──
map.createPane('walk').style.zIndex=600;
const walkInk=L.svg({pane:'walk',padding:1}),walkLayer=L.layerGroup().addTo(map);
let drawnWas='';
const openPlace=()=>openTrip==='q'?quick:trip.places[openTrip];
function drawTrip(){
  const from=origin0(),pl=openPlace(),r=drawnTrip&&trip.on&&from&&pl?plan(from,pl):null;
  const legs=r?(r.kind==='train'?[r.pathA,r.pathB]:[r.pathF]):[],key=r?JSON.stringify([from,pl.ll,legs]):'';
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
let plannedFor='';
function renderLeave(){
  if(!trip.on)return;
  const now=ttNow()+'|'+predAt+official()+wkRound;if(now!==plannedFor){plannedFor=now;planned.clear()} // the same facts give the same answer: only the words are redone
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
  else if(small)html=(quick?tripRow(quick,'q'):'')+trip.places.map(tripRow).join('');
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
  else{tripForm='start'in d?{start:true}:'quick'in d?{quick:true}:'keep'in d?{name:'',ll:quick.ll,label:quick.label,unsure:quick.unsure,fromQuick:true}:'edit'in d?{i:+d.edit,...trip.places[+d.edit]}:{name:trip.places.length?'':'Work'};renderForm()}
  renderLeave();
};
// ── Saying where: a name, a station, an address, or a tap on the map ──
function setStart(ll,label){trip.from={ll,label};trip.useGps=false;keepTrip()}
function lookUp(ll,label,unsure=false){trip.mini=false;keepTrip();quick={name:label,ll,label,unsure};findMe();tripForm=tripPick=null;renderForm();showWalks('q')}
function renderForm(){
  const el=lvq('.lv-form'),f=tripForm;el.hidden=!f;if(!f){el.innerHTML='';return}
  const save=!f.start&&!f.quick;
  el.innerHTML=(save?`<input class="sinput f-name" placeholder="Name, Like Work" value="${esc(f.name||'')}" aria-label="Name"><div class="f-where">${f.ll?`Set: ${esc(f.label||'A Spot on the Map')}${f.unsure?' (location not confirmed)':''}`:'Where is it?'}</div>`:'')+
    `<form class="f-addr"><input class="sinput" type="search" placeholder="Place or Address" aria-label="Place or Address" autocomplete="off" enterkeyhint="search"><button>Find</button></form><div class="f-hits"></div>
    <div class="pl-tools"><button class="f-map">${tripPick?'Now Tap the Map…':'Tap It on the Map'}</button>${f.start&&navigator.geolocation?'<button class="f-gps">Use My Location</button>':''}</div>`+
    (save?`<label class="f-by">Be There By <input type="time" value="${f.by||''}"> <small>Optional</small></label><button class="lv-add f-save"${f.ll?'':' disabled'}>Save</button>`:'')+`<p class="pl-note">${save?'Saved only in this browser. ':''}Find looks up a street address with OpenStreetMap.</p>`;
  const keepDraft=()=>{const n=el.querySelector('.f-name'),t=el.querySelector('.f-by input');if(n)f.name=n.value;if(t)f.by=t.value};
  const set=(ll,label,unsure=false)=>{
    if(f.quick)return lookUp(ll,label,unsure);
    if(f.start){setStart(ll,label);tripForm=tripPick=null;renderForm();if(openPlace())showWalks(openTrip);else renderLeave();return}
    keepDraft();Object.assign(f,{ll,label,unsure});renderForm();renderLeave();
  };
  const form=el.querySelector('.f-addr'),box=form.querySelector('input'),hits=el.querySelector('.f-hits');
  let asked=0,wait;
  const show=(list,empty)=>{
    hits.replaceChildren(...list.map(h=>{const b=document.createElement('button');b.type='button';b.className='sopt';b.innerHTML=`${h.lines?h.lines.map(badge).join(''):''}<span>${esc(h.name)}${h.addr?`<small>${esc(h.addr)}</small>`:''}</span>`;b.onclick=()=>set(h.ll,h.name,h.unsure);return b}));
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
    const p={name:(f.name||'').trim()||'Place',ll:f.ll,label:f.label,unsure:f.unsure,by:f.by||''};f.i===undefined?trip.places.push(p):trip.places[f.i]=p;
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
setInterval(()=>{if(!document.hidden)renderLeave()},10000);
// a page looked at again after a while is stale: say what is true now, then again with fresh trains
document.addEventListener('visibilitychange',()=>{if(!document.hidden){renderLeave();pollWmata()}});
setTimeout(()=>showTrip(trip.on)); // once the whole page has run: the card draws with parts that come later in it
if(last?.once&&last.panel)setTimeout(()=>openPanel(last.panel)); // "once" skips what older versions left saved in an open tab
