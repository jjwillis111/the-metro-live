// ── Amtrak, MARC and VRE, off until switched on ───────────────────
// Real reports only: Amtrak's trains from Amtraker (an unofficial copy of Amtrak's own tracker, a new position every few
// minutes), MARC's and VRE's from their own feeds by way of relay/worker.js. A report is already old when it arrives, so
// a moving train runs on along real track (data/rail.json, tools/rail.py) from its last report at the speed that report
// gave: never past its next stop, never for more than RUN_ON seconds, and its card says which part is worked out.
let railOn=store.get('rail',false),railTimer=0,railBusy=false,railNote='',railCredit=false,railOpen=null,railTick=0,railDrawn=0;
const TRIPS=GEO.TRIPS,trackLines={};
// The track's own line, not the buses': theirs is eased onto the drawn streets, which a railroad must not be.
function trackLine(pts){ // pixels of the whole world at zoom 0, and metres along it from Union Station
  const q=pts.map(p=>map.project(p,0)),n=q.length,x=Float64Array.from(q,p=>p.x),y=Float64Array.from(q,p=>p.y),d=new Float64Array(n);
  for(let i=1;i<n;i++)d[i]=d[i-1]+Math.hypot(x[i]-x[i-1],y[i]-y[i-1])*WORLD;
  return{x,y,d,n};
}
function along(t,d){
  let lo=0,hi=t.n-1;while(hi-lo>1){const m=lo+hi>>1;t.d[m]<=d?lo=m:hi=m}
  const f=Math.max(0,Math.min(1,(d-t.d[lo])/(t.d[hi]-t.d[lo]||1)));return[t.x[lo]+(t.x[hi]-t.x[lo])*f,t.y[lo]+(t.y[hi]-t.y[lo])*f];
}
for(const[k,v]of Object.entries(GEO.RAIL.lines))trackLines[k]=trackLine(v);
const riders=new Map(),ridersGone=new Set();
const RAIL_HUE={amtrak:'#2463ad',marc:'#f28c1c',vre:'#c9303c'},RAIL_NAME={amtrak:'Amtrak',marc:'MARC',vre:'VRE'};
const AMTRAKER='https://api.amtraker.com/v3/trains';
map.createPane('rails').style.cssText+='z-index:384;pointer-events:none'; // the track, under Metro's lines
map.createPane('railtrains').style.cssText+='z-index:445;pointer-events:none'; // under the names and landmarks, so Union Station stands in front of its trains
const trackCv=map.getPane('rails').appendChild(document.createElement('canvas')),trackInk=trackCv.getContext('2d');
const railCv=map.getPane('railtrains').appendChild(document.createElement('canvas')),railInk=railCv.getContext('2d');
let trackShow=0;

// ── Their pictures: side on, driving toward +x, in a box 40 long ──
// An engine and a coach for each map's own time. 'hue' is the railroad's colour.
const RAIL_COLOR={
  modern:pick({line:'#0b1120',body:'#e6ebf2',dark:'#3a4558',glass:'#22304c',wheel:'#0b1120',lamp:'#fff3bf'},{line:'#000',body:'#cfc8bf',dark:'#4a3f37',glass:'#1f1915',wheel:'#2c231d',lamp:'#fff3bf'}),
  pictorial:pick({line:'#22160d',body:'#fbf0d2',dark:'#3b2c22',glass:'#f7e3a6',wheel:'#8a2f1f',lamp:'#f4cf5b'},{line:'#000',body:'#d9c9a4',dark:'#5a4636',glass:'#f7e3a6',wheel:'#8a4a34',lamp:'#f4cf5b'}),
  survey:pick({line:'#2b1d14',body:'#e2c09a',dark:'#4a3222',glass:'#2b1d14',wheel:'#8a5a36',lamp:'#f0d8b4'},{line:'#000',body:'#c79f72',dark:'#5a4029',glass:'#1a1009',wheel:'#8a6841',lamp:'#ecd0ac'}),
  fifties:pick({line:'#39414a',body:'#eef3f4',dark:'#66727c',glass:'#2b343c',wheel:'#39414a',lamp:'#ffe58a'},{line:'#000',body:'#c9d2d6',dark:'#4a555e',glass:'#ffe9a8',wheel:'#222a30',lamp:'#ffe58a'})}[LOOK];
const wheels=(r,y,...xs)=>['wheel',xs.map(x=>disc(x,y,r)).join('')];
const windows=(x,n,y,w,h,gap)=>['glass',Array.from({length:n},(_,i)=>`M${x+i*(w+gap)} ${y}h${w}v${h}h${-w}Z`).join('')];
const RAIL_ART={
  modern:{engine:[['body','M-20 -7H9Q17 -6 20 2V5H-20Z'],['hue','M-20 0H18.6L20 3H-20Z','flat'],['glass','M9 -5Q14 -4 16.5 -1H9Z'],['dark','M-13 -9.5H-1V-7H-13Z'],windows(-17,4,-4.5,3,2.6,2.2),wheels(2.7,6.6,-14,-8,8,14),['lamp',disc(18.6,3.6,1),'flat']],
    coach:[['body','M-20 -7H20V5H-20Z'],['hue','M-20 1H20V3.6H-20Z','flat'],windows(-17,7,-4.5,3.6,4,1.7),wheels(2.7,6.6,-14,-8,8,14)]},
  // 1926: a steam locomotive and a clerestory coach
  pictorial:{engine:[['dark','M-6 -4H14Q17 -4 17 0V3H-6Z'],['dark','M10 -10H14V-4H10Z'],['dark','M1 -6.5Q3.5 -8 6 -6.5V-4H1Z'],['hue','M-19 -9H-6V4H-19Z'],['dark','M-20 -11H-5V-9H-20Z'],windows(-16.5,2,-7,3.6,4,1.8),['hue','M-6 2H18V4H-6Z','flat'],['dark','M16 4L21 8H15Z'],wheels(4,5.4,-12,-2,7),wheels(2.3,7,15),['lamp',disc(17.6,-1.6,1.4),'flat']],
    coach:[['hue','M-19 -6H19V5H-19Z'],['dark','M-20 -7.5H20V-6H-20ZM-13 -10H13V-7.5H-13Z'],windows(-16.5,6,-3.8,3.6,4.6,2),wheels(2.8,6.8,-14,-8,8,14)]},
  // 1801: the newest thing there was, a high-pressure engine with a great flywheel, drawing open carriages
  survey:{engine:[['wood','M-15 1H15V4H-15Z'],['dark','M-10 -6H10Q13 -2.5 10 1H-10Z'],['dark','M6 -13H9V-6H6Z'],['hue','M-10 -4H-7V1H-10ZM1 -6H4V1H1Z','flat'],['','M-9 -6L-1 -10M-12 -2a7 7 0 1 0 .1 0M-12 -2V12M-19 5H-5M-17 0L-7 10M-7 0L-17 10'],wheels(4,6,2,12)],
    coach:[['body','M-17 -4H17L15 3H-15Z'],['hue','M-18 -5.5H18V-3.5H-18Z'],['','M-12 -5.5V-10M12 -5.5V-10M-16 -10H16M-21 1H-16M16 1H21'],windows(-12,4,-2,4,3,2.7),wheels(3.8,6,-10,10)]},
  // 1950s: a streamlined diesel and a fluted coach
  fifties:{engine:[['body','M-20 -7H5Q17 -7 20 3Q20.5 5.5 17 5.5H-20Z'],['hue','M-20 -.5H8Q15 0 18 5.5H-20Z','flat'],['glass','M6 -5.5Q11 -5 13 -2.5H6Z'],['dark','M-20 -7H-4V-5.4H-20Z','flat'],windows(-16,3,-4.4,3.2,2.8,3),wheels(2.8,6.8,-14,-8,7,13),['lamp',disc(19,2,1.1),'flat']],
    coach:[['body','M-19 -7Q0 -9 19 -7V5H-19Z'],['hue','M-19 1.2H19V5H-19Z','flat'],['','M-19 2.6H19'],windows(-16.5,6,-4.4,4,4,1.8),wheels(2.8,6.8,-13,-8,8,13)]}}[LOOK];
