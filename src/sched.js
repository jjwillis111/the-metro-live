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
const ttDayF=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}),ttClockF=new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/New_York'});
let ttMinute=-1,ttMins=0,ttDates={}; // read once a minute: these are asked thousands of times in a drawing
function ttTick(){const k=Math.floor(Date.now()/60000);if(k===ttMinute)return;ttMinute=k;ttDates={};const[h,m]=ttClockF.format(Date.now()).split(':');ttMins=+h*60+ +m}
const ttDate=d=>{ttTick();return ttDates[d]??=ttDayF.format(Date.now()+d*864e5).replace(/-/g,'')};
const ttNow=()=>{ttTick();return ttMins}; // minutes since midnight in Washington
const ttPlats={},ttStation=plat=>ttPlats[plat]??=byCode[plat.split('_')[1]];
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
const ttHeld=new WeakMap();
// one answer to the same question within a drawing: it comes up many times
let ttKeptFor='',ttKept=new Map();
function ttOnce(key,make){
  const when=ttNow()+'|'+predAt+'|'+official();if(when!==ttKeptFor){ttKeptFor=when;ttKept=new Map()}
  let r=ttKept.get(key);if(!r)ttKept.set(key,r=make());return r;
}
// WMATA's live trains at a station, each paired with its train in the timetable
function ttLive(st){
  const out=[],used=new Set(),last={};if(!official())return{out,used,last};
  const list=ttDay().from.get(st)||[],listed=ttNow()+Date.now()%60000/60000-(Date.now()-predAt)/60000; // when WMATA's list was made, with the seconds
  for(const r of arrivals(st)){
    const nameless=/last/i.test(r.dest||''); // the night's last trains are listed as "LastTrain", with only their direction
    const exact=listed+r.min;let at=Math.floor(exact),best=null,gap=1e9; // trains tend to come a little before WMATA says (tools/measure.js), so never rounded up
    for(let k=ttAfter(list,at-20);k<list.length&&list[k].dep<=at+20;k++){
      const h=list[k];if(used.has(h.trip)||h.trip.line!==r.line)continue;
      const g=Math.abs(h.dep-at)+(h.trip.dest?.name===r.dest||nameless&&headingTo(r.line,st,h.trip.dest)===r.dir?0:30);if(g<gap){gap=g;best=h}
    }
    if(!best||gap>=30)continue; // nothing in the timetable goes where this train says it does
    const held=ttHeld.get(best);if(held!==undefined&&Math.abs(exact-held-.5)<=1)at=held;ttHeld.set(best,at); // a time only moves when it is out by a minute, not with each rounding
    used.add(best.trip);const key=r.line+best.trip.dest?.name;last[key]=Math.max(last[key]||0,at);
    out.push({hop:best,dep:at,late:at-best.dep,live:true});
  }
  return{out,used,last};
}
// The trains that can be caught at a station: WMATA's live ones as far as they reach, then the timetable's.
function ttTrains(st,from,until){
  const list=ttDay().from.get(st)||[],{out:live,used,last}=ttOnce(st.name,()=>ttLive(st)),out=live.filter(t=>t.dep>=from&&t.dep<=until);
  for(let k=ttAfter(list,from);k<list.length&&list[k].dep<=until;k++){
    const h=list[k];if(used.has(h.trip)||h.dep<=(last[h.trip.line+h.trip.dest?.name]??-1e9)+2)continue;
    out.push({hop:h,dep:h.dep,late:0,live:false});
  }
  return out.sort((a,b)=>a.dep-b.dep);
}
// From one first train: the earliest way to every station, changing at most twice, on to live trains where there are any.
function ttReach(first,goals){
  const origin=first.hop.st,got=new Map(); // goals: the only stations wanted; nothing later than the best way to all of them is followed
  const limit=()=>{let m=0;for(const g of goals){if(g===origin)continue;const x=got.get(g);if(!x)return 1e9;m=Math.max(m,x.t+x.legs.length*.5)}return m};
  const ride=(t,before)=>{
    const{trip,i}=t.hop,n=before.length+1,most=limit();
    for(let j=i+1;j<trip.stops.length;j++){
      const st=ttStation(trip.stops[j]),at=trip.times[j]+t.late,o=got.get(st);
      if(at>=most)break;if(st===origin||o&&at+n*.5>=o.t+o.legs.length*.5)continue;
      got.set(st,{t:at,plat:trip.stops[j],legs:[...before,{line:trip.line,dest:trip.dest,from:t.hop.st,dep:t.dep,live:t.live,to:st,arr:at}]});
    }
  };
  ride(first,[]);
  for(let n=1,most;n<=2;n++)for(const[st,x]of(most=limit(),[...got])){
    const on=x.legs.at(-1);if(x.t>=most||x.legs.length!==n||st.lines.length<2&&st!==on.dest)continue;
    for(const t of ttOnce(st.name+x.t,()=>ttNexts(st,x.t)))
      if(t.key!==on.line+on.dest?.name&&t.dep>=x.t+ttSwap(x.plat,t.hop.trip.stops[t.hop.i]))ride(t,x.legs);
  }
  return got;
}
// the next trains from a station for someone who steps off there: the first two each way on each line, as a change can miss the first
function ttNexts(st,from){
  const n={};return ttTrains(st,from,from+40).filter(t=>(n[t.key=t.hop.trip.line+t.hop.trip.dest?.name]=(n[t.key]||0)+1)<=2);
}
