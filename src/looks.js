// ── The four maps. LOOK and NIGHT are set in the page head, before anything is drawn. ──
const FAMOUS=new Set(['White House','US Capitol','Washington Monument','Lincoln Memorial','National Zoo','Chinatown','National Cathedral','Arlington Cemetery','Union Station','Jefferson Memorial','The Wharf','Nationals Park','Union Market','Kennedy Center']);
const KNOWN=new Set(['Navy Yard','Georgetown','Dupont Circle','Adams Morgan','Capitol Hill','H Street','Anacostia','Petworth','Brookland','Arlington','Alexandria','Old Town']);
const GRAND=/^(Connecticut|Massachusetts|Pennsylvania|Wisconsin|Georgia|New York|Rhode Island|Constitution) Ave$|^(16th|14th|K|North Capitol) St$/;
const MALL=/^(Independence|Maryland|Virginia) Ave$|^(7th|17th|East Capitol) St$/; // the few extra streets worth drawing up close
const DOWNTOWN=new Set(['Foggy Bottom','Downtown','Penn Quarter','Navy Yard','Southwest','Logan Circle','Shaw']);
const sightZoom=s=>FAMOUS.has(s[0])?12:s[4]>=14?s[4]+.5:14;
const LOOKS=[['modern','Modern','A Flat City Poster'],['pictorial','Pictorial','In the Style of 1926'],['survey','Survey','In the Style of 1801'],['fifties','Road Map','In the Style of the 1950s']];
const F=NIGHT?'"Inter Tight",Helvetica,Arial,sans-serif':'Barlow,"Trebuchet MS",sans-serif',FELL='"IM Fell English",Georgia,serif',CAPS='"IM Fell English SC",Georgia,serif',GOUDY='"Sorts Mill Goudy",Georgia,serif',ROMAN='Cinzel,Georgia,serif',JOST='Jost,"Century Gothic",Futura,sans-serif',SCRIPT='Yellowtail,"Brush Script MT",cursive';
const pick=(day,night)=>NIGHT?night:day;
// ink, paper and tints for the three printed maps, by day and at night
const C={
  pictorial:pick({land:'#e9d8b1',block:'#dfb869',street:'#f3e8cb',ink:'#33241a',faint:'#9a7d55',park:'#b3b47c',tree:'#4d5b33',water:'#55779a',wave:'#93acbf',text:'#24170d',soft:'#5e4630',blue:'#f4ead0',red:'#a8371f',cream:'#f6ecd2',speck:'#7a5730',halo:'#f3e6c6'},
    {land:'#000',block:'#2a1c0a',street:'#000',ink:'#b08a55',faint:'#5d4526',park:'#0f1a0c',tree:'#5f7443',water:'#07182b',wave:'#23486e',text:'#f0dcb0',soft:'#a98d62',blue:'#7fa6cf',red:'#d9684c',cream:'#1a1209',speck:'#c9a36a',halo:'#000'}),
  survey:pick({land:'#c9a27b',block:'#c39a72',street:'#cfaa84',ink:'#2b1d14',faint:'#7d5a3f',park:'#bf966d',tree:'#33221a',water:'#cda985',wave:'#7d5a3f',text:'#1d120b',soft:'#4a3222',blue:'#2b1d14',red:'#2b1d14',cream:'#dcbc98',speck:'#3a2618',halo:'#cfa983'},
    {land:'#000',block:'#0e0804',street:'#000',ink:'#b98f63',faint:'#5c4329',park:'#0a0603',tree:'#8b6a47',water:'#000',wave:'#6a4d30',text:'#ecd0ac',soft:'#a07d58',blue:'#b98f63',red:'#d3aa7c',cream:'#150d07',speck:'#b98f63',halo:'#000'}),
  fifties:pick({land:'#f6eed8',block:'#f7d8a8',street:'#fffaf0',ink:'#39414a',faint:'#a9c492',park:'#c3dcaa',tree:'#5f9a78',water:'#93d0cf',wave:'#c0e6e2',text:'#262d35',soft:'#6d5c50',blue:'#1f737c',red:'#d9472f',cream:'#fffaf0',speck:'#c9b48a',halo:'#fffaf0',road:'#efa48f',town:'#2b7f86'},
    {land:'#000',block:'#1b130a',street:'#000',ink:'#5b6b74',faint:'#1f3a2a',park:'#0a1a12',tree:'#2f6b4e',water:'#06282c',wave:'#14535a',text:'#f7ecd2',soft:'#9c8f80',blue:'#5cc0c0',red:'#ff7a5e',cream:'#0c1214',speck:'#333',halo:'#000',road:'#7a3627',town:'#4fb3b3'})}[LOOK];