const railPics=new Map();
function railPic(sys,part,l,dpr){ // inked once at each size, then stamped
  const key=[sys,part,l,dpr].join();let c=railPics.get(key);if(c)return c;
  if(railPics.size>90)railPics.clear();
  const ink={...RAIL_COLOR,hue:RAIL_HUE[sys],wood:NIGHT?'#6f4e2f':'#8a5a36'},art=RAIL_ART[part].map(([f,d,flat])=>[ink[f],new Path2D(d),flat]);
  const k=l/40*dpr*1.5;c=document.createElement('canvas');c.width=Math.ceil(48*k);c.height=Math.ceil(32*k);
  const g=c.getContext('2d');g.scale(k,k);g.translate(24,16);g.lineJoin=g.lineCap='round';g.strokeStyle=RAIL_COLOR.line;
  g.lineWidth=3.2;for(const[f,p,flat]of art)if(!flat)g.stroke(p);
  g.lineWidth=l<22?.8:1.1;for(const[f,p,flat]of art){if(f){g.fillStyle=f;g.fill(p)}if(!flat)g.stroke(p)}
  railPics.set(key,c);return c;
}

// ── The track under them ──
const TRACK_INK={modern:pick('#8f9bb3','#85766a'),pictorial:pick('#4a3426','#8a6c48'),survey:pick('#2b1d14','#8a6a48'),fifties:pick('#4f5a63','#66737c')}[LOOK];
let trackAt=null;
function drawTrack(){
  const size=map.getSize();if(!size.x)return;
  if(!trackShow){trackInk.setTransform(1,0,0,1,0,0);trackInk.clearRect(0,0,trackCv.width,trackCv.height);trackAt=null;return}
  const room=lineRoom(),W=size.x+2*room.x,H=size.y+2*room.y,dpr=Math.min(devicePixelRatio||1,2),w=Math.round(W*dpr),h=Math.round(H*dpr),z=map.getZoom(),s=2**z;
  if(trackCv.width!==w||trackCv.height!==h){trackCv.width=w;trackCv.height=h;trackCv.style.width=W+'px';trackCv.style.height=H+'px'}
  trackAt=map.containerPointToLayerPoint([-room.x,-room.y]);L.DomUtil.setPosition(trackCv,trackAt);
  const g=trackInk,o=map.getPixelOrigin().add(trackAt);g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const path=new Path2D();
  for(const t of Object.values(trackLines))for(let i=0;i<t.n;i++){const x=t.x[i]*s-o.x,y=t.y[i]*s-o.y;i?path.lineTo(x,y):path.moveTo(x,y)}
  g.strokeStyle=TRACK_INK;g.lineJoin='round';g.globalAlpha=soft(trackShow)*.75;
  g.lineWidth=z<12?1:1.3;g.stroke(path);
  g.lineWidth=z<12?3.6:z<14?5:7;g.setLineDash([1.4,z<12?4:6]);g.stroke(path);g.setLineDash([]); // ties, as a map marks a railroad
  drawPathOf(g,o,s);
}

// ── Where a tapped train has come from and is going, along the track, as far as the map reaches ──
function onTrack(key,ll){const q=map.project(ll,0),s=snap(trackLines[key],q.x,q.y);return s.off<600?s.d:null}
function railPath(r){
  if(!r.key)return null;const end=k=>trackLines[k].d[trackLines[k].n-1];
  if(r.sys!=='amtrak'){ // one line, from its first call to its last
    const place=c=>c?onTrack(r.key,TRIPS.places[c[0]]):null,a=place(r.calls[0]),b=place(r.calls.at(-1));
    const from=a??(r.inbound?end(r.key):0),to=b??(r.inbound?0:end(r.key));
    return{back:[[r.key,from,r.d]],ahead:[[r.key,r.d,to]]};
  }
  // Amtrak runs through Union Station: in along one line and out along another, told apart by the stations either side
  const w=r.calls.findIndex(c=>c.code==='WAS');if(w<0)return null;
  const lineOf=list=>list.map(c=>TRIPS.amtrak[c.code]?.[2]).find(Boolean),before=r.calls.slice(0,w).reverse(),after=r.calls.slice(w+1),inKey=lineOf(before),outKey=lineOf(after);
  const reach=(k,code)=>{const p=TRIPS.amtrak[code]?.[1];return(p&&onTrack(k,p))??end(k)}; // to its first or last station, or the map's edge
  const gone=r.calls[w].state==='Departed',k=gone?outKey:inKey;
  if(!k)return null;
  const d=k===r.key?r.d:onTrack(k,map.unproject([r.x,r.y],0));if(d===null)return null;
  return gone?{back:[...(inKey?[[inKey,reach(inKey,r.from),0]]:[]),[k,0,d]],ahead:[[k,d,reach(k,r.dest)]]}
    :{back:[[k,reach(k,r.from),d]],ahead:[[k,d,0],...(outKey?[[outKey,0,reach(outKey,r.dest)]]:[])]};
}
function drawPathOf(g,o,s){
  const path=railOpen&&railPath(railOpen);if(!path)return;
  const trace=parts=>{g.beginPath();for(const[k,a,b]of parts){
    const t=trackLines[k],p=along(t,a),q=along(t,b),lo=Math.min(a,b),hi=Math.max(a,b),mid=[];
    for(let i=0;i<t.n;i++)if(t.d[i]>lo&&t.d[i]<hi)mid.push([t.x[i],t.y[i]]);
    if(a>b)mid.reverse();[p,...mid,q].forEach(([x,y],i)=>i?g.lineTo(x*s-o.x,y*s-o.y):g.moveTo(x*s-o.x,y*s-o.y));
  }g.stroke()};
  g.lineJoin=g.lineCap='round';g.strokeStyle=RAIL_HUE[railOpen.sys];
  g.globalAlpha=.9;g.lineWidth=5;trace(path.back); // where it has been
  g.lineWidth=3.5;g.setLineDash([2,9]);trace(path.ahead);g.setLineDash([]);g.globalAlpha=1; // where it is going
}

