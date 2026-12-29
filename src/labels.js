
// ── Places ────────────────────────────────────────────────────────
// [name, lat, lng, first zoom level that shows it]
const AREAS=[['Georgetown',38.9052,-77.0628,12],['Dupont Circle',38.9128,-77.0438,12],['Adams Morgan',38.9215,-77.0425,12],['Columbia Heights',38.9265,-77.0270,13],['Capitol Hill',38.8890,-76.9925,12],['Shaw',38.9121,-77.0214,13],['U Street',38.9172,-77.0335,13],['Logan Circle',38.9096,-77.0296,14],['Foggy Bottom',38.9025,-77.0501,13],['Downtown',38.8995,-77.0281,13],['Penn Quarter',38.8955,-77.0235,14],['H Street',38.9002,-76.9900,13],['NoMa',38.9062,-77.0065,14],['Navy Yard',38.8752,-77.0010,13],['Southwest',38.8795,-77.0175,14],['Anacostia',38.8640,-76.9820,12],['Congress Heights',38.8420,-77.0010,12],['Petworth',38.9459,-77.0250,12],['Brookland',38.9328,-76.9842,12],['Mount Pleasant',38.9305,-77.0385,14],['Bloomingdale',38.9165,-77.0105,14],['Trinidad',38.9065,-76.9835,14],['Ivy City',38.9120,-76.9865,14],['Cleveland Park',38.9352,-77.0587,13],['Woodley Park',38.9255,-77.0560,14],['Glover Park',38.9200,-77.0760,13],['Tenleytown',38.9489,-77.0803,13],['Palisades',38.9250,-77.1010,12],['Chevy Chase',38.9660,-77.0652,12],['Brightwood',38.9656,-77.0271,13],['Takoma',38.9751,-77.0172,13],['Deanwood',38.8998,-76.9301,13],['Fairlawn',38.8705,-76.9760,14],['Hillcrest',38.8610,-76.9560,13],['Woodridge',38.9330,-76.9690,13],['Eckington',38.9135,-77.0040,14],['Hill East',38.8881,-76.9782,14],
 ['Arlington',38.8790,-77.1060,11],['Rosslyn',38.8955,-77.0725,13],['Clarendon',38.8850,-77.0960,14],['Ballston',38.8820,-77.1116,13],['Pentagon City',38.8623,-77.0596,14],['Crystal City',38.8555,-77.0510,13],['Shirlington',38.8405,-77.0880,12],['Alexandria',38.8180,-77.0800,11],['Old Town',38.8062,-77.0472,12],['Del Ray',38.8290,-77.0590,13],['Falls Church',38.8823,-77.1711,11],['McLean',38.9339,-77.1773,11],['Tysons',38.9187,-77.2311,11],['Vienna',38.9012,-77.2653,11],['Reston',38.9586,-77.3570,11],['Herndon',38.9696,-77.3861,11],['Ashburn',39.0437,-77.4875,10],['Annandale',38.8304,-77.1964,11],['Springfield',38.7791,-77.1861,11],['Bethesda',38.9847,-77.0942,11],['Rockville',39.0840,-77.1528,9],['Silver Spring',38.9960,-77.0276,11],['Wheaton',39.0398,-77.0553,11],['College Park',38.9807,-76.9369,11],['Hyattsville',38.9529,-76.9409,11],['Greenbelt',39.0046,-76.8755,11],['New Carrollton',38.9697,-76.8800,11],['Largo',38.8815,-76.8301,11],['Suitland',38.8487,-76.9239,12],['Oxon Hill',38.8034,-76.9897,11],['National Harbor',38.7843,-77.0155,11]];
const SIGHTS=[['White House','house',38.8977,-77.0365,12],['US Capitol','dome',38.8899,-77.0091,12],['Washington Monument','obelisk',38.8895,-77.0353,12],['Lincoln Memorial','temple',38.8893,-77.0502,12],['Jefferson Memorial','rotunda',38.8814,-77.0365,13],['National Zoo','panda',38.9296,-77.0498,12],['National Cathedral','church',38.9306,-77.0708,12],['Chinatown','gate',38.8999,-77.0218,12],['The Wharf','boat',38.8785,-77.0235,13],['Union Market','umarket',38.9086,-76.9972,14],['Nationals Park','baseball',38.8730,-77.0074,13],['Arlington Cemetery','grave',38.8783,-77.0687,12],['The Pentagon','pentagon',38.8719,-77.0563,12],['Kennedy Center','kennedy',38.8957,-77.0559,13],['National Arboretum','columns',38.9123,-76.9660,12],['Rock Creek Park','tree',38.9520,-77.0460,12],['Capital One Arena','basketball',38.8981,-77.0209,14],['Audi Field','soccer',38.8684,-77.0129,13],
 ['Air and Space Museum','rocket',38.8882,-77.0199,13],['Natural History Museum','natural',38.8913,-77.0261,14],['African American History Museum','african',38.8911,-77.0326,14],['National Gallery of Art','frame',38.8913,-77.0200,14],['American History Museum','american',38.8912,-77.0300,15],['Holocaust Museum','holocaust',38.8867,-77.0326,14],['Spy Museum','hat',38.8840,-77.0254,14],['MLK Memorial','mlk',38.8862,-77.0442,14],['WWII Memorial','wwii',38.8894,-77.0405,14],['Vietnam Veterans Memorial','wall',38.8911,-77.0477,14],['Library of Congress','library',38.8887,-77.0047,14],['Supreme Court','court',38.8906,-77.0044,14],['Botanic Garden','conservatory',38.8881,-77.0129,15],["Ford's Theatre",'fords',38.8967,-77.0257,15],['Convention Center','star',38.9049,-77.0230,14],['Georgetown University','healy',38.9073,-77.0727,13],['Howard University','founders',38.9223,-77.0193,14],['George Washington University','hippo',38.8995,-77.0468,14],['American University','flame',38.9380,-77.0872,13],['University of Maryland','testudo',38.9860,-76.9445,13],['Catholic University','cardinal',38.9360,-76.9985,14],['George Mason University','clock',38.8314,-77.3066,12],['Gallaudet University','chapelhall',38.9057,-76.9950,14],['Basilica','basilica',38.9333,-77.0007,14],['Iwo Jima Memorial','flag',38.8904,-77.0697,14],['Roosevelt Island','roosevelt',38.8965,-77.0640,14],['Hains Point','cycle',38.8580,-77.0228,13],['Frederick Douglass House','home',38.8633,-76.9852,14],['Kenilworth Aquatic Gardens','lily',38.9126,-76.9419,13],['Capital Wheel','wheel',38.7856,-77.0191,12],['Union Station','station',38.8973,-77.0064,12],['Smithsonian Castle','castle',38.8888,-77.0260,15],['Tidal Basin Blossoms','blossom',38.8862,-77.0395,14],['Northwest Stadium','football',38.9077,-76.8645,12],['Tysons Corner Center','bag',38.9175,-77.2225,13],['Wolf Trap','note',38.9378,-77.2650,12],['Udvar-Hazy Air Museum','plane',38.9109,-77.4441,11]];