const RAILS={ // line color, then the dark (south, west) and light (north, east) train shades
  pictorial:{RD:['#b83a27','#8c2415','#d9573d'],OR:['#d07a1e','#a2560d','#eb9b3f'],SV:['#a5a8a4','#747a7a','#dfe0d8'],BL:['#2f5fa8','#1d3f78','#5f8fd6'],YL:['#e6bd31','#b38c12','#f7da6a'],GR:['#3f8551','#235c35','#66ad74']},
  survey:{RD:['#a3301f','#7a1e12','#cc5038'],OR:['#c26a16','#8f4a08','#e2903a'],SV:['#d9d2c2','#858075','#f3eee0'],BL:['#2a5288','#17335c','#5a86c2'],YL:['#e0b23a','#a37c12','#f5d670'],GR:['#35724a','#1c4c2e','#5fa172']},
  fifties:{RD:['#d63a2b','#a3241a','#f0604e'],OR:['#ee8722','#b85f08','#ffae52'],SV:['#97a4ad','#66737c','#dde5ea'],BL:['#2b6cb8','#184680','#5f9fe6'],YL:['#f3c22b','#b98d08','#ffe272'],GR:['#2f9a62','#1a6b40','#5cc98d']}}[LOOK];
if(RAILS)for(const l in RAILS)Object.assign(LINES[l],{line:RAILS[l][0],shade:RAILS[l].slice(1)});
const steamy=()=>LOOK==='fifties'?streamliner:steam;
const paperLook=()=>({lane:6,center:[38.888,-77.03],halo:C.halo,gap:12,edge:C.cream,edgeW:4,carScale:1.22,car:steamy(),
  stroke:[{weight:7.6,color:pick(C.ink,'#000'),pane:'casing'},{weight:4.6}],icon:z=>z>=15?46:z>=14?38:24,
  sightZoom,
  areaZoom:(n,m)=>m<=11?m:KNOWN.has(n)&&n!=='H Street'?12:n==='H Street'||DOWNTOWN.has(n)?14:15.5,
  showRoad:(r,z)=>z>=16||z>=13&&GRAND.test(r[0])&&(z>=14||!/^(14th|Const)/.test(r[0]))||z>=14&&MALL.test(r[0]),
  waters(g,at,z){ // names lie along the water
    g.save();g.textAlign='center';g.fillStyle=C.blue;
    for(const[n,a,b,m,deg,s]of[['Potomac River',38.8600,-77.0360,13,57,17],['Potomac River',38.8130,-77.0335,12,84,19],['Anacostia River',38.8737,-76.9835,14,-27,19],['Tidal Basin',38.8848,-77.0385,14,0,16]]){
      if(z<m)continue;const[x,y]=at(a,b);g.font=T.water.at(s+(z-13)*3);g.save();g.translate(x,y);g.rotate(deg*Math.PI/180);g.fillText(n,0,0);g.restore()}
    g.restore()}});
// the modern map: a flat poster in navy, blue and green, or in dark mode the black, brown and white of Metro's station signs
const MOD=pick({land:'#121a2b',dcFill:'#1a2438',park:'#1f4a3d',water:'#2f6f94',road:['#2f3b54','#2f3b54','#2f3b54','#1e2840'],hw0:'#212c43',hw1:'#3b4966',dc:'#7787a6',state:'#7f90b0',main:'#fbf4e2',name:'#d3d3cc',sight:'#f0d9a6',area:'#8fb0c8',river:'#b9dcec',street:'#8593ad',line:5.2,lane:6.2,sign:['#e07a5f','#3f9c91','#e3ac3f','#7f8fd0'],signInk:'#121a2b',signName:'#f0b59f',signR:15,mark:'#f0d9a6',ink:{c:'#f5ecd7',s:'#c3b79b',d:'#23365a',p:'#e9a99a',q:'#c97868',g:'#5fa183',h:'#3b7a62',r:'#d9634a',b:'#6fb0d0',y:'#eebb4d',t:'#8d6a4d',w:'#fffaf0',o:'#e08a45',k:'#33435f'}},
  {land:'#000',dcFill:null,park:'#10170d',water:'#1b2a33',road:['#3a322c','#38302a','#38302a','#221d19'],hw0:'#2a2521',hw1:'#4a4038',dc:'#6b5a4d',state:'#8d7c6e',main:'#fff',name:'#d8cfc6',sight:'#c9b7a4',area:'#9b8878',river:'#6d8a99',street:'#8a7a6d',line:6.6,lane:7.4,sign:['#4a3427','#4a3427','#4a3427','#4a3427'],signInk:'#fff',signName:'#e6d8c9',signR:5,mark:'#c9b7a4',ink:{c:'#ece5db',s:'#a89c8d',d:'#2c211a',p:'#cfc4b6',q:'#a89c8d',g:'#7d8568',h:'#5b634b',r:'#b4553f',b:'#7f97a3',y:'#d8c08c',t:'#7a5c46',w:'#fff',o:'#c2835a',k:'#5a4a3f'}});
