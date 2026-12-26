// ── The edges of the map: how far it goes, the regional overview ──
// Fully zoomed out, downtown sits in the middle of the screen, so the room to move is equal on every side.
const MIDTOWN=L.latLng(38.895,-77.03);
// The furthest out it zooms is just far enough to fit every line around that middle. A phone is too narrow
// for that without shrinking everything, so there Ashburn may sit just off the left edge.
const REACH=L.latLngBounds(stations.map(s=>s.pos));
const spanLat=Math.max(REACH.getNorth()-MIDTOWN.lat,MIDTOWN.lat-REACH.getSouth()),spanLng=Math.max(REACH.getEast()-MIDTOWN.lng,MIDTOWN.lng-REACH.getWest());
const EVENLY=L.latLngBounds([MIDTOWN.lat-spanLat,MIDTOWN.lng-spanLng],[MIDTOWN.lat+spanLat,MIDTOWN.lng+spanLng]);
let least=11,middle=MIDTOWN;
const HALF=.59;
// On a phone the header and the browser's own bars sit mostly above the map, so the middle of the map looks
// low. Downtown goes a little above it there, which is the middle of the screen as it is held.
const centre=()=>{if(map.getZoom()<=least&&map.getCenter().distanceTo(middle)>50)map.setView(middle,least,{animate:false})};
function fence(){
  const size=map.getSize(),phone=size.x<600;
  least=Math.max(9,Math.min(11,map.getBoundsZoom(phone?REACH:EVENLY)),Math.log2(size.x*360/(256*2*HALF)));
  middle=map.unproject(map.project(MIDTOWN,least).add([0,phone?size.y*.07:0]),least);
  map.setMaxBounds(null);
  map.setMinZoom(least);if(map.getZoom()<least)map.setZoom(least,{animate:false});
  map.setMaxBounds(L.latLngBounds([middle.lat-.42,middle.lng-HALF],[middle.lat+.42,middle.lng+HALF]));
  centre();
}
map.options.maxBoundsViscosity=1;
fence();map.on('resize',fence);map.on('zoomend',()=>setTimeout(centre));

