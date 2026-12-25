// ── The edges of the map: how far it goes, the regional overview ──
// The furthest out it zooms is just far enough to fit every line, Ashburn included.
const REACH=L.latLngBounds(stations.map(s=>s.pos));
function fence(){
  const least=Math.max(9,Math.min(11,map.getBoundsZoom(REACH)));
  map.setMinZoom(least);if(map.getZoom()<least)map.setZoom(least,{animate:false});
}
map.options.maxBoundsViscosity=1;
map.setMaxBounds(L.latLngBounds([38.62,-77.66],[39.28,-76.64]));
fence();map.on('resize',fence);

// Regional survey. Project once onto a local Mercator plane, then scale and
// translate the cached paths with the map. The live Metro layers stay above it.
let region,loadingRegion=false;
const towns=[
 ['Leesburg',39.1157,-77.5636],['Poolesville',39.1459,-77.4169],['Great Falls',38.998,-77.288],
 ['Manassas',38.751,-77.475],['Fairfax',38.846,-77.306],['Clifton',38.78,-77.387],
 ['Occoquan',38.683,-77.26],['Mount Vernon',38.708,-77.086],['Laurel',39.099,-76.849],
 ['Bowie',38.943,-76.73],['Upper Marlboro',38.815,-76.75],['Olney',39.153,-77.067],
 ['Damascus',39.288,-77.203],['Frederick',39.414,-77.41],['Rockville',39.085,-77.152],
 ['Columbia',39.203,-76.862],['Ellicott City',39.267,-76.799],['Waldorf',38.625,-76.911],
 ['La Plata',38.529,-76.975],['Quantico',38.52,-77.29],['Germantown',39.17,-77.27],
 ['Dumfries',38.567,-77.33],['Warrenton',38.714,-77.796],['Annapolis',38.978,-76.492],
 ['Chantilly',38.894,-77.431],['Fredericksburg',38.303,-77.46],['Port Tobacco',38.514,-77.02]
];
window.drawRegionData=data=>{
 const origin=map.project([39,-77],11);
 region={};
 for(const [key,lines] of Object.entries(data)){
  const path=new Path2D();
  for(const line of lines){
   let lat=0,lng=0;
   for(let i=0;i<line.length;i+=2){
    lat+=line[i];lng+=line[i+1];
    const p=map.project([39+lat/10000,-77+lng/10000],11).subtract(origin);
    if(i)path.lineTo(p.x,p.y);else path.moveTo(p.x,p.y);
   }
   if(key==='water')path.closePath();
  }
  region[key]=path;
 }
 drawLabels();
};
function chart(W,H,at,z){
 if(z>=13)return;
 if(!region){
  if(!loadingRegion){
   loadingRegion=true;
   const script=document.createElement('script');script.src='region.js';
   script.onerror=()=>{loadingRegion=false;script.remove()};
   document.head.append(script);
  }
  return;
 }
 const g=dc.getContext('2d'),modern=LOOK==='modern',survey=LOOK==='survey',road=LOOK==='fifties';
 const k=2**(z-11),fade=Math.min(1,13-z),[x,y]=at(39,-77);
 const ink=modern?'#80cdc9':C.ink,blue=modern?'#164968':NIGHT?'#204559':survey?'#89aaa1':C.water;
 g.save();g.setLineDash([]);g.lineJoin=g.lineCap='round';
 g.translate(x,y);g.scale(k,k);
 function stroke(p,color,width,a){
  g.strokeStyle=color;g.globalAlpha=a*fade;g.lineWidth=width/k;g.stroke(p);
 }
 // Elevation contours, in alternating 25 metre bands.
 stroke(region.relief0,modern?'#447572':road?C.tree:ink,.75,modern?.49:road?.32:.27);
 stroke(region.relief1,modern?'#457a79':road?C.tree:ink,.55,modern?.38:.2);
 if(!modern){
  g.strokeStyle=ink;g.globalAlpha=.12*fade;g.lineWidth=.7/k;
  g.beginPath();
  for(let n=-16;n<17;n++){
   const a=map.project([39+n*.1,-77+n*.1],11).subtract(map.project([39,-77],11));
   g.moveTo(a.x,-2500);g.lineTo(a.x,2500);g.moveTo(-2300,a.y);g.lineTo(2300,a.y);
  }
  g.stroke();
 }
 // Sparse, deterministic engraved woodlots around the regional parks.
 if(!modern&&z<=12){
  let seed=319;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const [a,b,r] of [[39.18,-77.29,51],[39.14,-77.35,36],[39.04,-77.31,30],[38.97,-77.25,27],[38.8,-77.32,30],[38.65,-77.38,80],[38.72,-77.22,37],[39.055,-76.78,68],[38.75,-76.84,43],[39.31,-77.41,70],[39.37,-77.26,78],[39.25,-77.09,47],[38.55,-77.13,55],[38.6,-76.82,52],[39.09,-77.61,64],[38.84,-77.54,40],[39.22,-76.95,65],[38.51,-77.36,66],[38.92,-76.76,32]]){
   const [cx,cy]=at(a,b),pts=[];
   for(let i=0;i<r*1.6;i++){
    const t=rand()*6.283,d=Math.sqrt(rand())*r;
    pts.push([(cx-x)/k+Math.cos(t)*d,(cy-y)/k+.62*Math.sin(t)*d+.38*Math.cos(t)*d,2.1+rand()*2.8]);
   }
   if(cx<-120||cy<-120||cx>W+120||cy>H+120)continue;
   g.globalAlpha=road?.4:.72;g.fillStyle=survey?(NIGHT?'#514d31':'#a89d67'):C.park;g.strokeStyle=survey?ink:C.tree;g.lineWidth=.65/k;
   for(const [u,v,s] of pts.sort((a,b)=>a[1]-b[1])){
    g.beginPath();g.arc(u,v,s*(road?2.4:1),0,7);g.fill();
    if(!road){g.moveTo(u,v);g.lineTo(u,v+s*1.7);g.moveTo(u+s*.45,v-s*.4);g.lineTo(u+s*.45,v+s*.6);g.stroke()}
   }
  }
 }
 g.fillStyle=blue;g.globalAlpha=fade*(modern?.75:.84);g.fill(region.water,'evenodd');
 stroke(region.water,modern?'#2b8299':ink,1,.78);
 if(!modern){
  g.save();g.clip(region.water,'evenodd');
  for(const w of [5,10,16])stroke(region.water,C.cream,w,.14);
  g.restore();
 }
 if(labelsOn.streets){
  stroke(region.roads0,modern?'#455268':ink,road?1.8:.85,modern?.65:.43);
  if(road)stroke(region.roads0,C.street,1.1,.96);
  stroke(region.roads1,modern?'#447997':ink,road?3:1.7,.74);
  stroke(region.roads1,modern?'#87c9dc':road?C.red:C.street,road?1.85:.88,.91);
 }
 g.restore();
}
// Period lettering, distance scale and compass, placed before secondary names.
function marginalia(g,at,z,mark,test){
 if(z>11.5)return;
 const phone=map.getSize().x<650,modern=LOOK==='modern',road=LOOK==='fifties',survey=LOOK==='survey';
 const ink=modern?'#7be3d5':NIGHT?C.text:C.ink,accent=modern?'#eee':NIGHT?C.soft:C.red,paper=modern?'#02080c':NIGHT?'#100f0c':C.cream;
 const [x,y]=at(...(phone?[39.34,-77.15]:[38.794,-77.445]));
 const s=phone?.8:1;
 const letter=(text,dy,font,color=ink,spacing=0)=>{
  g.font=font;g.fillStyle=color;g.letterSpacing=spacing+'px';g.fillText(text,0,dy,245)
 };
 const rule=(x1,y1,x2,y2)=>{g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()};
 g.save();g.textAlign='center';g.textBaseline='middle';
 if(test(x-143*s,y-68*s,x+143*s,y+68*s)<1e8){
  mark(x-145*s,y-70*s,x+145*s,y+70*s,2);
  g.save();g.translate(x,y);g.scale(s,s);g.strokeStyle=ink;g.lineWidth=1;
  const frame=new Path2D(survey?'M-136 -33 Q-112 -33 -111 -53 H-41 Q0 -76 41 -53 H111 Q112 -33 136 -33 V33 Q112 33 111 53 H41 Q0 76 -41 53 H-111 Q-112 33 -136 33Z':road?'M-124 -53 L134 -46 121 55 -135 46Z':'M-131 -44 L-119 -56 H119 L131 -44 V44 L119 56 H-119 L-131 44Z');
  g.fillStyle=paper;g.globalAlpha=.95;g.fill(frame);g.globalAlpha=1;g.lineWidth=road?3:1.4;g.stroke(frame);
  g.save();g.scale(.962,.906);g.lineWidth=.75;g.strokeStyle=accent;g.stroke(frame);g.restore();
  for(const d of [-1,1]){
   g.save();g.scale(d,1);
   for(const j of [-1,1]){
    g.save();g.scale(1,j);g.strokeStyle=accent;
    rule(59,34,96,34);rule(75,37,96,37);
    if(survey){g.beginPath();g.moveTo(97,34);g.bezierCurveTo(135,19,100,2,104,23);g.bezierCurveTo(109,39,125,7,112,9);g.stroke()}
    else {rule(96,34,109,21);rule(96,37,112,21)}
    g.restore();
   }
   g.restore();
  }
  letter(survey?'A PLAN OF':road?'CAPITAL REGION':modern?'METROPOLITAN AREA':'THE VICINITY OF',-31,'bold 10px '+(survey?ROMAN:'sans-serif'),accent,2.3);
  letter(modern?'WASHINGTON':road?'Washington, D.C.':'Washington',-8,modern?'500 20px sans-serif':road?'bold italic 25px Georgia':survey?'italic 34px '+FELL:'bold 29px '+GOUDY,ink,modern?3:0);
  const miles=z<10?10:z<11?5:3;
  const len=map.getZoomScale(z,0)*256*miles*1609.344/(40075016.686*Math.cos((phone?39.34:38.794)*Math.PI/180))/s;
  g.strokeStyle=ink;g.lineWidth=.9;g.strokeRect(-len/2,15,len,4);g.fillStyle=ink;
  for(let i=0;i<6;i+=2)g.fillRect(-len/2+i*len/6,15,len/6,4);
  letter(miles+' MILES',32,'10px '+(survey?ROMAN:'sans-serif'),ink,1.5);g.restore();
 }
 const [a,b]=at(...(phone?[38.526,-77.17]:[39.101,-77.354])),r=phone?32:46;
 if(test(a-r-9,b-r-15,a+r+9,b+r+12)<1e8){
  mark(a-r-10,b-r-16,a+r+10,b+r+14,2);
  g.save();g.translate(a,b);g.strokeStyle=ink;
  g.fillStyle=paper;g.globalAlpha=.86;g.beginPath();g.arc(0,0,r,0,7);g.fill();g.globalAlpha=1;
  for(let i=0;i<72;i++){g.rotate(Math.PI/36);g.lineWidth=i%3?.55:1.25;rule(0,r-1,0,r+(i%3?2:5))}
  if(!modern)compassArt(g,0,0,r*.83);
  else{
   g.beginPath();g.arc(0,0,r*.78,0,7);g.stroke();g.fillStyle=ink;g.fill(new Path2D('M0 -25L-9 14 0 8 9 14Z'));letter('N',-r-11,'bold 11px sans-serif');
  }
  g.restore();
 }
 g.restore();
}
// Stationary map anchors, with movement confined to small SVG details.
const movingPane=map.createPane('countryside');
movingPane.style.cssText='pointer-events:none;z-index:180';
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const animate=(type,values,dur)=>still?'':'<animateTransform attributeName="transform" type="'+type+'" values="'+values+'" dur="'+dur+'s" repeatCount="indefinite"/>';
function scene(){
 const phone=map.getSize().x<650,modern=LOOK==='modern';
 const ink=modern?'#65e8da':C.ink,paper=modern?'#080e15':C.cream;
 const blade='<path d="M0 0V-27H5V-6H0M0 -11H5M0 -16H5M0 -21H5"/>';
 const svg=LOOK==='survey'?'<path d="M-36 21Q-12 14 34 21M-22 24H27M-11 19L-6 -9H6L11 19ZM-9 -9L0 -18 9 -9ZM-2 18V11H2V18"/><g transform="translate(0 -8)"><g>'+animate('rotate','0;360',23)+[0,90,180,270].map(i=>'<g transform="rotate('+i+')">'+blade+'</g>').join('')+'<circle r="2"/></g></g>':
 LOOK==='pictorial'?'<g>'+animate('translate','-10 2;10 -2;-10 2',26)+'<path d="M-27 0L-31 -13L-17 -9V7L-31 11ZM-29 0Q-15 -14 20 -10Q40 -6 33 2Q26 10 -6 7Z"/><path fill="none" d="M-27 0Q2 -11 34 -2M-27 0Q9 7 34 -1M-12 -9Q-7 0 -12 6M10 -10Q15 0 10 7M22 -9Q27 -1 22 6"/><path d="M3 7H17L14 11H5Z"/></g>':
 LOOK==='fifties'?'<path d="M-35 18H37M-31 18V0H23V18ZM-35 0L-25 -6H21L28 0ZM-22 5H-4V12H-22ZM3 18V4H11V18M29 18V-23"/><path fill="#b43926" d="M-3 -21L38 -25 35 -10 -6 -8Z"/><text fill="ivory" stroke="none" x="16" y="-13" font-size="10" font-family="sans-serif" font-weight="bold" text-anchor="middle">DINER</text><g fill="#edaf31">'+(still?'':'<animate attributeName="opacity" values=".45;1;.45" dur="4s" repeatCount="indefinite"/>')+'<path d="M-19 -29L-16 -20 -8 -23 -14 -16 -8 -11 -18 -13 -23 -8 -22 -16 -30 -20 -21 -20Z"/></g>':
 '<circle r="3" fill="'+ink+'"/><circle r="10" fill="none" opacity=".65"/><circle r="18" fill="none" opacity=".6">'+(still?'':'<animate attributeName="r" values="7;26" dur="6s" repeatCount="indefinite"/><animate attributeName="opacity" values=".6;0" dur="6s" repeatCount="indefinite"/>')+'</circle>';
 const size=phone?62:90;
 return L.marker(phone?[39.204,-77.33]:[39.027,-77.483],{pane:'countryside',interactive:false,keyboard:false,icon:L.divIcon({className:'regional-detail',iconSize:[size,size],html:'<svg viewBox="-45 -45 90 90" width="'+size+'" height="'+size+'" stroke="'+ink+'" stroke-width="1.15" stroke-linejoin="round" fill="'+paper+'">'+svg+'</svg>'})});
}
let movement;
function placeScene(){
 if(movement)movement.remove();
 movement=scene().addTo(map);shadeScene();
}
function shadeScene(){movingPane.style.display=map.getZoom()<=11.5?'':'none'}
placeScene();map.on('resize',placeScene);map.on('zoom',shadeScene);
