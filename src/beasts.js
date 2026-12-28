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
let region,woods,loadingRegion=false;
// The map's own parks and water stop at the edge of its box, and its water is finer and darker than the region's,
// so a square showed. Zoomed out past 12 the region's parks and water serve everywhere, inside the box and out:
// no edge, and no dust of tiny ponds and parks.
const ownLand=z=>z>=12||!region;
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
 region={};woods=[];
 for(const [key,lines] of Object.entries(data)){
  const path=new Trace();
  for(const line of lines){
   let lat=0,lng=0,first;const ring=[];
   for(let i=0;i<line.length;i+=2){
    lat+=line[i];lng+=line[i+1];
    const p=map.project([39+lat/10000,-77+lng/10000],11).subtract(origin);
    ring.push([p.x,p.y]);
    if(i)path.lineTo(p.x,p.y);else path.moveTo((first=p).x,p.y);
   }
   if((key==='water'||key.startsWith('park'))&&first)path.lineTo(first.x,first.y); // not closePath: see paperBase
   if(key==='parksBig'){const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);woods.push({ring,a:Math.min(...xs),b:Math.min(...ys),c:Math.max(...xs),d:Math.max(...ys)})}
  }
  regionKeys.set(path.lines,key);region[key]=path;
 }
 drawLabels();
};
// The Virginia state line. Pairs are thousandths of a degree north of 39 and east of -77.
const pts=t=>t.split(' ').map(p=>{const[a,b]=p.split(',');return[39+a/1000,-77+b/1000]});
// Beside the District the state line is the District's own line along the Potomac (the last three points
// of dcLine close it across the land side)
const STATELINE=[...pts('-987,535 -982,508 -955,484 -925,464 -904,418 -887,400 -851,390 -839,310 -831,200 -836,161 -827,123 -798,63 -770,38 -743,38 -720,-1 -695,-28 -667,-15 -630,-16 -599,-42 -622,-71 -632,-139 -659,-179 -669,-241 -648,-288 -625,-305 -568,-323 -526,-319 -482,-290 -454,-277 -440,-256 -407,-246 -381,-200 -365,-130 -349,-136 -315,-123 -291,-80 -274,-41'),...dcLine().slice(0,-3).reverse(),...pts('-46,-136 -32,-166 -33,-200 -17,-245 2,-256 27,-248 52,-306 62,-386 76,-462 108,-484 128,-525 149,-524 182,-506 196,-475 225,-458 281,-554 306,-566 303,-616 324,-675 318,-693 322,-708 316,-731 283,-753 256,-770 228,-782 172,-806 132,-828 343,-1158')];
// Called three times: 'land' goes under the streets, 'roads' and then the state 'line' over them. The region is
// coarser than the map's own data, so from zoom 12 its water, parks and roads are kept to the ground outside that.
// Close up it is drawn only when the view reaches past the map's own box, so that no blank half ever shows.
function chart(W,H,at,z,part){
 const[l0,t0]=at(39.15,-77.55),[r0,b0]=at(38.70,-76.72),within=l0<=0&&t0<=0&&r0>=W&&b0>=H;
 if(z>=13&&(part==='line'||within))return;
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
 const k=2**(z-11),fade=z<13?Math.min(1,13-z):1,[x,y]=at(39,-77);
 const ink=modern?'#80cdc9':C.ink,blue=modern?MOD.water:z>=12?C.water:NIGHT?'#204559':survey?'#89aaa1':C.water;
 const outside=()=>{const[a,b]=at(39.15,-77.55),[c,d]=at(38.70,-76.72),t=new Trace();
  for(const[l,u,r,v]of[[-9999,-9999,9999+W,9999+H],[a+1,b+1,c-1,d-1]]){t.moveTo((l-x)/k,(u-y)/k);t.lineTo((r-x)/k,(u-y)/k);t.lineTo((r-x)/k,(v-y)/k);t.lineTo((l-x)/k,(v-y)/k);t.lineTo((l-x)/k,(u-y)/k)}g.clip(t,'evenodd')};
 if(part!=='line'){
 g.save();g.setLineDash([]);g.lineJoin=g.lineCap='round';
 g.translate(x,y);g.scale(k,k);
 function stroke(p,color,width,a){
  g.strokeStyle=color;g.globalAlpha=a*fade;g.lineWidth=width/k;g.stroke(p);
 }
 if(part==='land'){
 regionParks(g,z,W,H,x,y,k,outside);
 if(z<13){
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
 }
 if(z>=12)outside();
 g.fillStyle=blue;g.globalAlpha=fade*(modern||z>=12?1:.84);g.fill(region.water,'evenodd');
 stroke(region.water,modern?MOD.water:ink,z>=12?1.3:1,z>=12?1:.78);
 if(!modern){
  g.save();g.clip(region.water,'evenodd');
  if(z<12)for(const w of [5,10,16])stroke(region.water,C.cream,w,.14);
  else for(let i=4;i>0;i--){const o=i*(z>=14?5:3.6)+i*i*.5;g.globalAlpha=(1.05-i*.2)*T.waves*fade;g.strokeStyle=C.wave;g.lineWidth=(2*o+1)/k;g.stroke(region.water);g.globalAlpha=1;g.strokeStyle=blue;g.lineWidth=(2*o-1)/k;g.stroke(region.water)} // as on the map's own water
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
// Under zoom 12: every park big enough to read (from 11, smaller ones too). From 12 the map's own outlines serve
// inside its box, and these fill in only outside it. The paper maps letter little trees on the really large ones.
function regionParks(g,z,W,H,x,y,k,outside){
 g.save();
 if(z>=12)outside();
 const modern=LOOK==='modern';
 for(const p of z>=11?[region.parksBig,region.parks]:[region.parksBig]){
  g.globalAlpha=1;g.fillStyle=modern?MOD.park:C.park;g.fill(p,'evenodd');
  if(!modern){g.strokeStyle=C.faint;g.lineWidth=.8/k;g.stroke(p)}
 }
 if(!modern&&LOOK!=='fifties'&&z<=14){
  let seed=319;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const inside=(x,y,r)=>r.reduce((c,[a,b],i)=>{const[d,e]=r[(i+r.length-1)%r.length];return(b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a?!c:c},false);
  const step=8/k,big=4e6/(map.unproject(map.project([39,-77],11).add([1,0]),11).distanceTo([39,-77])**2); // 4 km², in the paths' units
  g.strokeStyle=LOOK==='survey'?C.ink:C.tree;g.fillStyle=LOOK==='survey'?(NIGHT?'#514d31':'#a89d67'):C.park;g.lineWidth=.65/k;
  for(const{ring,a,b,c,d}of woods){
   if((c-a)*(d-b)<big*2||(c*k+x)<0||(a*k+x)>W||(d*k+y)<0||(b*k+y)>H)continue;
   let area=0;ring.forEach(([u,v],i)=>{const[s,t]=ring[(i+1)%ring.length];area+=u*t-s*v});
   if(Math.abs(area)/2<big)continue;
   for(let v=b;v<d;v+=step)for(let u=a;u<c;u+=step){
    const p=u+(rand()-.5)*step*.8,q=v+(rand()-.5)*step*.8,size=(2+rand()*1.6)/k;
    if(!inside(p,q,ring))continue;
    g.globalAlpha=.3;g.beginPath();g.arc(p,q,size,0,7);g.fill();g.globalAlpha=.78;g.moveTo(p,q);g.lineTo(p,q+size*1.7);g.stroke();
   }
  }
 }
 g.restore();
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
// Clip each visible trail segment against the proposed card, including
// crossings where both endpoints are outside it.
function flightOverlap(parts,L,T,R,B){
  let sum=0;
  for(const line of parts)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i];
    if(Math.max(a.x,b.x)<L||Math.min(a.x,b.x)>R||Math.max(a.y,b.y)<T||Math.min(a.y,b.y)>B)continue;
    const dx=b.x-a.x,dy=b.y-a.y;
    const x0=dx?(L-a.x)/dx:0,x1=dx?(R-a.x)/dx:1,y0=dy?(T-a.y)/dy:0,y1=dy?(B-a.y)/dy:1;
    const t0=Math.max(0,Math.min(x0,x1),Math.min(y0,y1)),t1=Math.min(1,Math.max(x0,x1),Math.max(y0,y1));
    if(t1>t0)sum+=(t1-t0)*Math.hypot(dx,dy);
  }
  return sum;
}
function flightSide(x,y,r,w,h,W,H,avoid,parts,shift,previous){
  const X=x-w/2,Y=y-h/2,R=x+r,L=x-r-w,U=y-r-h,D=y+r;
  const options=[[R,Y],[L,Y],[X,U],[X,D],[R,U],[L,U],[R,D],[L,D],
    [R,y-h+12],[L,y-h+12],[R,y-12],[L,y-12]];
  // Just outside a title block or the trip card can be much closer than
  // the opposite corner when the plane is near the edge of the map.
  for(const q of avoid)options.push([q.right+10,Y],[q.left-w-10,Y],[X,q.top-h-10],[X,q.bottom+10],
    [q.right+10,U],[q.right+10,D],[q.left-w-10,U],[q.left-w-10,D]);
  let best=null;
  options.forEach(([a,b],side)=>{
    const left=Math.max(8,Math.min(W-w-8,a)),top=Math.max(8,Math.min(H-h-8,b)),right=left+w,bottom=top+h;
    const distance=Math.hypot(Math.max(left-x,0,x-right),Math.max(top-y,0,y-bottom));
    let cost=distance+(previous===side?-10:0)+(side<2?0:side<4?4:9);
    if(distance<r-2)cost+=50000;
    let logo=false;
    for(const q of avoid)if(left<q.right+6&&right>q.left-6&&top<q.bottom+6&&bottom>q.top-6){
      cost+=q.logo?360:20000;if(q.logo)logo=true;
    }
    if(best&&cost>=best.cost)return;
    const trail=flightOverlap(parts,left-shift.x-6,top-shift.y-6,right-shift.x+6,bottom-shift.y+6);
    if(trail)cost+=500+trail*3;
    if(!best||cost<best.cost)best={left,top,cost,side,logo};
  });
  return best;
}
function positionFlight(popup,force=false){
  const el=popup.getElement(),icon=popup._source?._icon;
  if(!el||!icon||!popup.isOpen())return;
  const m=map.getContainer();
  if(el.parentNode!==m)m.append(el);
  const pos=L.DomUtil.getPosition(icon),shift=map.layerPointToContainerPoint([0,0]);
  if(!pos)return;
  const x=pos.x+shift.x,y=pos.y+shift.y,now=performance.now();
  const state=el.flightState??={};
  // Follow the marker every frame without forcing a layout on every tick.
  if(force||!state.next||now>=state.next||Math.abs(x-state.x)+Math.abs(y-state.y)>14){
    const box=m.getBoundingClientRect(),card=el.firstChild.getBoundingClientRect(),avoid=[];
    for(const node of document.querySelectorAll('.title-block,#leave:not([hidden]),#panel:not(.hidden),.finder:not([hidden]),.leaflet-bottom .leaflet-control,.alert-chip:not([hidden]),.ride-bar:not([hidden])')){
      const b=node.getBoundingClientRect();if(!b.width||!b.height)continue;
      avoid.push({left:b.left-box.left,right:b.right-box.left,top:b.top-box.top,bottom:b.bottom-box.top,logo:node.classList.contains('title-block')});
    }
    const r=Math.max(icon.offsetWidth,icon.offsetHeight)/2+12;
    const best=flightSide(x,y,r,card.width,card.height,box.width,box.height,avoid,flown?.[0]?._parts||[],shift,state.side);
    Object.assign(state,{x,y,dx:best.left-x,dy:best.top-y,side:best.side,next:now+140,W:box.width-card.width-8,H:box.height-card.height-8});
    document.body.classList.toggle('flight-crowded',best.logo);
  }
  const left=Math.round(Math.max(8,Math.min(state.W,x+state.dx))),top=Math.round(Math.max(8,Math.min(state.H,y+state.dy)));
  if(left!==state.left||top!==state.top){
    el.style.setProperty('--flight-at','translate3d('+left+'px,'+top+'px,0)');
    state.left=left;state.top=top;
  }
}
map.on('move',()=>{if(shown?._source?.options.pane==='planes')positionFlight(shown)});
function dockPopup(popup){
  const el=popup.getElement();if(!el||!popup.isOpen()||el.classList.contains('folded'))return;
  if(popup._source?.options.pane==='planes'){
    positionFlight(popup,true);
    return;
  }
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
  const src=shown?._source,pane=src?.options.pane;
  if(pane==='planes'){positionFlight(shown);return}
  if(pane!=='ships')return;
  const el=shown.getElement();if(!el||el.classList.contains('docked')||zooming()||map.dragging.moving())return;
  shown._latlng=src.getLatLng();el.style.translate='';replace();
  if(el.classList.contains('docked')||!src._icon)return;
  const c=el.firstChild.getBoundingClientRect(),i=src._icon.getBoundingClientRect(),now=[c.left-i.left,c.top-i.top];
  if(rel&&!calm&&Math.hypot(now[0]-rel[0],now[1]-rel[1])>8)slide=[slide[0]+rel[0]-now[0],slide[1]+rel[1]-now[1]];
  rel=now;slide=slide.map(v=>Math.abs(v)<.5?0:v*Math.exp(-dt/.09));
  if(slide[0]||slide[1])el.style.translate=`${slide[0]}px ${slide[1]}px`;
}
map.on('popupopen',e=>{rel=null;slide=[0,0];shown=e.popup;shown.getElement()?.classList.remove('docked');shown._source?.on('move',follow);dockPopup(shown);requestAnimationFrame(replace)});
map.on('popupclose',e=>{e.popup._source?.off('move',follow);shown=null;document.body.classList.remove('sheet-open','flight-crowded')});
map.on('moveend resize',replace);

// The edges of the sheet darken or fade away as the view nears the furthest it can go.
const vignette=document.createElement('div');vignette.className='vignette';map.getContainer().append(vignette);
const shadeEdges=()=>{vignette.style.opacity=Math.max(0,Math.min(1,(least+1.5-map.getZoom())/1.5))};
map.on('zoom zoomend resize',shadeEdges);shadeEdges();

// everything above is in place, so labels can be drawn from here on
edgesReady=true;
