
// ── Landmark drawings, each in a 32 by 32 box, painted back to front ──
const INK=T.ink||{c:'#f6e9d2',s:'#bda88c',d:'#3b3148',p:'#ffa6c3',q:'#e0719a',g:'#6cbf78',h:'#3c8a53',r:'#ef6256',b:'#7cc4f2',y:'#ffcf5c',t:'#94633f',w:'#ffffff',o:'#f08a3c',k:'#5b5168'};
const cols=(y,h,xs,w=2.2)=>xs.map(x=>`M${x} ${y}h${w}v${h}h-${w}Z`).join('');
const disc=(x,y,r,q=r)=>`M${x-r} ${y}a${r} ${q} 0 1 0 ${2*r} 0a${r} ${q} 0 1 0 ${-2*r} 0Z`;
const ART=Object.fromEntries(Object.entries({
  house:[['c','M3 14H29V28H3Z'],['c','M9 14L16 8.5L23 14Z'],['s','M9 14H23V15.4H9Z'],['d',cols(17,3.2,[4.5,7.3,22.5,25.3],1.7)+cols(22.5,3.4,[4.5,7.3,22.5,25.3],1.7)],['s',cols(16.5,11.5,[10.8,13.6,16.8,19.6],1.6)],['s','M15.6 2.5h.9v6.5h-.9Z'],['r','M16.5 2.5h5v3h-5Z']],
  dome:[['c','M2 20H30V29H2Z'],['s','M2 20H30V21.4H2Z'],['c','M11 14H21V20H11Z'],['s',cols(15,5,[12.2,14.4,16.6,18.8],1)],['c','M9.8 14A6.2 7 0 0 1 22.2 14Z'],['s','M16 7A6.2 7 0 0 1 22.2 14H18.5Q19 9.5 16 7Z'],['c','M15 3.5h2V8h-2Z'],['y','M15.3 1.4h1.4v2.3h-1.4Z'],['d',cols(23.4,3.2,[4.3,7.6,22.7,26],1.7)+'M14.3 29V25a1.7 1.7 0 0 1 3.4 0V29Z']],
  obelisk:[['h','M4 28Q16 25.5 28 28V31H4Z'],['c','M16 .5L19 5L20.6 29H11.4L13 5Z'],['s','M16 .5L19 5L20.6 29H16Z'],['r',disc(14.8,5.6,.9)+disc(17.3,5.6,.9)]],
  temple:[['s','M2 27.5H30V30H2Z'],['c','M4 25H28V27.5H4Z'],['c','M6.5 5H25.5V8H6.5Z'],['c','M3 8H29V12.5H3Z'],['d','M5 12.5H27V25H5Z'],['c',cols(12.5,12.5,[5,9.9,19.7,24.6],2.4)],['s','M14 25V19Q16 15 18 19V25Z']],
  museum:[['s','M2 27H30V30H2Z'],['c','M16 4L30 12H2Z'],['s','M16 6.5L22 10.3H10Z'],['d','M5 12.5H27V27H5Z'],['c',cols(12.5,14.5,[4.5,9.7,14.8,19.9,25.1],2.4)]],
  rotunda:[['c','M4 25.5H28V29H4Z'],['c','M7 13A9 8 0 0 1 25 13Z'],['s','M16 5A9 8 0 0 1 25 13H20.5Q21 8 16 5Z'],['s','M5 13H27V15.5H5Z'],['d','M7 15.5H25V25.5H7Z'],['c',cols(15.5,10,[6.5,11,18.7,23.2],2.3)]],
  church:[['c','M12 29V15L16 10.5L20 15V29Z'],['c','M5 29V9L8.5 2.5L12 9V29ZM20 29V9L23.5 2.5L27 9V29Z'],['s','M10 5.3L12 9V29H10ZM25 5.3L27 9V29H25Z'],['b',disc(16,18,2.3)+'M7.3 13h2v5h-2ZM22.3 13h2v5h-2Z'],['d','M14 29V25.5a2 2 0 0 1 4 0V29Z']],
  panda:[['k',disc(7,8,4.3)+disc(25,8,4.3)],['w',disc(16,17,12.2,11.2)],['d',disc(11,16,3.1,3.7)+disc(21,16,3.1,3.7)],['w',disc(11.6,15.4,1.1)+disc(20.4,15.4,1.1)],['d',disc(16,21,1.9,1.4)],['p',disc(8,21.5,1.8,1.2)+disc(24,21.5,1.8,1.2)]],
  gate:[['h','M8.5 3Q16 6.5 23.5 3L21.5 8.5H10.5Z'],['y','M11 8.5H21V10.5H11Z'],['g','M.8 9Q16 14.5 31.2 9L28 15H4Z'],['y','M4 15H28V17H4Z'],['r','M6 17H26V20H6Z'],['r','M6.5 20H10.5V30H6.5ZM21.5 20H25.5V30H21.5Z'],['s','M5.5 28.5H11.5V31H5.5ZM20.5 28.5H26.5V31H20.5Z']],
  baseball:[['w',disc(16,16,12.5)],['r','M7.2 7.2Q13.5 16 7.2 24.8L6 23.4Q11 16 6 8.6ZM24.8 7.2Q18.5 16 24.8 24.8L26 23.4Q21 16 26 8.6Z']],
  soccer:[['w',disc(16,16,12.5)],['d','M16 10.6l5.1 3.7-2 6h-6.2l-2-6ZM16 3.5l3.3 1-3.3 2.4-3.3-2.4ZM4 13.5l2.8.4.2 4.2-2.6 1ZM28 13.5l-2.8.4-.2 4.2 2.6 1ZM9.2 26l1.6-3.2 3.9 1.3.2 3.6ZM22.8 26l-1.6-3.2-3.9 1.3-.2 3.6Z']],
  basketball:[['o',disc(16,16,12.5)],['d','M15.3 3.5h1.4v25h-1.4ZM3.5 15.3h25v1.4h-25ZM7.6 6.8Q14 16 7.6 25.2L6.4 24.2Q12 16 6.4 7.8ZM24.4 6.8Q18 16 24.4 25.2L25.6 24.2Q20 16 25.6 7.8Z']],
  football:[['t','M2 16Q9 5.5 16 5.5T30 16Q23 26.5 16 26.5T2 16Z'],['w','M10 15.2H22V16.8H10ZM12.2 13h1.4v6h-1.4ZM15.3 13h1.4v6h-1.4ZM18.4 13h1.4v6h-1.4Z']],
  grave:[['c','M3.5 28V15a4.7 4.7 0 0 1 9.4 0V28ZM19 28V15a4.7 4.7 0 0 1 9.4 0V28Z'],['s','M11.3 24V13a4.7 4.7 0 0 1 9.4 0V24Z'],['c','M10.8 26V12a5.2 5.2 0 0 1 10.4 0V26Z'],['s','M15.2 11h1.6v3h2.6v1.6h-2.6V21h-1.6V15.6h-2.6V14h2.6Z'],['h','M1 26Q16 23.5 31 26V30H1Z']],
  pentagon:[['s','M16 2L30.5 12.6L25 29.5H7L1.5 12.6Z'],['c','M16 5L27.6 13.5L23.2 27H8.8L4.4 13.5Z'],['s','M16 9L23.8 14.7L20.8 23.8H11.2L8.2 14.7Z'],['h','M16 11.8L21.1 15.6L19.2 21.6H12.8L10.9 15.6Z']],
  blossom:[['t','M14.4 17h3.2l1 13h-5.2Z'],['q',disc(9,15,6)+disc(23,15,6)],['p',disc(16,8.5,7)+disc(10,13,5.5)+disc(22,13,5.5)+disc(16,16,5)],['w',disc(12,9,1)+disc(19,7,1)+disc(22,13,1)+disc(9,14,1)+disc(16,14,1)]],
  tree:[['t','M14.4 18h3.2l1 12h-5.2Z'],['h',disc(9,16,6)+disc(23,16,6)],['g',disc(16,9,7.2)+disc(10,14,5.5)+disc(21,14,5.5)]],
  boat:[['c','M17 2.5Q26 11 27 21H17Z'],['r','M15 6Q8 13 6.5 21H15Z'],['t','M3 23H29L25 29H8Z'],['b','M1 29.5q3-2 6 0t6 0 6 0 6 0 6 0V31.5H1Z']],
  market:[['c','M5 13H27V29H5Z'],['r','M6 4H26L30 13H2Z'],['w','M11 4H14.3L13 13H8ZM18 4H21.3L24 13H19Z'],['b','M7.5 17H15V23H7.5Z'],['d','M18 17.5H24V29H18Z']],
  note:[['y','M12 6L26 3V21.5a4 3.3 0 1 1-2.6-3V9L14.6 11V25a4 3.3 0 1 1-2.6-3Z']],
  rocket:[['y','M12.5 24H19.5L16 31.5Z'],['r','M10 16L4.5 24.5V27.5L10 24ZM22 16L27.5 24.5V27.5L22 24Z'],['w','M16 .8Q22.5 7 22.5 17V24.5H9.5V17Q9.5 7 16 .8Z'],['r','M16 .8Q19.8 4.4 21.4 8.5H10.6Q12.2 4.4 16 .8Z'],['b',disc(16,14.5,3)]],
  frame:[['y','M3 5H29V27H3Z'],['b','M6 8H26V24H6Z'],['y',disc(21,12.5,2)],['g','M6 24V20L12 14L18 20L21 17.5L26 22V24Z']],
  book:[['r','M2 7Q10 4.5 16 9V28Q10 23.5 2 26Z'],['o','M30 7Q22 4.5 16 9V28Q22 23.5 30 26Z'],['c','M4 9Q10 7.5 15 11V25Q10 21.5 4 23ZM28 9Q22 7.5 17 11V25Q22 21.5 28 23Z']],
  hat:[['k','M8.5 18Q9.5 5.5 16 8.5Q22.5 5.5 23.5 18Z'],['r','M8.4 15.5H23.6V18.5H8.4Z'],['k','M2.5 17.5Q16 23 29.5 17.5Q28 25 16 25Q4 25 2.5 17.5Z']],
  flag:[['s','M7 2.5h1.9V30H7Z'],['c','M8.9 4H27V17H8.9Z'],['r','M8.9 4H27V6H8.9ZM8.9 8H27V10H8.9ZM8.9 12H27V14H8.9Z'],['b','M8.9 4H17V11H8.9Z'],['h','M2 28.5H14V31H2Z']],
  plane:[['c','M16 1Q18.7 4 18.7 10L30 18V21L18.7 17.6V25L22.6 28.4V30.6L16 28.6L9.4 30.6V28.4L13.3 25V17.6L2 21V18L13.3 10Q13.3 4 16 1Z'],['b','M14.4 5.8Q16 4.4 17.6 5.8L17.2 8H14.8Z']],
  wheel:[['k','M15.2 15L8 30H10.4L16 18L21.6 30H24L16.8 15Z'],['b',disc(16,14,11.2)+disc(16,14,9.6)],['c','M15.5 4h1v20h-1ZM6 13.5h20v1H6Z'],['r',disc(16,3,2)+disc(16,25,2)],['y',disc(5,14,2)+disc(27,14,2)],['p',disc(8.2,6.2,2)+disc(23.8,6.2,2)+disc(8.2,21.8,2)+disc(23.8,21.8,2)]],
  bag:[['s','M10 12V8.5a6 6 0 0 1 12 0V12H19.8V8.5a3.8 3.8 0 0 0-7.6 0V12Z'],['p','M5 11H27L28.5 29H3.5Z'],['q','M5 11H27L27.3 14H4.7Z']],
  home:[['c','M6 14H26V29H6Z'],['r','M16 3L30 15H2Z'],['b','M8.5 18H13V22.5H8.5ZM19 18H23.5V22.5H19Z'],['d','M14 29V23.5H18V29Z']],
  lily:[['h','M1 23a15 6 0 1 0 30 0a15 6 0 1 0-30 0Z'],['q','M16 24Q3 22 4 11Q12 12 16 24ZM16 24Q29 22 28 11Q20 12 16 24Z'],['p','M16 24Q7 15 11 6Q16 10 16 24ZM16 24Q25 15 21 6Q16 10 16 24Z'],['w','M16 24Q11.5 13 16 5Q20.5 13 16 24Z']],
  star:[['y','M16 2L20 11.6L30.4 12.5L22.5 19.3L24.9 29.4L16 24L7.1 29.4L9.5 19.3L1.6 12.5L12 11.6Z']],
}).map(([k,v])=>[k,v.map(([c,d])=>[INK[c],new Path2D(d)])]));
function paint(g,name,x,y,size){ // a dark edge keeps each drawing clear of the streets behind it
  g.save();g.translate(x-size/2,y-size/2);g.scale(size/32,size/32);g.lineJoin='round';
  g.strokeStyle=T.edge;g.lineWidth=T.edgeW;ART[name].forEach(([,p])=>g.stroke(p));
  ART[name].forEach(([c,p])=>{g.fillStyle=c;g.fill(p,name==='wheel'?'evenodd':'nonzero');if(T.misprint){g.strokeStyle=T.misprint;g.lineWidth=.9;g.save();g.translate(1,.8);g.stroke(p);g.restore()}if(T.engrave){g.strokeStyle=T.engrave;g.lineWidth=.75;g.stroke(p)}});g.restore();
}

