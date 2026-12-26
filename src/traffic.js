// ── Live traffic ─────────────────────────────────────────────────────
// Drawn here from TomTom's vector flow tiles ("relative": each street's speed against its usual), in the green,
// orange, red and dark red people know from other maps. Kept solid and thinner than the Metro lines, under them,
// so a closure (red and white barricade, with its sign) still reads differently.
// Needs a free TomTom key, limited to this site's address (a key used by a web page is always visible).
// Without one there is no traffic button or switch.
const TOMTOM='PERZ1spCkkVJAjEs0xpx6oMVNzrnwoYy';
if(TOMTOM){
  // clear, slow, heavy, standing
  const INK=NIGHT||LOOK==='modern'?['#35b866','#f5a623','#ef4438','#b3261e']:['#2e9e4f','#ee9414','#d9302a','#8a1410'];

  // Just enough of the Mapbox vector tile format (protocol buffers) to read the lines and their tags
  function fields(u,each){
    let i=0;const num=()=>{let v=0,m=1,b;do{b=u[i++];v+=(b&127)*m;m*=128}while(b&128);return v};
    while(i<u.length){const k=num(),f=k>>>3,w=k&7;
      if(w===0)each(f,num());else if(w===2){const n=num();each(f,u.subarray(i,i+=n))}
      else if(w===1){each(f,u.subarray(i,i+=8))}else if(w===5){each(f,u.subarray(i,i+=4))}else throw new Error('bad tile')}
  }
  const packed=u=>{const out=[];let v=0,m=1;for(const b of u){v+=(b&127)*m;if(b&128)m*=128;else{out.push(v);v=0;m=1}}return out};
  const text=u=>new TextDecoder().decode(u);
  function value(u){
    let out=null;const d=new DataView(u.buffer,u.byteOffset,u.byteLength);
    fields(u,(f,v)=>{out=f===1?text(v):f===2?d.getFloat32(1,true):f===3?d.getFloat64(1,true):f===6?(v%2?-(v+1)/2:v/2):f===7?!!v:v});
    return out;
  }
  function read(buf){ // every line in the tile, as {level: share of the usual speed, shut, paths, extent}
    const out=[];
    fields(new Uint8Array(buf),(f,layer)=>{
      if(f!==3)return;const keys=[],vals=[],feats=[];let extent=4096;
      fields(layer,(g,v)=>{if(g===2)feats.push(v);else if(g===3)keys.push(text(v));else if(g===4)vals.push(value(v));else if(g===5)extent=v});
      for(const ft of feats){
        let tags=[],geom=[],type=0;fields(ft,(g,v)=>{if(g===2)tags=packed(v);else if(g===3)type=v;else if(g===4)geom=packed(v)});
        if(type!==2)continue;const t={};for(let i=0;i<tags.length;i+=2)t[keys[tags[i]]]=vals[tags[i+1]];
        const paths=[];let x=0,y=0,path;
        for(let i=0;i<geom.length;){const cmd=geom[i]&7;let n=geom[i++]>>>3;if(cmd===7)continue;
          while(n--){const a=geom[i++],b=geom[i++];x+=a%2?-(a+1)/2:a/2;y+=b%2?-(b+1)/2:b/2;if(cmd===1)paths.push(path=[]);path.push([x,y])}}
        out.push({level:Number(t.traffic_level),shut:!!t.road_closure,paths,extent});
      }
    });
    return out;
  }
  const grade=l=>l<.25?3:l<.5?2:l<.75?1:0; // under a quarter, half or three quarters of the usual speed
  // only highways and main roads from afar, or green covers the map; 0 motorway to 6 local, more close in
  const roads=z=>z<13?'0,1,2':z<15?'0,1,2,3':z<16?'0,1,2,3,4,5':'0,1,2,3,4,5,6';
  const url=c=>`https://api.tomtom.com/traffic/map/4/tile/flow/relative/${c.z-1}/${c.x}/${c.y}.pbf?key=${TOMTOM}&roadTypes=%5B${roads(c.z)}%5D`;
  const CREDIT='Traffic © <a href="https://www.tomtom.com" target="_blank" rel="noopener">TomTom</a>';
  let on=store.get('traffic',false),trouble=false,off=0; // off: the timer that clears it once it has faded

  // The streets are kept as lines and drawn afresh for every zoom the map passes through, on one canvas, like the
  // Metro lines. As pictures they were stretched by a zoom and stayed blurred after it.
  map.createPane('traffic').classList.add('traffic');map.getPane('traffic').style.zIndex=380;
  const cv=map.getPane('traffic').appendChild(document.createElement('canvas')),g=cv.getContext('2d');
  // Squares are 512 points wide, one zoom out, and none beyond the Washington area: a quarter as many requests.
  // One that has been fetched is kept for five minutes, so zooming back and forth asks for nothing new.
  const FRESH=290000,NEAR=10,CLOSE=16,held=new Map(),asked=new Set(),refused=new Map();
  const AREA=[[39.25,-77.6],[38.55,-76.75]].map(c=>map.project(c,0).divideBy(256));
  const level=z=>Math.max(NEAR,Math.min(CLOSE,Math.round(z))),name=(z,x,y)=>z+'/'+x+'/'+y;
  // the squares of one level under a box of the map (the whole world is 0 to 1 each way)
  function under(z,x0,y0,x1,y1){
    const n=2**(z-1),out=[];x0=Math.max(x0,AREA[0].x);y0=Math.max(y0,AREA[0].y);x1=Math.min(x1,AREA[1].x);y1=Math.min(y1,AREA[1].y);
    if(x0<x1&&y0<y1)for(let x=Math.floor(x0*n);x<=Math.floor(x1*n);x++)for(let y=Math.floor(y0*n);y<=Math.floor(y1*n);y++)out.push({z,x,y});
    return out;
  }
  function inks(lines){ // one path for each colour, in the square's own units
    const p=INK.map(()=>new Path2D());
    for(const l of lines)if(!l.shut)for(const q of l.paths)q.forEach(([x,y],i)=>p[grade(l.level)][i?'lineTo':'moveTo'](x/l.extent,y/l.extent)); // closed streets have their own marks
    return p;
  }
  // what to show in a square: its own lines, and beneath them, until they have faded in, whatever is in hand from another zoom
  function* layers(c){
    const t=held.get(name(c.z,c.x,c.y));
    if(!t||t.show<1){
      if(t?.was)yield[c,t.was,1];
      else{
        let up=null;for(let k=1;c.z-k>=NEAR&&!up;k++){const a={z:c.z-k,x:c.x>>k,y:c.y>>k},h=held.get(name(a.z,a.x,a.y));if(h)up=[a,h.inks,1]}
        if(up)yield up;
        else for(let k=1;c.z+k<=CLOSE;k++){const n=2**k,kids=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a={z:c.z+k,x:c.x*n+i,y:c.y*n+j},h=held.get(name(a.z,a.x,a.y));if(h)kids.push([a,h.inks,1])}
          if(kids.length){yield*kids;break}}
      }
    }
    if(t)yield[c,t.inks,soft(t.show)];
  }
  const WIDE=[[11,1.6],[13,1.9],[14,2.3],[16,3.2],[18,5],[20,6]]; // on screen, always less than a Metro line
  const wide=z=>{let i=1;while(i<WIDE.length-1&&WIDE[i][0]<z)i++;const[a,b]=[WIDE[i-1],WIDE[i]];return a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])))};
  let laidAt=null;
  function draw(){
    const size=map.getSize();if(!size.x||!on&&!off)return;
    const room=lineRoom(),W=size.x+2*room.x,H=size.y+2*room.y,dpr=Math.min(devicePixelRatio||1,3),z=map.getZoom(),w=Math.round(W*dpr),h=Math.round(H*dpr);
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;cv.style.width=W+'px';cv.style.height=H+'px'}
    laidAt=map.containerPointToLayerPoint([-room.x,-room.y]);L.DomUtil.setPosition(cv,laidAt);
    const o=map.getPixelOrigin().add(laidAt),world=256*2**z,seen=Math.max(0,Math.min(1,(z-NEAR)*2+1)); // gone by half a zoom short of where it starts
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);if(!seen)return;
    g.lineCap=g.lineJoin='round';
    const box=c=>{const n=2**(c.z-1);return[(c.x/n*world-o.x)*dpr,(c.y/n*world-o.y)*dpr,world/n*dpr]};
    for(const c of under(level(z),o.x/world,o.y/world,(o.x+W)/world,(o.y+H)/world)){
      const[x,y,s]=box(c),l=Math.round(x),t=Math.round(y);
      g.save();g.beginPath();g.rect(l,t,Math.round(x+s)-l,Math.round(y+s)-t);g.clip(); // on whole pixels, so no seam shows
      for(const[a,paths,show]of layers(c)){
        const[u,v,q]=box(a);g.setTransform(q,0,0,q,u,v);
        for(let k=0;k<4;k++){g.strokeStyle=INK[k];g.lineWidth=wide(z)*(1+k*.12)*dpr/q;g.globalAlpha=seen*show*(k?1:.75);g.stroke(paths[k])} // the worst on top; clear roads sit back
      }
      g.restore();
    }
  }
  let fading=0,fadedAt=0;
  function fadeIn(){ // squares just fetched come in softly
    if(fading)return;fadedAt=performance.now();
    fading=requestAnimationFrame(function step(now){
      let more=false;const s=Math.max(0,now-fadedAt)/400;fadedAt=now;
      for(const t of held.values())if(t.show<1){t.show=ease(t.show,1,s);if(t.show<1)more=true;else t.was=null}
      if(!zooming())draw(); // a zoom is drawing every frame already
      fading=more?requestAnimationFrame(step):0;
    });
  }
  async function fetchOne(c){
    const k=name(c.z,c.x,c.y);if(asked.has(k)||Date.now()-(refused.get(k)||0)<60000)return;asked.add(k);
    try{
      const r=await fetch(url(c),{signal:AbortSignal.timeout(15000)});
      if(!r.ok)throw new Error(r.status); // past the month's free tiles, TomTom answers 429
      const paths=inks(read(await r.arrayBuffer())),old=held.get(k);
      held.delete(k);held.set(k,{inks:paths,was:old?.inks,show:0,at:Date.now()});refused.delete(k);
      while(held.size>150)held.delete(held.keys().next().value); // the oldest go first
      say(false);fadeIn();
    }catch(e){refused.set(k,Date.now());console.warn('Traffic:',e.message);say(true)}
    finally{asked.delete(k)}
  }
  function gather(){ // asks for what the view lacks, or has had for five minutes; none while the page is hidden
    const z=map.getZoom(),size=map.getSize();if(!on||document.hidden||zooming()||!size.x||z<=NEAR-.5)return;
    const a=map.project(map.containerPointToLatLng([0,0]),0),b=map.project(map.containerPointToLatLng(size),0);
    for(const c of under(level(z),a.x/256,a.y/256,b.x/256,b.y/256)){const t=held.get(name(c.z,c.x,c.y));if(!t||Date.now()-t.at>FRESH)fetchOne(c)}
  }
  let soonest=0;const gatherSoon=()=>{clearTimeout(soonest);soonest=setTimeout(gather,150)}; // several zooms in a row ask once
  map.on('zoom viewreset resize',draw);
  map.on('move',()=>{ // draw again before a drag brings the canvas's edge into view
    if(!on||!laidAt||zooming())return;const room=lineRoom(),at=map.containerPointToLayerPoint([-room.x,-room.y]).subtract(laidAt);
    if(Math.abs(at.x)>room.x*.9||Math.abs(at.y)>room.y*.9)draw();
  });
  map.on('moveend',()=>{draw();gatherSoon()});map.on('resize',gatherSoon);
  const btn=L.DomUtil.create('button','lock-btn plane-btn'),Traffic=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(btn);return btn}});map.addControl(new Traffic());
  const sw=switchRow('Traffic','Green Is Clear, Red Is Slow',on,()=>setTraffic(!on));
  $('roadRows').prepend(sw);
  function say(bad){if(bad===trouble)return;trouble=bad;show()}
  function show(){
    const words=trouble?'Not Available Right Now':map.getZoom()<10?'Zoom In to See It':'Green Is Clear, Red Is Slow';
    sw.querySelector('small').textContent=words;sw.setAttribute('aria-pressed',on);btn.setAttribute('aria-pressed',on);
    btn.title=btn.ariaLabel=on?`Hide Traffic (${words})`:'Show Traffic';
    const lit=on?'currentColor':'none';
    btn.innerHTML=`<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"><rect x="10" y="3" width="12" height="26" rx="6"/><circle cx="16" cy="9.500" r="2.200" fill="${lit}"/><circle cx="16" cy="16" r="2.200" fill="${lit}"/><circle cx="16" cy="22.500" r="2.200" fill="${lit}"/></svg>`;
  }
  function setTraffic(v){
    on=v;store.set('traffic',on);clearTimeout(off);const pane=map.getPane('traffic');
    off=0;
    if(on){pane.classList.add('out');draw();gather();map.attributionControl.addAttribution(CREDIT);pane.getBoundingClientRect();pane.classList.remove('out')}
    else{pane.classList.add('out');map.attributionControl.removeAttribution(CREDIT);off=setTimeout(()=>{off=0;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height)},450)} // fades before it goes
    show();
  }
  btn.onclick=()=>setTraffic(!on);map.on('zoomend',show);setInterval(gather,60000);document.addEventListener('visibilitychange',gather);
  if(on){map.attributionControl.addAttribution(CREDIT);draw();gather()}
  show();
}
