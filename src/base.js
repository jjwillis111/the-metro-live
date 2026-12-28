// The District's legal line, from DC GIS ("DC Boundary" layer), thinned to about 20 m. On the
// Potomac it runs along the Virginia shore, not down the middle of the river.
// Pairs are ten-thousandths of a degree north of 38 and east of -77.
function dcLine(){return '9344 -1198,9339 -1190,9321 -1175,9282 -1160,9274 -1149,9247 -1127,9216 -1085,9200 -1068,9176 -1056,9161 -1043,9147 -1036,9133 -1035,9127 -1030,9111 -1007,9076 -966,9034 -881,9023 -828,9025 -792,9011 -734,9012 -706,9003 -687,8992 -676,8981 -676,8972 -672,8945 -660,8937 -652,8911 -645,8903 -638,8896 -644,8885 -642,8840 -609,8807 -590,8803 -579,8803 -553,8797 -541,8789 -538,8790 -535,8766 -515,8739 -517,8716 -502,8713 -492,8720 -465,8724 -462,8730 -465,8740 -464,8749 -472,8756 -458,8731 -424,8712 -405,8697 -395,8667 -380,8651 -377,8643 -379,8637 -404,8637 -425,8634 -428,8632 -417,8624 -404,8627 -399,8632 -398,8633 -381,8613 -376,8611 -368,8598 -354,8577 -342,8550 -328,8523 -323,8501 -322,8501 -320,8445 -331,8428 -339,8401 -346,8394 -368,8393 -389,8395 -418,8398 -430,8406 -434,8402 -439,8402 -447,8412 -461,8413 -479,8406 -475,8405 -464,8401 -459,8399 -465,8385 -454,8361 -451,8358 -456,8358 -451,8335 -442,8332 -445,8334 -438,8315 -433,8311 -427,8315 -419,8333 -426,8337 -419,8321 -391,8302 -378,8246 -388,8236 -401,8234 -411,8221 -407,8215 -396,8207 -400,8200 -397,8193 -388,8189 -391,8156 -381,8148 -361,8006 -392,7916 -390,8929 909,9960 -410,9344 -1198'.split(',').map(p=>{const[a,b]=p.split(' ');return[38+a/1e4,-77+b/1e4]})}
// The ten mile square of 1791, which took in Alexandria and Arlington until 1846. The 1801 map shows it.
const DIAMOND=[[38.9960,-77.0410],[38.8929,-76.9092],[38.7903,-77.0406],[38.8932,-77.1723]];
// The Lincoln Memorial Reflecting Pool: a true rectangle, squared up from the DC GIS outline
// ("Waterbodies - 2023"). Its slight tilt is real. It is ordinary map water, filled and edged like the
// rest, from the zoom where it is wide enough not to be a sliver.
function poolRing(){return [[38.889627,-77.04116],[38.889533,-77.048245],[38.889068,-77.048235],[38.889162,-77.04115]]}
// Water is stored as steps in hundred-thousandths of a degree.
const unpackWater=r=>{let y=0,x=0;const o=[];for(let i=0;i<r.length;i+=2)o.push([(y+=r[i])/1e5,(x+=r[i+1])/1e5]);return o};
GEO.WATER=GEO.WATER.map(unpackWater);GEO.STREAMS=GEO.STREAMS.map(unpackWater);
// ── Streets, bridges and tunnels (data: tools/network.py) ──
// Each carriageway is stored where it really runs, as steps packed into text. ROADS keeps the pieces to draw;
// STREETS joins them back up by name for the lettering.
const unpackLine=(t,q)=>{const o=[];let i=0,y=0,x=0;const step=()=>{let v=0,s=0,c;do{c=t.charCodeAt(i++)-63;v|=(c&31)<<s;s+=5}while(c>=32);return v&1?~(v>>1):v>>1};
  while(i<t.length){y+=step();x+=step();o.push([39+y*q,-77+x*q])}return o};
const span=r=>{let a=90,b=180,c=-90,d=-180;for(const[y,x]of r){a=Math.min(a,y);c=Math.max(c,y);b=Math.min(b,x);d=Math.max(d,x)}return[a,b,c,d]};
const GROUND=0,OVERPASS=1,BRIDGE=2,TUNNEL=3;
const ROADS=GEO.NET.net.map(([rank,name,kind,level,one,ls])=>({rank,name,kind,level,one,lines:ls.map(t=>{const pts=unpackLine(t,GEO.NET.q);return{pts,box:span(pts)}})}));
// 0 freeways and parkways, 1 the grand avenues, 2 main roads, 3 other through streets, 4 freeway ramps, 5 other ramps
const roadFrom=[0,11.5,11.5,13.5,13.5,13.5];
// pieces that meet end to start, made into single lines
function joinRuns(lines){
  const id=p=>p[0].toFixed(5)+','+p[1].toFixed(5);
  const heads=new Map(),left=new Set(lines),out=[];for(const l of left){const k=id(l[0]);heads.has(k)||heads.set(k,[]);heads.get(k).push(l)}
  const tails=new Set(lines.map(l=>id(l.at(-1))));
  const run=l=>{left.delete(l);const q=[...l];for(let n;n=heads.get(id(q.at(-1)))?.find(m=>left.has(m));){left.delete(n);q.push(...n.slice(1))}out.push(q)};
  for(const l of lines)if(left.has(l)&&!tails.has(id(l[0])))run(l);
  for(const l of lines)if(left.has(l))run(l);
  return out;
}
const STREETS=(()=>{const by={};for(const r of ROADS)if(r.name&&r.kind!==TUNNEL)(by[r.name+(r.rank?'|':'|0')]??={name:r.name,rank:r.rank,lines:[]}).lines.push(...r.lines.map(l=>l.pts)),by[r.name+(r.rank?'|':'|0')].rank=Math.min(r.rank,by[r.name+(r.rank?'|':'|0')].rank);
  for(const s of Object.values(by))s.lines=joinRuns(s.lines); // a street cut at its bridges is one street to letter
  return Object.values(by)})();
