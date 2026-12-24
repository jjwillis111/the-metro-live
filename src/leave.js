// ── Choosing a map ────────────────────────────────────────────────
$('mapPicks').innerHTML=LOOKS.map(([k,n,d])=>`<button class="pick p-${k}" data-k="${k}" aria-pressed="${k===LOOK}"><i></i><b>${n}</b><small>${d}</small></button>`).join('');
function reopen(){try{sessionStorage.setItem('metroLive.view',JSON.stringify({c:map.getCenter(),z:map.getZoom(),panel:panelIsOpen()}))}catch{}}
$('mapPicks').onclick=e=>{const k=e.target.closest('.pick')?.dataset.k;if(!k||k===LOOK)return;store.set('look',k);reopen();const q=new URLSearchParams(location.search);q.set('map',k);location.search=q};
$('mapsBtn').onclick=()=>{const up=panelIsOpen()&&document.querySelector('.panel-scroll').scrollTop<40;openPanel(!up);openSec('maps',true);document.querySelector('.panel-scroll').scrollTop=0};
function switchRow(name,note,on,click){const b=document.createElement('button');b.className='line-row plain';b.setAttribute('aria-pressed',on);b.innerHTML=`<span class="line-lbl">${name}<small>${note}</small></span><span class="tog"></span>`;b.onclick=()=>click(b);$('mapExtras').append(b);return b}
if(LOOK!=='modern')switchRow('Night version','Black background, for OLED screens',NIGHT,()=>{store.set('night',!NIGHT);reopen();location.reload()});

// ── When to leave: next trains at your station, less the walk ─────
const trip=Object.assign({on:true,name:'',walk:8,dirs:[true,true]},store.get('trip',{}));
let tripSt=stations.find(s=>s.name===trip.name)||null,tripEdit=!tripSt;
const tripSw=switchRow('When to leave','Walk time and trains, top right',trip.on,()=>showTrip(!trip.on));
const keepTrip=()=>store.set('trip',{...trip,name:tripSt?.name||''});
function showTrip(on){trip.on=on;keepTrip();$('leave').hidden=!on;for(const b of[tripSw,$('leaveBtn')])b.setAttribute('aria-pressed',on);$('leaveBtn').classList.toggle('active',on)}
$('leaveBtn').onclick=()=>showTrip(!trip.on);
// each map draws this card its own way: crest and scrolls, bare lettering, or a roadside sign
const CREST={pictorial:'<svg class="lv-crest" viewBox="0 0 150 52" aria-hidden="true"><g stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"><path fill="#a8371f" d="M56 22L8 12L20 26L4 38L56 42ZM94 22L142 12L130 26L146 38L94 42Z"/><path fill="var(--cream)" d="M58 18L30 14L36 26L28 36L58 36ZM92 18L120 14L114 26L122 36L92 36Z"/><path fill="var(--cream)" d="M55 2H95V27Q95 43 75 50Q55 43 55 27Z"/><path fill="#a8371f" stroke="none" d="M56 19H94V25H56ZM56.500 31H93.500Q92 35 89 38H61Q58 35 56.500 31Z"/><path fill="#a8371f" stroke="none" d="M63 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200ZM75 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200ZM87 6l1.300 3h3.200l-2.600 2 1 3.200-2.900-1.900-2.900 1.900 1-3.200-2.600-2h3.200Z"/></g></svg>',
  survey:'<div class="lv-crest">Table of Departures</div>',
  fifties:'<svg class="lv-crest" viewBox="0 0 60 60" aria-hidden="true"><path fill="#f4bf3a" stroke="#262d35" stroke-width="1.300" stroke-linejoin="round" d="M30 1L32.7 23.6L42.7 17.3L36.4 27.3L59 30L36.4 32.7L42.7 42.7L32.7 36.4L30 59L27.3 36.4L17.3 42.7L23.6 32.7L1 30L23.6 27.3L17.3 17.3L27.3 23.6Z"/><circle cx="30" cy="30" r="4" fill="#fff6df" stroke="#262d35" stroke-width="1.100"/></svg>'}[LOOK]||'';
