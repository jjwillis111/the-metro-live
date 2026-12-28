// ── Weather, off until switched on ────────────────────────────────
// What the weather station at Reagan National measured last, from the National Weather Service (free to use, no key).
// Rain, snow, fog and cloud are drawn only when it reports them, over the ground and under every line, train,
// station and name. Clouds use composited tiles. Precipitation moves independently.
const WX='https://api.weather.gov/stations/KDCA/observations?limit=16',WX_OLD=90*60000;
let wxOn=store.get('weather',false),wxTimer=0,wxBusy=false,wxNow=null,wxSig='',wxLayer=null,wxCredit=false,wxAt=0;
map.createPane('weather').style.cssText+='z-index:370;pointer-events:none';
const wxBox=map.getPane('weather').appendChild(document.createElement('div'));wxBox.className='wx';
const wxSize=()=>{const s=map.getSize();wxBox.style.width=s.x+'px';wxBox.style.height=s.y+'px';wxHold()};
const wxHold=()=>L.DomUtil.setPosition(wxBox,map.containerPointToLayerPoint([0,0])); // the box covers the screen; the sky inside it goes with the map

// ── The sky goes with the map ──
// A drag carries it along, and a zoom grows or shrinks it about the same spot. It changes by half as many steps as the
// map does, and stops at a smallest and largest size: at the map's own rate a cloud would fill the screen or shrink to a speck.
const wxScale=z=>Math.max(.6,Math.min(2.5,2**((z-13)/2)));
const wxSky={x:0,y:0,s:1,shift:{x:0,y:0},sheets:[]};
let wxView=null,wxHeld=null,wxHeldAt=0; // the last view seen, and the spot a finger or the wheel is zooming about
const wxSpot=(x,y)=>{const r=map.getContainer().getBoundingClientRect();wxHeld=L.point(x-r.left,y-r.top);wxHeldAt=Date.now()};
for(const type of['wheel','dblclick','touchstart','touchmove'])map.getContainer().addEventListener(type,e=>{
  if(e.target.closest?.('.leaflet-control-container'))return void(wxHeld=null);
  const t=e.touches;if(!t)wxSpot(e.clientX,e.clientY);else if(t.length>1)wxSpot((t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2);else if(type==='touchstart')wxSpot(t[0].clientX,t[0].clientY);
},{passive:true,capture:true});
function wxPlaceSheet(h){ // the pattern repeats, so only the remainder of the sky's place matters, and a sheet never runs out
  const W=h.W*wxSky.s,H=h.H*wxSky.s;
  h.el.style.transform=`translate3d(${((wxSky.x%W)+W)%W}px,${((wxSky.y%H)+H)%H}px,0) scale(${wxSky.s})`;
}
function wxFollow(){
  if(!wxView)return;
  const size=map.getSize(),mid=size.divideBy(2),z=map.getZoom(),ds=map.getZoomScale(z,wxView.z),q=map.latLngToContainerPoint(wxView.c);
  wxView={c:map.getCenter(),z};
  if(Math.abs(q.x-mid.x)<.01&&Math.abs(q.y-mid.y)<.01&&ds===1)return;
  // the spot under the fingers or the pointer (the middle, for buttons and automatic zooms), and where the map took it
  const a=wxHeld&&Date.now()-wxHeldAt<900?wxHeld:mid,to=ds===1?a.add(q.subtract(mid)):q.add(a.subtract(mid).multiplyBy(ds));
  const s=wxScale(z),k=s/wxSky.s;
  wxSky.x=to.x-k*(a.x-wxSky.x);wxSky.y=to.y-k*(a.y-wxSky.y);wxSky.s=s;
  wxSky.shift.x+=to.x-a.x;wxSky.shift.y+=to.y-a.y;
  if(wxHeld&&a===wxHeld)wxHeld=to;
  wxSky.sheets.forEach(wxPlaceSheet);
}
const wxLookAt=()=>{wxView={c:map.getCenter(),z:map.getZoom()};wxSky.s=wxScale(map.getZoom())};
// Leaflet's _move emits zoom followed by move. Track that view only once.
map.on('move viewreset',()=>{if(wxOn||wxBox.firstChild){wxHold();wxFollow()}});
map.on('resize',()=>{wxLookAt();wxSize();if(wxLayer)wxDraw(true)});

// ── Reading the report ──
const WX_COVER={CLR:0,SKC:0,FEW:.25,SCT:.5,BKN:.75,OVC:1,VV:1};
// the hourly report often comes with its cloud list empty, though its own text (METAR, in hundreds of feet) has the clouds
const wxLayers=p=>p.cloudLayers?.length?p.cloudLayers:[...String(p.rawMessage||'').split(' RMK')[0].matchAll(/\b(FEW|SCT|BKN|OVC|VV)(\d{3})\b/g)].map(m=>({amount:m[1],base:{value:m[2]*30.48}}));
// some of the station's records carry only a temperature: they say nothing about the sky, so it isn't called clear on them
const wxSays=p=>!!(p.textDescription||p.rawMessage||p.presentWeather?.length||p.cloudLayers?.length);
function wxRead(features,now){
  const list=features.map(f=>f.properties).filter(p=>p&&now-Date.parse(p.timestamp)<WX_OLD).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp));
  const top=list.find(wxSays);if(!top)return null;
  // between the hourly reports the station's own sensor sends short ones, which can't see above 12,000 ft
  const full=list.find(p=>p.rawMessage&&now-Date.parse(p.timestamp)<75*60000),layers=[...wxLayers(top),...(full&&full!==top?wxLayers(full):[])];
  let low=0,high=0;
  for(const c of layers){const n=WX_COVER[c.amount]||0;if(c.base?.value>=6000)high=Math.max(high,n);else low=Math.max(low,n)}
  const w={at:Date.parse(top.timestamp),low,high,rain:0,snow:0,drizzle:0,ice:0,fog:0,haze:0,thunder:false};
  for(const p of top.presentWeather||[]){
    const raw=p.rawString||'';if(raw.startsWith('VC'))continue; // "in the vicinity" is not overhead
    const k=p.weather||'',amt=p.intensity==='heavy'?3:p.intensity==='light'?1:2;
    if(raw.includes('TS'))w.thunder=true;
    if(k.includes('drizzle'))w.drizzle=amt;else if(k.includes('rain'))w.rain=amt;
    if(k.includes('snow'))w.snow=amt;
    if(k.includes('ice')||k.includes('hail')||p.modifier==='freezing')w.ice=amt;
    if(k==='fog')w.fog=p.modifier==='shallow'||p.modifier==='patches'?1:2;else if(k==='fog_mist')w.fog=Math.max(w.fog,1);
    if(k==='haze'||k==='smoke'||k.includes('dust'))w.haze=1;
  }
  const temp=list.find(p=>p.temperature?.value!=null)?.temperature.value;w.temp=temp==null?null:Math.round(temp*9/5+32);
  const wind=list.find(p=>p.windSpeed?.value!=null);
  w.mph=wind?wind.windSpeed.value*.621371:0;w.from=wind?.windDirection?.value??270;
  const all=Math.max(low,high);
  const bare=/^(Clear|Fair|Mostly Clear)$/.test(top.textDescription)&&low<.25&&high>=.5; // the sensor alone misses the high cloud
  w.word=!bare&&top.textDescription||[w.thunder&&'Thunderstorm',w.rain&&(w.rain===1?'Light Rain':w.rain===3?'Heavy Rain':'Rain'),w.drizzle&&'Drizzle',w.snow&&(w.snow===1?'Light Snow':w.snow===3?'Heavy Snow':'Snow'),w.ice&&'Ice',w.fog&&(w.fog>1?'Fog':'Mist'),w.haze&&'Haze'].filter(Boolean).join(', ')
    ||(!low&&high<.5?'Clear':low<.25&&high?'High Clouds':all<=.25?'Mostly Clear':all<=.5?'Partly Cloudy':all<1?'Mostly Cloudy':'Cloudy');
  return w;
}

