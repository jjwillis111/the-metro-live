// Does When to Leave keep its own rules (listed in src/leave.js)? Runs the card's real code minute by minute.
//   node tools/leavecheck.js day [seed] [yyyymmdd]   a whole day of made-up trains that run early, late or are cancelled
//   node tools/leavecheck.js at <time>            what the card says at one moment, by the timetable
//   node tools/leavecheck.js real <minutes>       WMATA's own predictions, as they come (run by GitHub Actions)
const fs=require('fs'),vm=require('vm');process.chdir(__dirname+'/..');
const[part,parts]=(process.env.PART||'0/1').split('/').map(Number); // PART=0/4 checks a quarter of the trips
const mode=process.argv[2]||'day',arg=+process.argv[3]||1,r=f=>fs.readFileSync(f,'utf8');
const NM=eval('('+r('build.js').match(/const NM=(\{.*?\});/)[1]+')');
const geo=JSON.parse(r('data/geo.json'));geo.ST.forEach(s=>s.n=NM[s.n]||s.n);geo.WALK=JSON.parse(r('data/walk.json'));
const app=r('src/app.js'),cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b)),line=(s,a)=>s.slice(s.indexOf(a)).split('\n')[0]+'\n';
let clockMs=Date.now();
class Fake extends Date{constructor(...a){a.length?super(...a):super(clockMs)}static now(){return clockMs}}
const base=r('src/base.js');
const src=cut(app,'const LINES={','/*THEME*/')+line(app,'const LANES=')+line(app,'const esc=')+line(app,'const metres=')+
  `const stations=GEO.ST.map(s=>({name:s.n,pos:s.p||null,codes:s.c,lines:LANES.filter(l=>s.l.includes(l))}));const byCode={};stations.forEach(s=>s.codes.forEach(c=>byCode[c]=s));
  var predictions=null,predAt=0,incidents=[],trip={nudge:0},drawn=0;const renderLeave=()=>{drawn++};const location={protocol:'https:',href:'https://x/'};
  const official=()=>!!predictions&&Date.now()-predAt<90000;// 1 is north or east, as in src/app.js: from a pattern that calls at both, and which way that pattern runs
  const headed={};const headingTo=(line,st,dest)=>{if(!st||!dest||!TT)return null;const k=line+st.name+'|'+dest.name;if(k in headed)return headed[k];
    for(const[l,stops]of TT.pats){if(l!==line)continue;const at=stops.map(ttStation),i=at.indexOf(st),j=at.lastIndexOf(dest);if(i<0||j<=i)continue;const a=at[0].pos,b=at.at(-1).pos,v=/YL|GR/.test(line)?0:1;return headed[k]=b[v]>a[v]?1:0}
    return headed[k]=null};`+cut(app,'const namedStation=','function arrivals(')+
  cut(app,'function arrivals(','const minText=').replace('const est=estimates(st);','const est=[];')+
  cut(app,'const shortName=','function dirLabel(')+cut(base,'const unpackLine=','const GROUND=')+r('src/sched.js')+r('src/walk.js')+
  cut(r('src/leave.js'),'//<decide>','//</decide>')+
  `;Object.assign(out,{stations,byCode,namedStation,headingTo,ttTrains,ttDay,ttNow,ttDate,ttStation,decide,plan,words,clock,trip,LINES,setTT:t=>{TT=t;ttCache={}},feed:(p,a)=>{predictions=p;predAt=a},fresh:()=>{planned=new Map()},forget:()=>{said.clear()}})`;
const out={},TT=JSON.parse(r('data/timetable.json'));
const el=()=>({innerHTML:''});
vm.runInNewContext(src,{out,GEO:geo,Date:Fake,Intl,Math,JSON,URL,AbortSignal,console,setTimeout,LOOK:'modern',$:el,
  fetch:async u=>({ok:true,json:async()=>JSON.parse(r('walk/'+String(u).split('/walk/')[1]))})},{filename:'card.js'});
