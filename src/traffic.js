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
  function draw(canvas,z,lines){
    const g=canvas.getContext('2d'),dpr=canvas.width/512,wide=(z<=12?1.6:z<=14?2.2:3.2)*dpr;
    g.clearRect(0,0,canvas.width,canvas.height);g.lineCap=g.lineJoin='round';
    for(let k=0;k<4;k++){ // the worst last, on top
      g.strokeStyle=INK[k];g.lineWidth=wide*(1+k*.12);g.globalAlpha=k?1:.75;g.beginPath(); // clear roads sit back
      for(const l of lines){if(l.shut||grade(l.level)!==k)continue;const s=canvas.width/l.extent; // closed streets have their own marks
        for(const p of l.paths)p.forEach(([x,y],i)=>i?g.lineTo(x*s,y*s):g.moveTo(x*s,y*s))}
      g.stroke();
    }
  }
  map.createPane('traffic').classList.add('traffic');map.getPane('traffic').style.zIndex=380;
  // only highways and main roads from afar, or green covers the map; 0 motorway to 6 local, more close in
  const roads=z=>z<13?'0,1,2':z<15?'0,1,2,3':z<16?'0,1,2,3,4,5':'0,1,2,3,4,5,6';
  const url=c=>`https://api.tomtom.com/traffic/map/4/tile/flow/relative/${c.z-1}/${c.x}/${c.y}.pbf?key=${TOMTOM}&roadTypes=%5B${roads(c.z)}%5D`;
  let on=store.get('traffic',false),trouble=false;
  async function paint(canvas,c,done){
    try{
      const r=await fetch(url(c),{signal:AbortSignal.timeout(15000)});
      if(!r.ok)throw new Error(r.status); // past the month's free tiles, TomTom answers 429
      draw(canvas,c.z,read(await r.arrayBuffer()));say(false);
    }catch(e){console.warn('Traffic:',e.message);say(true)}
    done&&done();
  }
  const Flow=L.GridLayer.extend({createTile(c,done){
    const t=document.createElement('canvas');t.width=t.height=512*Math.min(2,Math.round(devicePixelRatio||1));paint(t,c,()=>done(null,t));return t;
  }});
  // 512 px tiles, one zoom out, and nothing beyond the Washington area: a quarter as many requests
  const tiles=new Flow({pane:'traffic',tileSize:512,minZoom:10,maxNativeZoom:16,maxZoom:22,keepBuffer:1,updateWhenZooming:false,updateWhenIdle:true,
    bounds:[[38.55,-77.6],[39.25,-76.75]],attribution:'Traffic © <a href="https://www.tomtom.com" target="_blank" rel="noopener">TomTom</a>'});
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
  let off=0;
  function setTraffic(v){
    on=v;store.set('traffic',on);clearTimeout(off);const pane=map.getPane('traffic');
    if(on){pane.classList.add('out');tiles.addTo(map);pane.getBoundingClientRect();pane.classList.remove('out')}
    else{pane.classList.add('out');off=setTimeout(()=>tiles.remove(),450)} // fades before it goes
    show();
  }
  // fresh traffic every five minutes, painted over the old so nothing blinks; none while the page is hidden
  let painted=Date.now();
  function renew(){
    if(!on||document.hidden||Date.now()-painted<290000)return;painted=Date.now();
    for(const t of Object.values(tiles._tiles||{}))if(tiles._isValidTile(t.coords))paint(t.el,tiles._wrapCoords(t.coords));
  }
  btn.onclick=()=>setTraffic(!on);map.on('zoomend',show);setInterval(renew,60000);document.addEventListener('visibilitychange',renew);
  if(on)tiles.addTo(map);
  show();
}