// ── Reports ──
function snap(t,x,y){ // metres along a track, and how far off it
  let best=1e9,at=0;
  for(let i=1;i<t.n;i++){
    const X=t.x[i]-t.x[i-1],Y=t.y[i]-t.y[i-1],s=X*X+Y*Y,f=s?Math.max(0,Math.min(1,((x-t.x[i-1])*X+(y-t.y[i-1])*Y)/s)):0,off=Math.hypot(x-t.x[i-1]-f*X,y-t.y[i-1]-f*Y);
    if(off<best){best=off;at=t.d[i-1]+f*(t.d[i]-t.d[i-1])}
  }
  return{d:at,off:best*WORLD};
}
const HEADING={N:0,NE:45,E:90,SE:135,S:180,SW:225,W:270,NW:315};
function setRider(r){ // a new report
  const q=map.project(r.ll,0),now=performance.now(),mine=r.sys==='marc'?['penn','camden','brunswick']:r.sys==='vre'?['fred','manassas']:Object.keys(trackLines);
  let key=null,at=null;
  if(r.key&&mine.includes(r.key)){const s=snap(trackLines[r.key],q.x,q.y);if(s.off<60){key=r.key;at=s}} // stays on its line where lines share track
  if(!key)for(const k of mine){const s=snap(trackLines[k],q.x,q.y);if(s.off<250&&(!at||s.off<at.off)){key=k;at=s}}
  const far=r.set?Math.hypot(q.x-r.x,q.y-r.y)*WORLD:0,since=r.set?Math.max(0,(r.heard-r.was)/1000):0;
  const jump=far>Math.max(5000,since*70); // faster than any train here: somewhere else altogether
  if(jump)fadeAcross(r);
  if(key){
    const t=trackLines[key];let from=null;
    if(r.set&&!jump&&r.key){if(key===r.key)from=r.d;else{const s=snap(t,r.x,r.y);if(s.off<250)from=s.d}}
    const moved=r.set&&!jump&&key===r.key?at.d-r.at:0;
    if(Math.abs(moved)>60){r.way=Math.sign(moved);r.sure=true}
    else if(key!==r.key||r.way===undefined){ // first seen on this line: its compass heading against the track's
      let c=0;if(r.bearing!==null){const p=along(t,Math.max(0,at.d-200)),n=along(t,at.d+200);c=Math.cos(Math.atan2(n[0]-p[0],p[1]-n[1])-r.bearing*Math.PI/180)}
      r.sure=Math.abs(c)>.5;r.way=r.sure?Math.sign(c):r.inbound?-1:1;
    }
    r.pace=r.mph!==null?r.mph/2.23694:since>0?Math.abs(moved)/since:0; // metres a second, as last reported
    r.key=key;r.at=at.d;r.stop=stopAhead(r,t);
    const goal=runOn(r,Date.now());
    // carry on from where it is drawn; only one drawn a long way from the truth is faded across to it
    if(from===null||tooFar((goal-from)*r.way)){fadeAcross(r);r.d=goal}else r.d=from;
  }else{ // off the track we have: from its last report to its newest, and no further
    r.takes=r.set&&!jump?Math.max(8000,Math.min(240000,since*1000)):0;r.left=now;
    r.x0=r.takes?r.x:q.x;r.y0=r.takes?r.y:q.y;r.x1=q.x;r.y1=q.y;r.key=null;
  }
  r.drawn=now;if(!r.set){r.set=true;r.show=0}
  riderSpot(r);
}
// moved a long way at once: the drawing where it was fades out as the train fades in where it is, so nothing blinks
function fadeAcross(r){if(r.set&&r.show>0)ridersGone.add({...r,tag:null});r.show=0}
// Drawn too far out to make up by changing pace. Ahead of the truth it can only wait or crawl, so that is given up on
// sooner than being behind, which it makes up by running faster.
const tooFar=gap=>gap<-4000||gap>6000;
const RUN_ON=300; // seconds a train is run on past a report; after that it waits, and its card says the report is old
// the first station it calls at beyond its last report, as metres along its line: it is never run past that
function stopAhead(r,t){
  const places=r.sys==='amtrak'?r.calls.filter(c=>c.state!=='Departed').map(c=>TRIPS.amtrak[c.code]?.[1]):r.calls.map(c=>TRIPS.places[c[0]]);
  let best=null;
  for(const ll of places){
    if(!ll)continue;const q=map.project(ll,0),s=snap(t,q.x,q.y),gap=(s.d-r.at)*r.way;
    if(s.off<600&&gap>-30&&(best===null||gap<(best-r.at)*r.way))best=s.d;
  }
  return best;
}
// How far an Amtrak train gets in t seconds with its stop `room` metres on: it holds its speed, then slows evenly into
// the stop. Its reports are minutes apart, and running it in at full speed drew it kilometres ahead of where it was,
// to be put back by the next one. BRAKE and the .95 above are fitted to recorded reports (2026-12-27).
const BRAKE=.1; // metres a second, each second
function runIn(v,room,t){
  if(!v)return 0;
  const need=v*v/(2*BRAKE);
  if(room>need){
    const cruise=(room-need)/v;if(t<=cruise)return v*t;
    const u=Math.min(t-cruise,v/BRAKE);return room-need+v*u-BRAKE*u*u/2;
  }
  const b=v*v/(2*room||1),u=Math.min(t,v/b);return Math.min(room,v*u-b*u*u/2); // already close in: it must slow harder
}
// where it should be by now, going by its last report
function runOn(r,now){
  if(r.still||!r.sure)return r.at;
  const t=Math.max(0,Math.min(RUN_ON,(now-r.heard)/1000)),room=r.stop===null?null:Math.max(0,(r.stop-r.at)*r.way);
  let ahead=r.pace*t;
  if(r.sys==='amtrak'&&room!==null)ahead=runIn(r.pace*.95,room,t);
  else if(room!==null)ahead=Math.min(ahead,room);
  return Math.max(0,Math.min(trackLines[r.key].d[trackLines[r.key].n-1],r.at+r.way*ahead));
}
function riderSpot(r){ // where its engine is, in pixels of the whole world at zoom 0
  const now=performance.now();
  if(r.key){
    const dt=Math.max(0,Math.min(1,(now-r.drawn)/1000)),wall=Date.now(),goal=runOn(r,wall),gap=(goal-r.d)*r.way;r.drawn=now;
    const speed=Math.abs(goal-runOn(r,wall-1000)),running=speed>.5; // false once it is stopped, at its next stop, or too long unheard
    // It keeps the speed it should have just now, a little over or under to close on where it should be. It never rolls
    // backwards, and one drawn ahead crawls on rather than standing still. Coming to a standstill it slows into it.
    const pace=running?Math.max(speed*.3,Math.min(speed*1.6+10,speed+gap/20)):gap>0?Math.min(Math.max(r.pace,15),Math.max(3,gap/5)):0;
    let step=running?pace*dt:Math.min(Math.max(0,gap),pace*dt);
    if(r.stop!==null&&(r.stop-r.d)*r.way>=0)step=Math.min(step,(r.stop-r.d)*r.way); // crawling never takes it past its stop
    if(tooFar(gap)){fadeAcross(r);r.d=goal}else r.d+=r.way*step;
    r.d=Math.max(0,Math.min(trackLines[r.key].d[trackLines[r.key].n-1],r.d));
    if(dt)r.going=step/dt>1;
    [r.x,r.y]=along(trackLines[r.key],r.d);
  }else{
    const u=r.takes?Math.min(1,(now-r.left)/r.takes):1,f=.7*u+.3*soft(u);r.going=u<1&&Math.hypot(r.x1-r.x0,r.y1-r.y0)*WORLD>5;
    r.x=r.x0+(r.x1-r.x0)*f;r.y=r.y0+(r.y1-r.y0)*f;
  }
}
const railLists={amtrak:[],marc:[],vre:[]},railGot={};
const inBox=(a,o)=>a>38.47&&a<39.33&&o>-77.66&&o<-76.42;
function fromAmtraker(j){
  const out=[];
  for(const list of Object.values(j))for(const t of list){
    if(t.trainState!=='Active'||(t.provider&&t.provider!=='Amtrak')||!inBox(t.lat,t.lon))continue;
    const i=(t.stations||[]).findIndex(s=>s.status==='Enroute'),next=t.stations?.[i],late=next&&next.arr&&next.schArr?Math.round((Date.parse(next.arr)-Date.parse(next.schArr))/60000):null;
    out.push({id:'a'+t.trainID,sys:'amtrak',number:t.trainNum,name:t.routeName,ll:[t.lat,t.lon],heard:Date.parse(t.lastValTS||t.updatedAt),bearing:HEADING[t.heading]??null,
      mph:Math.round(t.velocity||0),still:(t.velocity||0)<2,late,inbound:t.destCode==='WAS',to:t.destName,from:t.origCode,dest:t.destCode,
      calls:(t.stations||[]).map(s=>({code:s.code,name:s.name,state:s.status,arr:s.arr||s.schArr,dep:s.dep||s.schDep}))});
  }
  return out;
}
function fromFeed(sys,rows,at){
  return rows.filter(v=>inBox(v[2],v[3])).map(([trip,route,lat,lng,bearing,speed,age,late,next,last,car])=>{
    const number=(trip.match(/\d+/)||[car])[0],inbound=sys==='vre'?number%2===0:last==='11958',calls=TRIPS.trips[sys+trip]||[],upcoming=TRIPS.ids[sys+next];
    return{id:sys+trip,sys,number,name:sys==='vre'?(route==='4'?'Manassas Line':'Fredericksburg Line'):{11704:'Brunswick Line',11705:'Penn Line',11706:'Camden Line'}[route]||'',ll:[lat,lng],heard:at-age*1000,bearing:bearing===null?null:Math.round(bearing),
      mph:speed===null?null:Math.round(speed*2.23694),still:speed!==null&&speed<1,calls,upcoming,to:calls.length?calls.at(-1)[0]:sys==='vre'?(inbound?'Union Station':route==='4'?'Broad Run':'Spotsylvania'):TRIPS.ids[sys+last]||'',late:late===null?null:Math.round(late/60),inbound};
  });
}
function takeRail(){
  const now=Date.now(),seen=new Set();
  if(railOn)for(const sys in railLists)for(const n of railLists[sys]){
    if(now-n.heard>720000)continue; // silent for 12 minutes: not shown as though it were there
    seen.add(n.id);let r=riders.get(n.id);if(!r)riders.set(n.id,r={show:0,set:false});
    const fresh=!r.ll||r.ll[0]!==n.ll[0]||r.ll[1]!==n.ll[1]||r.heard!==n.heard,was=r.heard;
    Object.assign(r,n);
    if(fresh){r.was=was;setRider(r)}
  }
  for(const[id,r]of riders)if(!seen.has(id)){riders.delete(id);if(r.show>0)ridersGone.add(r)}
  countRail();
}
const riderPoint=r=>map.latLngToContainerPoint(map.unproject([r.x,r.y],0));
let railSeen=0; // how many are on the screen, for the header's count of everything live
function countRail(){
  const s=map.getSize();railSeen=0;for(const r of riders.values()){if(!r.set)continue;const p=riderPoint(r);if(p.x>0&&p.y>0&&p.x<s.x&&p.y<s.y)railSeen++}
  if(railOn)showRail(railNote||`${railSeen} ${railSeen===1?'Train':'Trains'}`);
  countLive();
}