$('leave').innerHTML=CREST+`<div class="lv-top"><span class="lv-name"></span><button class="lv-edit"></button></div><div class="lv-form"><div class="lv-walk"><span>Walk to the station</span><button aria-label="One minute less">−</button><b></b><button aria-label="One minute more">+</button></div><div class="dir-row"><button class="dir-btn"></button><button class="dir-btn"></button></div></div><div class="lv-out" aria-live="off"></div>`;
{
  const el=$('leave'),q=s=>el.querySelector(s),search=stationSearch('Your station',s=>{tripSt=s;trip.dirs=[true,true];keepTrip();renderLeave()});
  q('.lv-form').prepend(search);if(tripSt)search.input.value=tripSt.name;
  q('.lv-edit').onclick=()=>{tripEdit=!tripEdit;renderLeave()};
  const[less,more]=el.querySelectorAll('.lv-walk button'),step=n=>{trip.walk=Math.max(0,Math.min(60,trip.walk+n));keepTrip();renderLeave()};
  less.onclick=()=>step(-1);more.onclick=()=>step(1);
  el.querySelectorAll('.dir-btn').forEach((b,i)=>b.onclick=()=>{const d=1-i;trip.dirs[d]=!trip.dirs[d];if(!trip.dirs[0]&&!trip.dirs[1])trip.dirs[1-d]=true;keepTrip();renderLeave()});
}
const clock=m=>new Date(Date.now()+m*60000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
function renderLeave(){
  if(!trip.on)return;
  const el=$('leave'),q=s=>el.querySelector(s),out=q('.lv-out');
  q('.lv-name').textContent=tripSt?tripSt.name:'When to leave';q('.lv-edit').textContent=tripEdit?'Done':'Change';q('.lv-edit').hidden=!tripSt;q('.lv-form').hidden=!tripEdit;
  q('.lv-walk b').textContent=trip.walk+' min';el.querySelectorAll('.dir-btn').forEach((b,i)=>{b.textContent=dirLabel(tripSt,1-i);b.setAttribute('aria-pressed',trip.dirs[1-i])});q('.dir-row').hidden=!tripSt;
  if(!tripSt){out.innerHTML='<p>Pick your station and how long the walk takes.</p>';return}
  if(!mode||mode==='down'){out.innerHTML=`<p>${mode?'Live data is unavailable.':'Loading…'}</p>`;return}
  const ends=d=>PATHS.filter(p=>stopOn(p,tripSt)).every(p=>stopOn(p,tripSt)===(d?p.stops.at(-1):p.stops[0])); // nothing departs past the last stop
  const all=arrivals(tripSt).filter(r=>trip.dirs[r.dir]&&visible[r.line]&&!ends(r.dir)),ok=all.filter(r=>r.min>=trip.walk).slice(0,3),miss=all.length&&all[0].min<trip.walk;
  if(!ok.length){out.innerHTML=`<p>${miss?`The trains in sight arrive before you could walk ${trip.walk} min.`:'No trains in sight yet.'} The next one will show here.</p>`;return}
  const[a,...rest]=ok,go=a.min-trip.walk,to=r=>`${badge(r.line)}<span class="dest">${esc(shortName(r.dest||''))}</span>`;
  out.innerHTML=`<div class="lv-go${go<=1?' now':go<=4?' soon':''}">${go<=0?'Leave now':`Leave in ${go} min`}</div><div class="row">${to(a)}<span class="lv-at">train ${clock(a.min).replace(/ ?[AP]M/,"")}</span></div><p>${trip.walk} min walk, train in ${a.min} min${official()?'':' (estimate)'}</p>`+
    (rest.length?`<div class="lv-next">${rest.map(r=>`<div class="row"><span class="time">${clock(r.min-trip.walk)}</span>${to(r)}<span class="lv-at">${r.min} min</span></div>`).join('')}</div>`:'');
}
showTrip(trip.on);
if(last?.panel)setTimeout(()=>openPanel(true));