const{stations,byCode,trip}=out;
// a station's place: the middle of its street doors
for(const s of stations){const d=s.codes.flatMap(c=>TT.doors[c]||[]);s.pos=[d.reduce((a,x)=>a+x[0],0)/d.length,d.reduce((a,x)=>a+x[1],0)/d.length]}
const near=(n,dy=0,dx=0)=>{const s=stations.find(s=>s.name.startsWith(n));if(!s)throw Error(n);return[s.pos[0]+dy/110990,s.pos[1]+dx/86640]};
// trips on every line, with and without a change, long and very short
const HOME=[38.9102,-77.0085],SEC=[38.8985,-77.0050],SENATE=[38.8929,-77.0044];
const TRIPS=[['Quincy Pl to SEC',HOME,SEC],['Quincy Pl to Senate',HOME,SENATE],['SEC to Quincy Pl',SEC,HOME],
  ['Red: Bethesda to Dupont',near('Bethesda',300,100),near('Dupont',-150,200)],['Red: Glenmont to Shady Grove',near('Glenmont',200,0),near('Shady Grove',0,200)],
  ['Orange: Vienna to Smithsonian',near('Vienna',200,-200),near('Smithsonian',-100,-100)],['Orange: New Carrollton to Ballston',near('New Carrollton',0,300),near('Ballston',200,0)],
  ['Silver: Reston to McPherson',near('Wiehle',300,0),near('McPherson',100,-100)],['Silver: Dulles to Union Station',near('Dulles'),near('Union Station',0,-200)],
  ['Blue: Van Dorn to Arlington Cemetery',near('Van Dorn',200,0),near('Arlington Cemetery',100,0)],['Blue: Largo to Pentagon',near('Downtown Largo',150,150),near('Pentagon',100,0)],
  ['Yellow: Huntington to Gallery Place',near('Huntington',200,100),near('Gallery',100,100)],['Yellow: King St to Mt Vernon Sq',near('King St',-200,200),near('Mt Vernon',0,200)],
  ['Green: Branch Ave to U Street',near('Branch Ave',200,0),near('U Street',150,0)],['Green: Greenbelt to Navy Yard',near('Greenbelt',0,200),near('Navy Yard',-150,0)],
  ['Shared track: Rosslyn to L\'Enfant',near('Rosslyn',100,-200),near("L'Enfant",-100,0)],['Change: Takoma to Eastern Market',near('Takoma',200,0),near('Eastern Market',-200,0)],
  ['Change: Anacostia to Bethesda',near('Anacostia',0,300),near('Bethesda',0,-200)],['Nearly there',near('Metro Center',150,0),near('Metro Center',-250,-100)],
  ['One stop',near('Archives',0,0),near('Gallery',0,0)],
  ['Red, there by 9',near('Bethesda',300,100),near('Dupont',-150,200),'09:00'],['Change, there by 6:30 PM',near('Takoma',200,0),near('Eastern Market',-200,0),'18:30'],['Quincy Pl to SEC, there by 11:45 PM',HOME,SEC,'23:45'],['Blue, there by 5:15 AM',near('Van Dorn',200,0),near('Pentagon',100,0),'05:15']].map(([name,from,ll,by])=>({name,from,pl:{name,ll,by}})).filter((t,i)=>i%parts===part);