// ── Trains, drawn car by car so they bend along the track ─────────
map.createPane('trains').style.cssText+='z-index:640;pointer-events:none';
const tcv=map.getPane('trains').appendChild(document.createElement('canvas')),screen_=tcv.getContext('2d');
let tx=screen_; // lent to a car's picture while it is being inked, then handed back
let origin=null,tdpr=1,carL=15,carW=10,mpp=15,trainView=null;
// Both fleets use the same car scale and spacing; Metro retains two cars.
const railLong=z=>z<=10?12:z<=11?15:z<=12?19:z<=13?23:z<14?26:z<15?31:z<16?37:44;
const railCount=z=>z<12?2:3;
// Per-art calibration of the actual opaque car bounds against Amtrak's
// corresponding engine and coach. Entries are [scaleX, scaleY, inkWidth,
// inkHeight] in screen pixels, excluding steam, lighting and labels.
// The original Metro drawing is retained; only its size is calibrated.
const METRO_FIT={
  modern:{12:[[0.848,0.556,13,6.7],[0.848,0.472,13,5.7]],15:[[0.889,0.581,16,8.3],[0.889,0.512,16,7.3]],19:[[0.939,0.62,20.7,10.3],[0.939,0.56,20.7,9.3]],23:[[0.962,0.672,25,13],[0.962,0.586,25,11.3]],26:[[0.955,0.677,28,14.7],[0.955,0.6,28,13]],31:[[0.99,0.703,33.7,17.3],[0.99,0.622,33.7,15.3]],37:[[1,0.721,40,20.7],[1,0.64,40,18.3]],44:[[1.007,0.716,47.7,24.3],[1.007,0.637,47.7,21.7]]},
  pictorial:{12:[[1,0.525,13.3,7],[0.975,0.7,13,7]],15:[[0.98,0.563,16.3,9],[0.98,0.722,16,8.7]],19:[[1.016,0.607,21,11.3],[1,0.786,20.7,11]],23:[[1.027,0.621,25.7,13.7],[1,0.8,25,13.3]],26:[[1.012,0.622,28.7,15.3],[1,0.804,28,15]],31:[[1.04,0.647,34.7,18.3],[1,0.815,33.7,17.7]],37:[[1.017,0.68,40.7,22],[1,0.865,40,21.3]],44:[[1.028,0.661,48.7,26],[1,0.844,47.7,25.3]]},
  survey:{12:[[0.85,0.65,11.3,8.7],[1.025,0.7,13.7,7]],15:[[0.86,0.667,14.3,10.7],[1.02,0.722,16.7,8.7]],19:[[0.871,0.714,18,13.3],[1.032,0.786,21.3,11]],23:[[0.88,0.742,22,16.3],[1.04,0.8,26,13.3]],26:[[0.871,0.743,24.7,18.3],[1.048,0.821,29.3,15.3]],31:[[0.89,0.776,29.7,22],[1.04,0.831,35,18]],37:[[0.892,0.804,35.7,26],[1.042,0.865,41.7,21.3]],44:[[0.887,0.797,42,31.3],[1.042,0.856,49.7,25.7]]},
  fifties:{12:[[0.848,0.563,13,6],[0.881,0.594,12.3,6.3]],15:[[0.842,0.605,16,7.7],[0.885,0.632,15.3,8]],19:[[0.886,0.644,20.7,9.7],[0.922,0.667,19.7,10]],23:[[0.904,0.654,25,11.3],[0.934,0.692,23.7,12]],26:[[0.913,0.672,28,13],[0.964,0.707,27,13.7]],31:[[0.927,0.676,33.7,15.3],[0.96,0.706,32,16]],37:[[0.938,0.727,40,18.7],[0.975,0.753,38.3,19.3]],44:[[0.947,0.71,47.7,22],[0.986,0.742,45.3,23]]}
}[LOOK];
let metroFit=METRO_FIT[15],metroBodyW=10;