// ── Drawing ──
let railAt=null;
function drawRail(){
  const size=map.getSize();if(!size.x)return;railDrawn=performance.now();
  const room=lineRoom(),W=size.x+2*room.x,H=size.y+2*room.y,dpr=Math.min(devicePixelRatio||1,2),w=Math.round(W*dpr),h=Math.round(H*dpr);
  if(railCv.width!==w||railCv.height!==h){railCv.width=w;railCv.height=h;railCv.style.width=W+'px';railCv.style.height=H+'px'}
  railAt=map.containerPointToLayerPoint([-room.x,-room.y]);L.DomUtil.setPosition(railCv,railAt);
  let g=railInk;const o=map.getPixelOrigin().add(railAt),z=map.getZoom(),s=2**z,l=railLong(z),gap=(l+1.2)/s,n=railCount(z),mpx=WORLD/s,tags=[];
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const was=tx;tx=g; // the puffs are art.js's, inked on whatever sheet it is handed
  const box=unionOn(railAt),inside=[];
  for(const r of[...ridersGone,...riders.values()]){
    if(!r.set||!r.show)continue;
    const x=r.x*s-o.x,y=r.y*s-o.y;if(x<-n*l-50||y<-n*l-50||x>W+n*l+50||y>H+n*l+50){r.cars=null;continue}
    let cars;
    if(r.key){
      const t=trackLines[r.key];
      cars=railCars(t.d[t.n-1],n,gap*WORLD,l*.42*mpx,r.d,r.way,d=>{
        const at=along(t,d);return[at[0]*s-o.x,at[1]*s-o.y];
      });
    }else{
      const g0=(r.bearing??90)*Math.PI/180;
      cars=Array.from({length:n},(_,i)=>{
        const k=((n-1)/2-i)*gap;
        return{x:(r.x+Math.sin(g0)*k)*s-o.x,y:(r.y-Math.cos(g0)*k)*s-o.y,g:g0-Math.PI/2};
      });
    }
    const ll=!r.key&&box?map.unproject([r.x,r.y],0):null,away=r.key?r.d:ll?metres([ll.lat,ll.lng],unionSite):Infinity;
    const clear=r.key?unionShow(r,away,box):(r.clear=1);
    if(clear<1&&!ridersGone.has(r))inside.push([r,soft(r.show)*(1-clear)]);
    r.cars=cars.map(c=>[(c.x+o.x)/s,(c.y+o.y)/s,c.g]);r.carsZoom=z;r.tag=null; // where they are on the whole world, for taps
    const seen=soft(r.show)*clear;if(seen<.01)continue;
    const mask=unionMask(railInk,box,cars,2*l+12,away);
    if(mask){g=mask.ink;tx=g}g.globalAlpha=seen;
    const up=rollOf(r,cars[0].g);
    for(let i=n-1;i>=0;i--){
      const c=cars[i],pic=railPic(r.sys,i?'coach':'engine',l,dpr),pw=pic.width/dpr/1.5,ph=pic.height/dpr/1.5;
      g.save();g.translate(c.x,c.y);g.rotate(c.g);g.scale(1,up);g.drawImage(pic,-pw/2,-ph/2,pw,ph);g.restore();
    }
    // smoke from the old engines while they run; steam, on every map, from one standing still
    r.puffing=ease(r.puffing||0,r.going&&(LOOK==='pictorial'||LOOK==='survey')?1:0,.05);r.halted=ease(r.halted||0,r.still&&!r.going?1:0,.04);
    const e=cars[0],plumes=Math.max(r.puffing,r.halted);
    if(plumes>.02&&z>=11){
      const k=l/40,stack=[e.x+Math.cos(e.g)*k*10,e.y+Math.sin(e.g)*k*10-k*11];
      for(let i=0;i<4;i++){const[f,a]=puffOf(r,'fume',i,4,.6,plumes);puff(stack[0]-(r.going?Math.cos(e.g)*f*l*.7:0),stack[1]-f*l*.6-(r.going?Math.sin(e.g)*f*l*.7:0),k*(3+f*6),a*thin(f)*seen,NIGHT?'#b9b2a8':'#fffaf0',NIGHT?null:'rgba(60,45,35,.45)')}
      g.globalAlpha=seen;
    }
    if(mask){mask.finish();g=railInk;tx=g}
    const top=cars.reduce((a,c)=>c.y<a.y?c:a);tags.push([r,top.x,top.y]); // the name sits over the highest car, clear of the rest
  }
  tx=was;
  const t=Math.max(0,Math.min(1,(z-13)*2)),fs=z>=15?11.5:10.5,taken=[]; // names, once there is room for them
  g.font=`700 ${fs}px ${F}`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=1;
  tags.sort((p,q)=>(q[0]===railOpen)-(p[0]===railOpen));
  for(const[r,x,y]of tags){
    const on=r===railOpen?1:t;if(!on||r.clear<.5)continue;
    const word=`${RAIL_NAME[r.sys]} ${r.number}`,bw=g.measureText(word).width+9,bh=fs+4,cy=y-l*.45-bh/2-2;
    if(taken.some(q=>Math.abs(q[0]-x)<(q[2]+bw)/2+1&&Math.abs(q[1]-cy)<bh+1))continue;taken.push([x,cy,bw]);r.tag=[(x+o.x)/s,(cy+o.y)/s,bw,bh];
    g.globalAlpha=soft(r.show)*soft(r.clear??1)*on;g.beginPath();g.roundRect(x-bw/2,cy-bh/2,bw,bh,3);g.fillStyle=RAIL_HUE[r.sys];g.fill();g.strokeStyle=RAIL_COLOR.line;g.stroke();g.fillStyle=r.sys==='marc'?'#1a0f05':'#fff';g.fillText(word,x,cy+.5);
  }
  railTags=[];
  if(box){let y=unionFoot(box);
    inside.sort((p,q)=>p[0].id>q[0].id?1:-1);
    railTags.hidden=inside.slice(3).map(a=>a[0]);
    const list=inside.length>4?[...inside.slice(0,3),[null,1]]:inside;
    for(const[r,a]of list){
      const word=r?`${RAIL_NAME[r.sys]} ${r.number}`:`+${inside.length-3} More`;g.font=`700 11px Arial,Helvetica,sans-serif`;const bw=Math.max(22,g.measureText(word).width+10),x=box.x+6;
      unionTag(g,x,y,word,r?RAIL_HUE[r.sys]:'#333',r?.sys==='marc'?'#1a0f05':'#fff',a);if(a>.5)railTags.push([x+railAt.x,y+railAt.y,bw,r]);y+=19;
    }
  }
  g.globalAlpha=1;
}
let railTags=[];
let railCardAt='',railLast=0;
function runRail(now){
  if(railOn||ridersGone.size||riders.size||trackShow)requestAnimationFrame(runRail);else{railTick=0;return}
  if(zooming())return;
  const dt=Math.min(250,now-railLast||16)/1000;
  const trackWant=railOn?1:0;
  if(trackShow!==trackWant){railLast=now;trackShow=ease(trackShow,trackWant,Math.min(250,now-(railDrawn||now)||16)/700);drawTrack()}
  const z=map.getZoom();let quick=ridersGone.size>0||trackShow!==trackWant,busy=false;
  for(const r of riders.values()){if(!r.set)continue;if(r.show<1)quick=true;if(r.going||r.still)busy=true}
  // far out a train moves a pixel in a second or more, so it is redrawn only as often as shows; steam needs more
  if(now-railDrawn<(quick?15:calm?1000:busy?Math.max(33,Math.min(250,WORLD/2**z/40*1000)):500))return;
  railLast=now;
  for(const r of ridersGone){r.show=ease(r.show,0,dt/.7);if(!r.show)ridersGone.delete(r)}
  for(const r of riders.values()){if(!r.set)continue;riderSpot(r);r.show=ease(r.show,1,dt/.7)}
  drawRail();
  if(railOpen){if(riders.get(railOpen.id)!==railOpen)map.closePopup(railCard);else{const p=map.unproject([railOpen.x,railOpen.y],0),q=map.latLngToLayerPoint(p).round()+'';if(q!==railCardAt){railCardAt=q;railCard.setLatLng(p);replace()}}}
}
const startRail=()=>{if(!railTick)railTick=requestAnimationFrame(runRail)};
map.on('zoom viewreset resize',()=>{if(railOn){drawTrack();drawRail()}});
map.on('move',()=>{ // draw again before a drag brings a sheet's edge into view
  if(!railOn||zooming())return;
  const room=lineRoom(),at=map.containerPointToLayerPoint([-room.x,-room.y]);
  // The railway and the moving trains have independent canvas origins.
  if(trackAt&&(Math.abs(at.x-trackAt.x)>room.x*.84||Math.abs(at.y-trackAt.y)>room.y*.84))drawTrack();
  if(railAt&&(Math.abs(at.x-railAt.x)>room.x*.94||Math.abs(at.y-railAt.y)>room.y*.94))drawRail();
});
map.on('moveend',()=>{if(!railOn)return;countRail()});