const m=x=>out.clock(x);
// Every rule, as a check on one answer and the one before it. Returns what is wrong.
function check(t,r,was,now,feedMoved){
  const bad=[],no=(c,s)=>c||bad.push(s),w=out.words(r);
  if(r.kind==='wait'||r.kind==='down'){no(false,'no answer with everything loaded');return bad}
  if(r.kind==='walk'){
    no(r.why!=='none'||!r.next||r.next.leave-now>85,'says no train runs, but one leaves in '+(r.next&&r.next.leave-now));
    no(r.why!=='near'||r.foot<=45,'walk of '+r.foot+' min called near');
    no(/Walk/.test(w.big),'walk not named: '+w.big);
  }else{
    // the steps add up
    let at=r.leave+r.walk+r.down;no(r.legs[0].dep-at===r.spare&&r.spare>0,'does not reach the platform with time to spare');
    r.legs.forEach((l,n)=>{no(l.arr>l.dep,'ride takes no time');if(n){no(l.dep-r.legs[n-1].arr>=1,'no time to change');no(l.from===r.legs[n-1].to,'changes at two places')}});
    no(r.legs.at(-1).arr+r.up+r.walkOn===r.arrive,'end does not add up');no(r.arrive-r.leave===r.total,'total is off');
    no(r.leave>now-r.spare,'train already gone');
    no(!/Walk/.test(w.big),'walk in the headline while a train runs');
    if(r.next){no(r.next.leave>=r.leave+4,'next chance only '+(r.next.leave-r.leave)+' min after');no(r.next.leave>=now+3,'next chance in '+(r.next.leave-now));no(r.next.arrive>r.arrive,'next chance is no later');no(!w.next||!/in [01] min/.test(w.next+w.nextLong),'words: '+w.nextLong)}
    no(r.next||r.last,'no next chance and not called the last');
    if(r.due!==null&&!r.late)no(r.arrive<=r.due&&r.by>r.arrive,'called on time, but is not');if(r.late)no(/late/.test(w.arrive),'late and not said');
    if(!r.idle)no(r.leave-now<=95||r.due!==null,'train is '+(r.leave-now)+' min away');
  }
  no(!/undefined|NaN|null|Invalid/.test(JSON.stringify(w)),'broken words '+JSON.stringify(w));
  // no change without a reason
  if(was&&was.due!==r.due)was=null; // on to the next day's time to be there by
  if(was&&was.kind==='train'&&r.kind==='train'&&r.legs[0].dep!==was.legs[0].dep){
    const gone=was.leave<=now-was.spare,better=r.arrive+r.legs.length<=was.arrive+was.legs.length-3||r.due!==null&&r.by<=r.due&&r.leave>=was.leave+3; // sooner there, or later out of the door and still on time
    if(!gone&&!better&&!feedMoved)bad.push(`jumped from ${m(was.legs[0].dep)} to ${m(r.legs[0].dep)}`+(process.env.WHY?JSON.stringify([was,r].map(x=>[x.st.name,x.leave-now,x.arrive-now,x.idle,x.legs.map(l=>[l.line,l.from.name,l.dep-now,l.to.name,l.arr-now,l.live])])):''));
    if(gone&&was.next&&r.leave>was.next.leave+2&&r.arrive>was.next.arrive+2&&!feedMoved)bad.push(`promised ${m(was.next.leave)}, then gave ${m(r.leave)}`);
  }
  if(was&&was.kind!==r.kind&&!feedMoved&&!(was.kind==='train'&&r.why==='none')&&!(was.why==='none'))bad.push(`${was.kind} became ${r.kind}`);
  return bad;
}
const tally={checks:0,bad:{},kinds:{},jumps:{}};
function look(state){
  const now=out.ttNow();out.fresh();
  for(const t of TRIPS){
    const was=state.get(t),r=out.plan(t.from,t.pl);
    const k=t.name;tally.checks++;tally.kinds[r.kind+(r.why?'/'+r.why:'')+(r.last?'/last':'')+(r.legs?.length>1?'/change':'')+(r.legs?.[0]?.live?'/live':'')]??=0;tally.kinds[r.kind+(r.why?'/'+r.why:'')+(r.last?'/last':'')+(r.legs?.length>1?'/change':'')+(r.legs?.[0]?.live?'/live':'')]++;
    // did a train in the last answer get retimed or dropped, by WMATA's list?
    const there=l=>out.ttTrains(l.from,l.dep,l.dep).some(x=>{const j=x.hop.trip.stops.findIndex((p,j)=>j>x.hop.i&&out.ttStation(p)===l.to);return x.hop.trip.line===l.line&&j>0&&x.hop.trip.times[j]+x.late===l.arr});
    const moved=was?.kind==='train'&&(was.kind!==r.kind||was.legs[0].dep!==r.legs[0].dep)&&![...was.legs,...(was.next?.legs||[])].filter(l=>l.dep>=now).every(there);
    for(const b of check(t,r,was,now,moved)){const key=b.replace(/\d+:\d+ [AP]M|\d+/g,'#');(tally.bad[key]??=[]).push(`${m(now)} ${t.name}: ${b}`)}
    if(moved)tally.jumps[t.name]=(tally.jumps[t.name]||0)+1;
    state.set(t,r);
  }
}
function report(){
  console.log(tally.checks,'answers checked',JSON.stringify(tally.kinds));console.log('retimed by WMATA:',JSON.stringify(tally.jumps));
  let n=0;for(const k in tally.bad){n+=tally.bad[k].length;console.log('FAIL',tally.bad[k].length,k,'\n   ',tally.bad[k].slice(0,4).join('\n    '))}
  console.log(n?n+' broke a rule':'every rule kept');return n;
}
// A list like WMATA's, made from trains whose true times are known: the next three on each platform, whole minutes
function made(truth,at){
  const now=out.ttNow()+clockMs%60000/60000,list=[];
  for(const[key,l]of truth){const[code,group]=key.split('|');let n=0;
    for(const x of l){const min=x.t-now;if(min<-.4||min>45)continue;if(++n>3)break;
      list.push({LocationCode:code,Group:group,Line:x.line,DestinationCode:x.dest,DestinationName:byCode[x.dest]?.name,Min:min<.3?'BRD':min<.8?'ARR':String(Math.floor(min)),Car:'8'})}}
  return list;
}
(async()=>{
  out.setTT(TT);
  const settle=async()=>{for(let i=0;i<40;i++){out.fresh();if(TRIPS.every(t=>out.plan(t.from,t.pl).kind!=='wait'))return;await new Promise(r=>setTimeout(r,50))}throw Error('walks never settled')};
  const state=new Map();
  if(mode==='at'){ // one moment, by the timetable: node tools/leavecheck.js at 2026-12-26T19:34:00-05:00
    clockMs=Date.parse(process.argv[3]);await settle();
    for(const t of TRIPS){const x=out.plan(t.from,t.pl);console.log(t.name,'\n   ',JSON.stringify(out.words(x)),'\n   ',(x.st?.name||'')+' walk '+x.walk+'+'+x.down,x.legs?.map(l=>l.line+' '+m(l.dep)+' '+l.from.name+' > '+l.to.name+' '+m(l.arr)).join(', '),'walk '+(x.up+x.walkOn))}
  }
  if(mode==='day'){
    let seed=arg;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
    for(const day of[process.argv[4]||Object.keys(TT.days)[2]]){
      const midnight=Date.UTC(+day.slice(0,4),+day.slice(4,6)-1,+day.slice(6))+5*3600000;clockMs=midnight+4*3600000;await settle();state.clear();out.forget();
      // the truth: every train of the day with its own lateness, wandering as it goes; one in forty never runs
      const truth=new Map(),seen=new Set();
      for(const l of out.ttDay().from.values())for(const h of l)if(!seen.has(h.trip)){seen.add(h.trip);if(rnd()<.025)continue;let late=rnd()<.15?rnd()*8:rnd()*2.4-.7;
        h.trip.stops.forEach((p,i)=>{late+=(rnd()-.5)*.6;if(i===h.trip.stops.length-1)return;const k=p.split('_')[1]+'|'+(h.trip.stops[i+1]>p?1:2);(truth.get(k)||truth.set(k,[]).get(k)).push({t:h.trip.times[i]+late,line:h.trip.line,dest:h.trip.stops.at(-1).split('_')[1]})})}
      for(const l of truth.values())l.sort((a,b)=>a.t-b.t);
      for(let min=4*60;min<26.5*60;min++){
        clockMs=midnight+min*60000+Math.floor(rnd()*59000);
        const gap=min%200>190; // now and then WMATA's list stops coming
        if(!gap)out.feed(made(truth),clockMs-Math.floor(rnd()*20000));
        look(state);
      }
    }
    process.exitCode=report()?1:0;
  }
  if(mode==='real'){
    // Also: someone who walks out the door the moment the card says Leave Now, do they get to the platform before that
    // train goes? A train showing BRD or ARR at the station is there. Only counts are written out, not WMATA's data.
    const end=Date.now()+arg*60000,left=[],there=new Map();let looked=0,sampled=0;const odd={},way={};const said=[];let polls=0,fails=0;
    clockMs=Date.now();await settle();
    // every end of the line whose trains go from l.from to l.to
    const does=l=>[...new Set((out.ttDay().from.get(l.from)||[]).filter(h=>h.trip.line===l.line&&h.trip.stops.slice(h.i+1).some(p=>out.ttStation(p)===l.to)).map(h=>l.from.name+l.line+h.trip.dest.name))];
    const after=l=>{const h=(out.ttDay().from.get(l.from)||[]).find(h=>h.trip.line===l.line&&h.trip.dest===l.dest&&h.i<h.trip.stops.length-2);if(!h)return null;
      const st=out.ttStation(h.trip.stops[h.i+1]);return{run:h.trip.times[h.i+1]-h.trip.times[h.i],ks:st===l.to?[st.name+l.line+l.dest.name]:does({...l,from:st})}};
    const runsOf=k=>{const runs=[];for(const t of there.get(k)||[])runs.length&&t-runs.at(-1)[1]<100000?runs.at(-1)[1]=t:runs.push([t,t]);return runs};
    const write=()=>{
      // Trains that would do, whatever name WMATA gives their end: same line, and they reach the stop to get off at.
      // Early or late, a boarding counts only if it is seen after you reach the platform; anything else is a miss,
      // and a station whose list never shows that line boarding is counted apart, not left out quietly.
      const by={},miss=[],blind=[];let ends=0;
      for(const x of left){if(x.dep>Date.now()-25*60000)continue;
        let runs=x.ks.flatMap(runsOf);
        if(!runs.some(v=>Math.abs(v[1]-x.dep)<25*60000)&&x.then){runs=x.then.ks.flatMap(runsOf).map(v=>v.map(t=>t-x.then.run*60000));ends++} // the end of a line never shows boarding: judged from the next stop
        runs.sort((a,b)=>a[0]-b[0]);const around=runs.filter(v=>Math.abs(v[1]-x.dep)<25*60000);
        if(!around.length){blind.push(x.name);continue}
        const got=runs.find(v=>v[1]+20000>=x.platform),late=got?(got[1]-x.dep)/60000:99,b=by[x.line]??={n:0,ok:0,wait:[]};b.n++;
        if(late<=5){b.ok++;b.wait.push(Math.max(0,(got[1]-x.platform)/60000))}
        else miss.push(`${x.name} ${x.live?'live':'scheduled'}: next train ${late>98?'never seen':late.toFixed(1)+' min after the time given'}; others at ${around.map(v=>((v[1]-x.dep)/60000).toFixed(1)).join(', ')}`)}
      const mid=a=>a.sort((x,y)=>x-y)[a.length>>1]?.toFixed(1),all=Object.values(by),sum=f=>all.reduce((n,b)=>n+f(b),0);
      // how early or late trains go, against the time the card would have given: minutes, for the worst 2, 5, 10, 50, 90 and 95 in 100
      const bins={};for(const x of said){if(x.dep>Date.now()-10*60000)continue;const l=runsOf(x.k);let b=null;for(const v of l)if(!b||Math.abs(v[1]-x.dep)<Math.abs(b[1]-x.dep))b=v;
        if(!b||Math.abs(b[1]-x.dep)>9*60000)continue;const h=x.ride?'ride':x.ahead<8?'1-8':x.ahead<16?'8-16':'16-30';for(const line of[x.line,'all'])((bins[`${line} ${x.live?'live':'sched'} ${h}`])??=[]).push((b[1]-x.dep)/60000)}
      const table=Object.keys(bins).sort().map(k=>{const v=bins[k].sort((a,b)=>a-b);return`${k}: n ${v.length}, `+[.02,.05,.1,.5,.9,.95].map(q=>v[Math.floor(q*(v.length-1))].toFixed(1)).join(' ')});
      const text=[`${polls} readings, ${fails} failed`,`Left when told, and on a train within 5 min of the time given: ${sum(b=>b.ok)} of ${sum(b=>b.n)}; ${blind.length} could not be judged; ${ends} judged from the stop after the end of a line${blind.length?' ('+[...new Set(blind.map(x=>x.replace(/ \d+:.*/,'')))].join('; ')+')':''}`,...Object.keys(by).map(l=>`${l}: ${by[l].ok} of ${by[l].n}, middle wait on the platform ${mid(by[l].wait)} min`),...miss,`names not understood: ${JSON.stringify(odd)}`,`WMATA's group against the direction: ${JSON.stringify(way)}`,...table];
      const log=console.log;console.log=(...a)=>text.push(a.join(' '));report();console.log=log;fs.writeFileSync(process.argv[4]||'leavecheck.txt',text.join('\n')+'\n');
    };
    while(Date.now()<end){
      const t0=Date.now();clockMs=t0;
      try{
        const d=await(await fetch('https://metro-planes.jj-willis11.workers.dev/wmata',{headers:{origin:'https://jjwillis111.github.io'},signal:AbortSignal.timeout(12000)})).json();
        if(!Array.isArray(d.predictions))throw 0;const at=Math.min(Date.now(),d.at||Date.now());clockMs=Date.now();out.feed(d.predictions,at);polls++;
        for(const p of d.predictions){const a=byCode[p.LocationCode],b=byCode[p.DestinationCode]||out.namedStation(p.Line,p.DestinationName||p.Destination),h=a&&b&&out.headingTo(p.Line,a,b);if(h===0||h===1){const k=p.Line+(h===(p.Group==='1'?1:0)?' group fits':' group is backwards');way[k]=(way[k]||0)+1}}
        for(const p of d.predictions)if(p.Min==='BRD'||p.Min==='ARR'){const st=byCode[p.LocationCode],to=byCode[p.DestinationCode]||out.namedStation(p.Line,p.DestinationName||p.Destination);if(!st)continue;
          if(!to&&/last/i.test(p.DestinationName||p.Destination)){const ends=new Set((out.ttDay().from.get(st)||[]).filter(h=>h.trip.line===p.Line&&h.trip.dest&&out.headingTo(p.Line,st,h.trip.dest)===(p.Group==='1'?1:0)).map(h=>h.trip.dest.name));for(const e of ends){const k=st.name+p.Line+e;(there.get(k)||there.set(k,[]).get(k)).push(at)}continue}
          if(!to){odd[p.Line+' '+(p.DestinationName||p.Destination)]=(odd[p.Line+' '+(p.DestinationName||p.Destination)]||0)+1;continue}const k=st.name+p.Line+to.name;(there.get(k)||there.set(k,[]).get(k)).push(at)}
      }catch{fails++}
      if(!sampled||clockMs-sampled>=60000){sampled=clockMs;const now=out.ttNow(),zero=clockMs-now*60000-clockMs%60000;
        for(const st of stations)for(const x of out.ttTrains(st,now+1,now+30))said.push({k:st.name+x.hop.trip.line+x.hop.trip.dest.name,line:x.hop.trip.line,live:x.live,dep:zero+x.dep*60000,ahead:(zero+x.dep*60000-clockMs)/60000});
        // and where the same train should be eight stops on: how true an arrival time is
        for(const st of stations)for(const x of out.ttTrains(st,now+1,now+12)){const h=x.hop,j=h.i+8,e=h.trip.stops[j];if(e&&j<h.trip.stops.length-1)said.push({k:out.ttStation(e).name+h.trip.line+h.trip.dest.name,line:h.trip.line,live:x.live,ride:1,dep:zero+(h.trip.times[j]+x.late)*60000,ahead:0})}}
      const before=new Map(state);look(state);
      for(const t of TRIPS){const r=state.get(t),b=before.get(t);if(r?.kind!=='train'||b?.kind!=='train'||t.pl.by)continue;
        const now=out.ttNow(),zero=clockMs-now*60000-clockMs%60000,go=x=>x.leave-now-clockMs%60000/60000;
        if(go(r)<1&&!left.some(x=>x.t===t&&Math.abs(x.dep-(zero+r.legs[0].dep*60000))<3*60000)&&b.legs[0].line===r.legs[0].line&&Math.abs(b.legs[0].dep-r.legs[0].dep)<=2&&b.leave-now>=1)
          left.push({t,name:`${t.name} ${m(r.legs[0].dep)}`,live:r.legs[0].live,line:r.legs[0].line,ks:does(r.legs[0]),then:after(r.legs[0]),dep:zero+r.legs[0].dep*60000,platform:clockMs+(r.walk+r.down)*60000})}
      if(Date.now()-looked>5*60000){looked=Date.now();write()}
      await new Promise(r=>setTimeout(r,Math.max(1000,20000-(Date.now()-t0))));
    }
    write();
  }
})();
