//<track>  (tools/measure.js runs this part as it is, to score it against real arrivals)
// Every train WMATA lists anywhere up the line, carried forward to a station by the timetable's running time.
// A station's own list shows only its next few trains; the ones behind them are listed further back.
// list: [{at (station), line, dest (station or null), min}], pats: the timetable's patterns
let ttRunPats=null,ttRuns=null;
function ttRunTimes(pats,stationOf){ // line|from|to -> {run, toward}
  if(ttRunPats===pats)return ttRuns;ttRunPats=pats;ttRuns=new Map();
  for(const[line,stops,offs]of pats){const sts=stops.map(stationOf);
    for(let j=0;j<sts.length-1;j++)for(let i=0;i<=j;i++){
      const key=line+'|'+sts[i].name+'|'+sts[j].name,o=ttRuns.get(key)||ttRuns.set(key,{runs:[],toward:new Map()}).get(key); // toward: station -> the next one that way
      o.runs.push(offs[j]-offs[i]);for(let k=j+1;k<sts.length;k++)o.toward.set(sts[k].name,sts[j+1].name);
    }}
  for(const o of ttRuns.values())o.run=o.runs.sort((a,b)=>a-b)[o.runs.length>>1];
  return ttRuns;
}
function ttTracked(list,st,pats,stationOf){
  const runs=ttRunTimes(pats,stationOf),found=[];
  for(const r of list){
    const o=runs.get(r.line+'|'+r.at.name+'|'+st.name);if(!o||!r.dest||!o.toward.has(r.dest.name))continue;
    found.push({line:r.line,dest:r.dest.name,next:o.toward.get(r.dest.name),min:r.min+o.run,run:o.run});
  }
  // the same train is listed at several stations: believe the one nearest
  const out=[];
  for(const c of found.sort((a,b)=>a.run-b.run||a.min-b.min))
    if(!out.some(x=>x.line===c.line&&x.next===c.next&&Math.abs(x.min-c.min)<=(c.run?2.5:0)))out.push(c);
  return out.sort((a,b)=>a.min-b.min);
}
//</track>