// ── A train's card ──
const eastern12=t=>new Date(t).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
const timetable=m=>`${(Math.floor(m/60)+11)%12+1}:${String(((m%60)+60)%60).padStart(2,'0')} ${Math.floor(m/60)%24<12?'AM':'PM'}`;
function fullStop(sys,n){ // the railroads' own stop names, with their town and state
  if(!n)return'';
  if(n==='Union Station')return'Washington Union Station, DC';
  if(n==="L'Enfant")return"L'Enfant Plaza, DC";
  if(n==='Penn Station')return'Baltimore Penn Station, MD';
  if(n==='Camden Station'||n==='West Baltimore')return`${n}, Baltimore, MD`;
  return`${n}, ${sys==='vre'?'VA':/^(Harpers Ferry|Duffields|Martinsburg)$/.test(n)?'WV':'MD'}`;
}
function journey(r){ // [label, place, when]
  const out=[];
  if(r.sys==='amtrak'){
    const name=c=>TRIPS.amtrak[c.code]?.[0]||c.name,now=Date.now(),first=r.calls[0],final=r.calls.at(-1);
    let i=r.calls.findIndex(c=>c.state!=='Departed');if(i<0)i=r.calls.length;
    const here=r.calls[i]?.state==='Station'?r.calls[i]:null,last=r.calls[i-1],next=r.calls[here?i+1:i];
    if(first)out.push(['Started',name(first),`Left ${eastern12(first.dep)}`]);
    if(here)out.push(['Now At',name(here),Date.parse(here.dep)>now?`Due Out ${eastern12(here.dep)}`:'']);
    else if(last&&last!==first)out.push(['Last Stop',name(last),`Left ${eastern12(last.dep)}`]);
    if(next&&next!==final)out.push(['Next Stop',name(next),`Due ${eastern12(next.arr)}`]);
    if(final)out.push(['Ends At',name(final),`Due ${eastern12(final.arr)}`]);
  }else{
    const c=r.calls,late=r.late||0,i=c.findIndex(x=>x[0]===r.upcoming),first=c[0],final=c.at(-1),full=n=>fullStop(r.sys,n);
    if(first)out.push(['Started',full(first[0]),`Timetable ${timetable(first[1])}`]);
    if(i>1)out.push(['Last Stop',full(c[i-1][0]),`Timetable ${timetable(c[i-1][1])}`]);
    if(i>0&&i<c.length-1)out.push(['Next Stop',full(c[i][0]),`Due ${timetable(c[i][1]+late)}`]);
    if(final)out.push(['Ends At',full(final[0]),`Due ${timetable(final[1]+late)}`]);else if(r.to)out.push(['Ends At',full(r.to),'']);
  }
  return out;
}
function railHtml(r){
  const row=(k,v,sub)=>`<div class="popup-row"><span>${k}</span><span>${esc(String(v))}${sub?`<br><small>${esc(sub)}</small>`:''}</span></div>`;
  return`<div class="popup-title">${RAIL_NAME[r.sys]} ${esc(r.number)}</div>`+(r.name?row(r.sys==='amtrak'?'Route':'Line',r.name):'')+journey(r).map(x=>row(...x)).join('')
    +(r.late===null?'':row('Schedule',Math.abs(r.late)<2?'On Time':`${Math.abs(r.late)} min ${r.late>0?'Late':'Early'}`))+(r.mph===null?'':row('Speed',`${r.mph} mph`,`When last reported`))
    +row('Last Report',`${eastern12(r.heard)}, ${agoWord(r.heard)}`,r.sys==='amtrak'?'From Amtraker':'')+row('On The Map',...placeWord(r));
}
const agoWord=t=>{const s=Math.max(0,Math.round((Date.now()-t)/1000));return s<90?'under 2 min ago':`${Math.round(s/60)} min ago`};
// what the drawn position rests on, so a worked-out one is never taken for a report
function placeWord(r){
  if(!r.key||r.still||!r.sure)return['At Last Report',''];
  if(r.stop!==null&&Math.abs(r.d-r.stop)<30&&Math.abs(r.at-r.stop)>30)return['Waiting at Next Stop','No report from there yet'];
  if(Date.now()-r.heard>RUN_ON*1000)return['Not Moving It Further','No new report, so it may be elsewhere'];
  if((r.d<1||r.d>trackLines[r.key].d[trackLines[r.key].n-1]-1)&&Math.abs(r.d-r.at)>30)return['At the End of Our Track',''];
  return['Estimated',r.sys==='amtrak'?'Moved on from that speed, slowing for its stop':'Moved along the track at that speed'];
}
// wide enough that a long station name keeps to two lines
const railCard=L.popup({sheet:true,autoPan:false,offset:[0,-6],minWidth:Math.min(270,innerWidth-64)});
function openRider(r){
  stations.forEach(s=>s.marker.closeTooltip()); // a touch on a phone also counts as hovering the station beneath
  railOpen=r;const at=map.unproject([r.x,r.y],0);
  if(map.hasLayer(railCard))map.closePopup(railCard);
  railOpen=r;railCard.setLatLng(at).setContent(railHtml(r)).openOn(map);railOpen=r;drawTrack();drawRail();
}
map.on('popupclose',e=>{if(e.popup===railCard){railOpen=null;if(railOn)drawTrack()}});
setInterval(()=>{if(railOpen&&!document.hidden){railCard.setContent(railHtml(railOpen));replace();drawTrack()}},1000);

