function blackBase(){
// ── Base map: parks, water and large streets, drawn from data in this file ──
const base=L.canvas({pane:'river',padding:.6});
L.polygon(GEO.PARKS,{renderer:base,stroke:false,fillColor:'#09150e',fillOpacity:1,interactive:false}).addTo(map);
L.polygon(GEO.WATER,{renderer:base,stroke:false,fillColor:'#0a2135',fillOpacity:1,fillRule:'evenodd',interactive:false}).addTo(map);
const roadSets=[r=>r[1],r=>!r[1]&&GRAND.test(r[0]),r=>!r[1]&&!GRAND.test(r[0])&&MALL.test(r[0]),r=>!r[1]&&!GRAND.test(r[0])&&!MALL.test(r[0])].map((f,i)=>({least:[0,12,14,16][i],layer:L.polyline(GEO.ROADS.filter(f).flatMap(r=>r[2]),{renderer:base,color:['#322c42','#332d46','#332d46','#1d1a28'][i],weight:1,smoothFactor:1.2,interactive:false})}));
function styleRoads(){
  const z=map.getZoom(),w=z<11?.6:z<12?.8:z<13?1:z<14?1.5:z<15?3:4.5;
  roadSets.forEach(({least,layer},i)=>{labelsOn.streets&&z>=least?layer.addTo(map):layer.remove();layer.setStyle({weight:i?w:w*1.3})});
}
const dc=map.createPane('decor').appendChild(document.createElement('canvas')),dx=dc.getContext('2d');
map.getPane('decor').style.cssText+='z-index:160;pointer-events:none';
function drawDecor(W,H,dpr,at){ // the District line
  dc.width=W*dpr;dc.height=H*dpr;dc.style.width=W+'px';dc.style.height=H+'px';dx.setTransform(dpr,0,0,dpr,0,0);
  dx.strokeStyle='#4d4368';dx.lineWidth=1.2;dx.setLineDash([2,6]);dx.lineCap='round';dx.beginPath();[[38.9345,-77.1198],[38.9955,-77.041],[38.8929,-76.9094],[38.7916,-77.039]].forEach((c,i)=>{const p=at(...c);i?dx.lineTo(...p):dx.moveTo(...p)});dx.stroke();
}
  return{dc,styleRoads,drawDecor};
}
function paperBase(){
// ── Base map: paper, city blocks, woods and water, engraved on one canvas ──
const dc=map.createPane('decor').appendChild(document.createElement('canvas')),dx=dc.getContext('2d');
map.getPane('decor').style.cssText+='z-index:160;pointer-events:none';
function styleRoads(){} // roads are part of the engraving
const BLOCKS=GEO.BLOCKS.map(r=>{let y=0,x=0;const o=[];for(let i=0;i<r.length;i+=2)o.push([(y+=r[i])/1e5,(x+=r[i+1])/1e5]);return o});
const within=(rings,y,x)=>{let c=false;for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][0]>y!==r[j][0]>y&&x<(r[j][1]-r[i][1])*(y-r[i][0])/(r[j][0]-r[i][0])+r[i][1])c=!c;return c};
let rn=7;const rnd=()=>(rn=rn*16807%2147483647)/2147483647;
const TREES=[];
GEO.PARKS.forEach(p=>{const q=p[0],ys=q.map(c=>c[0]),xs=q.map(c=>c[1]);if(metres([Math.min(...ys),Math.min(...xs)],[Math.max(...ys),Math.max(...xs)])<700)return;
  for(let y=Math.min(...ys);y<Math.max(...ys);y+=.0012)for(let x=Math.min(...xs);x<Math.max(...xs);x+=.0016){const a=y+rnd()*.0009,b=x+rnd()*.0013;if(within(p,a,b)&&Math.sin(a*900)+Math.sin(b*700+a*300)>-.35)TREES.push([a,b,rnd()])}});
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
function ship(g,x,y,k){ // three masts under full sail, in a 40 by 40 box
  g.save();g.translate(x,y);g.scale(k,k);g.lineWidth=.9;g.lineJoin='round';g.strokeStyle=NIGHT?C.ink:'#22160d';
  const p=(d,f)=>{const q=new Path2D(d);if(f){g.fillStyle=f;g.fill(q)}g.stroke(q)};
  p('M-9 8V-14M1 8V-19M11 8V-12M15 7L25 0M1 -19L-9 -14L-17 6M1 -19L11 -12L24 0');
  const s=NIGHT?'#cdb58a':'#fbf5e4';
  for(const[m,t,h]of[[-9,-12,6],[1,-17,7.5],[11,-10,5.5]])for(let i=0;i<3;i++){const w=2.6+i*1.3,a=t+i*h*.93;p(`M${m-w} ${a}H${m+w}Q${m+w+2.4} ${a+h*.45} ${m+w+.6} ${a+h*.82}H${m-w+.8}Q${m-w+2.4} ${a+h*.45} ${m-w} ${a}Z`,s)}
  p('M13 5L24 1L15 -8Z',s);p('M-18 5L-16 9H15L20 6L15 15H-13Q-17 12 -18 5Z','#8a5a33');p('M-16.5 11.2H17','');
  p('M1 -19L8 -21L1 -23Z',C.red);
  g.strokeStyle=C.wave;p('M-22 16q3-2.5 6 0t6 0 6 0 6 0 6 0 6 0 6 0');g.restore();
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
function drawDecor(W,H,dpr,at){
  dc.width=W*dpr;dc.height=H*dpr;dc.style.width=W+'px';dc.style.height=H+'px';dx.setTransform(dpr,0,0,dpr,0,0);
  const g=dx,z=map.getZoom(),k=2**(z-13);
  g.lineJoin=g.lineCap='round';g.fillStyle=C.land;g.fillRect(0,0,W,H);
  const near=q=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of q){a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])}return c>-20&&d>-20&&a<W+20&&b<H+20};
  const path=(rings,shut)=>{const p=new Path2D();for(const r of rings){const q=r.map(c=>at(...c));if(!near(q))continue;q.forEach((c,i)=>i?p.lineTo(...c):p.moveTo(...c));if(shut)p.closePath()}return p};
  const parks=path(GEO.PARKS.flat(),true),water=path(GEO.WATER,true);
  // blocks first, then every street as an ink line with a paper line laid inside it
  const blocks=path(BLOCKS,true),close=z>=14,sw=close?2.2:Math.max(.7,2.1*k);
  g.fillStyle=C.block;g.fill(blocks);
  const roads=labelsOn.streets?[0,1].map(big=>path(GEO.ROADS.filter(r=>(r[1]||GRAND.test(r[0])||close&&MALL.test(r[0])?1:0)===big&&(big||z>=12&&!close)).flatMap(r=>r[2]))):[],rw=close?6*k**.35:Math.max(1.1,2.6*k**.8);
  if(z>=12){g.strokeStyle=C.ink;g.lineWidth=sw+(close?.7:z>=13?1.1:.5);g.globalAlpha=close?T.outline*.3:z>=13?T.outline:T.outline/2;g.stroke(blocks);g.globalAlpha=1}
  if(z>=12){g.strokeStyle=C.street;g.lineWidth=sw;g.stroke(blocks)}
  g.fillStyle=C.park;g.fill(parks,'evenodd');g.strokeStyle=C.faint;g.lineWidth=.8;g.stroke(parks);
  roads.forEach((r,i)=>{g.strokeStyle=C.ink;g.globalAlpha=C.road?.22:.7;g.lineWidth=rw*(i?1.25:.8)+1.1;g.stroke(r);g.globalAlpha=1});
  g.strokeStyle=C.street;
  roads.forEach((r,i)=>{g.strokeStyle=i&&C.road||C.street;g.lineWidth=rw*(i?1.25:.8);g.stroke(r)});
  // water, with engraver's lines echoing the shore
  g.fillStyle=C.water;g.fill(water,'evenodd');
  g.save();g.clip(water,'evenodd');
  for(let i=z>=12?4:2;i>0;i--){const o=i*(z>=14?5:3.6)+i*i*.5;g.strokeStyle=C.wave;g.globalAlpha=(1.05-i*.2)*T.waves;g.lineWidth=2*o+1;g.stroke(water);g.globalAlpha=1;g.strokeStyle=C.water;g.lineWidth=2*o-1;g.stroke(water)}
  const[rx,ry]=at(38.8445,-77.0305),R=Math.min(110,32*k);
  if(z>=12&&T.compass==='rose'){g.strokeStyle=C.wave;g.lineWidth=.8;g.globalAlpha=.6;g.beginPath();for(let i=0;i<32;i++){const t=i*Math.PI/16;g.moveTo(rx,ry);g.lineTo(rx+Math.sin(t)*380*k,ry-Math.cos(t)*380*k)}g.stroke();g.globalAlpha=1}
  g.restore();
  g.strokeStyle=C.ink;g.lineWidth=1.3;g.stroke(water);
  if(z>=12){ // woods: little round trees, shaded on the right
    const s=z>=15?2.5:z>=14?1.8:z>=13?1:.7;
    for(const[a,b,v]of TREES){if(z<13&&v>.4)continue;const[x,y]=at(a,b);if(x<0||y<0||x>W||y>H)continue;const r=(2+v*1.3)*s;
      g.fillStyle=C.park;g.strokeStyle=C.tree;g.lineWidth=.9;g.beginPath();g.moveTo(x-r,y);g.arc(x,y-r*.5,r,Math.PI*.9,Math.PI*2.1);g.fill();g.stroke();
      g.beginPath();g.moveTo(x+r*.45,y-r*1.1);g.lineTo(x+r*.45,y-r*.1);g.moveTo(x+r*.05,y-r*.7);g.lineTo(x+r*.05,y);g.moveTo(x,y);g.lineTo(x,y+r*.6);g.stroke()}
  }
  g.strokeStyle=C.red;g.globalAlpha=.75;g.lineWidth=1.6;g.setLineDash([9,4,2,4]);g.stroke(path([[[38.9345,-77.1198],[38.9955,-77.041],[38.8929,-76.9094],[38.7916,-77.039]]]));g.setLineDash([]);g.globalAlpha=1;
  if(z>=12){({rose,star:star8,atom})[T.compass](g,rx,ry,R*(T.compass==='rose'?1:.85));
    const[sx,sy]=at(38.8560,-77.0203);if(T.boat)ship(g,sx,sy,Math.min(3,.95*k**.8));
    if(T.plane){const[a,b]=at(38.8455,-77.0165),s=Math.min(90,34*k**.7);g.save();g.translate(a,b);g.rotate(.75);paint(g,'plane',0,0,s);g.setLineDash([5,5]);g.strokeStyle=C.ink;g.lineWidth=1.2;g.beginPath();g.moveTo(0,s*.6);g.quadraticCurveTo(-s*.1,s*1.6,-s*.9,s*2.3);g.stroke();g.restore()}}
  g.fillStyle=g.createPattern(grain,'repeat');g.fillRect(0,0,W,H);
}
  return{dc,styleRoads,drawDecor};
}
const{dc,styleRoads,drawDecor}=(LOOK==='modern'?blackBase:paperBase)();
