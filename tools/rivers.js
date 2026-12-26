// node tools/rivers.js : the middle line of each river, with the room to each bank, into data/rivers.json.
// Names are lettered along these lines. Each is the path through the water that keeps furthest from the shores.
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
const LAT=[38.58,39.08],LNG=[-77.33,-76.90],M=20; // grid cell, metres
const my=111320,mx=111320*Math.cos(38.85*Math.PI/180),H=Math.ceil((LAT[1]-LAT[0])*my/M),W=Math.ceil((LNG[1]-LNG[0])*mx/M);
const toCell=(a,b)=>[(b-LNG[0])*mx/M,(LAT[1]-a)*my/M];
// every water outline: the close-up one and the regional one, each filled even-odd and then joined
const steps=(r,k,a0,b0)=>{let y=0,x=0;const o=[];for(let i=0;i<r.length;i+=2)o.push([a0+(y+=r[i])/k,b0+(x+=r[i+1])/k]);return o};
global.window={};let region;window.drawRegionData=d=>region=d;eval(fs.readFileSync(path.join(root,'region.js'),'utf8'));
const sets=[JSON.parse(fs.readFileSync(path.join(root,'data/water.json'))).water.map(r=>steps(r,1e5,0,0)),region.water.map(r=>steps(r,1e4,39,-77))];
const wet=new Uint8Array(W*H);
for(const rings of sets){
  const rows=Array.from({length:H},()=>[]);
  for(const ring of rings){const p=ring.map(c=>toCell(...c));for(let i=0,j=p.length-1;i<p.length;j=i++){const[x1,y1]=p[j],[x2,y2]=p[i];
    for(let y=Math.max(0,Math.ceil(Math.min(y1,y2)-.5));y<Math.min(H,Math.max(y1,y2)-.5);y++)rows[y].push(x1+(x2-x1)*(y+.5-y1)/(y2-y1))}}
  rows.forEach((xs,y)=>{xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)for(let x=Math.max(0,Math.ceil(xs[i]-.5));x<Math.min(W,xs[i+1]-.5);x++)wet[y*W+x]=1});
}
// distance to the nearest shore, in cells
const D=new Float32Array(W*H).map((_,i)=>wet[i]?1e9:0),near=[[-1,0,1],[0,-1,1],[-1,-1,1.414],[1,-1,1.414]];
for(const s of[1,-1])for(let j=0;j<H;j++)for(let i=0;i<W;i++){const y=s>0?j:H-1-j,x=s>0?i:W-1-i,k=y*W+x;if(!D[k])continue;
  for(const[a,b,c]of near){const u=x+a*s,v=y+b*s;if(u>=0&&v>=0&&u<W&&v<H&&D[v*W+u]+c<D[k])D[k]=D[v*W+u]+c}}
function snap(a,b){const[x,y]=toCell(a,b).map(Math.round);let best=-1;for(let v=y-60;v<=y+60;v++)for(let u=x-60;u<=x+60;u++){if(u<0||v<0||u>=W||v>=H)continue;const k=v*W+u;if(wet[k]&&(best<0||D[k]>D[best]))best=k}return best}
function route(from,to){ // cheapest way through the water, dear near a bank
  const cost=new Float64Array(W*H).fill(Infinity),back=new Int32Array(W*H),heap=[[0,from]];cost[from]=0;
  const push=e=>{let i=heap.push(e)-1;while(i){const p=i-1>>1;if(heap[p][0]<=e[0])break;heap[i]=heap[p];i=p}heap[i]=e};
  const pop=()=>{const top=heap[0],e=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=e[0])break;heap[i]=heap[c];i=c}heap[i]=e}return top};
  while(heap.length){const[c,k]=pop();if(k===to)break;if(c>cost[k])continue;const x=k%W,y=k/W|0;
    for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){if(!a&&!b)continue;const u=x+a,v=y+b,n=v*W+u;if(u<0||v<0||u>=W||v>=H||!wet[n])continue;
      const next=c+Math.hypot(a,b)*(.02+1/D[n]**2);if(next<cost[n]){cost[n]=next;back[n]=k;push([next,n])}}}
  if(cost[to]===Infinity)throw new Error('no way through the water');
  const o=[];for(let k=to;k!==from;k=back[k])o.push(k);return o.reverse();
}
const RIVERS=[['Potomac River',[[39.000,-77.250],[38.968,-77.170],[38.905,-77.085],[38.875,-77.043],[38.800,-77.030],[38.700,-77.040],[38.610,-77.200]]],
  ['Anacostia River',[[38.920,-76.945],[38.875,-76.975],[38.862,-77.010]]]];
const out=RIVERS.map(([name,via])=>{
  const at=via.map(c=>snap(...c));if(at.includes(-1))throw new Error(name+': a point is not near water');
  let p=[];for(let i=1;i<at.length;i++)p.push(...route(at[i-1],at[i]));
  let q=p.map(k=>[k%W+.5,(k/W|0)+.5,D[k]]);
  for(let n=0;n<3;n++)q=q.map((c,i)=>{const s=q.slice(Math.max(0,i-6),i+7);return[s.reduce((t,v)=>t+v[0],0)/s.length,s.reduce((t,v)=>t+v[1],0)/s.length,c[2]]});
  const line=q.filter((_,i)=>i%5===0).map(([x,y])=>{const k=(y|0)*W+(x|0);return[+(LAT[1]-y*M/my).toFixed(5),+(LNG[0]+x*M/mx).toFixed(5),Math.round(D[k]*M)]});
  console.log(name,line.length,'points');return[name,line];
});
fs.writeFileSync(path.join(root,'data/rivers.json'),JSON.stringify(out));
