// ── Walking: real routes over mapped paths, pavements, steps and streets ──
// The paths are in walk/, in squares fetched only around the points asked about (tools/walk.py), and the route
// is worked out here in the browser, so where you are is never sent to a routing service.
const wkBase=new URL('walk/',location.protocol==='file:'?'https://jjwillis111.github.io/the-metro-live/':location.href);
const wkGot=new Map(),wkAdj=new Map(),wkAt=new Map(),wkEdges=new Map(); // squares; node -> [edge]; node -> [lat,lng]; square -> [edge]
const WK_PACE=80; // metres a minute (3 mph)
const wkKey=p=>Math.round((p[0]-39)*1e5)*1e6+Math.round((p[1]+77)*1e5);
function wkAdd(k,parts){
  const list=[];wkEdges.set(k,list);
  parts.forEach((str,kind)=>{for(const s of str?str.split(' '):[]){
    const pts=unpackLine(s,GEO.WALK.q);let len=0;for(let i=1;i<pts.length;i++)len+=metres(pts[i-1],pts[i]);
    const e={a:wkKey(pts[0]),b:wkKey(pts.at(-1)),pts,len,back:kind===2,cost:len*[1,1.5,1.4][kind],box:span(pts)};list.push(e);
    for(const[n,p]of[[e.a,pts[0]],[e.b,pts.at(-1)]]){wkAt.set(n,p);(wkAdj.get(n)||wkAdj.set(n,[]).get(n)).push(e)}
  }});
}
const wkCell=(la,lo)=>[Math.floor((la-GEO.WALK.s)/GEO.WALK.ds),Math.floor((lo-GEO.WALK.w)/GEO.WALK.dw)];
function wkLoad(points){ // every square around and between these points
  const[s,w,n,e]=span(points),[i0,j0]=wkCell(s-.005,w-.0065),[i1,j1]=wkCell(n+.005,e+.0065),ask=[];
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    const k=i+'_'+j;if(!GEO.WALK.keys.includes(k))continue;
    if(!wkGot.has(k))wkGot.set(k,fetch(new URL(k+'.json',wkBase),{signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(v=>wkAdd(k,v)).catch(x=>{wkGot.delete(k);throw x}));
    ask.push(wkGot.get(k));
  }
  return Promise.all(ask);
}
// Where to step onto the paths from a point: the nearest way, and any other hardly farther (a pavement beside its
// street). Never a way farther off, or the walk would cut across whatever lies between, yards and houses included.
// An alley or parking aisle counts as twice as far as it is, so a walk starts from the street where there is one.
function wkSnap(p){
  const kx=86640,ky=110990,hits=[],[ci,cj]=wkCell(...p);
  for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++)for(const e of wkEdges.get(i+'_'+j)||[]){
    if(e.box[0]>p[0]+.003||e.box[2]<p[0]-.003||e.box[1]>p[1]+.004||e.box[3]<p[1]-.004)continue;
    let best=null,along=0;
    for(let n=1;n<e.pts.length;n++){
      const a=e.pts[n-1],b=e.pts[n],ax=(a[1]-p[1])*kx,ay=(a[0]-p[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,l2=dx*dx+dy*dy;
      const t=l2?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l2)):0,d=Math.hypot(ax+t*dx,ay+t*dy),seg=Math.sqrt(l2);
      if(!best||d<best.d)best={e,d,n,at:[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],from:along+seg*t};
      along+=seg;
    }
    if(best&&best.d<250)hits.push(best);
  }
  const far=h=>h.d*(h.e.back?2:1)+(h.e.back?4:0);
  hits.sort((a,b)=>far(a)-far(b));
  return hits.filter(h=>far(h)<=far(hits[0])+10).slice(0,4);
}
// shortest walk from one point to each of several places, each with one or more doors: [{m, path}] or null
function wkRoute(from,places){
  const starts=wkSnap(from),dist=new Map(),prev=new Map(),heap=[];
  const push=(n,d,via)=>{if(d>=(dist.get(n)??1e9))return;dist.set(n,d);prev.set(n,via);let i=heap.push([d,n])-1;
    while(i){const u=(i-1)>>1;if(heap[u][0]<=d)break;heap[i]=heap[u];i=u}heap[i]=[d,n]};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=last[0])break;heap[i]=heap[c];i=c}heap[i]=last}return top};
  // off the path, to and from it, costs a little more than a straight line
  const part=(h,toB)=>(toB?h.e.len-h.from:h.from)*h.e.cost/(h.e.len||1);
  for(const h of starts){push(h.e.a,h.d*1.2+part(h),{h});push(h.e.b,h.d*1.2+part(h,true),{h})}
  const goals=places.map(doors=>doors.flatMap(d=>wkSnap(d).map(h=>({h,door:d,extra:(d[2]||0)*WK_PACE})))); // a door deeper from the platform counts as farther
  const ends=new Set(goals.flat().flatMap(g=>[g.h.e.a,g.h.e.b]));
  while(heap.length&&ends.size){
    const[d,n]=pop();if(d>dist.get(n))continue;if(d>9000)break;ends.delete(n);
    for(const e of wkAdj.get(n)||[])push(e.a===n?e.b:e.a,d+e.cost,{e,n});
  }
  const lead=(h,end)=>end===h.e.b?[h.at,...h.e.pts.slice(h.n)]:[h.at,...h.e.pts.slice(0,h.n).reverse()]; // from the snapped spot to that end of its edge
  const long=p=>p.reduce((s,q,i)=>i?s+metres(p[i-1],q):0,0),out=(path)=>({m:long(path),path,door:path.at(-1)});
  return places.map((doors,i)=>{
    let best=null;
    for(const g of goals[i]){
      for(const[n,toB]of[[g.h.e.a,false],[g.h.e.b,true]]){const d=dist.get(n);if(d===undefined)continue;const m=d+part(g.h,toB)+g.h.d*1.2+g.extra;if(!best||m<best.m)best={m,g,n}}
      for(const s of starts)if(s.e===g.h.e){const m=(s.d+g.h.d)*1.2+Math.abs(s.from-g.h.from)+g.extra;if(!best||m<best.m)best={m,g,same:s}}
    }
    if(!best)return null;
    if(best.same)return out([from,best.same.at,best.g.h.at,best.g.door]);
    let n=best.n,via=prev.get(n);const mid=[];
    while(via.e){mid.unshift(...(via.e.a===via.n?via.e.pts:[...via.e.pts].reverse()));n=via.n;via=prev.get(n)}
    return out([from,...lead(via.h,n),...mid,...lead(best.g.h,best.n).reverse(),best.g.door]);
  });
}
// Walks from a point: to the nearer stations' doors, and to another point. Answers at once with what is known;
// an estimate from the straight line stands in until the paths arrive, or where none are mapped.
const wkDone=new Map();let wkFailed=false,wkRound=0;
const wkGuess=(a,b)=>({min:Math.ceil(metres(a,b)*1.3/WK_PACE),path:[a,b],door:b,guess:true});
function walks(a,list){ // list: [{id, doors:[[lat,lng],…]}]
  const key=p=>p[0].toFixed(4)+','+p[1].toFixed(4),out={},ask=[];
  for(const t of list){
    const k=key(a)+'>'+t.id,done=wkDone.get(k);
    const near=t.doors.reduce((x,y)=>metres(a,y)<metres(a,x)?y:x);
    out[t.id]=done||{...wkGuess(a,near),pending:metres(a,near)<4000&&!wkFailed}; // pending: the real walk is on its way
    if(!done&&metres(a,near)<4000)ask.push({k,t,near});
    if(done===undefined&&metres(a,near)>=4000)wkDone.set(k,wkGuess(a,near));
  }
  if(ask.length){
    for(const x of ask)wkDone.set(x.k,null);
    wkLoad([a,...ask.flatMap(x=>x.t.doors)]).then(()=>{
      wkRoute(a,ask.map(x=>x.t.doors)).forEach((r,i)=>{const x=ask[i],g=wkGuess(a,x.near);wkDone.set(x.k,r&&r.m<metres(a,x.near)*5+400?{min:Math.ceil(r.m/WK_PACE),path:r.path,door:r.door}:g)});
      wkFailed=false;wkRound++;renderLeave();
    }).catch(()=>{if(!wkFailed){wkFailed=true;wkRound++;setTimeout(renderLeave)}for(const x of ask)wkDone.delete(x.k)}); // asked again at the next drawing
  }
  return out;
}
