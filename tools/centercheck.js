// node tools/centercheck.js [maps] [phone|computer|both] [page.html]: is what is drawn on each button in the middle of it?
// Every button is photographed at 3 points per screen point and its ink measured against its own box: icons on their own,
// words as if they were capital I's (so a y or a g doesn't count as low), and the two together from side to side.
// Prints what is more than half a point off, and exits 1 if anything is. Run it after adding or changing a button.
// New buttons: open whatever holds them in STATES. Rows that read from the left (LEFT) are only measured up and down.
const fs=require('fs'),path=require('path'),http=require('http'),{chromium}=require(process.env.PLAYWRIGHT||'/opt/node-tools/node_modules/playwright');
const ROOT=path.join(__dirname,'..'),[,,maps='modern,pictorial,survey,fifties',size='both',html='index.html']=process.argv,LIMIT=.55;
const LEFT='.line-row,.slot-hdr,.sec-hdr,.f-st,.sopt,.pl-head,.pl,.strip-open,.pick,.lv-from,.road-chip,.popup-link,.skip,.lv-edit,.lv-min';
const STATES={
  start:()=>{},
  on:()=>{document.querySelectorAll('.side-tools .tile[aria-pressed=false]').forEach(b=>b.click())},
  layers:()=>{window.openPanel?.('layers')},style:()=>openPanel('style'),goto:()=>openPanel('goto'),
  menu:()=>{openPanel('menu');document.querySelectorAll('#panel [data-sec]').forEach(b=>openSec(b.dataset.sec,true));slots[0].open=true;renderSlots()},
  finder:()=>{openPanel(false);openFinder(true);goToStation(stations.find(s=>s.name==='Metro Center'))},
  card:()=>{openFinder(false);const t=[...trains.values()].find(t=>t.marker&&map.getBounds().contains(t.marker.getLatLng()));t?.marker.openPopup()},
  ride:()=>{map.closePopup();const t=[...trains.values()].find(t=>t.marker);window.startRide?startRide(t.id):null;setLock(false)},
  alerts:()=>{incidents=[{LinesAffected:'RD;',Description:'x'}];showOutages()},
  bus:()=>{busStrip.hidden=false},
};
const inPage=()=>{ // helpers the check uses inside the page
  window.cc={list:left=>[...document.querySelectorAll('button,.leaflet-bar a,.leaflet-popup-close-button')].filter(b=>{
      const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!r.width||b.dataset.cc||getComputedStyle(b).visibility!=='visible'||y>innerHeight||y<0||x<0||x>innerWidth)return false;
      const top=document.elementFromPoint(x,y);return b.disabled||b===top||b.contains(top)}).map((b,i)=>{b.dataset.cc=i+Math.random();return{id:b.dataset.cc,left:b.matches(left),
      name:(b.id||b.className.toString().split(' ').slice(0,3).join('.'))+' "'+(b.ariaLabel||b.innerText||'').trim().replace(/\s+/g,' ').slice(0,26)+'"',icon:!!b.querySelector('svg,:scope>i'),text:!!words(b).length,sign:/^\W{1,2}$/.test(b.textContent.trim())}}),
    show(id,what){const b=document.querySelector(`[data-cc="${id}"]`);if(!b)return null;b.classList.add('cc','cc-'+what);if(what==='text')words(b).forEach(n=>{n.was=n.nodeValue;n.nodeValue=n.nodeValue.replace(/\S/g,'I')});
      const r=b.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}},
    back(id,what){const b=document.querySelector(`[data-cc="${id}"]`);if(!b)return;b.classList.remove('cc','cc-'+what);words(b,true).forEach(n=>{if(n.was!==undefined){n.nodeValue=n.was;delete n.was}})}};
  const words=(b,all)=>{const w=document.createTreeWalker(b,4),o=[];while(w.nextNode()){const n=w.currentNode;if(!n.nodeValue.trim())continue;if(all||(n.parentElement.checkVisibility()&&!n.parentElement.closest('.tiles .face,.slot-next,.badge,.chev')))o.push(n)}return o};
  const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important;animation:none!important}#map canvas{display:none!important}.cc{outline:0!important}.tiles .cc .face span,.cc .slot-next,.cc .tog,.cc .badge,.cc .chev{visibility:hidden!important}.cc-icon,.cc-icon *{-webkit-text-fill-color:transparent!important}.cc-icon :is(i,.face span){visibility:hidden!important}.side-tools .cc-icon .face span{-webkit-text-fill-color:transparent!important;visibility:visible!important}.cc-text :is(svg,i:not(.lbl i)){visibility:hidden!important}';document.head.append(s);
};
const ink=async(tab,png,[l,t,w,h],S)=>tab.evaluate(async([src,l,t,w,h,S])=>{const i=new Image();i.src=src;await i.decode();const c=new OffscreenCanvas(i.width,i.height),g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,i.width,i.height).data,W=i.width;
  const x0=Math.round((l+5)*S),x1=Math.round((l+w-5)*S),y0=Math.round((t+5)*S),y1=Math.round((t+h-5)*S),n={};
  for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){const k=(y*W+x)*4,q=d[k]+','+d[k+1]+','+d[k+2];n[q]=(n[q]||0)+1}
  const bg=Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0].split(',').map(Number);let a=1e9,b=-1,e=1e9,f=-1;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y*W+x)*4;if(Math.abs(d[k]-bg[0])+Math.abs(d[k+1]-bg[1])+Math.abs(d[k+2]-bg[2])<110)continue;if(x<a)a=x;if(x>b)b=x;if(y<e)e=y;if(y>f)f=y}
  return b<0?null:[(a+b+1)/2/S-l-w/2,(e+f+1)/2/S-t-h/2]},['data:image/png;base64,'+png.toString('base64'),l,t,w,h,S]);