// Regional survey. Project once onto a local Mercator plane, then scale and
// translate the cached paths with the map. The live Metro layers stay above it.
let region,loadingRegion=false;
const towns=[
 ['Leesburg',39.1157,-77.5636],['Poolesville',39.1459,-77.4169],['Great Falls',38.998,-77.288],
 ['Manassas',38.751,-77.475],['Fairfax',38.846,-77.306],['Clifton',38.78,-77.387],
 ['Occoquan',38.683,-77.26],['Mount Vernon',38.708,-77.086],['Laurel',39.099,-76.849],
 ['Bowie',38.943,-76.73],['Upper Marlboro',38.815,-76.75],['Olney',39.153,-77.067],
 ['Damascus',39.288,-77.203],['Frederick',39.4158,-77.4128],
 ['Columbia',39.2156,-76.8582],['Ellicott City',39.267,-76.799],['Waldorf',38.625,-76.911],
 ['La Plata',38.529,-76.975],['Quantico',38.52,-77.29],['Germantown',39.1813,-77.2666],
 ['Dumfries',38.567,-77.33],['Warrenton',38.714,-77.796],['Annapolis',38.978,-76.492],
 ['Chantilly',38.894,-77.431],['Fredericksburg',38.303,-77.46],['Port Tobacco',38.514,-77.02]
];
window.drawRegionData=data=>{
 const origin=map.project([39,-77],11);
 region={};
 for(const [key,lines] of Object.entries(data)){
  const path=new Trace();
  for(const line of lines){
   let lat=0,lng=0,first;
   for(let i=0;i<line.length;i+=2){
    lat+=line[i];lng+=line[i+1];
    const p=map.project([39+lat/10000,-77+lng/10000],11).subtract(origin);
    if(i)path.lineTo(p.x,p.y);else path.moveTo((first=p).x,p.y);
   }
   if(key==='water'&&first)path.lineTo(first.x,first.y); // not closePath: see paperBase
  }
  region[key]=path;
 }
 drawLabels();
};
// Real shapes, simplified from OpenStreetMap: the Virginia state line and the large wooded parks.
// Pairs are thousandths of a degree north of 39 and east of -77.
const pts=t=>t.split(' ').map(p=>{const[a,b]=p.split(',');return[39+a/1000,-77+b/1000]});
const WOODS='-374,-438 -385,-434 -382,-429 -394,-423 -425,-424 -451,-423 -452,-397 -463,-391 -447,-390 -436,-393 -435,-381 -440,-371 -448,-349 -443,-347 -431,-335 -421,-347 -410,-337 -402,-341 -399,-339 -398,-351 -389,-368 -387,-384 -380,-404 -372,-416 -366,-430 -374,-438;6,-265 1,-258 -11,-255 -21,-254 -28,-242 -25,-235 -17,-245 -5,-253 9,-254 6,-265;142,-340 128,-338 126,-318 117,-311 122,-303 123,-295 135,-295 132,-308 145,-308 151,-330 142,-340;278,-323 272,-315 278,-314 273,-309 245,-288 247,-277 260,-270 273,-249 271,-265 286,-267 280,-275 286,-285 281,-293 288,-311 278,-323;41,168 28,173 25,185 8,195 24,209 28,225 38,243 50,260 73,279 88,247 83,240 90,229 85,214 92,194 69,169 45,176 41,168;-28,85 -22,104 -6,111 -8,102 -11,93 -28,85;-198,-574 -201,-569 -200,-550 -187,-550 -200,-549 -188,-511 -196,-508 -189,-488 -179,-504 -169,-509 -157,-507 -159,-534 -174,-555 -179,-572 -198,-574;131,-148 125,-140 117,-133 106,-131 99,-125 94,-120 101,-115 100,-109 111,-102 118,-102 113,-111 116,-125 127,-121 134,-127 134,-147 131,-148;-372,153 -386,165 -377,186 -384,196 -375,200 -375,211 -366,201 -344,203 -338,192 -346,175 -357,163 -372,153;256,-415 258,-404 246,-393 256,-381 265,-369 284,-367 297,-380 289,-396 285,-399 271,-411 256,-415;-233,-313 -249,-298 -236,-286 -227,-304 -233,-313;-259,-133 -264,-123 -253,-94 -238,-112 -233,-121 -251,-130 -259,-133;-362,-216 -371,-210 -362,-187 -332,-171 -345,-193 -362,-216;220,-320 214,-327 206,-313 186,-316 198,-309 188,-303 180,-287 192,-282 214,-278 214,-287 200,-300 212,-314 220,-320;333,-188 324,-177 308,-175 299,-152 282,-146 266,-138 249,-100 244,-74 236,-68 240,-56 262,-78 273,-98 286,-95 281,-129 299,-146 313,-161 325,-167 333,-188'.split(';').map(pts);
// Beside the District the state line is the District's own line along the Potomac (the last three points
// of dcLine close it across the land side)
const STATELINE=[...pts('-987,535 -982,508 -955,484 -925,464 -904,418 -887,400 -851,390 -839,310 -831,200 -836,161 -827,123 -798,63 -770,38 -743,38 -720,-1 -695,-28 -667,-15 -630,-16 -599,-42 -622,-71 -632,-139 -659,-179 -669,-241 -648,-288 -625,-305 -568,-323 -526,-319 -482,-290 -454,-277 -440,-256 -407,-246 -381,-200 -365,-130 -349,-136 -315,-123 -291,-80 -274,-41'),...dcLine().slice(0,-3).reverse(),...pts('-46,-136 -32,-166 -33,-200 -17,-245 2,-256 27,-248 52,-306 62,-386 76,-462 108,-484 128,-525 149,-524 182,-506 196,-475 225,-458 281,-554 306,-566 303,-616 324,-675 318,-693 322,-708 316,-731 283,-753 256,-770 228,-782 172,-806 132,-828 343,-1158')];
// Called three times: 'land' goes under the streets, 'roads' and then the state 'line' over them. The region is
// coarser than the map's own data, so its water and roads are kept to the ground outside that.
function chart(W,H,at,z,part){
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
 const g=baseInk,modern=LOOK==='modern',survey=LOOK==='survey',road=LOOK==='fifties';
 const k=2**(z-11),fade=Math.min(1,13-z),[x,y]=at(39,-77);
 const ink=modern?'#80cdc9':C.ink,blue=modern?MOD.water:NIGHT?'#204559':survey?'#89aaa1':C.water;
 const outside=()=>{const[a,b]=at(39.15,-77.55),[c,d]=at(38.70,-76.72),t=new Trace();
  for(const[l,u,r,v]of[[-9999,-9999,9999+W,9999+H],[a,b,c,d]]){t.moveTo((l-x)/k,(u-y)/k);t.lineTo((r-x)/k,(u-y)/k);t.lineTo((r-x)/k,(v-y)/k);t.lineTo((l-x)/k,(v-y)/k);t.lineTo((l-x)/k,(u-y)/k)}g.clip(t,'evenodd')};
 if(part!=='line'){
 g.save();g.setLineDash([]);g.lineJoin=g.lineCap='round';
 g.translate(x,y);g.scale(k,k);
 function stroke(p,color,width,a){
  g.strokeStyle=color;g.globalAlpha=a*fade;g.lineWidth=width/k;g.stroke(p);
 }
 if(part==='land'){
 // Elevation contours, in alternating 25 metre bands.
 stroke(region.relief0,modern?'#447572':road?C.tree:ink,.75,modern?0:road?.32:.27);
 stroke(region.relief1,modern?'#457a79':road?C.tree:ink,.55,modern?0:.2);
 if(!modern){
  g.strokeStyle=ink;g.globalAlpha=.12*fade;g.lineWidth=.7/k;
  g.beginPath();
  for(let n=-16;n<17;n++){
   const a=map.project([39+n*.1,-77+n*.1],11).subtract(map.project([39,-77],11));
   g.moveTo(a.x,-2500);g.lineTo(a.x,2500);g.moveTo(-2300,a.y);g.lineTo(2300,a.y);
  }
  g.stroke();
 }
 // Woodland, drawn only inside the real outlines of large parks.
 if(!modern&&z<=12){
  let seed=319;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const inside=(x,y,r)=>r.reduce((c,[a,b],i)=>{const[d,e]=r[(i+r.length-1)%r.length];return(b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a?!c:c},false);
  const tint=survey?(NIGHT?'#514d31':'#a89d67'):C.park,step=8/k;
  for(const ring of WOODS){
   const r=ring.map(p=>{const[a,b]=at(...p);return[(a-x)/k,(b-y)/k]});
   const xs=r.map(p=>p[0]),ys=r.map(p=>p[1]);
   g.beginPath();r.forEach(([a,b])=>g.lineTo(a,b));g.closePath();
   g.globalAlpha=(road?.55:.28)*fade;g.fillStyle=tint;g.fill();
   if(road)continue;
   g.globalAlpha=.78*fade;g.strokeStyle=survey?ink:C.tree;g.lineWidth=.65/k;
   for(let v=Math.min(...ys);v<Math.max(...ys);v+=step)for(let u=Math.min(...xs);u<Math.max(...xs);u+=step){
    const a=u+(rand()-.5)*step*.8,b=v+(rand()-.5)*step*.8,size=(2+rand()*1.6)/k;
    if(!inside(a,b,r))continue;
    g.beginPath();g.arc(a,b,size,0,7);g.fill();g.moveTo(a,b);g.lineTo(a,b+size*1.7);g.stroke();
   }
  }
 }
 outside();
 g.fillStyle=blue;g.globalAlpha=fade*(modern?1:.84);g.fill(region.water,'evenodd');
 stroke(region.water,modern?MOD.water:ink,1,.78);
 if(!modern){
  g.save();g.clip(region.water,'evenodd');
  for(const w of [5,10,16])stroke(region.water,C.cream,w,.14);
  g.restore();
 }
 }else if(labelsOn.streets){
  outside();
  stroke(region.roads0,modern?MOD.hw0:ink,road?1.8:.85,modern?1:.43);
  if(road)stroke(region.roads0,C.street,1.1,.96);
  stroke(region.roads1,modern?MOD.land:ink,road?3:1.7,.74);
  stroke(region.roads1,modern?MOD.hw1:road?C.red:C.street,road?1.85:modern?1.6:.88,.91);
 }
 g.restore();return}
 g.save();g.beginPath();STATELINE.forEach(p=>g.lineTo(...at(...p)));
 g.strokeStyle=modern?MOD.dc:NIGHT?C.soft:C.ink;g.globalAlpha=(modern?.75:.7)*fade;g.lineWidth=1.6;g.setLineDash([10,4,2,4]);g.stroke();g.restore();
}
// Which state a point is in: Virginia is the far side of the state line; the District is neither.
const inRing=(ring,y,x)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++)if(ring[i][0]>y!==ring[j][0]>y&&x<(ring[j][1]-ring[i][1])*(y-ring[i][0])/(ring[j][0]-ring[i][0])+ring[i][1])c=!c;return c};
let vaRing,dcRing;
function stateAt(lat,lng){
 vaRing??=[...STATELINE,[39.35,-80],[37,-80],[37,-76.45]];
 dcRing??=dcLine().map(p=>[p[0],p[1]]);
 return inRing(vaRing,lat,lng)?'VIRGINIA':inRing(dcRing,lat,lng)||lat>39.72?'':'MARYLAND';
}
// Period lettering, distance scale and compass, placed before secondary names.
function places(g,at,z,mark,test){
 if(z>=13)return;
 const {x:W,y:H}=map.getSize(),modern=LOOK==='modern',phone=W<650;
 const ink=modern?MOD.state:NIGHT?C.text:C.ink,halo=modern?MOD.land:NIGHT?'#000':C.cream;
 // the label canvas is larger than the screen, so work in screen points and shift when drawing
 const ref=at(39,-77),c=map.latLngToContainerPoint([39,-77]),dx=ref[0]-c.x,dy=ref[1]-c.y;
 const scr=(lat,lng)=>{const q=map.latLngToContainerPoint([lat,lng]);return[q.x,q.y]};
 // nothing is printed under the title sign in the corner
 for(const sign of [...document.querySelectorAll('.title-block,.notice')].filter(e=>e.getClientRects().length)){const r=sign.getBoundingClientRect(),m=map.getContainer().getBoundingClientRect();mark(r.left-m.left+dx,r.top-m.top+dy,r.right-m.left+dx,r.bottom-m.top+dy,2)}
 g.save();g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.strokeStyle=halo;g.fillStyle=ink;
 const put=(t,a,b,w,h)=>{a+=dx;b+=dy;mark(a-w/2,b-h/2,a+w/2,b+h/2,2);g.lineWidth=3;g.strokeText(t,a,b);g.fillText(t,a,b)};
 // airports, only ever at the airfields themselves: one that is out of view is simply not drawn
 for(const [short,lat,lng] of [['IAD',38.944,-77.456],['BWI',39.1754,-76.6684]]){
  const [a,b]=scr(lat,lng);if(a<14||a>W-14||b<12||b>H-30)continue;
  // nor half of it, poking out from under the "When to Leave" card
  const card=document.querySelector('#leave')?.getBoundingClientRect(),m=map.getContainer().getBoundingClientRect();
  if(card?.width&&a+18>card.left-m.left&&a-18<card.right-m.left&&b+28>card.top-m.top&&b-11<card.bottom-m.top)continue;
  g.font='700 11px sans-serif';const w=g.measureText(short).width+8;
  g.save();g.translate(a+dx,b+dy);g.beginPath();g.arc(0,0,10,0,7);g.globalAlpha=.92;g.fillStyle=halo;g.fill();g.globalAlpha=1;
  g.strokeStyle=ink;g.lineWidth=1.2;g.stroke();g.fillStyle=ink;
  g.fill(new Path2D('M0 -7L1.5 -5V-1.5L7 2V3.5L1.5 1.8V5L3.2 6.3V7.3L0 6.5L-3.2 7.3V6.3L-1.5 5V1.8L-7 3.5V2L-1.5 -1.5V-5Z'));g.restore();
  mark(a+dx-11,b+dy-11,a+dx+11,b+dy+11,2);put(short,a,b+19,w,13);
 }
 // state names, in the first clear spot that is inside that state
 g.letterSpacing=(phone?4:8)+'px';g.font=(phone?'700 13px ':'700 19px ')+(modern?F:'Georgia,serif');g.globalAlpha=.8;
 for(const [name,spots] of [['VIRGINIA',[[38.83,-77.39],[38.9,-77.5],[38.74,-77.36],[38.66,-77.5],[38.97,-77.45],[38.56,-77.42]]],
   ['MARYLAND',[[39.13,-77.0],[39.19,-77.14],[39.11,-76.82],[38.73,-76.86],[39.27,-77.0],[38.62,-76.86]]]]){
  const w=g.measureText(name).width+6,h=phone?18:24;
  const home=([a,b])=>[[0,0],[-w/2,-h/2],[w/2,-h/2],[-w/2,h/2],[w/2,h/2]].every(([u,v])=>{const c=map.containerPointToLatLng([a+u,b+v]);return stateAt(c.lat,c.lng)===name});
  const clear=([a,b])=>a-w/2>18&&a+w/2<W-18&&b>24&&b<H-30&&test(a+dx-w/2,b+dy-h/2,a+dx+w/2,b+dy+h/2)===0&&home([a,b]);
  let spot;
  for(let r=0;r<=120&&!spot;r+=12)spot=spots.map(p=>scr(...p)).flatMap(([a,b])=>r?[[a+r,b],[a-r,b],[a,b+r],[a,b-r]]:[[a,b]]).find(clear);
  if(spot)put(name,spot[0],spot[1],w,h);
 }
 g.restore();
}
// Somewhere for the compass and its scale that is dry land and clear of labels and controls, whatever the
// shape of the screen. It looks for the clear spot nearest the usual place.
const MW=2400,MH=2600;
let waterMask,compassAt=null; // where the compass was last drawn, in screen points
function dryLand(at,z,r,test){
 if(!region)return null;
 const {x:W,y:H}=map.getSize(),phone=W<650,ref=at(39,-77),c=map.latLngToContainerPoint([39,-77]),dx=ref[0]-c.x,dy=ref[1]-c.y,k=2**(z-11);
 if(!waterMask){ // both shorelines painted once into a small black and white grid, so each look-up is instant
  const o=map.project([39,-77],11),sheet=document.createElement('canvas');sheet.width=MW;sheet.height=MH;
  const m=sheet.getContext('2d',{willReadFrequently:true});m.setTransform(.5,0,0,.5,MW/2,MH/2);
  m.fill(region.water.real(),'evenodd');
  const dc=new Path2D();
  for(const ring of GEO.WATER){let first;ring.forEach((c,i)=>{const q=map.project(c,11).subtract(o);i?dc.lineTo(q.x,q.y):dc.moveTo((first=q).x,q.y)});if(first)dc.lineTo(first.x,first.y)}
  m.fill(dc,'evenodd');
  const px=m.getImageData(0,0,MW,MH).data;waterMask=new Uint8Array(MW*MH);
  for(let i=0;i<waterMask.length;i++)waterMask[i]=px[i*4+3]>40?1:0;
  sheet.width=sheet.height=0;
 }
 const wet=(a,b)=>{const u=Math.round((a+dx-ref[0])/k/2+MW/2),v=Math.round((b+dy-ref[1])/k/2+MH/2);return u>=0&&v>=0&&u<MW&&v<MH&&waterMask[v*MW+u]===1};
 // it starts beside the sign in the bottom left corner, on a phone and a computer alike
 const [px,py]=phone?[210,H-130]:[370,H-130],spots=[];
 // the corner cards, the buttons down the side and the edge shading are all kept clear
 for(let b=r+30;b<H-r-70;b+=12)for(let a=r+30;a<W-r-30;a+=12){
  if(a>W-(phone?90:330)&&(b<(phone?110:300)||b>H-(phone?230:300)))continue;
  spots.push([a,b,Math.hypot(a-px,b-py)]);
 }
 spots.sort((p,q)=>p[2]-q[2]);
 const dry=([a,b])=>{for(let v=-r-12;v<=r+44;v+=8)for(let u=-r-12;u<=r+12;u+=8)if(wet(a+u,b+v))return false;
  for(let v=-r-4;v<=r+4;v+=2)for(let u=-r-4;u<=r+4;u+=2)if(u*u+v*v<=(r+4)*(r+4)&&wet(a+u,b+v))return false;return true};
 const free=([a,b])=>test(a+dx-r-9,b+dy-r-15,a+dx+r+9,b+dy+r+40)===0;
 const hit=spots.find(p=>free(p)&&dry(p))||spots.find(p=>dry(p)&&test(p[0]+dx-r,p[1]+dy-r,p[0]+dx+r,p[1]+dy+r+30)<40);
 compassAt=hit?{p:[hit[0],hit[1]],r,wet:(a,b)=>wet(a,b)}:null;
 return hit&&[hit[0]+dx,hit[1]+dy];
}
// The modern compass. By day a flat paper-cut star on a blue disc; in dark mode a brown and white roundel
// with one big arrow, like a sign on a Metro platform. Drawn 92 across and scaled to fit.
function modernRose(g,r){
 g.save();g.scale(r/46,r/46);g.textAlign='center';g.textBaseline='middle';
 const disc=(q,c)=>{g.fillStyle=c;g.beginPath();g.arc(0,0,q,0,7);g.fill()};
 // one point of a star, split down the middle into a lit and a shaded half
 const point=(turn,long,wide,lit,shade)=>{g.save();g.rotate(turn);for(const[d,c]of[[-1,lit],[1,shade]]){g.fillStyle=c;g.beginPath();g.moveTo(0,0);g.lineTo(d*wide,-wide);g.lineTo(0,-long);g.closePath();g.fill()}g.restore()};
 if(NIGHT){
  disc(46,'#fff');disc(42,'#4a3427');
  g.fillStyle='#b7a698';for(const x of[-37,29])g.fillRect(x,-1.500,8,3);
  g.fillStyle='#fff';g.fill(new Path2D('M0 -19L21 9H8.500V29H-8.500V9H-21Z'));
  g.font=`700 14px ${F}`;g.fillText('N',0,-28.500);
 }else{
  disc(46,'#f5ecd7');disc(43.500,'#1c4a68');disc(31,'#2f6f94');
  for(let k=0;k<4;k++)point(k*Math.PI/2+Math.PI/4,25,5,'#8fc0d8','#5b9bbd');
  for(let k=1;k<4;k++)point(k*Math.PI/2,31,7.500,'#f5ecd7','#c3b79b');
  point(0,31,7.500,'#ee7b5f','#c4523a');
  g.font='700 13px "Barlow Condensed",Barlow,sans-serif';
  ['N','E','S','W'].forEach((n,k)=>{g.fillStyle=k?'#f5ecd7':'#eebb4d';g.fillText(n,[0,37.500,0,-37.500][k],[-36.800,.8,38,.8][k])});
 }
 g.restore();
}
function marginalia(g,at,z,mark,test){
 compassAt=null;
 if(z>11.5)return places(g,at,z,mark,test);
 const phone=map.getSize().x<650,modern=LOOK==='modern',road=LOOK==='fifties',survey=LOOK==='survey';
 const ink=modern?MOD.mark:NIGHT?C.text:C.ink,accent=modern?MOD.main:NIGHT?C.soft:C.red,paper=modern?MOD.land:NIGHT?'#100f0c':C.cream;
 const rule=(x1,y1,x2,y2)=>{g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()};
 g.save();g.textAlign='center';g.textBaseline='middle';
 places(g,at,z,mark,test);
 const r=phone?30:46,spot=dryLand(at,z,r,test);
 if(spot){
  const [a,b]=spot;
  mark(a-r-10,b-r-16,a+r+10,b+r+14,2);
  g.save();g.translate(a,b);g.strokeStyle=ink;
  g.fillStyle=paper;g.globalAlpha=.86;g.beginPath();g.arc(0,0,r,0,7);g.fill();g.globalAlpha=1;
  if(!modern)for(let i=0;i<72;i++){g.rotate(Math.PI/36);g.lineWidth=i%3?.55:1.25;rule(0,r-1,0,r+(i%3?2:5))}
  if(!modern)compassArt(g,0,0,r*.83);
  else{
   modernRose(g,r);
  }
  g.restore();
  { // every compass carries a scale, true at whatever zoom it is drawn
   const miles=z<10?10:z<11?5:3;
   const len=map.getZoomScale(z,0)*256*miles*1609.344/(40075016.686*Math.cos(39*Math.PI/180)),top=b+r+22;
   mark(a-len/2-8,top-6,a+len/2+8,top+26,2);
   if(modern){ // two solid halves, with the distances under the ends they measure to
    const x0=a-len/2;g.fillStyle=MOD.land;g.fillRect(x0-2,top-2,len+4,9);
    g.fillStyle=pick('#f5ecd7','#fff');g.fillRect(x0,top,len/2,5);g.fillStyle=pick('#6fb0d0','#8a6b56');g.fillRect(a,top,len/2,5);
    g.font=`600 11px ${F}`;g.lineWidth=3;g.strokeStyle=MOD.land;g.fillStyle=pick('#f5ecd7','#fff');
    for(const[t,x]of[['0',x0],[miles+' mi',x0+len]]){g.strokeText(t,x,top+15);g.fillText(t,x,top+15)}
   }else{
   g.strokeStyle=g.fillStyle=ink;g.lineWidth=.9;g.strokeRect(a-len/2,top,len,4);
   for(let i=0;i<6;i+=2)g.fillRect(a-len/2+i*len/6,top,len/6,4);
   g.lineWidth=3;g.strokeStyle=paper;g.font='10px '+(survey?ROMAN:modern?F:'sans-serif');g.strokeText(miles+' MILES',a,top+16);g.letterSpacing='1.5px';g.fillText(miles+' MILES',a,top+16);g.letterSpacing='0px';
   }
  }

 }
 g.restore();
}