// how wide a carriageway is on screen: its real width up close, and never too thin to follow further out
const REAL=[[17,11.5],[17,11],[14,10],[10.5,8.5],[6.5,6.5],[6.5,6.5]];
const roadWide=(rank,one,z,slim)=>{const at=[[9,.9],[11,1.5],[12,2],[13,2.9],[14,4.6],[15,6.4],[16,8.4],[17,10],[19,12]];let i=1;while(i<at.length-1&&at[i][0]<z)i++;
  const[a,b]=[at[i-1],at[i]],f=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));
  return Math.max((a[1]+(b[1]-a[1])*f)*[1,.86,.68,.52,.46,.44][rank]*slim,REAL[rank][one]*2**z/121800)};
/* draws the network with pen g. look: {slim, from, fill(rank), edge:{color,alpha,w}, deck:{color,alpha,w}, dash:{color,alpha}}
   Tunnels are a call of their own, since pools and rivers lie over them. */
function* drawRoads(g,z,at,W,H,look,tunnels){
  const shown=ROADS.filter(r=>z>=roadFrom[r.rank]&&(r.kind===TUNNEL)===tunnels);
  const inView=b=>{const p=at(b[2],b[1]),q=at(b[0],b[3]);return q[0]>-20&&p[0]<W+20&&q[1]>-20&&p[1]<H+20};
  const batches=new Map(); // pieces that are drawn alike go in one path
  let count=0;
  for(const r of shown){
    if((count+=r.lines.length)>1500){count=0;yield} // a wide view is many streets: let the page breathe
    const key=[r.kind===GROUND?Math.min(0,r.level):r.level,r.rank,r.one,r.kind].join();
    let b=batches.get(key);if(!b)batches.set(key,b={level:r.kind===GROUND?Math.min(0,r.level):r.level,rank:r.rank,kind:r.kind,wide:roadWide(r.rank,r.one,z,look.slim),t:new Trace()});
    for(const l of r.lines){if(!inView(l.box))continue;
      let px=1e9,py=1e9;l.pts.forEach((c,i)=>{const p=at(c[0],c[1]);if(!i)b.t.moveTo(...p);else if(i===l.pts.length-1||Math.abs(p[0]-px)+Math.abs(p[1]-py)>1.2)b.t.lineTo(...p);else return;px=p[0];py=p[1]})}
  }
  const all=[...batches.values()].filter(b=>b.t.lines.length).sort((a,b)=>b.rank-a.rank);
  const ink=(b,color,w,alpha=1)=>{g.strokeStyle=color;g.lineWidth=w;g.globalAlpha=alpha;g.stroke(b.t);g.globalAlpha=1};
  g.lineJoin='round';
  if(tunnels){g.lineCap='butt';for(const b of all){if(b.rank>3)continue; // ramps underground would only be clutter
    g.setLineDash([b.wide*.9+2,b.wide*.7+2]);ink(b,look.dash.color,b.wide*.8,look.dash.alpha)}g.setLineDash([]);g.lineCap='round';return}
  g.lineCap='round';
  const under=all.filter(b=>b.kind===GROUND&&b.level<0),ground=all.filter(b=>b.kind===GROUND&&!b.level),over=all.filter(b=>b.kind!==GROUND);
  if(look.edge)for(const b of under)ink(b,look.edge.color,b.wide+look.edge.w,look.edge.alpha);
  for(const b of under)ink(b,look.fill(b.rank),b.wide);
  if(look.edge)for(const b of ground)ink(b,look.edge.color,b.wide+look.edge.w,look.edge.alpha);
  for(const b of over)ink(b,look.fill(b.rank),b.wide); // under the decks, so that no joint shows
  for(const b of ground)ink(b,look.fill(b.rank),b.wide);
  g.lineCap='butt';
  for(const level of[...new Set(over.map(b=>b.level))].sort((a,b)=>a-b)){const here=over.filter(b=>b.level===level);
    for(const b of here){const e=b.kind===BRIDGE?look.deck:look.edge||look.lift;if(e)ink(b,e.color,b.wide+e.w,e.alpha)}
    for(const b of here)ink(b,look.fill(b.rank),b.wide)}
  g.lineCap='round';
}
// ── Metro's own bridges: a dark deck on piers, following the lines exactly as they are drawn ──
const METRO=GEO.NET.metro.map(t=>unpackLine(t,GEO.NET.q));
const decksOf=p=>p.decks??=(()=>{ // where along a line its bridges are
  const at=c=>{let best=[1e9,0];for(let i=1;i<p.pts.length;i++){const a=p.pts[i-1],b=p.pts[i],kx=Math.cos(38.9*Math.PI/180),dx=(b[1]-a[1])*kx,dy=b[0]-a[0],u=(c[1]-a[1])*kx,v=c[0]-a[0],f=Math.max(0,Math.min(1,(u*dx+v*dy)/(dx*dx+dy*dy||1))),o=Math.hypot(u-dx*f,v-dy*f)*111320;
      if(o<best[0])best=[o,p.dist[i-1]+(p.dist[i]-p.dist[i-1])*f]}return best};
  const spans=METRO.map(m=>[at(m[0]),at(m.at(-1)),at(m[m.length>>1])]).filter(e=>e.every(q=>q[0]<60)).map(([a,b])=>[Math.min(a[1],b[1]),Math.max(a[1],b[1])]).filter(s=>s[1]-s[0]>50).sort((a,b)=>a[0]-b[0]),out=[];
  for(const s of spans)out.length&&s[0]-out.at(-1)[1]<450?out.at(-1)[1]=Math.max(out.at(-1)[1],s[1]):out.push(s);
  return out})();
