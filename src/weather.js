// ── Weather, off until switched on ────────────────────────────────
// What the weather station at Reagan National measured last, from the National Weather Service (free to use, no key).
// Rain, snow, fog and cloud are drawn only when it reports them, over the ground and under every line, train,
// station and name. Each sheet is one small tile, painted once and then slid by the graphics card, so it costs no
// drawing while it moves.
const WX='https://api.weather.gov/stations/KDCA/observations?limit=16',WX_OLD=90*60000;
let wxOn=store.get('weather',false),wxTimer=0,wxBusy=false,wxNow=null,wxSig='',wxLayer=null,wxCredit=false,wxAt=0;
map.createPane('weather').style.cssText+='z-index:370;pointer-events:none';
const wxBox=map.getPane('weather').appendChild(document.createElement('div'));wxBox.className='wx';
const wxSize=()=>{const s=map.getSize();wxBox.style.width=s.x+'px';wxBox.style.height=s.y+'px';wxHold()};
const wxHold=()=>L.DomUtil.setPosition(wxBox,map.containerPointToLayerPoint([0,0])); // the sky stays put while the map moves under it
map.on('move zoom viewreset moveend zoomend',()=>{if(wxOn||wxBox.firstChild)wxHold()});
map.on('resize',()=>{wxSize();if(wxLayer)wxDraw(true)});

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
function wxTile(W,H,paint){
  const d=Math.min(devicePixelRatio||1,2),c=document.createElement('canvas');c.width=W*d;c.height=H*d;const g=c.getContext('2d');g.scale(d,d);
  paint(g);return c.toDataURL();
}
const wxDice=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647; // the same sky each time, not a new one at every report
const wrap=(W,H,x,y,r,draw)=>{for(const dx of[-W,0,W])for(const dy of[-H,0,H])if(x+dx>-r&&x+dx<W+r&&y+dy>-r&&y+dy<H+r)draw(x+dx,y+dy)}; // tiles meet without a seam
function wxPuff(g,x,y,r){ // one cloud: a flat base and four round heads
  const bumps=[[-.95,.02,.42],[-.42,-.3,.6],[.28,-.4,.72],[.9,-.02,.48]],p=new Path2D();
  for(const[a,b,s]of bumps){p.moveTo(x+a*r+s*r,y+b*r);p.arc(x+a*r,y+b*r,s*r,0,7)}
  p.rect(x-r*.95,y-r*.1,r*1.85,r*.54);
  if(wxLook.edge){g.strokeStyle=wxLook.edge;g.lineWidth=LOOK==='fifties'?4:2.4;g.stroke(p)}
  g.fillStyle=wxLook.cloud;g.fill(p);
  if(wxLook.edge&&LOOK!=='fifties'){g.save();g.clip(p);g.strokeStyle=wxLook.edge;g.lineWidth=.8;g.beginPath();for(let v=y+r*.05;v<y+r*.45;v+=4){g.moveTo(x-r*1.3,v);g.lineTo(x+r*1.3,v)}g.stroke();g.restore()} // engraver's shading
}
const WX_W=640,WX_H=520;
const wxClouds=n=>wxTile(WX_W,WX_H,g=>{
  const R=wxDice(7919),cols=Math.ceil(Math.sqrt(n*1.3)),rows=Math.ceil(n/cols);
  for(let i=0;i<n;i++){
    const x=(i%cols+.2+R()*.6)*WX_W/cols,y=(Math.floor(i/cols)+.2+R()*.6)*WX_H/rows,r=30+R()*30;
    wrap(WX_W,WX_H,x,y,r*2,(u,v)=>wxPuff(g,u,v,r));
  }
});
const wxWisps=n=>wxTile(WX_W,WX_H,g=>{ // cirrus: a few combed strokes
  const R=wxDice(104729);g.lineCap='round';g.strokeStyle=wxLook.edge||wxLook.cloud;
  for(let i=0;i<n;i++){
    const x=R()*WX_W,y=R()*WX_H,l=90+R()*90;
    wrap(WX_W,WX_H,x,y,l*1.3,(u,v)=>{for(let k=0;k<3;k++){g.lineWidth=(wxLook.edge?1.3:3.5)-k*(wxLook.edge?.2:.8);g.beginPath();g.moveTo(u-l/2+k*22,v+k*9);g.quadraticCurveTo(u+k*14,v+k*9-8,u+l/2+k*16,v+k*7-22);g.stroke()}});
  }
});
const wxFog=()=>wxTile(WX_W,WX_H,g=>{
  const R=wxDice(31);
  for(let i=0;i<9;i++){
    const x=R()*WX_W,y=(i+.3+R()*.4)*WX_H/9,rx=140+R()*130,ry=18+R()*26;
    wrap(WX_W,WX_H,x,y,rx,(u,v)=>{
      g.save();g.translate(u,v);g.scale(rx/ry,1);const s=g.createRadialGradient(0,0,0,0,0,ry);s.addColorStop(0,wxLook.fog);s.addColorStop(1,wxLook.fog+'00');g.fillStyle=s;g.beginPath();g.arc(0,0,ry,0,7);g.fill();g.restore();
      if(wxLook.edge){g.strokeStyle=wxLook.edge;g.globalAlpha=.22;g.lineWidth=1;g.beginPath();for(let k=-1;k<=1;k++){g.moveTo(u-rx*.5+k*14,v+k*6);g.lineTo(u+rx*.5+k*22,v+k*6)}g.stroke();g.globalAlpha=1}
    });
  }
});
const WX_T=240;
const wxDrops=(n,len,wide,seed)=>wxTile(WX_T,WX_T,g=>{
  const R=wxDice(seed);g.strokeStyle=wxLook.rain;g.lineWidth=wide;g.lineCap='round';g.beginPath();
  for(let i=0;i<n;i++)wrap(WX_T,WX_T,R()*WX_T,R()*WX_T,len,(u,v)=>{g.moveTo(u,v);g.lineTo(u,v+len)});
  g.stroke();
});
const wxFlakes=(n,r,seed)=>wxTile(WX_T,WX_T,g=>{
  const R=wxDice(seed);g.lineCap='round';
  for(let i=0;i<n;i++){
    const s=r*(.7+R()*.6);
    wrap(WX_T,WX_T,R()*WX_T,R()*WX_T,s*2,(u,v)=>{
      g.beginPath();
      if(wxLook.flake==='star'){for(let k=0;k<3;k++){const a=k*Math.PI/3;g.moveTo(u-Math.cos(a)*s*1.6,v-Math.sin(a)*s*1.6);g.lineTo(u+Math.cos(a)*s*1.6,v+Math.sin(a)*s*1.6)}g.strokeStyle=pick('#2b7f86',wxLook.snow);g.lineWidth=2.6;g.stroke();if(!NIGHT){g.strokeStyle='#fff';g.lineWidth=1;g.stroke()}}
      else{g.arc(u,v,s,0,7);g.fillStyle=wxLook.snow;g.fill();if(wxLook.flake==='ring'){g.strokeStyle=NIGHT?'#00000080':'#33241acc';g.lineWidth=.9;g.stroke()}}
    });
  }
});