// ── Painting the tiles, each map in its own manner ──
const wxLook=LOOK==='modern'?{
    cloud:pick('#8fa6cc','#7d746c'),edge:null,cloudA:pick(.17,.2),rain:pick('#a9d4f2','#9fc3da'),snow:'#fff',flake:'dot',fog:pick('#9db0cc','#8d847c'),haze:'#a58a5e'}
  :{cloud:pick(LOOK==='fifties'?'#fff':C.cream,'#3a3026'),edge:pick(C.ink,C.ink),cloudA:LOOK==='fifties'?pick(.62,.4):pick(.42,.34),
    rain:pick(LOOK==='fifties'?'#1f737c':LOOK==='survey'?C.ink:'#2f5478',LOOK==='fifties'?'#7fd0d0':'#c9ae86'),snow:pick('#fff','#f4ead8'),flake:LOOK==='fifties'?'star':'ring',fog:pick('#fffaf0','#8a7a62'),haze:pick('#8a6a3a','#6a5230')};
const WX_DPR=Math.min(devicePixelRatio||1,2),WX_FINE=Math.min(WX_DPR*2,3.5); // tiles are drawn finer than the screen, for zooming in
const wxTiles=new Map();
function wxTile(key,W,H,paint){
  if(!wxTiles.has(key))wxTiles.set(key,new Promise(done=>{
    const c=document.createElement('canvas');c.width=Math.round(W*WX_FINE);c.height=Math.round(H*WX_FINE);const g=c.getContext('2d');g.scale(WX_FINE,WX_FINE);
    paint(g);c.toBlob(b=>done(URL.createObjectURL(b)));
  }));
  return wxTiles.get(key);
}
const wxDice=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647; // the same sky each time, not a new one at every report
const wrap=(W,H,x,y,r,draw)=>{for(const dx of[-W,0,W])for(const dy of[-H,0,H])if(x+dx>-r&&x+dx<W+r&&y+dy>-r&&y+dy<H+r)draw(x+dx,y+dy)}; // tiles meet without a seam
function wxPuff(g,x,y,r,seed){
  const R=wxDice(seed),p=new Path2D(),paper=wxLook.edge;
  g.save();g.translate(x,y);g.scale(1,.55+R()*.48);
  // A continuous skyline with an off-centre crown and trailing banks.
  const crown=R()*.9-.45;
  p.moveTo(-1.8*r,.24*r);
  for(let i=0;i<6;i++){
    const a=-1.8+i*.6,h=(.25+R()*.35+.8*Math.exp(-3*(a+.3-crown)**2));
    p.bezierCurveTo(a*r,-h*r,(a+.54)*r,-h*r,(a+.6)*r,(i===5?.24:-.12-R()*.2)*r);
  }
  p.bezierCurveTo(r,.44*r,-r,.51*r,-1.8*r,.24*r);p.closePath();
  if(!paper)g.filter=`blur(${6*WX_FINE/WX_DPR}px)`;
  const wash=g.createLinearGradient(0,-r,0,.5*r);
  wash.addColorStop(0,pick('#fffdf4','#bbcce6'));wash.addColorStop(.65,wxLook.cloud);
  wash.addColorStop(1,pick('#58697d','#31394b'));
  g.fillStyle=paper?C.cream:wash;g.fill(p);
  if(LOOK==='fifties'){
    g.strokeStyle=wxLook.rain;g.lineWidth=2.4;g.stroke(p);
    g.clip(p);g.fillStyle=pick('#93d0cf','#14535a');g.fillRect(-2*r,.14*r,4*r,r);
  }else if(paper){
    g.strokeStyle=paper;g.lineWidth=LOOK==='survey'?.95:1.65;g.stroke(p);
    g.clip(p);const engraved=LOOK==='survey';
    g.globalAlpha=engraved?.67:.48;g.lineWidth=engraved?.75:1.8;
    if(!engraved)g.strokeStyle=pick('#55779a','#c9ae86');
    for(let j=0;j<6;j++){
      const v=.38*r-j*(engraved?2.8:4.3);
      g.beginPath();g.moveTo(-2*r,v);g.quadraticCurveTo(0,v+(engraved?2:12),(1.8-j*.32)*r,v-3);g.stroke();
    }
  }
  g.restore();
}
const WX_W=640,WX_H=520;
const wxClouds=(n,seed)=>wxTile(`cloud ${n} ${seed}`,WX_W,WX_H,g=>{
  const R=wxDice(seed),cols=Math.ceil(Math.sqrt(n*1.3)),rows=Math.ceil(n/cols);
  for(let i=0;i<n;i++){
    const x=(i%cols+.2+R()*.6)*WX_W/cols,y=(Math.floor(i/cols)+.2+R()*.6)*WX_H/rows,r=29+R()*35;
    wrap(WX_W,WX_H,x,y,r*2+30,(u,v)=>wxPuff(g,u,v,r,seed+i*6791));
  }
});
const wxWisps=n=>wxTile(`wisp ${n}`,WX_W,WX_H,g=>{ // cirrus: a few combed strokes
  const R=wxDice(104729);g.lineCap='round';g.strokeStyle=wxLook.edge||wxLook.cloud;
  for(let i=0;i<n;i++){
    const x=R()*WX_W,y=R()*WX_H,l=90+R()*90;
    wrap(WX_W,WX_H,x,y,l*1.3,(u,v)=>{for(let k=0;k<3;k++){g.lineWidth=(wxLook.edge?1.3:3.5)-k*(wxLook.edge?.2:.8);g.beginPath();g.moveTo(u-l/2+k*22,v+k*9);g.quadraticCurveTo(u+k*14,v+k*9-8,u+l/2+k*16,v+k*7-22);g.stroke()}});
  }
});
const wxFog=()=>wxTile('fog',WX_W,WX_H,g=>{
  const R=wxDice(31);
  for(let i=0;i<9;i++){
    const x=R()*WX_W,y=(i+.3+R()*.4)*WX_H/9,rx=140+R()*130,ry=18+R()*26;
    wrap(WX_W,WX_H,x,y,rx,(u,v)=>{
      g.save();g.translate(u,v);g.scale(rx/ry,1);const s=g.createRadialGradient(0,0,0,0,0,ry);s.addColorStop(0,wxLook.fog);s.addColorStop(1,wxLook.fog+'00');g.fillStyle=s;g.beginPath();g.arc(0,0,ry,0,7);g.fill();g.restore();
      if(wxLook.edge){g.strokeStyle=wxLook.edge;g.globalAlpha=.22;g.lineWidth=1;g.beginPath();for(let k=-1;k<=1;k++){g.moveTo(u-rx*.5+k*14,v+k*6);g.lineTo(u+rx*.5+k*22,v+k*6)}g.stroke();g.globalAlpha=1}
    });
  }
});
// One transparent surface for precipitation. Integrate wind so gusts never jump.
function wxFall(set,w,wind){
  const {x:W,y:H}=map.getSize(),c=document.createElement('canvas'),g=c.getContext('2d');
  const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(3500000/(W*H)));
  c.width=Math.ceil(W*scale);c.height=Math.ceil(H*scale);
  c.style.cssText='position:absolute;inset:0;width:100%;height:100%';set.append(c);
  g.scale(scale,scale);g.lineCap='round';
  const R=wxDice(743),particles=[];
  function populate(kind,density){
    const count=Math.min(1500,Math.round(density*W*H/57600));
    for(let i=0;i<count;i++){
      const z=.35+.65*R(),snow=kind==='snow',ice=kind==='ice',fine=kind==='mist';
      particles.push({x:R()*(W+80)-40,y:R()*(H+80)-40,z,phase:R()*6.28,
        v:(snow?56:ice?540:fine?245:780)*z,kind});
    }
  }
  if(w.rain)populate('rain',[0,36,65,110][w.rain]);
  else if(w.drizzle)populate('mist',30*w.drizzle);
  if(w.snow)populate('snow',[0,31,56,98][w.snow]);
  if(w.ice)populate('ice',26);
  let last=0,t=0;
  function frame(now){
    if(!set.isConnected)return;
    const dt=last?Math.min(.05,(now-last)/1000):0;last=now;t+=dt;
    g.clearRect(0,0,W,H);
    // carried along with the map, and nearer or farther with the zoom
    const size=Math.max(.7,Math.min(1.7,wxSky.s)),mx=wxSky.shift.x,my=wxSky.shift.y;wxSky.shift.x=wxSky.shift.y=0;
    const around=(v,n)=>((v+40)%n+n)%n-40;
    const breeze=wind*(1+.23*Math.sin(t*1.27)+.12*Math.sin(t*2.3));
    for(const p of particles){
      const {kind,z,phase,v}=p,snow=kind==='snow',fine=kind==='mist';
      const flutter=Math.sin(t*(.9+z)+phase);
      const vx=snow?breeze*z*3+flutter*17:breeze*z*(fine?8:15);
      p.x=around(p.x+vx*size*dt+mx,W+80);
      p.y=around(p.y+v*size*dt*(snow?1+.17*flutter:1)+my,H+80);
      const {x,y}=p;
      g.globalAlpha=(.33+.62*z)*(snow?1:wxLook.edge?.78:.66);
      g.beginPath();
      if(snow||kind==='ice'){
        const r=z*size*(snow?2.8:1.7);
        if(snow&&wxLook.flake==='star'&&z>.68){
          for(let i=0;i<3;i++){
            const a=i*Math.PI/3+phase+flutter*.55,u=Math.cos(a)*r*1.55,b=Math.sin(a)*r*1.55;
            g.moveTo(x-u,y-b);g.lineTo(x+u,y+b);
          }
          g.lineWidth=2.5;g.strokeStyle=wxLook.rain;g.stroke();g.lineWidth=1;g.strokeStyle=wxLook.snow;g.stroke();
        }else{
          if(LOOK==='survey'){
            g.moveTo(x,y-r*1.3);g.lineTo(x+r,y);g.lineTo(x,y+r*1.3);g.lineTo(x-r,y);g.closePath();
          }else g.arc(x,y,r,0,Math.PI*2);
          g.fillStyle=wxLook.snow;g.fill();
          if(wxLook.edge||!NIGHT){g.lineWidth=.8;g.strokeStyle=wxLook.edge||'#54708b99';g.stroke()}
        }
      }else{
        const exposure=(fine?.018:.017+.003*w.rain)*size;
        g.moveTo(x-vx*exposure,y-v*exposure);g.lineTo(x,y);
        g.strokeStyle=wxLook.rain;g.lineWidth=(fine?1:LOOK==='survey'?1.2:LOOK==='fifties'?2.1:1.55)*z*size;g.stroke();
      }
    }
    if(!still)requestAnimationFrame(frame);
  }
  frame(performance.now());
}
// ── Hanging the sheets ──
function wxSheet(set,tile,W,H,alpha,dx,dy,speed){ // a tiled sheet that slides by exactly one tile, so it never visibly restarts
  const s=map.getSize(),min=wxScale(0),hold=document.createElement('div'),el=document.createElement('div');
  hold.className='wx-hold';el.className='wx-sheet';
  const w=Math.ceil(s.x/min),h=Math.ceil(s.y/min); // enough to cover the screen with the sky at its smallest
  el.style.cssText=`left:${-W-(dx>0?W:0)}px;top:${-H-(dy>0?H:0)}px;width:${w+W+(dx?W:0)}px;height:${h+H+(dy?H:0)}px;opacity:${alpha};background-size:${W}px ${H}px`;
  hold.append(el);set.append(hold);
  const sheet={el:hold,W,H};wxSky.sheets.push(sheet);wxPlaceSheet(sheet);
  if(!still&&(dx||dy))el.animate({transform:['translate3d(0,0,0)',`translate3d(${dx*W}px,${dy*H}px,0)`]},{duration:Math.hypot(dx*W,dy*H)/speed*1000,iterations:Infinity});
  return tile.then(url=>{el.style.backgroundImage=`url(${url})`});
}
function wxDraw(force){
  const w=wxOn?wxNow:null;
  // which of eight ways the clouds travel: the wind's own, as measured at the ground
  const to=w?(w.from+180)*Math.PI/180:0,dx=w?Math.round(Math.sin(to)*1.3):0,dy=w?Math.round(-Math.cos(to)*1.3):0;
  const wind=w?Math.sin(to)*Math.min(30,w.mph):0;
  const sig=w?[w.low,w.high,w.rain,w.snow,w.drizzle,w.ice,w.fog,w.haze,Math.sign(dx),Math.sign(dy),Math.round(wind),Math.round(w.mph)].join():'';
  if(sig===wxSig&&!force)return;wxSig=sig;
  const old=wxLayer;wxLayer=null;
  if(old){old.style.opacity=0;setTimeout(()=>old.remove(),still?0:1300)}
  if(!w){wxView=null;wxSky.sheets=[];return}
  wxLookAt();wxSky.sheets=[];wxSize();
  const hung=[];
  const set=wxLayer=document.createElement('div');set.className='wx-set';
  const cx=Math.sign(dx)||(dy?0:1),cy=Math.sign(dy),sail=8+Math.min(w.mph,30); // px a second
  if(w.low){
    const alpha=wxLook.cloudA*(.7+.3*w.low);
    hung.push(wxSheet(set,wxClouds(Math.ceil(w.low*5),7919),WX_W,WX_H,alpha*.72,cx,cy,sail*.56));
    hung.push(wxSheet(set,wxClouds(Math.ceil(w.low*4),48247),811,659,alpha,cx,cy,sail));
  }
  if(w.low>=.75){const v=document.createElement('div');v.className='wx-veil';v.style.cssText=`background:${pick('#46505f','#8f8a84')};opacity:${(w.low-.5)*(LOOK==='modern'?.16:.22)}`;set.append(v)} // an overcast day is dimmer
  if(w.high>=.5&&w.low<.75)hung.push(wxSheet(set,wxWisps(Math.round(w.high*8)),WX_W,WX_H,wxLook.edge?.34:.2,cx,cy,sail*.6));
  if(w.haze){const v=document.createElement('div');v.className='wx-veil';v.style.cssText=`background:${wxLook.haze};opacity:.13`;set.append(v)}
  if(w.fog){hung.push(wxSheet(set,wxFog(),WX_W,WX_H,w.fog>1?.55:.28,cx||1,0,7));if(w.fog>1){const v=document.createElement('div');v.className='wx-veil';v.style.cssText=`background:${wxLook.fog};opacity:.14`;set.append(v)}}
  wxBox.append(set);
  if(w.rain||w.drizzle||w.snow||w.ice)wxFall(set,w,wind);
  Promise.all(hung).then(()=>{set.offsetWidth;if(wxLayer===set)set.style.opacity=1});
}

