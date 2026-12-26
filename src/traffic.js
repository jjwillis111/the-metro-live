// ── Live traffic ─────────────────────────────────────────────────────
// TomTom's "relative-delay" tiles draw only the streets that are slower than usual, which keeps the map calm.
// Their own green, orange and red would read as Metro lines, so every pixel is inked again in plum.
// Needs a free TomTom key, limited to this site's address (a key used by a web page is always visible).
// Until it is filled in, there is no traffic button or switch.
const TOMTOM='';
if(TOMTOM){
  const DARK=NIGHT||LOOK==='modern';
  // slow, heavy, standing: darker by day and brighter on black, so the worst always stands out
  const INK=DARK?[[176,122,190,170],[220,124,224,225],[255,170,250,255]]:[[167,110,160,185],[134,52,128,225],[84,14,92,250]];
  const ink=(r,g,b)=>{ // which of the three a TomTom colour stands for; greys and whites are left clear
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b);if(hi-lo<40)return null;
    const hue=((hi===r?(g-b)/(hi-lo):hi===g?2+(b-r)/(hi-lo):4+(r-g)/(hi-lo))*60+360)%360;
    return INK[hue>=40&&hue<180?0:hue>=15&&hue<40?1:hi>=185?1:2];
  };
  map.createPane('traffic').classList.add('traffic');map.getPane('traffic').style.zIndex=380;
  const url=c=>`https://api.tomtom.com/traffic/map/4/tile/flow/relative-delay/${c.z-1}/${c.x}/${c.y}.png?key=${TOMTOM}&tileSize=512&thickness=4`;
  let on=store.get('traffic',false),trouble=false;
  function paint(canvas,c,done){
    const img=new Image();img.crossOrigin='anonymous';
    img.onload=()=>{
      const g=canvas.getContext('2d',{willReadFrequently:true});g.clearRect(0,0,512,512);g.drawImage(img,0,0,512,512);
      const px=g.getImageData(0,0,512,512),d=px.data;
      for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const k=ink(d[i],d[i+1],d[i+2]);if(!k){d[i+3]=0;continue}d[i]=k[0];d[i+1]=k[1];d[i+2]=k[2];d[i+3]=d[i+3]*k[3]/255}
      g.putImageData(px,0,0);say(false);done&&done();
    };
    img.onerror=()=>{say(true);done&&done()}; // past the month's free tiles, TomTom answers 429
    img.src=url(c);
  }
  const Flow=L.GridLayer.extend({createTile(c,done){
    const t=document.createElement('canvas');t.width=t.height=512;paint(t,c,()=>done(null,t));return t;
  }});
  // 512 px tiles, one zoom out, and nothing beyond the Washington area: a quarter as many requests
  const tiles=new Flow({pane:'traffic',tileSize:512,minZoom:10,maxNativeZoom:16,maxZoom:22,keepBuffer:1,updateWhenZooming:false,updateWhenIdle:true,
    bounds:[[38.55,-77.6],[39.25,-76.75]],attribution:'Traffic © <a href="https://www.tomtom.com" target="_blank" rel="noopener">TomTom</a>'});
  const btn=L.DomUtil.create('button','lock-btn plane-btn'),Traffic=L.Control.extend({options:{position:'bottomright'},onAdd(){L.DomEvent.disableClickPropagation(btn);return btn}});map.addControl(new Traffic());
  const sw=switchRow('Traffic','Streets Slower Than Usual',on,()=>setTraffic(!on));
  $('roadRows').prepend(sw);
  function say(bad){if(bad===trouble)return;trouble=bad;show()}
  function show(){
    const words=trouble?'Not Available Right Now':map.getZoom()<10?'Zoom In to See It':'Streets Slower Than Usual';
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