function railCars(length,count,step,reach,d,way,point){
  const half=(count-1)/2*step,mid=Math.max(half,Math.min(length-half,d));
  return Array.from({length:count},(_,i)=>{
    const at=mid+way*((count-1)/2-i)*step,p=point(at),a=point(at+way*reach),b=point(at-way*reach);
    return{x:p[0],y:p[1],g:Math.atan2(a[1]-b[1],a[0]-b[0]),nose:i===0,tail:i===count-1};
  });
}
// ── Inside Union Station ──
// A train standing inside Union Station is represented by a small tag. A moving train, instead,
// is occluded only by the actual pixels of the building it passes behind.
let unionBox=null; // where labels.js last drew the caption and tap target
const UNION_SHAPE=[[-.5,.5,.06,.43],[-.245,.245,-.145,.43],[-.19,.27,-.36,-.145]];
const unionOn=o=>{
  if(!unionBox?.pinned||facade.hidden||!labelsOn.sights)return null;
  // Read the facade's actual position and size, including intermediate wheel/pinch frames.
  const side=parseFloat(facade.style.width),p=L.DomUtil.getPosition(facade);
  if(!p||!side)return null;
  return{x:p.x-o.x+side/2,y:p.y-o.y+side/2,w:side-12,side,caption:unionBox.caption||0};
};
function unionShow(v,away,box){ // the whole-train fade is just for the immediate station stop
  const now=performance.now(),dt=Math.min(.1,(now-(v.clearAt||now))/1000);v.clearAt=now;
  const z=map.getZoom(),range=Math.min(180,72*121800/2**z);
  if(!box||z<13||away>range+30)return v.clear=1;
  const want=soft(Math.max(0,Math.min(1,(away/range-1/3)*1.5)));
  return v.clear=v.clear===undefined||!dt?want:ease(v.clear,want,dt/.25);
}
// Do not move either fleet underneath the whole landmark layer. On a small map the artwork approaches NoMa.
// Instead mask just an overlapping train, using the real facade alpha (including the flags, shadows and outlines)
// on a small reusable canvas. The mask eases out well before NoMa, about 1.1 km from Union Station.
const unionCoverStrength=away=>soft(Math.max(0,Math.min(1,(850-away)/350)));
let unionScratch=null;
function unionMask(out,box,cars,reach,away){
  if(!box||!Number.isFinite(away))return null;
  const strength=unionCoverStrength(away);
  if(!strength)return null;
  const half=box.side/2;
  if(!cars.some(c=>Math.abs(c.x-box.x)<half+reach&&Math.abs(c.y-box.y)<half+reach))return null;
  const left=Math.floor(Math.min(...cars.map(c=>c.x))-reach),top=Math.floor(Math.min(...cars.map(c=>c.y))-reach);
  const width=Math.ceil(Math.max(...cars.map(c=>c.x))+reach-left),height=Math.ceil(Math.max(...cars.map(c=>c.y))+reach-top);
  const dpr=out.getTransform().a,pw=Math.ceil(width*dpr),ph=Math.ceil(height*dpr);
  const c=unionScratch??=document.createElement('canvas');
  if(c.width<pw||c.height<ph){c.width=Math.max(pw,c.width);c.height=Math.max(ph,c.height)}
  const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,c.width,c.height);
  g.setTransform(dpr,0,0,dpr,-left*dpr,-top*dpr);
  return{ink:g,finish(){
    // The facade is already underneath the train pane; removing its alpha here reveals that very same artwork.
    g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-out';g.globalAlpha=strength;
    g.drawImage(facade,(box.x-half-left)*dpr,(box.y-half-top)*dpr,box.side*dpr,box.side*dpr);g.restore();
    out.save();out.globalAlpha=1;out.drawImage(c,0,0,pw,ph,left,top,pw/dpr,ph/dpr);out.restore();
  }};
}
const unionCovers=(box,x,y,r)=>UNION_SHAPE.some(([a,b,t,u])=>x+r>box.x+a*box.w&&x-r<box.x+b*box.w&&y+r>box.y+t*box.w&&y-r<box.y+u*box.w);
// Keep train identifiers below the name, on their respective sides.
const unionFoot=box=>box.y+box.w*.44+box.caption+12;
function unionTag(g,x,y,word,fill,ink,a){
  g.font=`700 11px Arial,Helvetica,sans-serif`;g.textAlign='center';g.textBaseline='middle';
  const bw=Math.max(22,g.measureText(word).width+10);g.globalAlpha=a;
  g.beginPath();g.roundRect(x,y-8,bw,16,8);g.fillStyle=fill;g.fill();g.strokeStyle='#fff';g.lineWidth=2.6;g.stroke();g.strokeStyle='rgba(10,6,4,.85)';g.lineWidth=1;g.stroke();
  g.fillStyle=ink;g.fillText(word,x+bw/2,y+mid(g,word));return bw;
}
let metroTags=[]; // [left, top, width, train], in the map's own layer pixels, for taps
// The trains' sheet is redrawn sixty times a second, so it reaches only a little past the screen's edges: every extra
// strip of it is paid for in every frame. A drag that comes near its edge moves it along.
const TRAIN_ROOM=.08,trainRoom=()=>map.getSize().multiplyBy(TRAIN_ROOM).round();
// Sample the same projected centerline that paints the rails. A pan translates
// the canvas while the track coordinates stay in world pixels.
let trainShift=null,stageDue=false;
function trainStage(){
  const s=map.getSize();if(!s.x||zooming())return;const{x:px,y:py}=trainRoom(),z=map.getZoom(),W=s.x+2*px,H=s.y+2*py;
  tdpr=Math.min(devicePixelRatio||1,2);const w=Math.floor(W*tdpr),h=Math.floor(H*tdpr); // a canvas given the same size again is still thrown away and made anew
  if(tcv.width!==w||tcv.height!==h){tcv.width=w;tcv.height=h;tcv.style.width=W+'px';tcv.style.height=H+'px'}
  origin=map.containerPointToLayerPoint([-px,-py]);L.DomUtil.setPosition(tcv,origin);
  trainView={corner:map.layerPointToLatLng(origin),z};
  const po=map.getPixelOrigin();
  trainShift={x:po.x,y:po.y};
  stageDue=false;
  // Keep the original Metro art coordinates, then fit its actual silhouette
  // in both axes to the corresponding Amtrak engine/coach.
  const [oldL,oldW]=z<=10?[6,5]:z<=11?[8,6.5]:z<=12?[11,8.5]:z<=13?[14,10.5]:z<14?[16,12]:z<15?[22,16]:z<16?[27,19]:[32,23];
  carL=railLong(z);carW=carL*oldW/oldL;metroFit=METRO_FIT[carL];metroBodyW=Math.max(metroFit[0][3],metroFit[1][3]);
  mpp=156543*Math.cos(38.9*Math.PI/180)/2**z;tcv.style.opacity=1;drawTrains();
}
function spot(p,d){
  // A speculative background render can prepare a different zoom. Do not
  // use its projected track to position a train in the actual current view.
  if(p.screenZoom!==map.getZoom())setOut(p,map.getZoom());
  d=Math.max(0,Math.min(p.len,d));let lo=0,hi=p.dist.length-1;while(hi-lo>1){const m=lo+hi>>1;p.dist[m]<=d?lo=m:hi=m}
  const f=(d-p.dist[lo])/(p.dist[hi]-p.dist[lo]||1);
  // The same unrounded projected coordinates used to paint the colored rail line.
  const x=p.sx[lo]-trainShift.x-origin.x,y=p.sy[lo]-trainShift.y-origin.y;
  return [x+(p.sx[hi]-p.sx[lo])*f,y+(p.sy[hi]-p.sy[lo])*f];
}
function carShape(l,w,nose,tail){ // side view, driving toward +x
  const x=l/2,t=-w/2,b=w*.36,r=w*.2;tx.beginPath();
  tx.moveTo(-x+(tail?w*.34:r),t);
  if(nose){tx.lineTo(x-w*.42,t);tx.quadraticCurveTo(x-w*.05,t+w*.08,x,b-w*.3)}else{tx.lineTo(x-r,t);tx.quadraticCurveTo(x,t,x,t+r)}
  tx.lineTo(x,b-r*.6);tx.quadraticCurveTo(x,b,x-r,b);tx.lineTo(-x+r,b);tx.quadraticCurveTo(-x,b,-x,b-r*.6);
  if(tail)tx.quadraticCurveTo(-x+w*.03,t+w*.1,-x+w*.34,t);else{tx.lineTo(-x,t+r);tx.quadraticCurveTo(-x,t,-x+r,t)}
  tx.closePath();
}
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Each shadow is inked once and then stamped. Stroking four soft lines under every train on every frame
// was what held the page below 80 frames a second.
const shades=new Map();
function shade(glow,long,w){
  const key=[glow,long,w,tdpr].join();let c=shades.get(key);if(c)return c;
  if(shades.size>300)shades.clear();
  const pad=w*1.5;c=document.createElement('canvas');c.width=Math.ceil((long+pad*2)*tdpr);c.height=Math.ceil(pad*2*tdpr);
  const g=c.getContext('2d');g.scale(tdpr,tdpr);g.lineCap='round';g.strokeStyle=glow||'#140c06';
  for(const[grow,a]of[[1.1,.09],[.75,.13],[.45,.19],[.18,.27]]){g.globalAlpha=glow?a*1.25:a;g.lineWidth=w*(.85+grow);g.beginPath();g.moveTo(pad,pad);g.lineTo(pad+long,pad);g.stroke()}
  shades.set(key,c);return c;
}
// A car is inked once for each way it can look and then stamped: drawing fifty trains stroke by stroke,
// twenty times a second, was more than the page could keep up with.
const cars_=new Map();
function stamp(key,l,w,draw){
  key=[...key,w,tdpr].join();let c=cars_.get(key);
  const half=Math.ceil(l/2+w*1.2),tall=Math.ceil(w*1.4),fine=tdpr*1.5;
  if(!c){
    if(cars_.size>700)cars_.clear();
    c=document.createElement('canvas');c.width=Math.ceil(half*2*fine);c.height=Math.ceil(tall*2*fine);
    const sheet=tx;tx=c.getContext('2d');tx.scale(fine,fine);tx.translate(half,tall);
    try{draw()}finally{tx=sheet}
    cars_.set(key,c);
  }
  tx.drawImage(c,-half,-tall,c.width/fine,c.height/fine);
}
const puffs=LOOK==='pictorial'||LOOK==='survey'; // the steam engines
// the glow around a train with an alert, coming up and dying away with t.glow
function alertRing(ring,beat,t){
  if(!ring)return;
  tx.strokeStyle=`rgba(${ring},${.35*t.glow})`;tx.lineWidth=8+beat*6;tx.stroke();
  tx.strokeStyle=`rgba(${ring},${t.glow})`;tx.lineWidth=5+beat;tx.stroke();
}
// How old puff i of a plume is (0 to 1) and how thick. Each keeps the strength it left the stack with, so a plume
// builds one puff at a time, and when the steam is shut off the last ones still drift up and thin out.
function puffOf(t,plume,i,n,rate,strength){
  t.beat0??=Math.random();
  if(calm)return[(i+.5)/n,strength];
  const p=performance.now()/1000*rate+i/n+t.beat0,k=Math.floor(p),kept=(t[plume]??=[])[i]??={k,a:0};
  if(kept.k!==k){kept.k=k;kept.a=strength}
  return[p-k,kept.a];
}
// a puff is inked once at each size and stamped: hundreds of little circles a frame were the slowest thing on the page
function puff(x,y,r,a,fill,edge){
  if(a<.02)return;const true_=r;r=Math.max(1,Math.round(r));
  const key=['puff',r,fill,tdpr].join();let c=shades.get(key);
  if(!c){
    c=document.createElement('canvas');c.width=c.height=Math.ceil((r+1)*2*tdpr);const g=c.getContext('2d');g.scale(tdpr,tdpr);
    g.beginPath();g.arc(r+1,r+1,r,0,7);g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=.8;g.stroke()}
    shades.set(key,c);
  }
  const was=tx.globalAlpha;tx.globalAlpha=was*a;const k=true_/r;tx.drawImage(c,x-(r+1)*k,y-(r+1)*k,c.width/tdpr*k,c.height/tdpr*k);tx.globalAlpha=was;
}
const thin=f=>Math.min(1,f*7)*(1-f)*(1+f*.5); // in quickly from nothing, then slowly out
// Which way up a train is drawn: 1, or -1 when it heads left. The whole train shares it, so an engine and its car always
// match. Near straight up and down it keeps the way it had, and when it does turn over it rolls rather than flips.
function rollOf(t,g){
  const now=performance.now(),c=Math.cos(g),s=Math.min(.1,(now-(t.rolled||0))/1000);t.rolled=now;
  if(!t.up||Math.abs(c)>.17)t.up=c<-.01?-1:1;
  t.roll=t.roll&&t.show===1?ease(t.roll,t.up,s/.2):t.up;
  return Math.abs(t.roll)<.12?.12*t.up:t.roll;
}
function drawTrains(){
  if(!origin||zooming())return;
  const po=map.getPixelOrigin();trainShift={x:po.x,y:po.y};
  const W=tcv.width/tdpr,H=tcv.height/tdpr,l=carL,w=carW,step=(l+1.2)*mpp,z=map.getZoom(),beat=calm?.5:(Math.sin(performance.now()/190)+1)/2;
  tx.setTransform(tdpr,0,0,tdpr,0,0);tx.clearRect(0,0,W,H);
  drawBoats();
  const box=unionOn(origin),inside=[];
  const list=[...ghosts,...trains.values()].filter(t=>t.show>0).sort((a,b)=>(alerts[a.id]?1:0)-(alerts[b.id]?1:0));
  const tags=[],n=2,scl=2**z,ox=trainShift.x+origin.x,oy=trainShift.y+origin.y,margin=n*l+50;
  for(const t of list){
    const [x,y]=spot(t.path,t.shown);
    if(x<-margin||y<-margin||x>W+margin||y>H+margin){t.drawnCars=null;continue}
    // No lateral displacement, even while passing another train. The cars
    // stay exactly on their own colored rail and the chooser handles overlaps.
    const cars=railCars(t.path.len,n,step,l*.42*mpp,t.shown,t.dir?1:-1,d=>spot(t.path,d));
    t.drawnCars=cars.map(c=>[(c.x+ox)/scl,(c.y+oy)/scl,c.g]);
    let seen=soft(t.show);
    const color=LINES[t.line].shade[t.dir],pale=inkOn(color)!=='#fff',ring={'alert-red':'255,60,60','alert-yellow':'255,215,0'}[t.glow>0?t.lit:''];
    const door=t.line==='RD'&&(t.path.union??=t.path.stops.find(q=>q.st.name==='Union Station')??null);
    const away=door?Math.abs(t.shown-door.d):Infinity,clear=door?unionShow(t,away,box):(t.clear=1),hid=clear<.5;
    if(t.marker?._icon&&t.hid!==hid){t.hid=hid;t.marker._icon.style.pointerEvents=hid?'none':''} // the building takes the taps
    if(clear<1&&!ghosts.has(t))inside.push([t,seen*(1-clear)]);
    seen*=clear;if(seen<.01)continue;
    if(z>=12.5&&labelsOn.letters)tags.push([t.line,cars.at(-1),metroBodyW,seen]);
    const out=tx,mask=door?unionMask(out,box,cars,3*Math.max(l,w)+12,away):null;
    if(mask)tx=mask.ink;tx.globalAlpha=seen;
    { // a soft shadow under each train by day; on the printed maps at night, a glow in its line's colour
      const dark=NIGHT&&LOOK!=='modern',d=l*.34,[p,q]=[cars[0],cars.at(-1)].map((c,i)=>{const k=i?-d:d;return[c.x+Math.cos(c.g)*k,c.y+Math.sin(c.g)*k]});
      const sw=metroBodyW*.7,long=Math.hypot(p[0]-q[0],p[1]-q[1]),sprite=shade(dark?color:null,Math.round(long),sw),pad=sw*1.5;
      tx.save();tx.globalAlpha=seen*.5;tx.translate(q[0]+(dark?0:sw*.12),q[1]+(dark?0:sw*.24));tx.rotate(Math.atan2(p[1]-q[1],p[0]-q[0]));
      tx.drawImage(sprite,-pad,-pad,Math.round(long)+pad*2,pad*2);
      if(t.open>0&&!puffs){ // light from the open doors falls on the platform, warming and dimming slowly
        tx.globalAlpha=seen*soft(t.open)*(calm?.85:.8+.2*Math.sin(performance.now()/900));
        tx.drawImage(shade(dark||LOOK==='modern'?'#ffd27a':'#f7a21b',Math.round(long),sw),-pad,-pad,Math.round(long)+pad*2,pad*2);
      }
      tx.restore();
    }
    const roll=rollOf(t,cars[0].g);
    const each=f=>{for(const c of cars){const [sx,sy]=metroFit[c.nose?0:1];tx.save();tx.translate(c.x,c.y);tx.rotate(c.g);tx.scale(sx,roll*sy);f(c);tx.restore()}};
    if(T.car){T.car(each,l,w,color,ring,beat,z,t);if(mask){mask.finish();tx=out}continue}
    if(z>=14)each(c=>{if(!c.nose)return;const r=w*2.3,h=tx.createLinearGradient(l/2,0,l/2+r,0);h.addColorStop(0,'rgba(255,240,180,.6)');h.addColorStop(1,'rgba(255,240,180,0)');tx.fillStyle=h;tx.beginPath();tx.moveTo(l/2-1,w*.05);tx.lineTo(l/2+r,-w*.55);tx.lineTo(l/2+r,w*.75);tx.lineTo(l/2-1,w*.3);tx.fill()});
    each(c=>{carShape(l,w,c.nose,c.tail);tx.lineJoin='round';alertRing(ring,beat,t);if(!ring||t.glow<1){tx.strokeStyle='#000';tx.lineWidth=3;tx.stroke()}});
    each(c=>{stamp([color,c.nose,c.tail,l],l,w,()=>{
      tx.fillStyle='#8d8797';for(const q of[-.27,.27]){tx.beginPath();tx.arc(l*q,w*.4,w*.13,0,7);tx.fill()}
      carShape(l,w,c.nose,c.tail);tx.fillStyle=color;tx.fill();tx.strokeStyle='rgba(255,255,255,.5)';tx.lineWidth=.8;tx.stroke(); // a pale rim, so dark shades don't shrink into the black
      tx.fillStyle=pale?'rgba(0,0,0,.28)':'rgba(255,255,255,.38)';tx.fillRect(-l/2+w*.06,w*.1,l-w*.12,w*.1);
      const lit=pale?'#27304d':'#ffe9a8',a=-l/2+w*(c.tail?.36:.16),b=l/2-w*(c.nose?.5:.16),k=z>=14?4:z>=12?3:2,u=(b-a)/k;
      tx.fillStyle=lit;for(let i=0;i<k;i++)tx.fillRect(a+u*i+u*.12,-w*.32,u*.76,w*.29);
      if(c.nose){tx.fillStyle=pale?'#27304d':'#d8f2ff';tx.beginPath();tx.moveTo(l/2-w*.4,-w*.34);tx.lineTo(l/2-w*.26,-w*.34);tx.quadraticCurveTo(l/2-w*.1,-w*.26,l/2-w*.06,-w*.02);tx.lineTo(l/2-w*.4,-w*.02);tx.fill();
        tx.fillStyle='#fffbe0';tx.beginPath();tx.arc(l/2-w*.09,w*.17,w*.11,0,7);tx.fill()}
      if(c.tail){tx.fillStyle='#ff4d4d';tx.beginPath();tx.arc(-l/2+w*.08,w*.17,w*.09,0,7);tx.fill()}
    });
      if(t.open>0)doors(l,w,-w*.36,w*.3,t.open);
    });
    if(mask){mask.finish();tx=out}
  }
  // line letters, so nobody has to tell the lines apart by color alone
  const h=z>=15?17:15,shown=[];tx.font=`700 ${h*.68}px Arial,Helvetica,sans-serif`;tx.textAlign='center';tx.textBaseline='middle';
  for(const[l,c,w,seen]of tags){tx.globalAlpha=seen;const steep=Math.abs(Math.sin(c.g))>.7,x=c.x+(steep?w*.62+13:0),y=c.y-(steep?0:w*.62+h*.62);
    if(shown.some(q=>Math.abs(q[0]-x)<24&&Math.abs(q[1]-y)<h+1))continue;shown.push([x,y]);
    tx.beginPath();tx.roundRect(x-11,y-h/2,22,h,h/2);tx.fillStyle=LINES[l].line;tx.fill();tx.strokeStyle='rgba(10,6,4,.75)';tx.lineWidth=1.2;tx.stroke();tx.fillStyle=inkOn(LINES[l].line);tx.fillText(l,x,y+mid(tx,l))}
  metroTags=[];
  if(box){let x=box.x-6;const y=unionFoot(box);
    for(const[t,a]of inside.sort((p,q)=>p[0].dir-q[0].dir||(p[0].id>q[0].id?1:-1))){
      const fill=LINES.RD.shade[t.dir],word='Metro RD';tx.font='700 11px Arial,Helvetica,sans-serif';const left=x-tx.measureText(word).width-10,bw=unionTag(tx,left,y,word,fill,inkOn(fill),a);if(a>.5)metroTags.push([left+origin.x,y-8+origin.y,bw,t]);x=left-5;
    }
  }
  tx.globalAlpha=1;
}
// a tap on a tag opens its train's card, ahead of the station and the building under it
map.getContainer().addEventListener('click',e=>{
  if(document.body.classList.contains('way-open')||!metroTags.length||e.target.closest?.('.leaflet-control,.leaflet-popup')||$('leave').classList.contains('picking'))return;
  const r=map.getContainer().getBoundingClientRect(),p=map.containerPointToLayerPoint([e.clientX-r.left,e.clientY-r.top]);
  const hit=metroTags.find(([x,y,w])=>p.x>=x-2&&p.x<=x+w+2&&p.y>=y-5&&p.y<=y+21);
  if(!hit||!hit[3].marker)return;
  e.stopPropagation();e.preventDefault();stations.forEach(s=>s.marker.closeTooltip());hit[3].marker.openPopup();
},true);
map.on('move',()=>{
  if(!origin||zooming())return;
  const room=trainRoom(),at=map.containerPointToLayerPoint([-room.x,-room.y]).subtract(origin);
  // Let the next normal train paint recenter the layer. A fast swipe
  // approaching the edge still paints immediately to prevent clipping.
  stageDue=Math.abs(at.x)>room.x*.62||Math.abs(at.y)>room.y*.62;
  if(Math.abs(at.x)>room.x*.95||Math.abs(at.y)>room.y*.95)trainStage();
});
map.on('zoomstart',()=>{stageDue=false;metroTags=[];tcv.style.opacity=0;bcv.style.opacity=0;lc.style.opacity=0});
map.on('zoom',()=>{
  if(!trainView||tcv.style.opacity!=='0')return;
  const p=map.latLngToLayerPoint(trainView.corner),scale=map.getZoomScale(map.getZoom(),trainView.z);
  for(const c of [tcv,bcv]){
    c.style.transformOrigin='0 0';
    L.DomUtil.setTransform(c,p,scale);
  }
});