const T={
 modern:()=>({lane:MOD.lane,center:[38.897,-77.03],stroke:[{weight:MOD.line+2.4,color:MOD.land,pane:'casing'},{weight:MOD.line}],halo:MOD.land,gap:12,edge:MOD.land,edgeW:4,ink:MOD.ink,
  icon:z=>z>=15?38:z>=14?28:22,
  sightZoom,
  areaZoom:(n,m)=>m<=11?m:KNOWN.has(n)?12:DOWNTOWN.has(n)?14:15.5,
  showRoad:(r,z)=>r[1]?z>=11&&z<14:z>=16||z>=13&&(GRAND.test(r[0])||z>=14&&MALL.test(r[0])),
  station:{size:(z,main)=>(z>=14?15:z>=13?13:12.5)+(main?1.5:0),font:(s,main)=>`${main?700:500} ${s}px ${F}`,color:main=>main?MOD.main:MOD.name},
  sight:{size:z=>z>=14?14:12.5,font:s=>`600 ${s}px ${F}`,color:MOD.sight},
  area:{size:z=>(z>=14?15:13.5)+pick(1.5,0),font:s=>`600 ${s}px ${pick('"Barlow Condensed",',"")}${F}`,color:MOD.area,space:pick('2px','.3px'),up:!NIGHT},
  water:{font:`italic 500 14px ${F}`,color:MOD.river,space:'.5px'},
  street:{font:s=>`500 ${s}px ${F}`,color:()=>MOD.street}}),
 pictorial:()=>({...paperLook(),ribbon:true,engrave:pick(C.ink,'#0d0803'),compass:'rose',outline:.75,waves:1,
  ink:{c:'#f4ead2',s:'#c9b791',d:'#4a3a2c',p:'#d99a92',q:'#b5605c',g:'#8a9a5b',h:'#5f7443',r:'#b5422b',b:'#5d83aa',y:'#d9a93c',t:'#7a5433',w:'#fbf5e4',o:'#c9772b',k:'#4f4438'},
  station:{size:(z,main)=>(z>=14?16:14)+(main?3:0),font:(s,main)=>`400 ${s}px ${main?CAPS:FELL}`,color:()=>C.text},
  sight:{size:z=>z>=14?14:13,font:s=>`400 ${s}px ${CAPS}`,color:C.text},
  area:{size:z=>z>=14?19:17,font:s=>`400 ${s}px ${CAPS}`,color:C.red,space:'2.5px'},
  water:{font:`italic 400 19px ${FELL}`,at:s=>`italic 400 ${s}px ${FELL}`,color:C.blue,space:'2px'},
  street:{font:s=>`italic 400 ${s+1.5}px ${FELL}`,color:()=>C.soft}}),
 survey:()=>({...paperLook(),engrave:C.ink,compass:'star',outline:.8,waves:.5,edge:C.halo,edgeW:3,
  stroke:[{weight:6.6,color:pick(C.ink,'#000'),pane:'casing'},{weight:4}],
  ink:pick({c:'#dcbc98',s:'#a67c57',d:'#2b1d14',p:'#a67c57',q:'#7d5a3f',g:'#8d6846',h:'#5c4029',r:'#5c4029',b:'#a67c57',y:'#dcbc98',t:'#4a3222',w:'#e8cdae',o:'#8d6846',k:'#2b1d14'},
    {c:'#c79f72',s:'#7d5f40',d:'#1a1009',p:'#7d5f40',q:'#5c4329',g:'#6a4d30',h:'#4a3520',r:'#5c4329',b:'#7d5f40',y:'#c79f72',t:'#4a3520',w:'#e0bd92',o:'#6a4d30',k:'#2a1c10'}),
  station:{size:(z,main)=>(z>=14?15.5:13.5)+(main?1:0),font:(s,main)=>main?`700 ${s-1.5}px ${ROMAN}`:`400 ${s}px ${GOUDY}`,color:()=>C.text},
  sight:{size:z=>z>=14?13:12,font:s=>`italic 400 ${s+1.5}px ${GOUDY}`,color:C.text},
  area:{size:z=>z>=14?17:15,font:s=>`600 ${s}px ${ROMAN}`,color:C.red,space:'4px',up:true},
  water:{font:`500 15px ${ROMAN}`,at:s=>`500 ${s-3}px ${ROMAN}`,color:C.blue,space:'3px'},
  street:{font:s=>`400 ${s}px ${GOUDY}`,color:()=>C.soft}}),
 fifties:()=>({...paperLook(),misprint:pick('#39414a','#0c1214'),compass:'atom',plane:true,outline:pick(.12,.5),waves:.6,carScale:1.12,edge:C.halo,edgeW:3.5,
  stroke:[{weight:8,color:pick('#fffaf0','#000'),pane:'casing'},{weight:5.2}],
  ink:{c:'#fff3d6',s:'#e9c98a',d:'#39414a',p:'#f3a08c',q:'#d96a55',g:'#8cc08a',h:'#3f8f6f',r:'#e2513d',b:'#5bb5b5',y:'#f4bf3a',t:'#9a6a4a',w:'#ffffff',o:'#ee8a1d',k:'#45525a'},
  station:{size:(z,main)=>(z>=14?14.5:12.5)+(main?1.5:0),font:(s,main)=>`${main?700:500} ${s}px ${JOST}`,color:()=>C.text},
  sight:{size:z=>z>=14?13.5:12.5,font:s=>`600 ${s}px ${JOST}`,color:C.red},
  area:{size:z=>z>=14?15:13.5,font:s=>`600 ${s}px ${JOST}`,color:C.town,space:'3px',up:true},
  water:{font:`400 23px ${SCRIPT}`,at:s=>`400 ${s+5}px ${SCRIPT}`,color:C.blue,space:'1px'},
  street:{font:s=>`500 ${s}px ${JOST}`,color:()=>C.soft}}),
}[LOOK]();

