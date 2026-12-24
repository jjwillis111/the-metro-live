// ── Boats, working up and down the rivers ──
// each route stays mid-stream; a boat is [route, metres a second, where it starts (0 to 1), kind]
const ROUTES=[
  [[38.9002,-77.0631],[38.894,-77.0606],[38.890,-77.0578],[38.884,-77.0517],[38.878,-77.0433],[38.872,-77.0362],[38.866,-77.0326],[38.858,-77.0286],[38.850,-77.0252],[38.840,-77.0288],[38.830,-77.0319],[38.815,-77.0323],[38.798,-77.0336]], // Potomac
  [[38.8766,-77.0238],[38.872,-77.0212],[38.866,-77.0203],[38.860,-77.0188]], // Washington Channel
  [[38.8636,-77.010],[38.870,-77.004],[38.8705,-76.996],[38.8729,-76.988],[38.8764,-76.980],[38.8801,-76.972]]]; // Anacostia
const BOATS=[[0,42,.04,'sail'],[0,55,.36,'tour'],[0,38,.68,'sail'],[1,18,.3,'tour'],[2,26,.15,'sail'],[2,34,.7,'tour']]
  .map(([r,v,s,kind])=>{const p=ROUTES[r],d=[0];for(let i=1;i<p.length;i++)d.push(d[i-1]+metres(p[i-1],p[i]));return{p,d,v,s,kind}});
// their own sheet, under the names and landmarks so a boat sails behind them
map.createPane('boats').style.cssText+='z-index:420;pointer-events:none';
const bcv=map.getPane('boats').appendChild(document.createElement('canvas')),bx=bcv.getContext('2d');
let realBoats=false; // set while the live boats are showing in place of the drawn ones
function drawBoats(){
  if(bcv.width!==tcv.width||bcv.height!==tcv.height){bcv.width=tcv.width;bcv.height=tcv.height;bcv.style.width=tcv.style.width;bcv.style.height=tcv.style.height}
  L.DomUtil.setPosition(bcv,origin);bcv.style.opacity=tcv.style.opacity;
  const g=bx,z=map.getZoom();g.setTransform(tdpr,0,0,tdpr,0,0);g.clearRect(0,0,tcv.width/tdpr,tcv.height/tdpr);if(z<11||realBoats)return;
  const k=z<12?13:z<13?18:z<14?26:z<15?36:44,now=calm?0:Date.now()/1000,paper=LOOK!=='modern',ink=NIGHT||!paper?'#000':'#22160d';
  for(const b of BOATS){
    const len=b.d.at(-1),run=(b.s*len*2+now*b.v)%(len*2),back=run>len,m=back?len*2-run:run; // out, then home again
    let i=1;while(i<b.d.length-1&&b.d[i]<m)i++;const f=(m-b.d[i-1])/(b.d[i]-b.d[i-1]||1),a=b.p[i-1],c=b.p[i];
    const q=map.latLngToLayerPoint([a[0]+(c[0]-a[0])*f,a[1]+(c[1]-a[1])*f]),way=(c[1]-a[1])*(back?-1:1)<0?-1:1,bob=calm?0:Math.sin(now*2+b.s*9)*.5;
    g.save();g.translate(q.x-origin.x,q.y-origin.y);g.scale(way*k/32,k/32);g.lineJoin=g.lineCap='round';
    g.strokeStyle=paper&&!NIGHT?'rgba(255,255,255,.75)':'rgba(150,200,240,.55)';g.lineWidth=1.3; // wake
    g.beginPath();for(const[y,l]of[[9,16],[13,10]]){g.moveTo(-17,y);g.quadraticCurveTo(-17-l/2,y-2,-17-l,y+1)}g.stroke();
    g.translate(0,bob);g.strokeStyle=ink;g.lineWidth=1.2;
    const fill=(d,col)=>{const p=new Path2D(d);g.fillStyle=col;g.fill(p);g.stroke(p)},white=NIGHT?'#d9c9a4':'#fffaf0';
    if(b.kind==='sail'){
      g.beginPath();g.moveTo(0,5);g.lineTo(0,-19);g.stroke();
      fill('M1.500 -18Q15 -7 15 3H1.500Z',white);fill('M-1.500 -14Q-11 -6 -13 3H-1.500Z',LOOK==='fifties'?'#e2513d':white);
      fill('M-16 5H17L11 12H-11Z',LOOK==='survey'?'#4a3222':'#a8432c');fill('M0 -19L8 -17L0 -15Z','#c23a2b');
    }else{
      fill('M-10 -3H8V4H-10Z',white);fill('M-5 -9H4V-3H-5Z',white);fill('M-2 -16H2V-9H-2Z','#c23a2b');
      g.fillStyle=NIGHT||!paper?'#ffd96a':'#2f5578';for(let x=-8;x<6;x+=4)g.fillRect(x,-1.500,2.4,2.800);
      fill('M-17 4H19L13 12H-13Z',LOOK==='survey'?'#4a3222':'#2f5578');
    }
    g.restore();
  }
}