// ── Hanging the sheets ──
function wxSheet(set,url,W,H,alpha,dx,dy,speed,tilt){ // a tiled sheet that slides by exactly one tile, so it never visibly restarts
  const s=map.getSize(),el=document.createElement('div');el.className='wx-sheet';
  const d=tilt?Math.ceil(Math.hypot(s.x,s.y)):0,w=d||s.x,h=d||s.y;
  el.style.cssText=`left:${(s.x-w)/2-(dx>0?W:0)}px;top:${(s.y-h)/2-(dy>0?H:0)}px;width:${w+(dx?W:0)}px;height:${h+(dy?H:0)}px;opacity:${alpha};background-image:url(${url});background-size:${W}px ${H}px`;
  let box=el;
  if(tilt){box=document.createElement('div');box.className='wx-tilt';box.style.transform=`rotate(${-tilt}deg)`;box.append(el)}
  set.append(box);
  if(!still&&(dx||dy))el.animate({transform:['translate3d(0,0,0)',`translate3d(${dx*W}px,${dy*H}px,0)`]},{duration:Math.hypot(dx*W,dy*H)/speed*1000,iterations:Infinity});
}
function wxDraw(force){
  const w=wxOn?wxNow:null;
  // which of eight ways the clouds travel: the wind's own, as measured at the ground
  const to=w?(w.from+180)*Math.PI/180:0,dx=w?Math.round(Math.sin(to)*1.3):0,dy=w?Math.round(-Math.cos(to)*1.3):0;
  const slant=w?Math.max(-22,Math.min(22,Math.round(Math.sin(to)*w.mph*1.4/4)*4)):0,drift=Math.sign(Math.round(slant/8));
  const sig=w?[w.low,w.high,w.rain,w.snow,w.drizzle,w.ice,w.fog,w.haze,Math.sign(dx),Math.sign(dy),slant,w.mph>12].join():'';
  if(sig===wxSig&&!force)return;wxSig=sig;
  const old=wxLayer;wxLayer=null;
  if(old){old.style.opacity=0;setTimeout(()=>old.remove(),still?0:1300)}
  if(!w)return;
  wxSize();
  const set=wxLayer=document.createElement('div');set.className='wx-set';
  const cx=Math.sign(dx)||(dy?0:1),cy=Math.sign(dy),sail=8+Math.min(w.mph,30); // px a second
  if(w.low)wxSheet(set,wxClouds(Math.round(w.low*10)),WX_W,WX_H,wxLook.cloudA*(.7+.3*w.low),cx,cy,sail);
  if(w.low>=.75){const v=document.createElement('div');v.className='wx-veil';v.style.cssText=`background:${pick('#46505f','#8f8a84')};opacity:${(w.low-.5)*(LOOK==='modern'?.16:.22)}`;set.append(v)} // an overcast day is dimmer
  if(w.high>=.5&&w.low<.75)wxSheet(set,wxWisps(Math.round(w.high*8)),WX_W,WX_H,wxLook.edge?.34:.2,cx,cy,sail*.6);
  if(w.haze){const v=document.createElement('div');v.className='wx-veil';v.style.cssText=`background:${wxLook.haze};opacity:.13`;set.append(v)}
  if(w.fog){const url=wxFog();wxSheet(set,url,WX_W,WX_H,w.fog>1?.55:.28,cx||1,0,7);if(w.fog>1){const v=document.createElement('div');v.className='wx-veil';v.style.cssText=`background:${wxLook.fog};opacity:.14`;set.append(v)}}
  const wet=w.rain||w.drizzle;
  if(wet){
    const fine=!w.rain,n=fine?70:[0,26,46,80][w.rain],len=fine?4:9+w.rain*3,bold=wxLook.edge?1.25:1; // paper needs a firmer line than the dark map
    wxSheet(set,wxDrops(n,len,(fine?.9:1.1)*bold,11),WX_T,WX_T,.42*bold,0,1,fine?170:520,slant);
    wxSheet(set,wxDrops(Math.round(n*.45),len*1.5,(fine?1.2:1.7)*bold,29),WX_T,WX_T,.6*bold,0,1,fine?230:720,slant);
  }
  if(w.snow){
    const n=[0,22,40,70][w.snow],big=wxLook.flake==='ring'?1.3:1;
    wxSheet(set,wxFlakes(n,1.5*big,53),WX_T,WX_T,.75,drift,1,32+w.mph);
    wxSheet(set,wxFlakes(Math.round(n*.4),2.7*big,97),WX_T,WX_T,.92,drift,1,52+w.mph*1.5);
  }
  if(w.ice)wxSheet(set,wxFlakes(20,1.4,71),WX_T,WX_T,.85,0,1,420,slant);
  wxBox.append(set);set.offsetWidth;set.style.opacity=1;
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