// a paper scroll behind an attraction's name, its ends folded back
function drawRibbon(g,x,y,w,h){
  const a=x-6,b=x+w+6,t=y-1,u=y+h+1;g.save();g.lineWidth=1;g.lineJoin='round';g.strokeStyle=C.ink;
  for(const[p,s]of[[a,-1],[b,1]]){g.fillStyle=s<0?C.red:'#3c6491';g.beginPath();g.moveTo(p-s*3,t+4);g.lineTo(p+s*7,t+4);g.lineTo(p+s*3.5,(t+u)/2+4);g.lineTo(p+s*7,u+4);g.lineTo(p-s*3,u+4);g.closePath();g.fill();g.stroke()}
  g.fillStyle=C.cream;g.beginPath();g.rect(a,t,b-a,u-t);g.fill();g.stroke();g.restore();
}

// sliding doors in the middle of a car: they part to show the lit inside, wait, and close again
function doors(l,w,top,bottom){
  const q=(performance.now()/3200)%1,open=calm?1:q<.15?q/.15:q<.75?1:q<.9?(.9-q)/.15:0,leaf=l*.15,gap=leaf*open,h=bottom-top;
  tx.fillStyle='#fff1a8';tx.fillRect(-gap,top,gap*2,h);
  for(const x of[-gap-leaf,gap]){tx.fillStyle='#e9edf2';tx.fillRect(x,top,leaf,h);tx.strokeStyle='#14100c';tx.lineWidth=1;tx.strokeRect(x,top,leaf,h);tx.fillStyle='#27304d';tx.fillRect(x+leaf*.2,top+h*.14,leaf*.6,h*.3)}
  tx.strokeStyle='#14100c';tx.lineWidth=1.2;tx.strokeRect(-leaf*2,top,leaf*4,h);
}