function drawMetroDecks(g,z,at,W,H,color){
  if(z<12)return;
  // the deck shows as a slim edge on either side of the line and its casing
  const near=Math.max(0,Math.min(1,(z-12)/4)),wide=T.stroke[0].weight*lineFat(z)+1.8+near*2,px=2**z/121800,runs=[];
  for(const p of PATHS){if(!visible[p.line])continue;
    for(const[a,b]of decksOf(p)){const q=[at(...placeOn(p,a))]; // the line's own points, so the deck bends only where it does
      p.dist.forEach((d,i)=>{if(d>a+1&&d<b-1)q.push(at(p.xy[i].lat,p.xy[i].lng))});q.push(at(...placeOn(p,b)));
      if(q.some(c=>c[0]>-40&&c[1]>-40&&c[0]<W+40&&c[1]<H+40))runs.push({q,p,a,m:b-a})}}
  if(!runs.length)return;
  const deck=new Trace(),piers=new Trace();
  for(const{q,p,a,m}of runs){q.forEach((c,i)=>i?deck.lineTo(...c):deck.moveTo(...c));
    if(z<13.5)continue;
    const n=Math.max(2,Math.round(m*px/40)),arm=wide/2+2+near*1.6;
    for(let k=0;k<n;k++){const d=a+m*(k+.5)/n,[c,u,v]=[d,d-8,d+8].map(e=>at(...placeOn(p,e))),dx=v[0]-u[0],dy=v[1]-u[1],l=Math.hypot(dx,dy)||1;
      piers.moveTo(c[0]-dy/l*arm,c[1]+dx/l*arm);piers.lineTo(c[0]+dy/l*arm,c[1]-dx/l*arm)}}
  g.lineJoin='round';g.lineCap='butt';g.strokeStyle=color;
  g.lineWidth=2.4+near*2;g.stroke(piers);g.lineWidth=wide;g.stroke(deck);g.lineCap='round';
}
// ── Reagan National, drawn like an airfield on a street map (data: tools/airport.py) ──
const AIR=(()=>{const a=GEO.AIR,all=k=>a[k].map(unpackWater);return{field:unpackWater(a.field),aprons:all('aprons'),taxi:all('taxi'),buildings:all('buildings'),
  runways:a.runways.map(([one,two,r])=>({one,two,ends:unpackWater(r)})),gates:a.gates,names:a.names}})();