// Details for a plane, boat or train. On a phone, or whenever the bubble would run off the screen, they
// open as a card across the bottom, where all of it can be read without moving the map.
// The info box goes beside whatever was tapped, right side first, then left. Only when neither has room
// does it become a sheet along the bottom.
function besidePopup(popup,el){
  const o=popup.options,m=map.getContainer(),box=m.getBoundingClientRect(),src=popup._source,icon=src&&(src._icon||src._path);
  o.home??=o.offset;o.offset=o.home;el.classList.remove('side','wide');
  const p=map.latLngToContainerPoint(popup.getLatLng()),a=icon?icon.getBoundingClientRect():{left:box.left+p.x-12,right:box.left+p.x+12,top:box.top+p.y-12,bottom:box.top+p.y+12};
  const avoid=['#leave','#panel:not(.hidden)','.leaflet-bottom.leaflet-right','.title-block'].map(q=>document.querySelector(q)?.getBoundingClientRect()).filter(r=>r&&r.width);
  for(const way of[1,-1]){
    const room=(way>0?box.right-a.right:a.left-box.left)-16;if(room<170)continue;
    el.style.setProperty('--side',Math.min(270,room)-30+'px');el.classList.add('side');popup._containerWidth=el.offsetWidth;popup._updatePosition();
    const r=el.firstChild.getBoundingClientRect(),left=way>0?a.right+10:a.left-10-r.width;
    let top=Math.max(box.top+8,Math.min(box.bottom-r.height-8,(a.top+a.bottom)/2-r.height/2));
    const hit=()=>avoid.find(v=>left<v.right&&left+r.width>v.left&&top<v.bottom&&top+r.height>v.top);
    const v=hit();if(v)top=v.bottom+6; // slide below a card in the way, if there is room there
    if(r.height>box.height-16||left<box.left+4||left+r.width>box.right-4||top+r.height>box.bottom-4||hit())continue;
    o.offset=L.point(o.home).add([left-r.left,top-r.top]);popup._updatePosition();return true;
  }
  o.offset=o.home;el.classList.remove('side');return false;
}
function dockPopup(popup){
  const el=popup.getElement();if(!el||!popup.isOpen()||el.classList.contains('folded'))return;
  if(!el.classList.contains('docked')&&!(popup.options.sheet&&innerWidth<600)&&besidePopup(popup,el))return; // a long card on a phone goes straight to the bottom
  const m=map.getContainer();el.classList.remove('side');el.classList.add('docked');if(el.parentNode!==m)m.append(el);
  document.body.classList.add('sheet-open');
  el.classList.remove('wide');if(el.offsetHeight>m.clientHeight-20)el.classList.add('wide');
}
let shown=null; // the open box, checked again whenever the map or the thing it belongs to moves
const replace=()=>{if(shown)dockPopup(shown)};
// what it belongs to moves in steps, so the box glides from each spot to the next along with it
function follow(){
  const el=shown?.getElement();if(!el||calm||el.classList.contains('docked'))return replace();
  const a=el.getBoundingClientRect();el.glide?.cancel();replace();
  const b=el.getBoundingClientRect(),x=a.left-b.left,y=a.top-b.top;
  if((x||y)&&Math.hypot(x,y)<60)el.glide=el.animate({translate:[`${x}px ${y}px`,'0 0']},{duration:250});
}
// Planes and boats move every frame (moveAll in planes.js), and their card goes with them in the same frame.
// Only when it has to change sides or make way for a panel does it slide there.
let rel=null,slide=[0,0];
function rideCard(dt){
  const src=shown?._source,pane=src?.options.pane;if(pane!=='planes'&&pane!=='ships')return;
  const el=shown.getElement();if(!el||el.classList.contains('docked')||zooming()||map.dragging.moving())return;
  shown._latlng=src.getLatLng();el.style.translate='';replace();
  if(el.classList.contains('docked')||!src._icon)return;
  const c=el.firstChild.getBoundingClientRect(),i=src._icon.getBoundingClientRect(),now=[c.left-i.left,c.top-i.top];
  if(rel&&!calm&&Math.hypot(now[0]-rel[0],now[1]-rel[1])>8)slide=[slide[0]+rel[0]-now[0],slide[1]+rel[1]-now[1]];
  rel=now;slide=slide.map(v=>Math.abs(v)<.5?0:v*Math.exp(-dt/.09));
  if(slide[0]||slide[1])el.style.translate=`${slide[0]}px ${slide[1]}px`;
}
map.on('popupopen',e=>{rel=null;slide=[0,0];shown=e.popup;shown.getElement()?.classList.remove('docked');shown._source?.on('move',follow);dockPopup(shown);requestAnimationFrame(replace)});
map.on('popupclose',e=>{e.popup._source?.off('move',follow);shown=null;document.body.classList.remove('sheet-open')});
map.on('moveend resize',replace);

// The edges of the sheet darken or fade away as the view nears the furthest it can go.
const vignette=document.createElement('div');vignette.className='vignette';map.getContainer().append(vignette);
const shadeEdges=()=>{vignette.style.opacity=Math.max(0,Math.min(1,(least+1.5-map.getZoom())/1.5))};
map.on('zoom zoomend resize',shadeEdges);shadeEdges();

// everything above is in place, so labels can be drawn from here on
edgesReady=true;