// ── Tapping ──
// Union Station's building covers the tracks beside it and would take every tap, so a tap that lands on a train or its
// name is claimed here before anything under it hears of it. The rest of the building still opens the station.
const fine=e=>e.pointerType==='mouse'||matchMedia('(hover:hover)').matches;
function ridersAt(x,y,slack){
  const hits=[],l=railLong(map.getZoom()),px=(wx,wy)=>map.latLngToContainerPoint(map.unproject([wx,wy],0));
  for(const r of riders.values()){
    if(!r.set||!r.show||!r.cars||r.carsZoom!==map.getZoom()||r.clear<.5)continue;let best=1e9;
    for(const[wx,wy,g]of r.cars){
      const p=px(wx,wy),dx=x-p.x,dy=y-p.y,u=dx*Math.cos(g)+dy*Math.sin(g),v=dy*Math.cos(g)-dx*Math.sin(g);
      best=Math.min(best,Math.hypot(Math.max(0,Math.abs(u)-l/2),Math.max(0,Math.abs(v)-l*.22)));
    }
    if(r.tag){const p=px(r.tag[0],r.tag[1]);if(Math.abs(x-p.x)<=r.tag[2]/2&&Math.abs(y-p.y)<=r.tag[3]/2)best=0}
    if(best<=slack)hits.push([best,r]);
  }
  return hits.sort((a,b)=>a[0]-b[0]).map(h=>h[1]);
}
// Hit the rendered cars, not just the invisible center marker. When a Metro
// and an Amtrak share a visual footprint, the chooser exposes both trains.
function metroAt(x,y,slack){
  if(zooming()||tcv.style.opacity==='0')return [];
  const z=map.getZoom(),s=2**z,l=railLong(z),p=map.containerPointToLayerPoint([x,y]).add(map.getPixelOrigin()),hits=[];
  for(const t of trains.values()){
    if(!trainShown(t)||t.show<.3||t.clear<.5||!t.drawnCars||!t.marker)continue;
    let best=Infinity;
    for(const [i,[wx,wy,g]] of t.drawnCars.entries()){
      const [, ,bw,bh]=metroFit[i?1:0],dx=p.x-wx*s,dy=p.y-wy*s,u=dx*Math.cos(g)+dy*Math.sin(g),v=dy*Math.cos(g)-dx*Math.sin(g);
      best=Math.min(best,Math.hypot(Math.max(0,Math.abs(u)-bw/2),Math.max(0,Math.abs(v)-bh/2)));
    }
    if(best<=slack)hits.push([best,t]);
  }
  return hits.sort((a,b)=>a[0]-b[0]).map(h=>h[1]);
}
const pickCard=L.popup({autoPan:false,offset:[0,-6]});
const unionCard=L.popup({autoPan:false,sheet:true,maxHeight:300,className:'union-card'});
function openUnion(){
  const box=document.createElement('div');
  box.innerHTML='<div class="popup-title">Union Station</div><div class="union-services"></div>';
  const services=box.lastChild;
  let last='';
  const update=()=>{
    const body=document.createElement('div');
    const add=(name,fn)=>{
      const b=document.createElement('button');b.className='small-btn';b.type='button';
      b.textContent=name;b.onclick=()=>{map.closePopup(unionCard);fn()};body.append(b);
    };
    add('Metro · Red Line arrivals',()=>unionStation.marker.fire('click'));
    for(const t of trains.values())if(t.line==='RD'&&trainShown(t)&&t.clear<.5&&t.marker)
      add('Red Line · '+(t.dest?.name||t.destName||'Train '+t.id),()=>t.marker.openPopup());
    for(const sys of ['amtrak','marc','vre']){
      const here=[...riders.values()].filter(r=>railOn&&r.sys===sys&&r.key&&r.set&&r.show&&r.d<=180);
      for(const r of here)add(RAIL_NAME[sys]+' '+r.number,()=>openRider(r));
    }
    const note=document.createElement('div');note.className='popup-note';
    note.textContent=railOn?'Amtrak, MARC and VRE trains within 180 m of the terminal appear here.':'Turn on Amtrak, MARC, VRE to see nearby trains.';
    body.append(note);
    const signature=body.textContent+Array.from(riders.keys()).join(',')+Array.from(trains.keys()).join(',');
    if(signature!==last){last=signature;services.replaceChildren(body)}
  };
  update();L.DomEvent.disableClickPropagation(box);
  unionCard.setLatLng([38.8973,-77.0064]).setContent(box).openOn(map);
  const timer=setInterval(()=>{if(!unionCard.isOpen())return;update();unionCard.update()},5000);
  unionCard.once('remove',()=>clearInterval(timer));
}
function choose(list,station,at,first,metro=[]){ // several things under one finger: ask which
  const box=document.createElement('div');box.innerHTML='<div class="popup-title">Which One?</div>';
  const add=(text,go)=>{const b=document.createElement('button');b.className='small-btn';b.style.cssText='display:block;width:100%;margin-top:6px';b.textContent=text;b.onclick=ev=>{ev.stopPropagation();map.closePopup(pickCard);go()};box.append(b)};
  const there=()=>{if(station)add(station.name,()=>station.marker.fire('click'))};if(first)there();
  for(const r of list.slice(0,8))add(`${RAIL_NAME[r.sys]} ${r.number}${r.to?` to ${r.sys==='amtrak'?r.to:fullStop(r.sys,r.to).split(',')[0]}`:''}`,()=>openRider(r));
  for(const t of metro.slice(0,8))add(`Metro · ${LINES[t.line].name} · Train ${t.id}${t.destName?` to ${t.destName}`:''}`,()=>t.marker.openPopup());
  if(!first)there();
  L.DomEvent.disableClickPropagation(box);pickCard.setLatLng(at).setContent(box).openOn(map);
}
let railDown=null;
map.getContainer().addEventListener('pointerdown',e=>railDown=[e.clientX,e.clientY],true);
map.getContainer().addEventListener('click',e=>{
  if(document.body.classList.contains('way-open')||e.target.closest?.('.leaflet-control,.leaflet-popup')||$('leave').classList.contains('picking'))return;
  if(railDown&&Math.hypot(e.clientX-railDown[0],e.clientY-railDown[1])>8)return; // the end of a drag
  const box=map.getContainer().getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top,list=railOn?ridersAt(x,y,fine(e)?5:13):[],metro=metroAt(x,y,fine(e)?5:13);
  const lp=map.containerPointToLayerPoint([x,y]),tag=railOn&&railTags.find(([a,b,w])=>lp.x>=a-2&&lp.x<=a+w+2&&Math.abs(lp.y-b)<=10); // a train inside Union Station
  if(tag?.[3]){e.stopPropagation();e.preventDefault();openRider(tag[3]);return}
  if(tag){e.stopPropagation();e.preventDefault();choose(railTags.hidden,stations.find(s=>s.name==='Union Station'),map.containerPointToLatLng([x,y]),true);return}
  // The facade and Red Line stop now have independent, geographic targets.
  if(e.target.closest?.('.union-hit')&&!list.length&&!metro.length)return;
  if(!list.length&&!metro.length)return;
  e.stopPropagation();e.preventDefault();
  const station=stations.find(s=>{const p=map.latLngToContainerPoint(s.marker.getLatLng());return Math.hypot(p.x-x,p.y-y)<(fine(e)?9:15)});
  if(!list.length&&metro.length===1)metro[0].marker.openPopup();
  else if(list.length===1&&!station&&!metro.length)openRider(list[0]);else choose(list,station,map.containerPointToLatLng([x,y]),false,metro);
},true);
map.on('mousemove',e=>{if(!panning&&!zooming()&&!e.originalEvent?.buttons&&!document.body.classList.contains('way-open')&&((railOn&&ridersAt(e.containerPoint.x,e.containerPoint.y,5).length)||metroAt(e.containerPoint.x,e.containerPoint.y,5).length))map.getContainer().style.cursor='pointer'});