// ── Trains: a small steam engine and its coaches, driving toward +x ──
function steam(each,l,w,color,ring,beat,z,halt,t){
  const ink=NIGHT?'#000':'#22160d',now=calm?0:performance.now()/1000,turn=t.turn||0; // the wheels go round only as far as the train has gone
  if(ring)each(()=>{tx.fillStyle=`rgba(${ring},${.35+beat*.3})`;tx.beginPath();tx.roundRect(-l/2-4,-w*.62-2,l+8,w*1.2+4,6);tx.fill()});
  if(t.moving&&z>=12)each(c=>{if(!c.nose)return; // smoke, drifting back over the coaches
    for(let i=0;i<4;i++){const f=(now*.55+i/4)%1;tx.fillStyle=NIGHT?`rgba(190,170,140,${.5*(1-f)})`:`rgba(250,244,228,${.95*(1-f)})`;tx.beginPath();tx.arc(l*.27-f*l*.7,-w*.74-f*w*.45,w*(.13+f*.24),0,7);tx.fill();if(!NIGHT){tx.strokeStyle=`rgba(51,36,26,${.45*(1-f)})`;tx.lineWidth=.7;tx.stroke()}}});
  const spin=Math.floor((turn%(Math.PI/3))/(Math.PI/18));
  each(c=>stamp([color,c.nose,c.tail,z>=14?spin:0,z>=14],l,w,()=>{
    tx.strokeStyle=ink;tx.lineWidth=z>=14?1.3:1.1;tx.lineJoin='round';tx.fillStyle=color;
    const wheel=(x,r)=>{tx.fillStyle=NIGHT?'#6e5a3c':'#efe2c0';tx.beginPath();tx.arc(x,w*.44-r,r,0,7);tx.fill();tx.stroke();if(z>=14){tx.beginPath();for(let i=0;i<3;i++){const g=spin*Math.PI/18+i*Math.PI/3,a=Math.cos(g)*r,b=Math.sin(g)*r;tx.moveTo(x-a,w*.44-r-b);tx.lineTo(x+a,w*.44-r+b)}tx.stroke()}};
    if(c.nose){
      tx.beginPath();tx.moveTo(l*.34,w*.18);tx.lineTo(l*.54,w*.42);tx.lineTo(l*.3,w*.42);tx.closePath();tx.fillStyle='#8a6b42';tx.fill();tx.stroke();
      tx.fillStyle=color;tx.beginPath();tx.rect(l*.21,-w*.62,l*.11,w*.42);tx.fill();tx.stroke();tx.beginPath();tx.moveTo(l*.16,-w*.76);tx.lineTo(l*.37,-w*.76);tx.lineTo(l*.32,-w*.58);tx.lineTo(l*.21,-w*.58);tx.closePath();tx.fill();tx.stroke();
      tx.beginPath();tx.roundRect(-l*.2,-w*.28,l*.6,w*.5,w*.14);tx.fill();tx.stroke();
      tx.beginPath();tx.arc(l*.03,-w*.28,w*.13,Math.PI,0);tx.fill();tx.stroke();
      tx.beginPath();tx.rect(-l*.48,-w*.5,l*.3,w*.72);tx.fill();tx.stroke();tx.fillStyle='#f7e3a6';tx.fillRect(-l*.41,-w*.36,l*.15,w*.26);
      tx.fillStyle=ink;tx.fillRect(-l*.52,-w*.58,l*.38,w*.11);
      tx.fillStyle='#fff3bf';tx.beginPath();tx.arc(l*.41,-w*.1,w*.09,0,7);tx.fill();tx.stroke();
      wheel(-l*.3,w*.2);wheel(-l*.02,w*.2);wheel(l*.22,w*.14);
    }else{
      tx.beginPath();tx.moveTo(-l*.47,-w*.4);tx.lineTo(l*.47,-w*.4);tx.lineTo(l*.47,w*.05);tx.quadraticCurveTo(l*.45,w*.24,l*.32,w*.24);tx.lineTo(-l*.32,w*.24);tx.quadraticCurveTo(-l*.45,w*.24,-l*.47,w*.05);tx.closePath();tx.fill();tx.stroke();
      tx.fillStyle='#f7e3a6';for(let i=0;i<3;i++)tx.fillRect(-l*.37+i*l*.27,-w*.27,l*.19,w*.25);
      tx.fillStyle=ink;tx.fillRect(-l*.5,-w*.48,l,w*.12);
      wheel(-l*.27,w*.16);wheel(l*.27,w*.16);
      tx.beginPath();tx.moveTo(l*.47,w*.15);tx.lineTo(l*.58,w*.15);tx.stroke();
    }
  }));
  if(halt)each(c=>{if(!c.nose)return; // standing at the platform: steam rises from the stack and hisses out by the wheels
    const puff=(x,y,r,a)=>{tx.beginPath();tx.arc(x,y,r,0,7);tx.fillStyle=NIGHT?`rgba(215,205,185,${a*.7})`:`rgba(255,252,242,${a})`;tx.fill();tx.strokeStyle=`rgba(51,36,26,${a*.55})`;tx.lineWidth=.8;tx.stroke()};
    for(let i=0;i<3;i++){const f=calm?(i+.5)/3:(now*.6+i/3)%1,fade=1-f*f;
      puff(l*.27+Math.sin(i*2.1)*w*.12*f,-w*.8-f*w*.85,w*(.15+f*.3),fade);
      for(const s of[-1,1])puff(l*.2+s*f*l*.3,w*.42+f*w*.14,w*(.1+f*.2),fade*.95)}
  });
}

