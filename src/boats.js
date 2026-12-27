// ── Boats, working up and down the rivers ──
// each route stays mid-stream; a boat is [route, metres a second, where it starts (0 to 1), kind]
const ROUTES=[
  [[38.9008,-77.0632],[38.8984,-77.0592],[38.8949,-77.0580],[38.8913,-77.0576],[38.8877,-77.0557],[38.8841,-77.0519],[38.8807,-77.0473],[38.8771,-77.0427],[38.8735,-77.0381],[38.8699,-77.0351],[38.8663,-77.0332],[38.8627,-77.0315],[38.8591,-77.0294],[38.8555,-77.0282],[38.8519,-77.0281],[38.8483,-77.0281],[38.8447,-77.0281],[38.8411,-77.0286],[38.8376,-77.0301],[38.8340,-77.0319],[38.8304,-77.0321],[38.8268,-77.0323],[38.8232,-77.0323],[38.8196,-77.0323],[38.8160,-77.0323],[38.8124,-77.0323],[38.8088,-77.0319],[38.8052,-77.0318],[38.8016,-77.0318],[38.7980,-77.0318]], // Potomac
  [[38.8766,-77.0238],[38.872,-77.0212],[38.866,-77.0203],[38.860,-77.0188]], // Washington Channel
  [[38.8636,-77.0094],[38.8672,-77.0065],[38.8705,-77.0032],[38.8709,-76.9986],[38.8702,-76.9940],[38.8720,-76.9894],[38.8744,-76.9848],[38.8762,-76.9801],[38.8776,-76.9755],[38.8803,-76.9716]]]; // Anacostia
const BOATS=[[0,42,.04,'sail'],[0,55,.36,'tour'],[0,38,.68,'sail'],[1,18,.3,'tour'],[2,26,.15,'sail'],[2,34,.7,'tour']]
  .map(([r,v,s,kind])=>{const p=ROUTES[r],d=[0];for(let i=1;i<p.length;i++)d.push(d[i-1]+metres(p[i-1],p[i]));return{p,d,v,s,kind}});
// their own sheet, under the names and landmarks so a boat sails behind them
map.createPane('boats').style.cssText+='z-index:420;pointer-events:none';
const bcv=map.getPane('boats').appendChild(document.createElement('canvas')),bx=bcv.getContext('2d');
let boatShow=0,boatAt=0,realBoats=false; // set while the live boats are showing in place of the drawn ones
let boatTurn=0;
function drawBoats(){
  if(bcv.width===tcv.width&&bcv.at===origin&&boatTurn++%2)return; // slow enough for every other drawing
  bcv.at=origin;
  const z=map.getZoom(),s_=Math.min(1,(performance.now()-boatAt)/1000);boatAt=performance.now();boatShow=ease(boatShow,z<11||realBoats?0:1,s_/.8);
  // with no drawn boats (the live ones are on, or the map is far out) the sheet is taken away, not cleared over and over
  const none=!boatShow||z<11;bcv.style.display=none?'none':'';if(none)return;
  if(bcv.width!==tcv.width||bcv.height!==tcv.height){bcv.width=tcv.width;bcv.height=tcv.height;bcv.style.width=tcv.style.width;bcv.style.height=tcv.style.height}
  L.DomUtil.setPosition(bcv,origin);bcv.style.opacity=tcv.style.opacity;
  const g=bx;g.setTransform(tdpr,0,0,tdpr,0,0);g.clearRect(0,0,tcv.width/tdpr,tcv.height/tdpr);
  g.globalAlpha=soft(boatShow);
  const k=z<12?13:z<13?18:z<14?26:z<15?36:44,now=calm?0:Date.now()/1000,paper=LOOK!=='modern',ink=NIGHT||!paper?'#000':'#22160d';
  for(const b of BOATS){
    const len=b.d.at(-1),run=(b.s*len*2+now*b.v)%(len*2),back=run>len,m=back?len*2-run:run; // out, then home again
    let i=1;while(i<b.d.length-1&&b.d[i]<m)i++;const f=(m-b.d[i-1])/(b.d[i]-b.d[i-1]||1),a=b.p[i-1],c=b.p[i];
    const q=map.latLngToLayerPoint([a[0]+(c[0]-a[0])*f,a[1]+(c[1]-a[1])*f]),way=(c[1]-a[1])*(back?-1:1)<0?-1:1,bob=calm?0:Math.sin(now*2+b.s*9)*.5;
    b.face=b.face===undefined?way:way>0?ease(b.face,1,s_*1.6):ease(b.face,-1,s_*1.6); // comes about, rather than flipping
    g.save();g.translate(q.x-origin.x,q.y-origin.y);g.scale((Math.abs(b.face)<.08?.08*way:b.face)*k/32,k/32);g.lineJoin=g.lineCap='round';
    g.strokeStyle=paper&&!NIGHT?'rgba(255,255,255,.75)':'rgba(150,200,240,.55)';g.lineWidth=1.3; // wake
    g.beginPath();for(const[y,l]of[[9,16],[13,10]]){g.moveTo(-17,y);g.quadraticCurveTo(-17-l/2,y-2,-17-l,y+1)}g.stroke();
    g.translate(0,bob);g.strokeStyle=ink;g.lineWidth=1.2;
    for(const[c,d]of SHIPS[b.kind==='sail'?'sail':'ferry']){const path=new Path2D(d);if(c){g.fillStyle=SHIP[c];g.fill(path)}g.stroke(path)}
    g.restore();
  }
  g.globalAlpha=1;
}
