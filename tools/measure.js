// How close are the trip planner's train times to what the trains really do? Watches WMATA's predictions for
// some hours, takes a train showing "boarding" as its real arrival, and scores each way of predicting it.
// Only the scores are written out; WMATA's data itself is not kept.
//   node tools/measure.js <hours> <out.json>
// tools/track.js is the new prediction being tried (branch upstream-predictions has it inside the site).
const fs=require('fs');process.chdir(__dirname+'/..');
const hours=+process.argv[2]||5,outFile=process.argv[3]||'measure.json';
const track=fs.readFileSync('tools/track.js','utf8'),app=fs.readFileSync('src/app.js','utf8');
const geo=JSON.parse(fs.readFileSync('data/geo.json')),TT=JSON.parse(fs.readFileSync('data/timetable.json'));
const stations=geo.ST.map(s=>({name:s.n,codes:s.c,lines:s.l}));
const byCode={};stations.forEach(s=>s.codes.forEach(c=>byCode[c]=s));
const named=app.slice(app.indexOf('const namedStation='),app.indexOf('function arrivals('));
const lib=new Function('stations',named+track+';return{namedStation,ttTracked}')(stations);
const stationOf=plat=>byCode[plat.split('_')[1]];
const LINES=['RD','BL','OR','SV','GR','YL'];
const nyc=(t,opt)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',...opt}).format(t);
const dayStart=new Map();
function scheduled(st,next,line,t){ // timetable departures from st toward next, as clock times near t
  const out=[];
  for(const shift of[-1,0]){
    const date=nyc(t+shift*864e5,{}).replace(/-/g,'');
    const[h,m,s]=nyc(t,{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).split(':').map(Number);
    const midnight=t-((h*60+m)*60+s)*1000+shift*864e5;
    for(const service of TT.days[date]||[]){const r=TT.runs[service]||[];
      for(let k=0;k<r.length;k+=2){const[l,stops,offs]=TT.pats[r[k]];if(l!==line)continue;
        for(let i=0;i<stops.length-1;i++)if(stationOf(stops[i])===st&&stationOf(stops[i+1]).name===next){const at=midnight+(r[k+1]+offs[i])*60000;if(at>t&&at<t+3600000)out.push(at)}}}
  }
  return out;
}
const snaps=[],actual=new Map(),seen=new Map(),boarded=new Map(); // key station|line|group -> arrival times
const starts=new Set(TT.pats.map(([line,stops])=>line+'|'+stationOf(stops[0]).name));
let fails=0,polls=0;
async function poll(){
  try{
    const r=await fetch('https://metro-planes.jj-willis11.workers.dev/wmata',{headers:{origin:'https://jjwillis111.github.io'},signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw new Error(r.status);
    const d=await r.json();if(!Array.isArray(d.predictions))throw new Error('no predictions');
    const t=Math.min(Date.now(),d.at||Date.now());polls++;
    const list=d.predictions.map(p=>({at:byCode[p.LocationCode],line:p.Line,group:p.Group,word:p.Min,dest:byCode[p.DestinationCode]||(LINES.includes(p.Line)&&lib.namedStation(p.Line,p.DestinationName||p.Destination)),min:p.Min==='BRD'||p.Min==='ARR'?0:parseInt(p.Min,10)})).filter(x=>x.at&&LINES.includes(x.line)&&!isNaN(x.min));
    // real arrivals
    for(const x of list)if(x.word==='BRD'||x.word==='ARR'){const k=x.at.name+'|'+x.line+'|'+x.group,a=actual.get(k)||actual.set(k,[]).get(k);
      // arrived when first seen boarding ("ARR" stands in if boarding is missed); at the end of a line the train waits, so count when it goes
      const brd=x.word==='BRD';
      if(t-(seen.get(k)||0)>150000){a.push(t);boarded.set(k,brd)}else if(starts.has(x.line+'|'+x.at.name)||brd&&!boarded.get(k)){a[a.length-1]=t;boarded.set(k,brd||boarded.get(k))}
      seen.set(k,t)}
    // once a minute, note what each method says now
    if(!snaps.length||t-snaps.at(-1).t>=60000){
      const said=[];
      for(const st of stations){
        const own=list.filter(x=>x.at===st);
        const tracked=lib.ttTracked(list,st,TT.pats,stationOf);
        const groups=new Map(own.map(x=>[x.line+'|'+x.group,x]));
        for(const[lg,x]of groups){
          const[line,group]=lg.split('|'),k=st.name+'|'+lg;
          // which neighbour this platform's trains go to next
          const next=tracked.find(c=>c.line===line&&own.some(o=>o.line===line&&o.group===group&&o.dest&&o.dest.name===c.dest))?.next;
          for(const o of own.filter(o=>o.line===line&&o.group===group&&o.min))said.push({k,m:'station list',at:t+o.min*60000});
          if(!next)continue;
          for(const c of tracked.filter(c=>c.line===line&&c.next===next&&c.min)){said.push({k,m:'planner live',at:t+c.min*60000});if(c.run)said.push({k,m:'from up the line',at:t+c.min*60000})}
          for(const at of scheduled(st,next,line,t))said.push({k,m:'timetable',at});
        }
      }
      snaps.push({t,said});
    }
    fails=0;
  }catch(e){fails++;console.log('poll failed:',e.message);if(fails>60)throw new Error('the relay is not answering')}
}
const BINS=[[0,5],[5,10],[10,20],[20,30],[30,45],[45,60]];
function score(){
  const out={},last=snaps.at(-1)?.t||0;
  for(const s of snaps)for(const x of s.said){
    const ahead=(x.at-s.t)/60000;if(ahead<1||x.at>last-6*60000)continue;
    const bin=BINS.find(b=>ahead>=b[0]&&ahead<b[1]);if(!bin)continue;
    const arr=actual.get(x.k);if(!arr)continue;
    const err=arr.reduce((b,a)=>Math.abs(a-x.at)<Math.abs(b)?a-x.at:b,1e12)/60000; // real minus said
    if(Math.abs(err)>30)continue;
    const line=x.k.split('|')[1],m=x.m;
    for(const l of[line,'all'])((out[m]??={})[l]??={})[bin.join('-')]??=[];
    for(const l of[line,'all'])out[m][l][bin.join('-')].push(err);
  }
  for(const m in out)for(const l in out[m])for(const b in out[m][l]){
    const e=out[m][l][b].sort((a,b)=>a-b),q=p=>+e[Math.min(e.length-1,Math.floor(e.length*p))].toFixed(1);
    out[m][l][b]={n:e.length,within2:Math.round(100*e.filter(v=>Math.abs(v)<=2).length/e.length),p2_5:q(.025),median:q(.5),p97_5:q(.975)};
  }
  return{from:new Date(snaps[0]?.t||0).toISOString(),to:new Date(last).toISOString(),polls,arrivals:[...actual.values()].reduce((n,a)=>n+a.length,0),methods:out};
}
(async()=>{
  const end=Date.now()+hours*3600000;let wrote=Date.now();
  while(Date.now()<end){
    const t=Date.now();await poll();
    if(Date.now()-wrote>10*60000){wrote=Date.now();fs.writeFileSync(outFile,JSON.stringify(score()));console.log('written',polls,'polls')}
    await new Promise(r=>setTimeout(r,Math.max(2000,20000-(Date.now()-t))));
  }
  fs.writeFileSync(outFile,JSON.stringify(score()));
})();
