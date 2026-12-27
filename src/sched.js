// ── Trip times: WMATA's timetable, with its live trains laid over it ──
// timetable.json is rebuilt daily on the "timetable" branch (tools/timetable.py). The copy in data/ stands
// in if that can't be read.
let TT=null,ttState='',ttCache={};
async function ttLoad(){
  if(ttState==='loading')return;ttState='loading';
  const here=location.protocol==='file:'?'https://jjwillis111.github.io/the-metro-live/':location.href;
  for(const url of['https://raw.githubusercontent.com/jjwillis111/the-metro-live/timetable/timetable.json',new URL('data/timetable.json',here)])
    try{const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)continue;const j=await r.json();if(!j.days[ttDate(0)])continue;TT=j;ttCache={};ttState='';renderLeave();return}catch{}
  ttState='down';renderLeave();setTimeout(()=>{ttState='';ttLoad()},60000);
}
const ttDate=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(Date.now()+d*864e5).replace(/-/g,'');
const ttNow=()=>{const[h,m]=new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/New_York'}).format(new Date()).split(':');return+h*60+ +m}; // minutes since midnight in Washington
const ttStation=plat=>byCode[plat.split('_')[1]];
// yesterday's late trains, today's and tomorrow's: each stop-to-stop hop, in order of leaving
function ttDay(){
  const today=ttDate(0);if(ttCache.day===today)return ttCache;
  const hops=[],from=new Map();
  for(const shift of[-1,0,1])for(const service of TT.days[ttDate(shift)]||[]){
    const runs=TT.runs[service]||[];
    for(let k=0;k<runs.length;k+=2){
      const[line,stops,offs]=TT.pats[runs[k]],t0=runs[k+1]+shift*1440;
      const trip={line,stops,times:offs.map(o=>t0+o),dest:ttStation(stops.at(-1))};
      for(let i=0;i<stops.length-1;i++){
        const hop={trip,i,dep:trip.times[i],st:ttStation(stops[i])};hops.push(hop);
        (from.get(hop.st)||from.set(hop.st,[]).get(hop.st)).push(hop);
      }
    }
  }
  const by=(a,b)=>a.dep-b.dep;hops.sort(by);for(const l of from.values())l.sort(by);
  return ttCache={day:today,hops,from};
}
const ttAfter=(list,t)=>{let lo=0,hi=list.length;while(lo<hi){const m=lo+hi>>1;if(list[m].dep<t)lo=m+1;else hi=m}return lo};
const ttSwap=(a,b)=>a===b?1:TT.change[a+'>'+b]??4; // minutes to get from one platform to another
//<track>  (tools/measure.js runs this part as it is, to score it against real arrivals)
// Every train WMATA lists anywhere up the line, carried forward to a station by the timetable's running time.
// A station's own list shows only its next few trains; the ones behind them are listed further back.
// list: [{at (station), line, dest (station or null), min}], pats: the timetable's patterns
let ttRunPats=null,ttRuns=null;
function ttRunTimes(pats,stationOf){ // line|from|to -> {run, beyond: stations reached after "to" on that pattern}
  if(ttRunPats===pats)return ttRuns;ttRunPats=pats;ttRuns=new Map();
  for(const[line,stops,offs]of pats){const sts=stops.map(stationOf);
    for(let j=0;j<sts.length-1;j++)for(let i=0;i<=j;i++){
      const key=line+'|'+sts[i].name+'|'+sts[j].name,o=ttRuns.get(key)||ttRuns.set(key,{runs:[],toward:new Set(),next:sts[j+1].name}).get(key);
      o.runs.push(offs[j]-offs[i]);for(let k=j+1;k<sts.length;k++)o.toward.add(sts[k].name);
    }}
  for(const o of ttRuns.values())o.run=o.runs.sort((a,b)=>a-b)[o.runs.length>>1];
  return ttRuns;
}
function ttTracked(list,st,pats,stationOf){
  const runs=ttRunTimes(pats,stationOf),found=[];
  for(const r of list){
    const o=runs.get(r.line+'|'+r.at.name+'|'+st.name);if(!o||!r.dest||!o.toward.has(r.dest.name))continue;
    found.push({line:r.line,dest:r.dest.name,next:o.next,min:r.min+o.run,run:o.run});
  }
  // the same train is listed at several stations: believe the one nearest
  const out=[];
  for(const c of found.sort((a,b)=>a.run-b.run||a.min-b.min))
    if(!out.some(x=>x.line===c.line&&x.next===c.next&&Math.abs(x.min-c.min)<=(c.run?2.5:0)))out.push(c);
  return out.sort((a,b)=>a.min-b.min);
}
//</track>
// WMATA's predictions, as ttTracked wants them
let ttListFor=null,ttList=[];
function ttListed(){
  if(ttListFor===predictions)return ttList;ttListFor=predictions;
  return ttList=predictions.map(p=>{const min=p.Min==='BRD'||p.Min==='ARR'?0:parseInt(p.Min,10);
    return{at:byCode[p.LocationCode],line:p.Line,dest:byCode[p.DestinationCode]||(LINES[p.Line]&&namedStation(p.Line,p.DestinationName||p.Destination)),min}}).filter(r=>r.at&&LINES[r.line]&&!isNaN(r.min));
}
// The trains that can be caught at a station: WMATA's live ones as far as they reach, then the timetable's.
function ttTrains(st,from,until){
  const day=ttDay(),list=day.from.get(st)||[],now=ttNow(),out=[],used=new Set(),last={};
  if(official()&&from<now+90)for(const r of ttTracked(ttListed(),st,TT.pats,ttStation)){
    const at=now+r.min;let best=null,gap=1e9;
    for(let k=ttAfter(list,at-20);k<list.length&&list[k].dep<=at+20;k++){
      const h=list[k];if(used.has(h.trip)||h.trip.line!==r.line)continue;
      const g=Math.abs(h.dep-at)+(h.trip.dest?.name===r.dest?0:30);if(g<gap){gap=g;best=h}
    }
    if(!best||gap>=30)continue; // nothing in the timetable goes where this train says it does
    used.add(best.trip);const key=r.line+r.dest;last[key]=Math.max(last[key]||0,at);
    if(at>=from&&at<=until)out.push({hop:best,dep:at,late:at-best.dep,live:true});
  }
  for(let k=ttAfter(list,from);k<list.length&&list[k].dep<=until;k++){
    const h=list[k];if(used.has(h.trip)||h.dep<=(last[h.trip.line+h.trip.dest?.name]??-1e9)+2)continue;
    out.push({hop:h,dep:h.dep,late:0,live:false});
  }
  return out.sort((a,b)=>a.dep-b.dep);
}
// From one first train: the earliest way to every station, changing at most twice.
function ttReach(first){
  const{hops}=ttDay(),{trip,i}=first.hop,origin=first.hop.st,got=new Map(),on=new Map();
  const reach=(st,x)=>{const o=got.get(st);if(!o||x.t+x.legs.length*.5<o.t+o.legs.length*.5)got.set(st,x)};
  const leg=(trip,i,dep,live)=>({line:trip.line,dest:trip.dest,from:ttStation(trip.stops[i]),dep,live});
  const lead=leg(trip,i,first.dep,first.live);
  for(let j=i+1;j<trip.stops.length;j++){const st=ttStation(trip.stops[j]),t=trip.times[j]+first.late;reach(st,{t,plat:trip.stops[j],legs:[{...lead,to:st,arr:t}]})}
  for(let k=ttAfter(hops,first.dep);k<hops.length&&hops[k].dep<first.dep+150;k++){
    const h=hops[k];if(h.trip===trip)continue;
    let ride=on.get(h.trip);
    const x=got.get(h.st);
    if(x&&h.st!==origin&&x.legs.length<3&&h.dep>=x.t+ttSwap(x.plat,h.trip.stops[h.i])&&(!ride||x.legs.length<ride.before.length))
      on.set(h.trip,ride={before:x.legs,leg:leg(h.trip,h.i,h.dep,false)});
    if(!ride)continue;
    const st=ttStation(h.trip.stops[h.i+1]),t=h.trip.times[h.i+1];
    if(st!==origin)reach(st,{t,plat:h.trip.stops[h.i+1],legs:[...ride.before,{...ride.leg,to:st,arr:t}]});
  }
  return got;
}