function airPath(g,at,rings,shut){g.beginPath();for(const r of rings){r.forEach((c,i)=>{const p=at(...c);i?g.lineTo(...p):g.moveTo(...p)});if(shut)g.closePath()}}
function drawAirfield(g,z,at,s){ // widths are the real ones in metres, turned into pixels
  if(z<12)return;const px=m=>m*2**z/121900,o=at(...AIR.field[0]);if(Math.abs(o[0])>6000||Math.abs(o[1])>6000)return;
  g.save();g.lineJoin='round';g.lineCap='butt';
  if(z>=13){airPath(g,at,AIR.aprons,true);g.fillStyle=s.apron;g.fill();g.strokeStyle=s.edge;g.lineWidth=.7;g.stroke();
    airPath(g,at,AIR.taxi);g.lineWidth=Math.max(1,px(23))+1.4;g.stroke();g.strokeStyle=s.apron;g.lineWidth=Math.max(1,px(23));g.stroke();
    if(z>=15){g.strokeStyle=s.lead;g.lineWidth=1;g.stroke()}}
  for(const r of AIR.runways){const w=Math.max(2,px(46));airPath(g,at,[r.ends]);g.strokeStyle=s.edge;g.lineWidth=w+1.6;g.stroke();g.strokeStyle=s.runway;g.lineWidth=w;g.stroke();
    if(z>=13.5){g.strokeStyle=s.paint;g.lineWidth=Math.max(.8,px(2));g.setLineDash([px(36),px(24)]);g.stroke();g.setLineDash([])}}
  const text=(t,x,y,size,turn=0)=>{g.save();g.translate(x,y);g.rotate(turn);g.font=`700 ${size}px ${s.font}`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=3;g.strokeStyle=s.halo;g.strokeText(t,0,0);g.fillStyle=s.text;g.fillText(t,0,0);g.restore()};
  if(z>=14)for(const r of AIR.runways){const p=r.ends.map(c=>at(...c)),turn=Math.atan2(p[1][0]-p[0][0],p[0][1]-p[1][1]),d=12,ux=Math.sin(turn),uy=-Math.cos(turn);
    text(r.one,p[0][0]-ux*d,p[0][1]-uy*d,11,turn);text(r.two,p[1][0]+ux*d,p[1][1]+uy*d,11,turn+Math.PI)}
  if(z>=13){airPath(g,at,AIR.buildings,true);g.fillStyle=s.building;g.fill();g.strokeStyle=s.wall;g.lineWidth=1;g.stroke()}
  if(z>=15){const taken=[],size=z>=17?11:9; // a gate's number is left off where it would sit on another
    for(const[y,x,n]of AIR.gates){const p=at(y,x);g.fillStyle=s.text;g.beginPath();g.arc(...p,z>=16?2.4:1.6,0,7);g.fill();
      const w=n.length*size*.62;if(z<16||taken.some(q=>Math.abs(q[0]-p[0])<(q[2]+w)/2+1&&Math.abs(q[1]-p[1])<size))continue;taken.push([...p,w]);text(n,p[0],p[1]-8,size)}
    for(const[y,x,n]of AIR.names){const p=at(y,x);text(n,p[0]+(z<16?36:0),p[1],z>=16?14:11)}} // clear of the rails beside them
  g.restore();
}
// ── The background is inked off to one side ──
// The background is thousands of lines, and drawing them on the page held it still for about a second at
// every zoom. So the strokes are only noted down here, a worker draws them on a canvas of its own, on the
// processor, and hands back the finished picture. Until then the last picture stays up, stretched to fit.
class Trace{ // a path as plain numbers, one list for each unbroken line
  lines=[];
  moveTo(x,y){this.lines.push([x,y])}
  lineTo(x,y){this.lines.at(-1)?.push(x,y)}
  real(){const p=new Path2D();for(const l of this.lines){p.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)p.lineTo(l[i],l[i+1])}return p}
}
// a line without the points too close together to see: from afar a shoreline is mostly those, and each one costs time
function noteLine(t,q){let x=1e9,y=1e9;q.forEach((p,i)=>{if(!i)t.moveTo(...p);else if(i===q.length-1||Math.abs(p[0]-x)+Math.abs(p[1]-y)>.8)t.lineTo(...p);else return;x=p[0];y=p[1]})}
// Geographic rings never move. Mercator is monotonic on both axes here, so
// two corners give the same bounds as projecting every point, even for a
// polygon surrounding the entire screen. Keep both original edge rules.
const ringBounds=new WeakMap();
function traceRings(rings,shut,at,W,H,paper){
  const t=new Trace();
  for(const r of rings){
    if(!r.length)continue;
    let bounds=ringBounds.get(r);
    if(!bounds){
      let south=Infinity,west=Infinity,north=-Infinity,east=-Infinity;
      for(const c of r){
        south=Math.min(south,c[0]);west=Math.min(west,c[1]);
        north=Math.max(north,c[0]);east=Math.max(east,c[1]);
      }
      ringBounds.set(r,bounds={south,west,north,east});
    }
    const [left,top]=at(bounds.north,bounds.west),[right,bottom]=at(bounds.south,bounds.east);
    if(paper ? right<=-20||bottom<=-20||left>=W+20||top>=H+20
             : right< -20||bottom< -20||left> W+20||top> H+20)continue;
    const q=r.map(c=>at(c[0],c[1]));
    noteLine(t,q);if(shut)t.lineTo(...q[0]);
  }
  return t;
}
// Only the region data uses fixed, zoom-independent drawing coordinates.
const regionKeys=new WeakMap();
// plays the noted strokes back onto a real canvas; also runs inside the worker, so it must stand alone
function replay(g,job,grain,cache){
  // Build once per job for the preview and the full canvas. Retain only
  // constant regional paths between jobs. The main-thread fallback has raw arrays.
  const made=job.made??=job.paths.map(entry=>{
    const key=entry.key;
    if(key!==undefined&&cache.has(key))return cache.get(key);
    const p=new Path2D();
    for(const l of entry.lines||entry){p.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)p.lineTo(l[i],l[i+1])}
    if(key!==undefined)cache.set(key,p);
    return p;
  });
  let paper;
  for(const[name,...a]of job.ops){
    if(name==='='){g[a[0]]=a[1]?.grain?(paper??=g.createPattern(grain,a[1].grain)):a[1];continue}
    g[name](...a.map(v=>v?.path===undefined?v:made[v.path]));
  }
}
function inker(canvas,wide){
  let ops=[],paths=[],seen=new Map(),busy=false,next=null,drawn=null,drawnJob=null,worker=null,hire=null,grain=null;
  const pen={};
  for(const n of'save restore scale translate rotate setTransform beginPath closePath moveTo lineTo arc rect fill stroke clip fillRect strokeRect fillText strokeText setLineDash'.split(' '))
    pen[n]=(...a)=>{ops.push([n,...a.map(v=>{if(!(v instanceof Trace))return v;if(!seen.has(v))seen.set(v,paths.push(v.lines)-1);return{path:seen.get(v)}})])};
  for(const n of'fillStyle strokeStyle lineWidth lineJoin lineCap globalAlpha font textAlign textBaseline letterSpacing'.split(' '))
    Object.defineProperty(pen,n,{set:v=>{ops.push(['=',n,v])}});
  pen.createPattern=(image,repeat)=>{grain=image;return{grain:repeat}};
  pen.begin=()=>{ops=[];paths=[];seen=new Map()};
  // where the picture on screen belongs, at whatever zoom the map is now
  const fronts=new Set(),drop=c=>{leaving.delete(c);fronts.delete(c);c.remove()};
  const leaving=new Map(); // pictures fading away on top of the newest, and the views they were drawn for
  const lay=(c,d)=>{const p=map.latLngToLayerPoint(d.nw);L.DomUtil.setTransform(c,zooming()?p:p.round(),map.getZoomScale(map.getZoom(),d.z))};
  let early=null; // a picture for where a zoom is heading waits until it fills the view
  const fills=job=>{const p=map.latLngToContainerPoint(job.at.nw),k=map.getZoomScale(map.getZoom(),job.at.z),s=map.getSize();return p.x<=0&&p.y<=0&&p.x+job.W*k>=s.x&&p.y+job.H*k>=s.y};
  const place=()=>{if(early&&(!zooming()||fills(early[1]))){const e=early;early=null;(e[1].of?showView:show)(...e)}if(drawn)lay(canvas,drawn);leaving.forEach((d,c)=>lay(c,d))};
  map.on('zoom viewreset',place);
  canvas.classList.add('leaflet-zoom-animated');
  // The part on screen is drawn before the rest, which is nearly three screens' worth, and fades in over the old picture
  const viewOf=job=>{const s=map.getSize(),W=Math.min(job.W,s.x+16),H=Math.min(job.H,s.y+16),x=Math.round((job.W-W)/2),y=Math.round((job.H-H)/2),z=job.at.z;
    return{of:job,x,y,W,H,at:{z,nw:map.unproject(map.project(job.at.nw,z).add([x,y]),z)}}};
  const showView=(picture,v)=>{
    if(zooming()&&!fills(v)){early?.[0].close?.();early=[picture,v];return}
    const c=document.createElement('canvas');c.className=canvas.className;c.width=picture.width;c.height=picture.height;c.style.width=v.W+'px';c.style.height=v.H+'px';
    c.getContext('2d').drawImage(picture,0,0);picture.close?.();canvas.parentNode.append(c);lay(c,v.at);leaving.set(c,v.at);setTimeout(()=>{for(const f of fronts)if(f!==c&&f.born<c.born)drop(f)},250);c.born=performance.now();fronts.add(c);v.of.front=c;
    if(!calm)c.animate({opacity:[0,1]},{duration:200,easing:'ease'});
  };
  const show=(picture,job)=>{
    early?.[0].close?.();early=null;if(zooming()&&drawn&&!fills(job)){early=[picture,job];return}
    if(job.front)job.ease=false;for(const c of fronts)c===job.front?setTimeout(drop,250,c):drop(c);
    if(job.ease&&drawn){ // the last picture stays on top for a moment and fades away
      const old=canvas.cloneNode();old.getContext('2d').drawImage(canvas,0,0);canvas.after(old);leaving.set(old,drawn);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{old.style.transition='opacity .5s ease';old.style.opacity=0}));setTimeout(()=>{leaving.delete(old);old.remove()},700)}
    canvas.width=picture.width;canvas.height=picture.height;canvas.style.width=job.W+'px';canvas.style.height=job.H+'px';
    canvas.getContext('2d').drawImage(picture,0,0);picture.close?.();drawn=job.at;drawnJob=job;place();canvas.dataset.inked=1;
  };
  const here=job=>{const c=document.createElement('canvas');c.width=job.W*job.dpr;c.height=job.H*job.dpr;replay(c.getContext('2d'),job,grain);show(c,job)};
  const sent=new Set();
  const send=job=>{
    if(!worker)return here(job);
    busy=job;let skin=null;const v=job.view=wide||drawn&&drawn.z===job.at.z&&fills(drawnJob)?null:viewOf(job);
    if(grain&&!job.sentGrain)skin=grain.getContext('2d').getImageData(0,0,grain.width,grain.height);
    const paths=job.paths.map(lines=>{
      const key=regionKeys.get(lines);
      if(key===undefined)return lines;
      if(sent.has(key))return {key};
      sent.add(key);return {key,lines};
    });
    worker.postMessage({W:job.W,H:job.H,dpr:job.dpr,ops:job.ops,paths,skin,view:v&&{x:v.x,y:v.y,W:v.W,H:v.H}});
  };
  try{
    if(typeof OffscreenCanvas!=='function'||!window.createImageBitmap)throw 0;
    const code=`${replay};const cache=new Map();let grain;onmessage=({data:job})=>{
      if(job.skin){grain=new OffscreenCanvas(job.skin.width,job.skin.height);grain.getContext('2d').putImageData(job.skin,0,0)}
      const draw=(x,y,W,H,part)=>{const c=new OffscreenCanvas(W*job.dpr,H*job.dpr),g=c.getContext('2d',{willReadFrequently:true}),set=g.setTransform;
        if(part)g.setTransform=(a,b,c,d,e,f)=>set.call(g,a,b,c,d,e-x*job.dpr,f-y*job.dpr);
        replay(g,job,grain,cache);const picture=c.transferToImageBitmap();postMessage({picture,part},[picture])};
      const v=job.view;if(v)draw(v.x,v.y,v.W,v.H,true);
      draw(0,0,job.W,job.H,false)}`,url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    hire=()=>{sent.clear();worker=new Worker(url);
    worker.onmessage=({data:{picture,part}})=>{const job=busy;if(part){if(job.view)showView(picture,job.view);return}
      busy=false;if(next){const n=next;next=null;send(n)}
      if(job)show(picture,job)};
    worker.onerror=()=>{const job=next||busy;worker=null;busy=next=null;if(job)here(job)}}; // draw on the page instead
    hire();
  }catch{worker=null}
  // the strokes are all noted: draw them. Only the newest waits if the worker is still on the last one.
  pen.end=(W,H,dpr,nw,ease,to)=>{const job={ease,W,H,dpr,ops,paths,grain,at:{nw,z:map.getZoom()}};if(to)to.take(job);else pen.take(job)};
  pen.take=job=>{grain=job.grain;
    if(busy&&worker&&busy.at.z!==job.at.z){worker.terminate();busy=next=null;hire()} // nobody is waiting for a zoom already left
    if(busy){job.ease||=next?.ease;next=job}else send(job)};
  pen.drawn=()=>drawn;pen.busy=()=>!!busy;
  return pen;
}