// ── Base map: parks, water and large streets, drawn from data in this file ──
const labelsOn=Object.assign({stations:true,streets:true,areas:true,sights:true,letters:true,bars:true,places:true,large:false},store.get('labels',{}));
/*SIDES*/
/*BASE*/

// ── Up close, landmarks grow and the best known grow most ──
const TOP=new Set(['Union Station','White House','US Capitol','Washington Monument','Lincoln Memorial','Jefferson Memorial','Chinatown']);
const SECOND=new Set(['Kennedy Center','National Zoo','National Cathedral','Library of Congress','WWII Memorial','MLK Memorial','Vietnam Veterans Memorial','Smithsonian Castle','Arlington Cemetery','The Pentagon','The Wharf','Nationals Park']);
function landmarkSize(s,z){const g=Math.min(1.5,1+(z-14)*.32)*Math.min(1,.8+innerWidth/4000);return(s[0]==='Union Station'?125:TOP.has(s[0])?100:SECOND.has(s[0])?74:58)*g}
// further out, never smaller than a bar sign
const farSize=(s,z)=>Math.max(T.icon(z),z<12?26:z<13?34:42)*(TOP.has(s[0])?1.1:1)*(innerWidth<600?(z<13?.7:.85):1)*(s[0]==='US Capitol'?1.15:s[0]==='Union Station'?1.35:1);

// ── Labels: placed so they never overlap each other, most useful first ──
map.createPane('labels').style.cssText+='z-index:450;pointer-events:none';
// Swap the completed canvas into the pane. Copying its full-resolution
// backing store on every zoom needlessly stalls the first settled frame.
let lc=map.getPane('labels').appendChild(document.createElement('canvas'));
let spare=document.createElement('canvas'); // where the names are drawn when the page has to do it itself
let lastLettering=null;
let lettering=0,midLetters=false; // the newest drawing's number, and whether it is still going
function drawLabels(){
  if(panning){drawnView=null;return}
  if(zooming())return; // the end of the zoom draws them; done now they would be left behind as it went on
  const mine=++lettering,steps=labelling();
  const step=()=>{
    if(mine!==lettering)return;
    const t=performance.now();
    let r;
    do{r=steps.next();if(r.done){midLetters=false;setTimeout(drawFar,600,mine);return}}while(r.value!=='wait'&&performance.now()-t<6);
    midLetters=true;requestAnimationFrame(step);
  };
  step();
}
// the background from two zooms further out, noted in the same small steps once all else is done
let farKey='';
function drawFar(mine){
  if(mine!==lettering||panning||zooming()||!edgesReady)return;
  if(baseInk.busy()){setTimeout(drawFar,300,mine);return} // the two would only slow each other
  const size=map.getSize(),center=map.getCenter(),z=Math.max(map.getMinZoom(),map.getZoom()-2),key=[z,size,labelsOn.streets,JSON.stringify(visible)].join();
  if(!size.x||z>=map.getZoom())return;
  const had=farInk.drawn();if(had&&key===farKey&&map.project(center,z).distanceTo(map.project(had.nw,z).add(size.multiplyBy(.85)))<Math.min(size.x,size.y)*.3)return;
  const steps=farther(size);
  const step=()=>{
    if(mine!==lettering||zooming())return;
    const t=performance.now();let done;
    asIf(center,z,()=>{do done=steps.next().done;while(!done&&performance.now()-t<6)});
    if(done)farKey=key;else requestAnimationFrame(step);
  };
  step();
}
function* farther(size){
  const px=Math.round(size.x*.35),py=Math.round(size.y*.35),W=size.x+2*px,H=size.y+2*py,z=map.getZoom(),nw=map.containerPointToLatLng([-px,-py]),o=map.project(nw,z);
  const at=(a,b)=>{const q=map.project([a,b],z);return[q.x-o.x,q.y-o.y]},dpr=Math.min(devicePixelRatio||1,1.5);
  yield*drawDecor(W,H,dpr,at,[]);yield;chart(W,H,at,z,'line');baseInk.end(W,H,dpr,nw,false,farInk);
}
let placed={};
let closedSigns=[]; // where the closed-street signs stand, filled in by closures.js
// The canvas's own 'middle' is the middle of the type's em square, not of the letters. This is how far down to set a
// name so that what the eye reads as its middle sits on the point asked for: halfway between the middle of the
// capitals and the middle of the small letters (small capitals, in the faces that have those instead).
function mid(g,t){const H=g.measureText('H'),cap=H.actualBoundingBoxAscent,low=/\p{Ll}/u.test(t)?g.measureText('x').actualBoundingBoxAscent:cap;
  return(cap+low)/4-H.actualBoundingBoxDescent/2}