// ── The switch, the button and the line that says how old the reading is ──
const wxBtn=layerTile('Weather',()=>setWeather(!wxOn));
const wxChip=document.createElement('div');wxChip.className='wx-chip';wxChip.setAttribute('role','status');document.body.append(wxChip);
let wxSaid='',wxFailed=false;
function showWeather(){
  const w=wxNow,temp=w&&w.temp!==null?w.temp+'°':'';
  const h=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><g stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><path d="M21 3v3M29 11h-3M27 5l-2.200 2.200M14 6l1.800 1.800" fill="none"/><path d="M16.500 11.500a5 5 0 0 1 8.500 3.500" fill="none"/><path d="M9 27Q3 27 3 21.500Q3 17 8 16.500Q10 11 15.500 11.500Q21 12 21.500 17.500Q27 17.500 27 22.500Q27 27 21 27Z" fill="${wxOn?'currentColor':'none'}" stroke-linejoin="round"/></g></svg>`+(wxOn&&temp?`<span>${temp}</span>`:'');
  if(h!==wxSaid){wxSaid=h;wxBtn.face.innerHTML=h}
  wxBtn.title=wxBtn.ariaLabel=wxOn?'Hide the Weather':'Show the Weather';wxBtn.setAttribute('aria-pressed',wxOn);
  wxChip.classList.toggle('on',wxOn);if(!wxOn)return;
  const mins=w?Math.max(0,Math.round((Date.now()-w.at)/60000)):0;
  wxChip.innerHTML=w?`<b>${esc((temp?temp+' ':'')+w.word)}</b><small><span>Reagan National, </span>${mins<1?'Just Now':mins+' min ago'}</small>`:`<b>${wxFailed?'No Weather Data':'Looking at the Sky'}</b>`;
  wxPlace();
}
function wxPlace(){ // under the alert and closure notes, when they are up
  let y=0;for(const n of document.querySelectorAll('.alert-chip,.road-chip'))if(!n.hidden&&n.offsetParent!==null||n.offsetHeight)y=Math.max(y,n.getBoundingClientRect().bottom);
  wxChip.style.top=y?y+6+'px':'';
}
async function pollWeather(){
  clearTimeout(wxTimer);if(!wxOn)return;
  if(!document.hidden&&!wxBusy){
    wxBusy=true;
    try{
      const r=await fetch(WX,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error(r.status);
      const j=await r.json();if(!Array.isArray(j.features))throw new Error('unexpected reply');
      wxNow=wxRead(j.features,Date.now());wxFailed=!wxNow;wxAt=Date.now();
    }catch{wxFailed=true;if(wxNow&&Date.now()-wxNow.at>WX_OLD)wxNow=null} // an old reading is kept, with its age, for an hour and a half
    wxBusy=false;if(!wxOn)return;
    wxDraw();showWeather();
  }
  clearTimeout(wxTimer);wxTimer=setTimeout(pollWeather,wxNow?300000:60000);
}
function setWeather(on){
  wxOn=on;store.set('weather',on);
  if(on!==wxCredit){wxCredit=on;map.attributionControl[on?'addAttribution':'removeAttribution']('Weather: NWS')}
  if(on&&wxNow&&Date.now()-wxNow.at>WX_OLD)wxNow=null;
  wxDraw();showWeather();clearTimeout(wxTimer);if(on)pollWeather();
}

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&wxOn){if(Date.now()-wxAt>240000)pollWeather();showWeather()}});
setInterval(()=>{if(wxOn&&!document.hidden){if(wxNow&&Date.now()-wxNow.at>WX_OLD){wxNow=null;wxFailed=true;wxDraw()}showWeather()}},15000);
setWeather(wxOn);