// ── The feeds and the switch ──
async function pollRail(){
  clearTimeout(railTimer);if(!railOn)return;
  if(!document.hidden&&!railBusy){
    railBusy=true;
    const read=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error(r.status);return r.json()};
    // Amtraker sends the whole country, about 110 KB, and hears from each train every few minutes: once a minute is plenty
    const amtrak=Date.now()-(railGot.amtrak||0)<55000?null:read(AMTRAKER).then(j=>{railLists.amtrak=fromAmtraker(j);railGot.amtrak=Date.now()}).catch(()=>{});
    const local=read(RELAY+'rail').then(j=>{for(const sys of['marc','vre'])if(Array.isArray(j[sys])){railLists[sys]=fromFeed(sys,j[sys],j.at);railGot[sys]=Date.now()}}).catch(()=>{});
    await Promise.all([amtrak,local]);
    railBusy=false;if(!railOn)return;
    const late=sys=>Date.now()-(railGot[sys]||0)>180000,out=['amtrak','marc','vre'].filter(late);
    // one feed going quiet is named, or its trains would just vanish as though none were running
    railNote=out.length===3?'No Data':out.length?`No ${RAIL_NAME[out[0]]}`:'';
    takeRail();
  }
  clearTimeout(railTimer);railTimer=setTimeout(pollRail,30000);
}
const railBtn=layerTile('Amtrak, MARC, VRE',()=>setRail(!railOn));
let railSaid='';
function showRail(note){
  const h=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="M5 25V8Q5 5 8 5H18Q27 8 28 18V25Z" fill="${railOn?'currentColor':'none'}" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round"/><path d="M9 10H18Q21.500 12 22.500 16H9Z" fill="${railOn?'var(--btn)':'none'}" stroke="${railOn?'none':'currentColor'}" stroke-width="2"/><path d="M3 29H29M8 25V29M14 25V29M20 25V29M26 25V29" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`+(railOn&&note?`<span>${note.replace(/ Trains?$/,'<em>$&</em>')}</span>`:'');
  if(h===railSaid)return;railSaid=h;railBtn.face.innerHTML=h;
  railBtn.title=railBtn.ariaLabel=railOn?'Hide Amtrak, MARC and VRE':'Show Amtrak, MARC and VRE';railBtn.setAttribute('aria-pressed',railOn);
}
// Amtraker's licence (ODC-By) asks to be credited where it is seen, so this stays on the line even when it is shortened
const RAIL_CREDIT='<span class="cr-keep">Amtrak: <a href="https://amtraker.com" target="_blank" rel="noopener">Amtraker</a></span><span class="cr-x">. MARC: MDOT MTA. VRE: Virginia Railway Express</span>';
function setRail(on){
  railOn=on;store.set('rail',on);
  if(on!==railCredit){railCredit=on;map.attributionControl[on?'addAttribution':'removeAttribution'](RAIL_CREDIT)}
  if(on){railNote='';showRail('Looking');startRail();pollRail()}
  else{clearTimeout(railTimer);for(const k in railLists)railLists[k]=[];delete railGot.amtrak;if(railOpen)map.closePopup(railCard);takeRail();startRail();map.getContainer().style.cursor='';showRail()}
}

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&railOn)pollRail()});
setRail(railOn);
liveLayers.push(()=>railOn?railSeen:0);