// ── River names, lettered along the water (lines: tools/rivers.js) ──
// The best stretch is one on screen, wide enough to hold the letters between its banks, fairly straight and
// clear of everything else. A narrower river gets smaller lettering; where even that won't fit, none.
function* riverNames({g,z,at,W,H,view,test,mark}){
  const px=2**z/121800,taken=[]; // screen points to a metre
  // the decks of the bridges on screen, as points every few pixels: a name would rather not be cut by one
  const decks=[];if(labelsOn.streets&&z>=12)for(const r of ROADS)if(r.kind===BRIDGE&&z>=roadFrom[r.rank])for(const l of r.lines){const q=l.pts.map(c=>at(c[0],c[1]));
    for(let i=1;i<q.length;i++){const[x,y]=q[i-1],dx=q[i][0]-x,dy=q[i][1]-y;if(Math.max(x,x+dx)<0||Math.min(x,x+dx)>W||Math.max(y,y+dy)<0||Math.min(y,y+dy)>H)continue;
      for(let d=0,n=Math.ceil(Math.hypot(dx,dy)/6)||1;d<=n;d++)decks.push([x+dx*d/n,y+dy*d/n])}}
  for(const[name,line]of GEO.RIVERS){
    const q=line.map(c=>at(c[0],c[1])),D=[0];for(let i=1;i<q.length;i++)D.push(D[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));
    const len=D.at(-1),pt=d=>{let a=0,b=D.length-1;while(b-a>1){const m=a+b>>1;D[m]<d?a=m:b=m}const f=(d-D[a])/(D[b]-D[a]||1);
      return[q[a][0]+(q[b][0]-q[a][0])*f,q[a][1]+(q[b][1]-q[a][1])*f,(line[a][2]+(line[b][2]-line[a][2])*f)*px]};
    let count=0;
    for(const shrink of[1,.86,.74]){
      if(count)break;
      const fs=Math.max(11,T.water.size(z)*shrink),gap=fs*.16;g.font=T.water.at(fs);
      const chars=[...name],wide=chars.map(c=>g.measureText(c).width),total=wide.reduce((a,b)=>a+b,0)+gap*(chars.length-1);
      const spots=[];
      for(let d=fs;d+total<len-fs;d+=8){
        if(!(d/8&127))yield; // a long river close up is many places to try
        const a=pt(d),b=pt(d+total);
        if(Math.max(a[0],b[0])<0||Math.min(a[0],b[0])>W||Math.max(a[1],b[1])<0||Math.min(a[1],b[1])>H)continue;
        // read left to right, or downwards where the river runs north and south
        const dx=b[0]-a[0],dy=b[1]-a[1],back=Math.abs(dx)>Math.abs(dy)*.3?dx<0:dy<0;
        let u=0,ok=true,last=null,turn=0,lo=0,hi=0,off=0,slim=0,cut=0;const set=[];
        for(let i=0;i<chars.length&&ok;i++){
          const c=u+wide[i]/2,s=back?d+total-c:d+c,p=pt(s),m=pt(s-(back?-1:1)*fs),n=pt(s+(back?-1:1)*fs);u+=wide[i]+gap;
          let r=Math.atan2(n[1]-m[1],n[0]-m[0]);
          if(last!==null){let t=r-last;t=Math.atan2(Math.sin(t),Math.cos(t));if(Math.abs(t)>.3)ok=false;turn+=t;lo=Math.min(lo,turn);hi=Math.max(hi,turn)}
          last=r;const h=fs*.42;
          if(p[2]<fs*.5||test(p[0]-h,p[1]-h,p[0]+h,p[1]+h)>0)ok=false;
          if(p[0]<view[0]||p[1]<view[1]||p[0]>view[2]||p[1]>view[3])off++;
          slim+=Math.max(0,fs*.8-p[2])/fs;if(decks.some(q=>Math.abs(q[0]-p[0])<h&&Math.abs(q[1]-p[1])<h))cut++;set.push([chars[i],p[0],p[1],r,wide[i]]);
        }
        if(!ok||hi-lo>1.3)continue;
        const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
        spots.push({x,y,set,cost:off*2+Math.hypot(x-(view[0]+view[2])/2,y-(view[1]+view[3])/2)/400+(hi-lo)*2+slim/4+cut*3});
      }
      spots.sort((a,b)=>a.cost-b.cost);
      for(const s of spots){
        if(count>=3)break;
        if(taken.some(t=>Math.hypot(t[0]-s.x,t[1]-s.y)<(count?620:300)))continue;
        taken.push([s.x,s.y]);count++;placed.rivers++;
        for(const[c,x,y,r,w]of s.set){
          g.save();g.translate(x,y);g.rotate(r);g.lineWidth=2.5;g.strokeStyle=T.water.bed;const dy=mid(g,name);g.strokeText(c,-w/2,dy);g.fillStyle=T.water.color;g.fillText(c,-w/2,dy);g.restore();
          mark(x-fs/2,y-fs/2,x+fs/2,y+fs/2,2);
        }
      }
      yield;
    }
  }
  if(z>=14){ // still water: the name sits flat in the middle
    const[x,y]=at(38.8848,-77.0385);g.font=T.water.at(Math.min(20,T.water.size(z)));
    const w=g.measureText('Tidal Basin').width;
    g.lineWidth=2.5;g.strokeStyle=T.water.bed;const dy=mid(g,'Tidal Basin');g.strokeText('Tidal Basin',x-w/2,y+dy);g.fillStyle=T.water.color;g.fillText('Tidal Basin',x-w/2,y+dy);mark(x-w/2-3,y-9,x+w/2+3,y+9,2);
  }
}
// Keep the Metro stop on the Red Line. The facade has its own tap target.
const unionStation=stations.find(s=>s.name==='Union Station');
// Set the illustration's size independently of the short distance between tracks.
const unionWidth=z=>{
  const widths=[46,66,92,112,138,164],i=Math.max(0,Math.min(5,z-12)),k=Math.floor(i);
  return Math.round((widths[k]+((widths[k+1]??widths[k])-widths[k])*(i-k))*(innerWidth<600?.9:1));
};
const unionSite=SIGHTS.find(s=>s[0]==='Union Station').slice(2,4);
const facadePane=map.createPane('facade');
facadePane.style.cssText+='z-index:425;pointer-events:none';
const facade=facadePane.appendChild(document.createElement('canvas'));
facade.hidden=true;
let unionHit=null,facadeSize='';
function placeFacade(){
  if(facade.hidden)return;
  const z=map.getZoom(),w=unionWidth(z),pad=6,side=w+2*pad,dpr=Math.min(devicePixelRatio||1,3);
  const key=w+'/'+dpr;
  if(key!==facadeSize){
    facadeSize=key;
    facade.width=facade.height=Math.ceil(side*dpr);
    facade.style.width=facade.style.height=side+'px';
    const g=facade.getContext('2d');g.scale(facade.width/side,facade.width/side);
    paintBig(g,'station',side/2,side/2,w);
  }
  const p=map.latLngToLayerPoint(unionSite).subtract([side/2,pad+.94*w+8]);
  L.DomUtil.setPosition(facade,zooming()?p:p.round());
}
map.on('zoom viewreset',placeFacade);
map.on('zoomstart',()=>{if(unionHit?._icon)unionHit._icon.style.pointerEvents='none'});
function fitUnion(box){
  facade.hidden=!box?.pinned;
  if(facade.hidden){unionHit?.remove();unionHit=null;return}
  placeFacade();
  const w=Math.round(box.w),h=Math.round(box.w*.84);
  const icon=L.divIcon({className:'union-hit',iconSize:[w,h],iconAnchor:[w/2,h/2]});
  if(!unionHit)unionHit=L.marker(box.ll,{icon,title:'Union Station',alt:'Union Station',zIndexOffset:100})
    .on('click',()=>openUnion()).addTo(map);
  else unionHit.setLatLng(box.ll).setIcon(icon);
  if(unionHit._icon)unionHit._icon.style.pointerEvents='';
}
// Where the names and icons are, on a coarse grid read once from each new lettering, so a bus can tell it is over one
const CELL=3,nameCv=document.createElement('canvas'),nameInk=nameCv.getContext('2d',{willReadFrequently:true});
let nameGrid=null;
function readNames(){
  nameGrid=null;
  if(!lastLettering||!busesOn||lastLettering.z<14)return;
  const {o,z,W,H}=lastLettering;
  const w=nameCv.width=Math.ceil(W/CELL),h=nameCv.height=Math.ceil(H/CELL);
  nameInk.drawImage(lc,0,0,W/CELL,H/CELL);
  nameGrid={z,x:o.x,y:o.y,w,h,a:nameInk.getImageData(0,0,w,h).data};
}
const nameAt=(x,y)=>{const g=nameGrid,i=Math.floor((x-g.x)/CELL),j=Math.floor((y-g.y)/CELL);return i>=0&&j>=0&&i<g.w&&j<g.h&&g.a[(j*g.w+i)*4+3]>110}; // x, y: layer pixels
var edgesReady; // set once everything the labels draw from has loaded; a remembered view can ask sooner
// ── The background ──
// Where a zoom will end is known as it starts, so the picture for there is begun at once, in small steps between the
// zoom's own frames, and is often up by the time it stops. Labels come after; they reuse it if nothing has changed.
let inkedFor='',inkAhead=null,sideShown=false;
const inkRoom=size=>{const px=Math.round(size.x*.35),py=Math.round(size.y*.35),W=size.x+2*px,H=size.y+2*py;return{px,py,W,H,dpr:Math.min(devicePixelRatio||1,Math.max(2,Math.min(3,Math.sqrt(8000000/(W*H)))))}};
// the squares of side streets under the view, and a name for everything the picture depends on
function inkView(){
  const size=map.getSize(),z=map.getZoom(),{px,py}=inkRoom(size),c=map.project(map.getCenter(),z);let sides=[];
  if(sidesOn(z)){const a=map.containerPointToLatLng([-px,size.y+py]),b=map.containerPointToLatLng([size.x+px,-py]);sides=sidesUnder(a.lat,a.lng,b.lat,b.lng)}
  return{sides,c,key:[z,size.x,size.y,labelsOn.streets,!!region,JSON.stringify(visible),sides.length].join()};
}
const sameInk=v=>inkedFor.key===v.key&&inkedFor.c.distanceTo(v.c)<2;
function* inkBase(v){
  const size=map.getSize(),z=map.getZoom(),{px,py,W,H,dpr}=inkRoom(size),corner=map.containerPointToLatLng([-px,-py]),o=map.project(corner,z),world=256*2**z;
  // the map's own sum, written out: asking Leaflet for each of many thousands of points was a good part of the wait.
  // Fractions are kept: rounded to whole pixels, a straight line wavers.
  const fine=(a,b)=>{const s=Math.sin(a*Math.PI/180);return[(b+180)/360*world-o.x,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*world-o.y]};
  // side streets in hand under this drawing; their coming and going is eased
  const ease=sidesFresh||sideShown!==v.sides.length>0;sidesFresh=false;sideShown=v.sides.length>0;inkedFor='';
  yield*drawDecor(W,H,dpr,fine,v.sides);yield;chart(W,H,fine,z,'line');baseInk.end(W,H,dpr,corner,ease);inkedFor=v;
}
map.on('zoomstart',()=>inkAhead=null);
function lookAhead(center,zoom){
  if(!edgesReady||zoom===map.getZoom())return;
  const mine=inkAhead={};let steps;
  const step=()=>{
    if(mine!==inkAhead||!zooming())return;
    const t=performance.now();let done;
    asIf(center,zoom,()=>{if(!steps){PATHS.forEach(layPath);mine.view=inkView();steps=mine.steps=inkBase(mine.view)}do done=steps.next().done;while(!done&&performance.now()-t<2)});
    if(!done)requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
let drawnView=null; // the view the labels and background were last drawn for
function* labelling(){
  if(!edgesReady)return;
  const size=map.getSize(),z=map.getZoom(),{px,py,W,H,dpr}=inkRoom(size);
  if(!size.x)return;
  let unionNext=null;
  // the drawing is noted down for the worker (letters.js); until that is ready, or if it can't be, it is done here
  const sheet=letters.sheet(),mine=lettering;
  if(!sheet){spare.width=W*dpr;spare.height=H*dpr}
  const lx=sheet?sheet.g:spare.getContext('2d');
  const o=map.containerPointToLayerPoint([-px,-py]),corner=map.containerPointToLatLng([-px,-py]);
  lx.setTransform(dpr,0,0,dpr,0,0);lx.textBaseline='middle';lx.lineJoin='round';
  // the map's own sum, written out: asking Leaflet for each of many thousands of points was a good part of the wait
  const world=256*2**z,origin_=map.getPixelOrigin(),shift=map.layerPointToContainerPoint([0,0]),ox=shift.x-origin_.x+px,oy=shift.y-origin_.y+py;
  const at=(a,b)=>{const s=Math.sin(a*Math.PI/180);return[Math.round((b+180)/360*world)+ox,Math.round((.5-Math.log((1+s)/(1-s))/(4*Math.PI))*world)+oy]};
  // the streets, shores and bridges keep their fractions: rounded to whole pixels, a straight line wavers
  const fine=(a,b)=>{const s=Math.sin(a*Math.PI/180);return[(b+180)/360*world+ox,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*world+oy]};
  drawnView={z,w:size.x,h:size.y,at:map.project(map.getCenter(),z)};
  const view=inkView(),sides=view.sides,begun=inkAhead;inkAhead=null;
  if(begun?.steps&&!sidesFresh&&begun.view.key===view.key&&begun.view.c.distanceTo(view.c)<2)yield*begun.steps; // what is left of it, if anything
  if(sidesFresh||!sameInk(view)){yield*inkBase(view);yield}
  // occupancy grid: 1 = a Metro line runs here, 2 = taken
  const C=4,gw=Math.ceil(W/C),gh=Math.ceil(H/C),G=new Uint8Array(gw*gh);
  const mark=(x0,y0,x1,y1,v)=>{for(let y=Math.max(0,y0/C|0);y<=Math.min(gh-1,y1/C|0);y++)for(let x=Math.max(0,x0/C|0);x<=Math.min(gw-1,x1/C|0);x++)if(G[y*gw+x]<v)G[y*gw+x]=v};
  const test=(x0,y0,x1,y1)=>{if(x0<0||y0<0||x1>W||y1>H)return 1e9;let n=0;for(let y=y0/C|0;y<=(y1/C|0)&&y<gh;y++)for(let x=x0/C|0;x<=(x1/C|0)&&x<gw;x++){const g=G[y*gw+x];if(g===2)return 1e9;n+=g}return n};
  for(const p of PATHS){if(!visible[p.line])continue;let a=null;for(const q of p.xy){const b=at(q.lat,q.lng);if(a&&!(b[0]<0&&a[0]<0||b[1]<0&&a[1]<0||b[0]>W&&a[0]>W||b[1]>H&&a[1]>H)){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3)||1;for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;mark(x-6,y-6,x+6,y+6,1)}}a=b}}
  // keep names and landmarks out from under the cards and buttons that float over the map
  const mr=map.getContainer().getBoundingClientRect();
  for(const el of document.querySelectorAll('.title,#leave,.view-picks,.lock-btn,.leaflet-control-zoom')){const b=el.getBoundingClientRect();if(b.width&&b.width<mr.width*.7)mark(b.left-mr.left+px,b.top-mr.top+py,b.right-mr.left+px,b.bottom-mr.top+py,2)}
  const say=(t,x,y,fill,halo=3.5)=>{const b=y+mid(lx,t);lx.lineWidth=halo||.01;lx.strokeStyle=T.halo;lx.strokeText(t,x,b);lx.fillStyle=fill;lx.fillText(t,x,b)};
  const wrap=t=>{if(t.length<11)return[t];const cut=[...t.matchAll(/[ -]/g)].map(m=>m.index+1).sort((a,b)=>Math.abs(a-t.length/2)-Math.abs(b-t.length/2))[0];return cut?[t.slice(0,cut).trim(),t.slice(cut).trim()]:[t]};
  let pool=null; // the Reflecting Pool's box on screen; nothing is laid over it
  // try the text beside a point in several positions and keep the clearest one
  const beside=(name,x,y,r,fs,fill,maxLine,ribbon,far,under)=>{
    let best=null;
    for(const lines of[[name],wrap(name)]){
      const w=Math.max(...lines.map(l=>lx.measureText(l).width)),h=lines.length*fs*1.08;
      const o=[[r,-h/2,0],[-r-w,-h/2,1],[-w/2,r-2,2],[-w/2,-r-h+2,2],[r*.9,r*.4,0],[r*.9,-h-r*.4,0],[-w-r*.9,r*.4,1],[-w-r*.9,-h-r*.4,1],[-w/2,r+8,2],[-w/2,-r-h-8,2]];
      if(under)o.unshift([-w/2,r+2,2],[-w/2,-r-h-4,2]);
      if(far)o.push([-w*.8,r,2],[-w*.2,r,2],[-w*.8,-r-h,2],[-w*.2,-r-h,2],[r,h*.5,0],[r,-h*1.5,0],[-r-w,h*.5,1],[-r-w,-h*1.5,1],[r+4,h,0],[r+4,-h*2,0],[-r-w-4,h,1],[-r-w-4,-h*2,1],[-w-r*.9,r*1.2,1],[-w-r*.9,r*1.5,1],[-w-r*.9,r*1.8,1]); // interchanges may sit a little further off, so they always get a name
      o.forEach(([dx,dy,al],i)=>{const a=x+dx,b=y+dy,n=test(a-1,b,a+w+1,b+h);if(n>1e8||pool&&a<pool[2]&&a+w>pool[0]&&b<pool[3]&&b+h>pool[1])return;const cost=n/(w*h/16)*60+i*.8+(lines.length>1?2:0);if(!best||cost<best.cost)best={cost,a,b,w,h,al,lines}});
    }
    if(!best||best.cost>maxLine)return false;
    mark(best.a-2,best.b-1,best.a+best.w+2,best.b+best.h+1,2);
    if(ribbon)drawRibbon(lx,best.a,best.b,best.w,best.h);
    best.lines.forEach((l,i)=>{const lw=lx.measureText(l).width;say(l,!ribbon&&best.al===0?best.a:!ribbon&&best.al===1?best.a+best.w-lw:best.a+(best.w-lw)/2,best.b+fs*1.08*(i+.5),fill,ribbon?0:3.5)});
    return true;
  };
  yield;marginalia(lx,at,z,mark,test);yield;
  placed={places:0,stations:0,sights:0,areas:0,streets:0,bars:0,rivers:0,missed:[]};
  const inside=(x,y)=>x>0&&y>0&&x<W&&y<H;
  const stops=stations.filter(s=>s.lines.some(l=>visible[l])).map(s=>({s,p:at(...s.pos)})).filter(o=>inside(...o.p));
  stops.forEach(({p})=>{const q=z>=14?8:4;mark(p[0]-q,p[1]-q,p[0]+q,p[1]+q,2)});

  // nudge a landmark off station dots and tracks, but never far: it has to stay where the place is
  // Where the true spot is taken, the drawing gets smaller before it is allowed to disappear.
  const settle=(o,full,ks=[0,.2,.4])=>{const[x,y]=o.p;for(const f of[1,.78,.6]){const r=full*f;let best=null;for(const k of ks)for(let i=0;i<(k?8:1);i++){const t=i*Math.PI/4,a=x+Math.sin(t)*k*r,b=y-Math.cos(t)*k*r,n=test(a-r,b-r,a+r,b+r);if(n>1e8)continue;const cost=n/(r*r/4)*2.2+k*.5;if(!best||cost<best.cost)best={cost,p:[a,b]}}if(best){o.p=best.p;o.k=f;return f}}return 0};
  const near=z>=14,big$=labelsOn.large?1.22:1,sights=labelsOn.sights?SIGHTS.filter(s=>z>=T.sightZoom(s)).map(s=>({s,p:at(s[2],s[3])})).filter(o=>inside(...o.p)):[];
  if(near)sights.sort((a,b)=>landmarkSize(b.s,z)-landmarkSize(a.s,z));
  const big=o=>(o.unionWidth||o.fit||(near?landmarkSize(o.s,z):farSize(o.s,z)))*(o.k||1),sight=o=>{
    let icon=big(o),r=icon/2;let[x,y]=o.p;o.done=true;if(near&&!o.held){const f=settle(o,r);if(!f)return;icon*=f;r*=f}[x,y]=o.p;if(!o.held&&test(x-r,y-r,x+r,y+r)>1e8)return;
    const fs=T.sight.size(z)*big$*(near&&icon>60?1.12:1);lx.font=T.sight.font(fs);
    if(o.pinned){
      const name=o.s[0],w=lx.measureText(name).width,top=y+.44*icon+9;
      if(T.ribbon)drawRibbon(lx,x-w/2,top,w,fs*1.12);
      say(name,x-w/2,top+fs*.56,T.sight.color,T.ribbon?0:3.5);
      mark(x-w/2-4,top-3,x+w/2+4,top+fs*1.12+4,2);
      unionNext={ll:map.containerPointToLatLng([x-px,y-py]),w:icon,z,pinned:true,caption:fs*1.12+13};
    }else if(o.fit){ // the WWII Memorial's room is tight: its name goes straight beneath it, on two lines
      const ls=['WWII','Memorial'],w=Math.max(...ls.map(t=>lx.measureText(t).width)),h=ls.length*fs*1.08,top=y+r;
      if(T.ribbon)drawRibbon(lx,x-w/2,top,w,h);
      ls.forEach((t,i)=>say(t,x-lx.measureText(t).width/2,top+fs*1.08*(i+.5),T.sight.color,T.ribbon?0:3.5));mark(x-w/2,top,x+w/2,top+h,2)}
    else if(!beside(o.s[0],x,y,r+(near?1:T.ribbon?9:5),fs,T.sight.color,o.held?1e6:26,T.ribbon,o.pinned||o.held&&o.s[0]==='Washington Monument',near)&&!o.held)return;
    mark(x-r,y-r,x+r,y+r,2);placed.sights++;
    if(!o.pinned&&o.s[0]==='Union Station')unionNext={ll:map.containerPointToLatLng([x-px,y-py]),w:icon,z};
    if(o.pinned)return; // The facade is drawn under both fleets.
    BIG[o.s[1]]&&(icon>=30||!ART[o.s[1]])?paintBig(lx,o.s[1],x,y,icon):paint(lx,ART[o.s[1]]?o.s[1]:'museum',x,y,icon);
  };
  // the best-known sights hold their spot before any station name is placed
  // the Reflecting Pool stays wholly in view: the memorials at its ends stand just clear of it
  if(z>=14){const[x0,y0]=at(38.88964,-77.04824),[x1,y1]=at(38.88908,-77.04111);pool=[x0,y0,x1,y1];mark(...pool,2);
    for(const o of sights){const r=big(o)/2+3;
      if(o.s[0]==='Lincoln Memorial'){o.p=[Math.min(o.p[0],x0-r),o.p[1]];o.clear=true}
      if(o.s[0]==='WWII Memorial'){ // drawn no wider than the room between the pool and the Monument
        const mon=SIGHTS.find(q=>q[0]==='Washington Monument'),size=Math.min(big(o),Math.max(40,at(mon[2],mon[3])[0]-x1-landmarkSize(mon,z)*.22));
        o.fit=size;o.p=[Math.max(o.p[0],x1+size/2+3),o.p[1]];o.clear=true}}}
  const hold=()=>{for(const o of sights)if(o.clear){const r=big(o)/2;mark(o.p[0]-r*.92,o.p[1]-r*.92,o.p[0]+r*.92,o.p[1]+r*.92,2);o.held=true
      if(o.fit){const f=T.sight.size(z)*big$;mark(o.p[0]-f*2.8,o.p[1]+r-1,o.p[0]+f*2.8,o.p[1]+r+f*2.3,2)}} // and keep its name's place
    else if(near?TOP.has(o.s[0]):T.sightZoom(o.s)<=12){const r=big(o)/2; // further out they may step aside to stay on the map
    // Anchor the front steps to the landmark, independently of the stop.
    const pinned=o.pinned=o.s[0]==='Union Station';
    if(pinned){
      o.unionWidth=unionWidth(z);
      o.p[1]-=.44*o.unionWidth+8;
      const half=o.unionWidth/2;
      mark(o.p[0]-half-3,o.p[1]-half,o.p[0]+half+3,o.p[1]+half,2);
      o.held=true;continue;
    }
    if(settle(o,r*.92)){mark(o.p[0]-r*.92,o.p[1]-r*.92,o.p[0]+r*.92,o.p[1]+r*.92,2);o.held=true}}};
  const named=[],rivers=()=>riverNames({g:lx,z,at,W,H,view:[px,py,px+size.x,py+size.y],test,mark});
  const closures=closedSigns.map(c=>({...c,p:at(...c.pos)})).filter(c=>inside(...c.p));
  for(const c of closures){const r=c.size/2+1,x=(c.wide||c.size)/2+1,y=c.p[1]+(c.dy||0);mark(c.p[0]-x,y-r,c.p[0]+x,y+r,2)}
  // each district's sign takes the clearest spot nearest its bars
  const signs=function*(){
    if(!labelsOn.bars)return;
    const r=z<12?6:z<13?8:z<14?11:z<15?15:17;
    for(const[name,lat,lng,min,emblem,hue]of BARS){
      const o={p:at(lat,lng),emblem,hue};if(!inside(...o.p))continue;const f=settle(o,r*1.15,[0,.35,.7,1.05]);if(!f)continue; 
      const[x,y]=o.p; // (a district is a few blocks, so its sign has more play)
      const q=r*f;mark(x-q,y-q*1.15,x+q,y+q*1.15,2);
      if(z>=min){const fs=(z>=14?14:12.5)*big$;lx.font=T.sight.font(fs);if(beside(name,x,y,q+4,fs,SIGN.name,z>=14?60:20,false,z>=14))named.push([name,x,y])}
      barSign(lx,o,x,y,q);placed.bars++;yield;
    }
  };
  if(!labelsOn.stations){hold();yield*rivers();yield*signs()}
  if(labelsOn.stations){
    const rank=s=>(s.name==='Metro Center'?200:0)+(slots.some(q=>q.st===s)?100:0)+(s.codes.length>1||s.name==='Rosslyn'?50:0)+(PATHS.some(p=>p.stops[0].st===s||p.stops.at(-1).st===s)?40:0)+s.lines.length;
    stops.sort((a,b)=>rank(b.s)-rank(a.s));
    const put=o=>{if(o.s.name==='Union Station'&&sights.some(q=>q.pinned))return; // the landmark carries the name
      const main=rank(o.s)>=40,fs=T.station.size(z,main)*big$*(near?1.1:1);lx.font=T.station.font(fs,main);if(beside(o.s.name.replace('Gallery Pl-Chinatown',z<14?'Gallery Place':'$&').replace(/ \((DCA|IAD)\)|-(GWU|CUA|UDC|AU|GMU|MU|Howard U|Gallaudet U|Brentwood|U of Md|Ballpark|Seat Pleasant|Merrifield)$|\/Fairfax-GMU$/,''),...o.p,T.gap*(near?1.35:1),fs,T.station.color(main),z>=13||main?1e6:34,false,main)){placed.stations++;named.push([o.s.name,...o.p])}else placed.missed.push(o.s.name)};
    // on a small screen the two names everyone steers by go down before the landmarks
    const first=innerWidth<600&&z<13?stops.filter(o=>['Metro Center',"L'Enfant Plaza"].includes(o.s.name)):[];first.forEach(put);
    hold();yield;
    yield*rivers();
    for(const o of sights.filter(o=>o.pinned)){sight(o);yield}
    for(const o of stops.filter(o=>rank(o.s)>=40&&!first.includes(o))){put(o);yield}
    yield*signs();
    if(z<14)for(const o of sights.filter(o=>o.held&&!o.done)){sight(o);yield}
    for(const o of stops.filter(o=>rank(o.s)<40)){put(o);yield}
  }
  for(const o of sights.filter(o=>!o.done)){sight(o);yield}
  if(labelsOn.areas){
    const fs=T.area.size(z)*big$;lx.font=T.area.font(fs);lx.letterSpacing=T.area.space;
    for(const[n0,a,b,m]of (z<13?[...AREAS,...towns.map(t=>[...t,9])]:AREAS)){
      const n=T.area.up?n0.toUpperCase():n0;if(z<T.areaZoom(n0,m)||z>16)continue;const[x,y]=at(a,b);if(!inside(x,y)||named.some(q=>q[0].startsWith(n0)&&Math.hypot(q[1]-x,q[2]-y)<170))continue;const w=lx.measureText(n).width;
      for(const[dx,dy]of[[0,0],[0,14],[0,-14],[24,0],[-24,0],[22,18],[-22,18],[22,-18],[-22,-18],]){const u=x+dx-w/2,v=y+dy-fs*.6;if(test(u-3,v-1,u+w+3,v+fs*1.2+1)>6)continue;mark(u-4,v-2,u+w+4,v+fs*1.2+2,2);say(n,u,y+dy,T.area.color);placed.areas++;break}
    }
  }
  lx.letterSpacing='0px';
  const poiNames=yield*closeUps({kinds:'hctjplse',g:lx,z,at,W,H,px,py,test,mark});
  const nameThem=function*(major){for(const[name,x,y,r,over,m]of poiNames)if(m===major){const fs=T.sight.size(z)*big$*.9;lx.font=T.sight.font(fs);underSign(lx,name,x,y,r,fs,T.sight.color,test,mark,over);yield}};
  yield*nameThem(true); // a hospital's, campus's or theatre's name is written before the streets'
  // a closed street's event is named once, clear of the station names around it
  lx.font=T.sight.font(12*big$);
  for(const c of closures)if(c.name)beside(c.name,...c.p,c.size/2+3,12*big$,T.sight.color,26,T.ribbon);
  if(labelsOn.streets&&z>=11){
    const fs=(z>=14?14:11.5)*big$,cx=W/2,cy=H/2;lx.font=T.street.font(fs);
    const roads=STREETS.filter(r=>T.showRoad(r,z)).sort((a,b)=>a.rank-b.rank).map(r=>[r.name,r.rank?0:1,r.lines]);
    const small=z>=SIDE_NAMES?sideNames(sides):[];
    const written={}; // where each name is already lettered: a street is part large and part side street
    for(const[n,hw,ls,minor]of[...roads.filter(r=>r[1]),...roads.filter(r=>!r[1]),...small]){
      if(minor&&!ls.some(l=>l.some(c=>{const p=at(...c);return inside(...p)})))continue;
      const w=lx.measureText(n).width+4,spots=[];
      for(const l of ls){
        const q=l.map(c=>at(...c)),D=[0];for(let i=1;i<q.length;i++)D.push(D[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));
        if(D.at(-1)<w+10)continue;
        let k=0;const pt=d=>{while(k<D.length-2&&D[k+1]<d)k++;while(k&&D[k]>d)k--;const f=(d-D[k])/(D[k+1]-D[k]||1);return[q[k][0]+(q[k+1][0]-q[k][0])*f,q[k][1]+(q[k+1][1]-q[k][1])*f]};
        for(let d=5;d+w<D.at(-1);d+=24){
          const a=pt(d);if(!inside(...a))continue;const b=pt(d+w);if(!inside(...b)||Math.hypot(b[0]-a[0],b[1]-a[1])<w*.985)continue;
          const m=pt(d+w/2),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;if(Math.hypot(m[0]-mx,m[1]-my)>5)continue;
          spots.push({a,b,x:(mx+m[0])/2,y:(my+m[1])/2,far:Math.hypot(mx-cx,my-cy)});
        }
      }
      spots.sort((a,b)=>a.far-b.far);let used=null,times=0;
      for(const s of spots){
        if(used&&Math.hypot(s.x-used.x,s.y-used.y)<(minor?420:520))continue;
        if(minor&&written[n]?.some(p=>Math.hypot(s.x-p[0],s.y-p[1])<420))continue;
        const steps=Math.ceil(w/6);let ok=true;
        for(let i=0;i<=steps&&ok;i++){const x=s.a[0]+(s.b[0]-s.a[0])*i/steps,y=s.a[1]+(s.b[1]-s.a[1])*i/steps;if(test(x-fs/2,y-fs/2,x+fs/2,y+fs/2)>1)ok=false}
        if(!ok)continue;
        for(let i=0;i<=steps;i++){const x=s.a[0]+(s.b[0]-s.a[0])*i/steps,y=s.a[1]+(s.b[1]-s.a[1])*i/steps;mark(x-fs/2-1,y-fs/2-1,x+fs/2+1,y+fs/2+1,2)}
        let g=Math.atan2(s.b[1]-s.a[1],s.b[0]-s.a[0]);if(g>Math.PI/2)g-=Math.PI;if(g<=-Math.PI/2)g+=Math.PI;
        lx.save();lx.translate(s.x,s.y);lx.rotate(g);say(n,-w/2+2,0,T.street.color(hw),3);lx.restore();
        (written[n]??=[]).push([s.x,s.y]);placed.streets++;if(z<14||(minor?++times>3:used))break;used=s;
      }
      yield;
    }
  }
  yield*nameThem(false);
  let next=spare;
  if(sheet){
    let made;
    sheet.draw(Math.floor(W*dpr),Math.floor(H*dpr)).then(p=>{if(mine!==lettering)p?.close();made=p});
    while(made===undefined)yield'wait';
    if(!made)return; // it has gone back to drawing on the page, and begun again
    next=document.createElement('canvas');next.width=made.width;next.height=made.height;next.dataset.made=1;
    next.getContext('bitmaprenderer').transferFromImageBitmap(made);
  }
  unionBox=unionNext;fitUnion(unionBox);
  const old=lc,fadeIn=old.style.opacity==='0';
  lc=next;if(!sheet)spare=old.dataset.made?document.createElement('canvas'):old; // a canvas handed a picture can't be drawn on
  lc.style.width=W+'px';lc.style.height=H+'px';
  L.DomUtil.setPosition(lc,o);lc.style.opacity=1;old.replaceWith(lc);
  if(fadeIn&&!calm)lc.animate([{opacity:0},{opacity:1}],{duration:155,easing:'ease'});
  lastLettering={o,z,W,H,corner};readNames();
}
map.on('zoomstart',()=>{lc.getAnimations?.().forEach(a=>a.cancel());lettering++;midLetters=false;cancelAnimationFrame(due)}); // what was half lettered belongs to the old zoom
// The outgoing labels must stay attached to their map coordinates while fading.
map.on('zoom',()=>{
  const v=lastLettering;
  if(!v||lc.style.opacity!=='0')return;
  lc.style.transformOrigin='0 0';
  L.DomUtil.setTransform(lc,map.latLngToLayerPoint(v.corner),map.getZoomScale(map.getZoom(),v.z));
});
map.on('zoomend',styleRoads);
// A small nudge of the map is still well inside what's already drawn, so there is nothing to redraw
const nudged=()=>{const v=drawnView,s=map.getSize(),z=map.getZoom();return!midLetters&&!!v&&v.z===z&&v.w===s.x&&v.h===s.y&&map.project(map.getCenter(),z).distanceTo(v.at)<Math.min(s.x,s.y)*.12&&lc.style.opacity!=='0'};
// Each in a frame of its own: the lines are re-laid, then the labels begun, then the trains put back.
let due=0;
map.on('dragstart',()=>{
  // Invalidate stale lettering and the speculative zoomed-out map. The
  // visible canvas travels with Leaflet until the new view settles.
  if(midLetters)drawnView=null;
  lettering++;midLetters=false;
});
map.on('moveend resize',e=>{if(!edgesReady||e.type==='moveend'&&nudged())return;cancelAnimationFrame(due);
  due=requestAnimationFrame(()=>due=requestAnimationFrame(()=>{drawLabels();dc.style.opacity=1;due=requestAnimationFrame(trainStage)}))});
// the canvas can't ask for a web font until its style sheet is in, so fetch them once the page has loaded, then redraw
addEventListener('load',()=>Promise.allSettled([T.station.font(14,true),T.station.font(14,false),T.sight.font(13),T.area.font(14),T.water.at(16),T.street.font(12)].map(f=>document.fonts.load(f))).then(()=>drawLabels()));
for(const[k,name]of[['stations','Stations'],['areas','Neighborhoods'],['sights','Attractions'],['streets','Streets'],['bars','Bar Districts'],['places','Places'],['letters','Train Letters'],['large','Larger Text']]){
  const b=document.createElement('button');b.className='chip-btn';b.setAttribute('aria-pressed',labelsOn[k]);
  b.innerHTML=`<span class="lbl">${name}</span>`;
  b.onclick=()=>{labelsOn[k]=!labelsOn[k];b.setAttribute('aria-pressed',labelsOn[k]);store.set('labels',labelsOn);styleRoads();drawLabels()};
  $('labelRows').append(b);
}