function blackBase(){
// ── Base map: parks, water and large streets, drawn from data in this file ──
// These are inked in the worker with everything else in the background: as map layers of their own they
// were redrawn on the page at every zoom, which held it still for up to two seconds.
function styleRoads(){} // drawn afresh with the rest each time
function* ground(g,z,W,H,at,sides){
  const trace=(rings,shut)=>traceRings(rings,shut,at,W,H,false);
  const fill=(rings,color,rule)=>{g.fillStyle=color;g.fill(trace(rings,true),rule||'nonzero')};
  g.lineJoin=g.lineCap='round';g.fillStyle=MOD.land;g.fillRect(0,0,W,H);
  if(MOD.dcFill)fill([dcLine()],MOD.dcFill);
  if(ownLand(z))fill(GEO.PARKS.flat(),MOD.park,'evenodd');
  chart(W,H,at,z,'land');
  const look={slim:.8,fill:r=>r<3?MOD.road[0]:MOD.road[1],lift:{color:MOD.land,w:2,alpha:.8},deck:{color:MOD.deck,w:z<13?1:z<14.5?1.7:2.2,alpha:1},dash:{color:MOD.road[0],alpha:1}};
  if(labelsOn.streets&&z>=13)yield*drawRoads(g,z,at,W,H,look,true);
  yield;if(ownLand(z))fill(GEO.WATER,MOD.water,'evenodd');yield;
  if(z>=14)fill([poolRing()],MOD.water);
  if(z>=13){g.strokeStyle=MOD.water;g.lineWidth=z<14?1:z<15?1.6:z<16?2.5:4;g.stroke(trace(GEO.STREAMS))}
  if(sidesOn(z))inkSides(g,z,yield*sidePaths(z,at,W,H,sides),MOD.side);
  if(labelsOn.streets){yield*drawRoads(g,z,at,W,H,look,false);chart(W,H,at,z,'roads')}
  yield;
}
const dc=map.createPane('decor').appendChild(document.createElement('canvas')),dx=inker(dc);
map.getPane('decor').style.cssText+='z-index:160;pointer-events:none';
function* drawDecor(W,H,dpr,at,sides){ // the airfield and the District line
  dx.begin();dx.setTransform(dpr,0,0,dpr,0,0);
  const z=map.getZoom();yield*ground(dx,z,W,H,at,sides);
  const s=NIGHT?{grass:'#10170d',apron:'#1c1c1c',edge:'#3a322c',lead:'#6d5a20',runway:'#3b3b3b',paint:'#cfc9c2',building:'#2e2823',wall:'#6b5a4d',text:'#d8cfc6',halo:'#000'}
    :{grass:'#1d4038',apron:'#2e3b58',edge:'#60709a',lead:'#b39a4c',runway:'#4d5976',paint:'#e8edf7',building:'#48577a',wall:'#93a2c6',text:'#fbf4e2',halo:'#121a2b'};
  if(z>=12){airPath(dx,at,[AIR.field],true);dx.globalAlpha=.5;dx.fillStyle=s.grass;dx.fill();dx.globalAlpha=1;drawAirfield(dx,z,at,{...s,font:'system-ui,sans-serif'})}
  dx.strokeStyle=MOD.dc;dx.lineWidth=1.2;dx.setLineDash([2,6]);dx.lineCap='round';dx.beginPath();dcLine().forEach((c,i)=>{const p=at(...c);i?dx.lineTo(...p):dx.moveTo(...p)});dx.stroke();dx.setLineDash([]);
  drawMetroDecks(dx,z,at,W,H,MOD.pier);
}
  return{dc,dx,styleRoads,drawDecor};
}
function paperBase(){
// ── Base map: paper, city blocks, woods and water, engraved on one canvas ──
const dc=map.createPane('decor').appendChild(document.createElement('canvas')),dx=inker(dc);
map.getPane('decor').style.cssText+='z-index:160;pointer-events:none';
function styleRoads(){} // roads are part of the engraving
const OLD_CITY=GEO.OLDCITY.map(([x,y])=>[y,x]);
const BLOCKS=GEO.BLOCKS.map(r=>{let y=0,x=0;const o=[];for(let i=0;i<r.length;i+=2)o.push([(y+=r[i])/1e5,(x+=r[i+1])/1e5]);return o});
const within=(rings,y,x)=>{let c=false;for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][0]>y!==r[j][0]>y&&x<(r[j][1]-r[i][1])*(y-r[i][0])/(r[j][0]-r[i][0])+r[i][1])c=!c;return c};
let rn=7;const rnd=()=>(rn=rn*16807%2147483647)/2147483647;
const TREES=[];
const WET=GEO.WATER.map(r=>{let a=90,b=180,c=-90,d=-180;for(const[y,x]of r){a=Math.min(a,y);c=Math.max(c,y);b=Math.min(b,x);d=Math.max(d,x)}return{r,a,b,c,d}});
// The shores without the straight cuts where the water data stops, which would otherwise be inked across the river.
const SHORE=GEO.WATER.flatMap(r=>{const cut=(a,b)=>[0,1].some(i=>a[i]===b[i]&&(i?[-77.55,-76.72]:[38.7,39.15]).some(v=>Math.abs(a[i]-v)<2e-5)),out=[];let run=[r[0]];
  for(let i=1;i<=r.length;i++){const a=r[i-1],b=r[i%r.length];if(cut(a,b)){if(run.length>1)out.push(run);run=[b]}else run.push(b)}
  if(run.length>1)out.push(run);return out});