// a polished streamliner with a bullet nose and a speed stripe
function streamliner(each,l,w,color,ring,beat,z,halt,t){
  const ink=pick('#39414a','#000'),shape=c=>{const x=l/2,t=-w*.46,b=w*.32;tx.beginPath();
    if(c.tail){tx.moveTo(-x+w*.5,t);tx.quadraticCurveTo(-x,t,-x,b)}else{tx.moveTo(-x,t);tx.lineTo(-x,b)}
    if(c.nose){tx.lineTo(x+w*.12,b);tx.quadraticCurveTo(x+w*.2,b-w*.34,x-w*.3,t+w*.12);tx.quadraticCurveTo(x-w*.6,t,x-w*.95,t)}else{tx.lineTo(x,b);tx.lineTo(x,t)}tx.closePath()};
  tx.lineJoin='round';
  if(z>=12)each(c=>{if(!c.nose)return;tx.strokeStyle=t.moving?pick('rgba(57,65,74,.35)','rgba(255,240,200,.35)'):'transparent';tx.lineWidth=1.2;tx.beginPath();for(const y of[-.36,-.05,.24]){tx.moveTo(-l*.5-w*.2,w*y);tx.lineTo(-l*.5-w*.2,w*y)}tx.stroke();
    const r=w*1.9,h=tx.createLinearGradient(l/2,0,l/2+r,0);h.addColorStop(0,'rgba(255,214,90,.75)');h.addColorStop(1,'rgba(255,214,90,0)');tx.fillStyle=h;tx.beginPath();tx.moveTo(l/2,-w*.05);tx.lineTo(l/2+r,-w*.5);tx.lineTo(l/2+r,w*.5);tx.lineTo(l/2,w*.15);tx.fill()});
  each(c=>{shape(c);if(ring){tx.strokeStyle=`rgba(${ring},.4)`;tx.lineWidth=8+beat*6;tx.stroke();tx.strokeStyle=`rgb(${ring})`;tx.lineWidth=5+beat;tx.stroke()}else{tx.strokeStyle=ink;tx.lineWidth=2.2;tx.stroke()}});
  each(c=>{stamp([color,c.nose,c.tail],l,w,()=>{
    tx.fillStyle=ink;for(const q of[-.28,.28]){tx.beginPath();tx.arc(l*q,w*.36,w*.12,0,7);tx.fill()}
    shape(c);tx.fillStyle=color;tx.fill();tx.strokeStyle=ink;tx.lineWidth=.9;tx.stroke();
    tx.fillStyle='#fff6df';tx.fillRect(-l/2+(c.tail?w*.12:0),w*.02,l-(c.tail?w*.12:0)-(c.nose?w*.02:0),w*.11);
    tx.fillStyle='#2b343c';const a=-l/2+(c.tail?w*.5:w*.12),b=l/2-(c.nose?w*.85:w*.12);tx.beginPath();tx.roundRect(a,-w*.31,b-a,w*.19,w*.09);tx.fill();
    if(c.nose){tx.fillStyle='#d8f2ff';tx.beginPath();tx.moveTo(l/2-w*.68,-w*.3);tx.lineTo(l/2-w*.36,-w*.24);tx.lineTo(l/2-w*.2,-w*.08);tx.lineTo(l/2-w*.68,-w*.08);tx.fill();tx.fillStyle='#ffe58a';tx.beginPath();tx.arc(l/2+w*.02,w*.08,w*.1,0,7);tx.fill()}
  });
    if(halt)doors(l,w,-w*.34,w*.28);
  });
}