(async()=>{
  const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);fs.readFile(path.join(ROOT,u==='/'?html:u),(e,b)=>{r.writeHead(e?404:200,{'content-type':u==='/'?'text/html':'application/octet-stream'});r.end(b)})}).listen(0);
  const px=process.env.HTTPS_PROXY,br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],...(px?{proxy:{server:px,bypass:'localhost'}}:{})});let bad=0,n=0;
  await Promise.all(maps.split(',').flatMap(m=>(size==='both'?['phone','computer']:[size]).map(async s=>{
    const S=3,ph=s==='phone',cx=await br.newContext({viewport:ph?{width:400,height:820}:{width:1100,height:760},deviceScaleFactor:S,isMobile:ph,hasTouch:ph,ignoreHTTPSErrors:true}),pg=await cx.newPage(),tab=await cx.newPage();
    await pg.route(u=>/workers\.dev|tomtom|wmata/.test(u.hostname),r=>r.abort());
    await pg.goto(`http://localhost:${srv.address().port}/?sample=1&map=${m}`);await pg.waitForTimeout(4000);await pg.evaluate(()=>document.fonts.ready.then(()=>0));await pg.evaluate(inPage);
    const out=[],done=new Set(); // each is measured once, the first time it is seen
    for(const[k,f]of Object.entries(STATES)){
      await pg.evaluate(()=>{if(window.raf)requestAnimationFrame=raf});
      try{await pg.evaluate(f)}catch(e){if(!/is not a|not defined|Cannot read/.test(e.message))throw e}
      await pg.waitForTimeout(500);await pg.evaluate(()=>{for(let i=setTimeout(()=>{});i>0;i--)clearTimeout(i);window.raf??=requestAnimationFrame;requestAnimationFrame=()=>0}); // hold the page still, so no button is redrawn while it is measured
      await pg.screenshot(); // the first picture after a change can still show what was there before
      for(const b of await pg.evaluate(l=>cc.list(l),LEFT)){
        if(done.has(b.name))continue;done.add(b.name);const got={};
        for(const what of[b.icon&&'icon',b.text&&!b.sign&&'text',(b.sign||b.icon&&b.text)&&'all'].filter(Boolean)){
          const r=await pg.evaluate(([i,w])=>cc.show(i,w),[b.id,what]);if(!r)continue;const c={x:Math.max(0,Math.floor(r.x)),y:Math.max(0,Math.floor(r.y)),width:Math.ceil(r.width)+1,height:Math.ceil(r.height)+1};
          const shot=await pg.screenshot({clip:c});if(process.env.SHOTS)fs.writeFileSync(`${process.env.SHOTS}/${m}-${s}-${k}-${b.name.replace(/\W+/g,'_')}-${what}.png`,shot);
          got[what]=await ink(tab,shot,[r.x-c.x,r.y-c.y,r.width,r.height],S);await pg.evaluate(([i,w])=>cc.back(i,w),[b.id,what]);
        }
        const stack=await pg.evaluate(i=>getComputedStyle(document.querySelector(`[data-cc="${i}"]`)).flexDirection==='column'||document.querySelector(`[data-cc="${i}"]`).matches('.pick'),b.id);n++;
        const say=(w,v)=>Math.abs(v)>LIMIT&&out.push(`  ${k.padEnd(7)}${b.name}: ${w} ${Math.abs(v).toFixed(1)} ${w.endsWith('across')?v>0?'right':'left':v>0?'low':'high'}`);
        if(!b.left&&!stack&&got.icon)say('icon',got.icon[1]);if(!stack&&got.text)say('words',got.text[1]);if(!b.left&&b.sign&&got.all){say('sign',got.all[1]);say('sign across',got.all[0])}
        if(!b.left||stack){if(stack){if(got.icon)say('icon across',got.icon[0]);if(got.text)say('words across',got.text[0])}else{const g=got.all||got.icon||got.text;if(g&&!b.sign)say('across',g[0])}}
      }
    }
    bad+=out.length;console.log(`${m}, ${s}: ${out.length?'':'all centred'}\n${out.join('\n')}`);await cx.close()})));
  console.log(`${n} buttons measured, ${bad} off`);await br.close();srv.close();process.exit(bad?1:0)})();