const wet=(y,x)=>within(WET.filter(w=>y>=w.a&&y<=w.c&&x>=w.b&&x<=w.d).map(w=>w.r),y,x);
GEO.PARKS.forEach(p=>{const q=p[0],ys=q.map(c=>c[0]),xs=q.map(c=>c[1]);if(metres([Math.min(...ys),Math.min(...xs)],[Math.max(...ys),Math.max(...xs)])<700)return;
  for(let y=Math.min(...ys);y<Math.max(...ys);y+=.0012)for(let x=Math.min(...xs);x<Math.max(...xs);x+=.0016){const a=y+rnd()*.0009,b=x+rnd()*.0013;if(within(p,a,b)&&!wet(a,b)&&!(a>38.8888&&a<38.8900&&b>-77.0486&&b<-77.0408)&&Math.sin(a*900)+Math.sin(b*700+a*300)>-.35)TREES.push([a,b,rnd()])}});
TREES.sort((a,b)=>b[0]-a[0]);
const grain=document.createElement('canvas');grain.width=grain.height=320;{const g=grain.getContext('2d');for(let i=0;i<900;i++){g.globalAlpha=rnd()*(NIGHT?.1:.16);g.fillStyle=C.speck;const r=rnd()<.02?1.6:.8;g.fillRect(rnd()*320,rnd()*320,r*(1+rnd()*3),r)}}
function rose(g,x,y,r){
  const star=(n,o,i,turn,a,b)=>{for(let k=0;k<n;k++){const t=turn+k*2*Math.PI/n,p=[x+Math.sin(t)*o,y-Math.cos(t)*o];for(const s of[-1,1]){const q=t+s*Math.PI/n;g.fillStyle=s<0?a:b;g.beginPath();g.moveTo(x,y);g.lineTo(...p);g.lineTo(x+Math.sin(q)*i,y-Math.cos(q)*i);g.closePath();g.fill();g.stroke()}}};
  g.save();g.lineWidth=.9;g.strokeStyle=C.ink;g.lineJoin='round';
  for(const[k,f]of[[1,C.cream],[.9,C.red],[.8,C.cream]]){g.fillStyle=f;g.beginPath();g.arc(x,y,r*k,0,7);g.fill();g.stroke()}
  for(let k=0;k<32;k++){const t=k*Math.PI/16;g.beginPath();g.moveTo(x+Math.sin(t)*r*.8,y-Math.cos(t)*r*.8);g.lineTo(x+Math.sin(t)*r*.9,y-Math.cos(t)*r*.9);g.stroke()}
  star(8,r*.66,r*.2,Math.PI/8,'#3c6491',C.cream);star(4,r*.76,r*.2,Math.PI/4,C.red,C.cream);star(4,r*1.12,r*.2,0,NIGHT?C.ink:'#22160d',C.cream);
  g.fillStyle='#d9a93c';g.beginPath();g.arc(x,y,r*.1,0,7);g.fill();g.stroke();
  g.fillStyle=C.red;g.beginPath();const n=y-r*1.12;g.moveTo(x,n-r*.42);g.quadraticCurveTo(x+r*.16,n-r*.2,x,n-r*.02);g.quadraticCurveTo(x-r*.16,n-r*.2,x,n-r*.42);g.fill();g.stroke();
  for(const s of[-1,1]){g.beginPath();g.moveTo(x,n-r*.06);g.quadraticCurveTo(x+s*r*.1,n-r*.3,x+s*r*.24,n-r*.24);g.quadraticCurveTo(x+s*r*.28,n-r*.12,x+s*r*.16,n-r*.1);g.quadraticCurveTo(x+s*r*.1,n-r*.14,x,n-r*.02);g.fill();g.stroke()}
  g.restore();
}
function star8(g,x,y,r){ // the plain black and white star of a surveyor's map
  g.save();g.strokeStyle=g.fillStyle=C.ink;g.lineWidth=.9;g.lineJoin='round';
  for(const[turn,o]of[[Math.PI/4,.72],[0,1.1]])for(let k=0;k<4;k++){const t=turn+k*Math.PI/2;for(const s of[-1,1]){const q=t+s*Math.PI/4;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(t)*r*o,y-Math.cos(t)*r*o);g.lineTo(x+Math.sin(q)*r*.24,y-Math.cos(q)*r*.24);g.closePath();g.fillStyle=s>0?C.ink:C.cream;g.fill();g.stroke()}}
  g.fillStyle=C.ink;g.textAlign='center';g.textBaseline='middle';g.font=`600 ${Math.max(10,r*.36)}px ${ROMAN}`;[['N',0,-1],['E',1,0],['S',0,1],['W',-1,0]].forEach(([n,a,b])=>g.fillText(n,x+a*r*1.36,y+b*r*1.36));g.restore();
}
function atom(g,x,y,r){ // a starburst, straight off a motel sign
  g.save();g.lineCap='round';g.strokeStyle=C.ink;g.lineWidth=1.4;
  for(let k=0;k<16;k++){const t=k*Math.PI/8,o=k%4?(k%2?.62:.85):1.12;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(t)*r*o,y-Math.cos(t)*r*o);g.stroke();if(k%2){g.fillStyle=k%4===1?'#f4bf3a':C.red;g.beginPath();g.arc(x+Math.sin(t)*r*o,y-Math.cos(t)*r*o,r*.075,0,7);g.fill()}}
  for(let k=0;k<4;k++){const t=k*Math.PI/2;g.fillStyle=k?'#2b8f96':C.red;g.beginPath();g.moveTo(x+Math.sin(t)*r*1.12,y-Math.cos(t)*r*1.12);g.lineTo(x+Math.cos(t)*r*.15,y+Math.sin(t)*r*.15);g.lineTo(x-Math.cos(t)*r*.15,y-Math.sin(t)*r*.15);g.fill()}
  g.fillStyle=C.cream;g.beginPath();g.arc(x,y,r*.16,0,7);g.fill();g.stroke();
  g.fillStyle=C.ink;g.textAlign='center';g.textBaseline='middle';g.font=`700 ${Math.max(11,r*.4)}px ${JOST}`;g.fillText('N',x,y-r*1.42);g.restore();
}
function* drawDecor(W,H,dpr,at,sides){
  dx.begin();dx.setTransform(dpr,0,0,dpr,0,0);
  const g=dx,z=map.getZoom(),k=2**(z-13);
  g.lineJoin=g.lineCap='round';g.fillStyle=C.land;g.fillRect(0,0,W,H);
  const path=(rings,shut)=>traceRings(rings,shut,at,W,H,true);
  const parks=path(GEO.PARKS.flat(),true);yield;const water=path(z>=14?[...GEO.WATER,poolRing()]:GEO.WATER,true),shore=path(z>=14?[...SHORE,[...poolRing(),poolRing()[0]]]:SHORE)
  // blocks first, then every street as an ink line with a paper line laid inside it
  yield;const blocks=path(BLOCKS,true),close=z>=14,sw=close?2.2:Math.max(.7,2.1*k);
  // Side streets, up close. Inside the old city the gaps between the blocks are the streets already, so there they
  // lie bare under the blocks (showing only where there are none); outside it they are inked like any street.
  const small=sidesOn(z)?yield*sidePaths(z,at,W,H,sides):null;
  if(small)inkSides(g,z,small,C.street);
  g.fillStyle=C.block;g.fill(blocks);yield;
  if(z>=12){airPath(g,at,[AIR.field],true);g.fillStyle=C.park;g.fill()}
  if(z>=12){g.strokeStyle=C.ink;g.lineWidth=sw+(close?.7:z>=13?1.1:.5);g.globalAlpha=close?T.outline*.3:z>=13?T.outline:T.outline/2;g.stroke(blocks);g.globalAlpha=1}
  if(z>=12){g.strokeStyle=C.street;g.lineWidth=sw;g.stroke(blocks)}
  if(ownLand(z)){g.fillStyle=C.park;g.fill(parks,'evenodd');g.strokeStyle=C.faint;g.lineWidth=.8;g.stroke(parks)}
  chart(W,H,at,z,'land');
  const look={slim:1,fill:r=>r<2&&C.road||r===4&&C.ramp||C.street,edge:{color:C.ink,alpha:C.road?.3:.75,w:z<12?.8:1.2},deck:{color:C.ink,alpha:1,w:z<13?1:z<14.5?1.7:2.2},dash:{color:C.road||C.ink,alpha:C.road?.6:.3}};
  if(labelsOn.streets&&z>=13)yield*drawRoads(g,z,at,W,H,look,true); // before the water, so that pools and rivers lie over them
  yield;
  // water, with engraver's lines echoing the shore
  if(ownLand(z)){
  g.fillStyle=C.water;g.fill(water,'evenodd');
  if(z>=13){ // creeks and canals, inked on both banks
    const runs=path(GEO.STREAMS),k=z<14?1:z<15?1.5:z<16?2.4:3.8;g.strokeStyle=C.ink;g.lineWidth=k+1.2;g.stroke(runs);g.strokeStyle=C.water;g.lineWidth=k;g.stroke(runs)}
  g.save();g.clip(water,'evenodd');
  for(let i=z>=12?4:2;i>0;i--){const o=i*(z>=14?5:3.6)+i*i*.5;g.strokeStyle=C.wave;g.globalAlpha=(1.05-i*.2)*T.waves;g.lineWidth=2*o+1;g.stroke(shore);g.globalAlpha=1;g.strokeStyle=C.water;g.lineWidth=2*o-1;g.stroke(shore)}
  g.restore();
  g.strokeStyle=C.ink;g.lineWidth=1.3;g.stroke(shore);
  }
  yield;
  if(z>=12){ // woods: little round trees, shaded on the right
    const s=z>=15?2.5:z>=14?1.8:z>=13?1:.7;
    for(const[a,b,v]of TREES){if(z<13&&v>.4)continue;const[x,y]=at(a,b);if(x<0||y<0||x>W||y>H)continue;const r=(2+v*1.3)*s;
      g.fillStyle=C.park;g.strokeStyle=C.tree;g.lineWidth=.9;g.beginPath();g.moveTo(x-r,y);g.arc(x,y-r*.5,r,Math.PI*.9,Math.PI*2.1);g.fill();g.stroke();
      g.beginPath();g.moveTo(x+r*.45,y-r*1.1);g.lineTo(x+r*.45,y-r*.1);g.moveTo(x+r*.05,y-r*.7);g.lineTo(x+r*.05,y);g.moveTo(x,y);g.lineTo(x,y+r*.6);g.stroke()}
  }
  if(small){g.save();const outside=path([OLD_CITY],true);outside.moveTo(-99,-99);outside.lineTo(W+99,-99);outside.lineTo(W+99,H+99);outside.lineTo(-99,H+99);outside.lineTo(-99,-99);
    g.clip(outside,'evenodd');inkSides(g,z,small,C.street,{color:NIGHT?C.soft:C.ink,alpha:NIGHT?.45:C.road?.3:.5,w:1});g.restore()}
  yield;if(labelsOn.streets){yield*drawRoads(g,z,at,W,H,look,false);chart(W,H,at,z,'roads')}
  drawAirfield(g,z,at,{apron:C.street,edge:C.ink,lead:C.faint,runway:C.ink,paint:C.cream,building:C.red,wall:C.ink,text:C.ink,halo:C.land,font:'Georgia,serif'});
  yield;
  g.strokeStyle=C.red;g.globalAlpha=.75;g.lineWidth=1.6;g.setLineDash([9,4,2,4]);g.stroke(path([LOOK==='survey'?DIAMOND:dcLine()],true));g.setLineDash([]);g.globalAlpha=1;
  drawMetroDecks(g,z,at,W,H,C.pier||C.ink);
  g.fillStyle=g.createPattern(grain,'repeat');g.fillRect(0,0,W,H);
}
  return{dc,dx,styleRoads,drawDecor,compassArt:({rose,atom,star:star8})[T.compass]};
}
const{dc,dx:baseInk,styleRoads,drawDecor,compassArt}=(LOOK==='modern'?blackBase:paperBase)();
// Under it lies the same map drawn from much further out, so zooming out never runs off the edge of the paper
const farInk=inker(dc.parentNode.insertBefore(document.createElement('canvas'),dc),true);
