// ── Side streets, up close on every map (data: streets/, made by tools/network.py) ──
// Every other street is far too much for the page itself, so it is kept in squares beside it, and only
// the squares under a close view are fetched.
const SIDE_FROM=14.5,SIDE_NAMES=15.5;
const sideGot=new Map(),sideAsked=new Set();
const sideBase=new URL('streets/',location.protocol==='file:'?'https://jjwillis111.github.io/the-metro-live/':location.href);
let sidesFresh=false; // squares have arrived since the last drawing
const sidesOn=z=>z>=SIDE_FROM&&labelsOn.streets;
// the squares in hand under a box of the map, asking for any that are not
function sidesUnder(s,w,n,e){
  const S=GEO.SIDES,have=[],ask=[];
  for(let i=Math.floor((s-S.s)/S.ds);i<=Math.floor((n-S.s)/S.ds);i++)for(let j=Math.floor((w-S.w)/S.dw);j<=Math.floor((e-S.w)/S.dw);j++){
    const k=i+'_'+j;if(sideGot.has(k))have.push(sideGot.get(k));else if(S.keys.includes(k)&&!sideAsked.has(k)){sideAsked.add(k);ask.push(k)}}
  if(ask.length)Promise.allSettled(ask.map(async k=>{
    try{const res=await fetch(new URL(k+'.json',sideBase));if(!res.ok)throw 0;
      sideGot.set(k,(await res.json()).map(([name,tier,ls])=>({name,tier,lines:ls.map(t=>{const pts=unpackLine(t,GEO.NET.q);return{pts,box:span(pts)}})})));
    }catch{sideAsked.delete(k);throw 0} // asked again at the next drawing
  })).then(done=>{if(done.some(d=>d.status==='fulfilled')&&sidesOn(map.getZoom())){sidesFresh=true;drawLabels()}});
  return have;
}
function* sidePaths(z,at,W,H,tiles){
  const paths=[new Trace(),new Trace()];let count=0;
  for(const tile of tiles)for(const r of tile){
    if((count+=r.lines.length)>1500){count=0;yield}
    for(const l of r.lines){const p=at(l.box[2],l.box[1]),q=at(l.box[0],l.box[3]);if(q[0]<-20||p[0]>W+20||q[1]<-20||p[1]>H+20)continue;
      const t=paths[r.tier];let x=1e9,y=1e9;l.pts.forEach((c,i)=>{const a=at(c[0],c[1]);if(!i)t.moveTo(...a);else if(i===l.pts.length-1||Math.abs(a[0]-x)+Math.abs(a[1]-y)>1.2)t.lineTo(...a);else return;x=a[0];y=a[1]})}
  }
  return paths;
}
function inkSides(g,z,paths,color,edge){
  const m=2**z/121800,wide=paths.map((_,tier)=>Math.max(tier?1.6:1.1,(tier?7:5.5)*m)); // screen points to a metre
  g.lineJoin=g.lineCap='round';
  if(edge){g.strokeStyle=edge.color;g.globalAlpha=edge.alpha;paths.forEach((t,i)=>{g.lineWidth=wide[i]+edge.w;g.stroke(t)});g.globalAlpha=1}
  g.strokeStyle=color;paths.forEach((t,i)=>{g.lineWidth=wide[i];g.stroke(t)});
}
// the side streets on screen, joined by name, for the lettering
function sideNames(tiles){
  const by={};
  for(const tile of tiles)for(const r of tile)if(r.name)(by[r.name]??=[]).push(...r.lines.map(l=>l.pts));
  return Object.entries(by).map(([name,lines])=>[name,0,joinRuns(lines),true]);
}
