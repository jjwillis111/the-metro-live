// ── Places that show only close up (data/pois.json, tools/pois.py) ────
// Hospitals, courthouses, police, libraries and schools have one sign per kind; each satellite campus and theatre
// has its own drawing; each embassy flies its flag (data/flags.json, tools/flags.js). Off with "Places".
const plate=(c,r=7)=>[c,`M${2+r} 2H${30-r}Q30 2 30 ${2+r}V${30-r}Q30 30 ${30-r} 30H${2+r}Q2 30 2 ${30-r}V${2+r}Q2 2 ${2+r} 2Z`];
for(const[k,v]of Object.entries({
  hospital:[plate('r'),['w','M8 7h5v6.500h6V7h5v18h-5v-7h-6v7H8Z']],
  library:[plate('b'),['w','M6 9q5-2 9.300 1.500V25Q11 22 6 23.500ZM26 9q-5-2-9.300 1.500V25q4.300-3 9.300-1.500Z']],
  police:[['k','M16 1.500L29 6V16Q28 26 16 31Q4 26 3 16V6Z'],['y','M16 8l2.300 5 5.400.6-4 3.700 1.100 5.300L16 19.900l-4.800 2.700 1.100-5.300-4-3.700 5.400-.6Z']],
  court:[plate('t'),['w','M15 6h2v18h-2ZM7 9h18v1.800H7ZM10 24h12v2.400H10ZM8.500 10.500L12.800 18H4.200ZM23.500 10.500L27.800 18H19.200Z'],['w','M4.200 18a4.300 2.800 0 0 0 8.600 0ZM19.200 18a4.300 2.800 0 0 0 8.600 0Z']],
  school:[plate('o'),['w','M16 5.500L27 13.500H24.500V26H7.500V13.500H5Z'],['o','M13.800 19h4.400v7h-4.400Z'+disc(16,14,2.300)]],
  lawbooks:[['r','M4 21H27V28H4Z'],['b','M6 14H29V21H6Z'],['g','M3 7H24V14H3Z'],['y','M7 7h2v7H7ZM24 14h2v7h-2ZM8 21h2v7H8Z'],['w','M11 9.500h10v2H11ZM10 16.500h11v2H10ZM13 23.500h10v2H13Z']],
  gavel:[['t','M13 3L24 14L20 18L9 7Z'],['y','M11 2l3.500 3.500-7 7L4 9ZM21.500 12.500L25 16l-7 7-3.500-3.500Z'],['t','M12.500 13.500l3 3L6 27q-3 1-3-2Z'],['s','M15 26H29V30H15Z']],
  quill:[['w','M28 2Q14 4 10 15L8 24L15 20Q27 14 28 2Z'],['s','M28 2Q18 9 8 24L7 27L9.500 25Q17 13 28 2Z'],['k','M12 23H24V30H12Z'],['s','M11 21.500H25V24H11Z']],
  cupola:[['r','M4 20H28V30H4Z'],['w','M10 14H22V20H10ZM12 9H20V14H12Z'],['g','M11 9Q16 1 21 9Z'],['y','M15.400 1h1.200v4h-1.200Z'],['d','M7 23h3v4H7ZM14.500 23h3v7h-3ZM22 23h3v4h-3ZM14.700 10h2.600v4h-2.600Z']],
  globe:[['b',disc(16,14,11.500)],['g','M9 7q5-3 7 0t-2 5-5 0-2-2ZM18 14q6-2 7 2t-4 7q-4 0-2-4Z'],['y','M15 25h2v4h-2ZM9 28.500H23V31H9Z']],
  skyline:[['c','M3 14H10V29H3Z'],['b','M11 4H20V29H11Z'],['s','M21 10H29V29H21Z'],['w','M13 7h2v2h-2ZM16 7h2v2h-2ZM13 11h2v2h-2ZM16 11h2v2h-2ZM13 15h2v2h-2ZM16 15h2v2h-2Z'],['d','M5 17h3v2H5ZM23 13h4v2h-4ZM23 18h4v2h-4ZM14 24h3v5h-3Z'],['h','M1 28H31V31H1Z']],
  gem:[['r','M7 5H25L31 13L16 30L1 13Z'],['o','M7 5L11 13H1ZM25 5L21 13H31ZM11 13H21L16 30Z'],['y','M7 5H25L21 13H11Z']],
  masks:[['y','M2 5q8 3 15 0v9q-1 9-7.500 11Q3 23 2 14Z'],['b','M15 11q8 3 15 0v9q-1 9-7.500 11Q16 29 15 20Z'],['d',disc(6.500,12,1.700)+disc(12.500,12,1.700)+'M5.500 17q4 5 8 0Z'+disc(19.500,18,1.700)+disc(25.500,18,1.700)+'M18.500 26q4-5 8 0Z']],
  arena:[['s',disc(16,18,15,11)],['r',disc(16,17,11,7.500)],['y',disc(16,17,6.500,4)],['c','M3 9h2v9H3ZM27 9h2v9h-2ZM15 2h2v7h-2Z'],['b','M17 2h6l-2 2.500 2 2.500h-6Z']],
  marquee:[['r','M3 7H29V23H3Z'],['y','M7 2H25V7H7Z'],['w','M7 11H25V19H7Z'],['d','M9 13h14v1.500H9ZM11 16h10v1.500H11Z'],['y',[6,11,16,21,26].map(x=>disc(x,25.500,1.600)+disc(x,9,.9)).join('')],['s','M6 27H9V31H6ZM23 27h3v4h-3Z']],
  curtain:[['y','M2 2H30V6H2Z'],['t','M3 26H29V30H3Z'],['r','M4 6H15Q14 19 4 26ZM28 6H17Q18 19 28 26Z'],['q','M4 6h4Q8 15 4 22ZM28 6h-4q0 9 4 16Z'],['y',disc(6.500,19,1.500)+disc(25.500,19,1.500)]],
  tophat:[['k','M8 4H24L23 23H9Z'],['r','M8.700 17H23.300L23.100 21H8.900Z'],['k','M2 23Q16 19 30 23Q27 29 16 29T2 23Z'],['w','M11 6h2v9h-2Z']],
  mic:[['s',disc(16,9.500,7.500)],['k','M10 7h12v1.500H10ZM10 11h12v1.500H10Z'],['y','M11.500 15.500h9L18 22h-4Z'],['s','M15 22h2v6h-2ZM9 28h14v3H9Z']],
  spot:[['y','M13 12L2 30H22Z'],['k','M11 3L25 9L20 19L8 11Z'],['s','M8 11L20 19L18 21L7 13ZM20 2h2v6h-2Z'],['w',disc(12,29,9,2.500)]],
  reel:[['s',disc(16,16,13.500)],['d',disc(16,8.500,3.600)+disc(23,13.700,3.600)+disc(20.400,22,3.600)+disc(11.600,22,3.600)+disc(9,13.700,3.600)],['r',disc(16,16,2.500)]],
  violin:[['t','M16 11q7 0 6.500 5 -.5 2-2.500 2.500 4 1.500 4 6Q23 31 16 31T8 24.500q0-4.500 4-6-2-.5-2.500-2.500Q9 11 16 11Z'],['k','M14.900 1h2.200v21h-2.200Z'],['y',disc(16,2.500,2)+'M13 23h6v1.600h-6Z'],['d','M11.500 20q1.500 3 0 6l1 .3q1.500-3 0-6.500ZM20.500 20q-1.500 3 0 6l-1 .3q-1.500-3 0-6.500Z']],
}))ART[k]=v.map(([c,d])=>[INK[c],new Path2D(d)]);

// [first zoom that shows it, zoom that names it, size on screen]
const POIS={h:[15,15.5,24],c:[15.5,15.5,32],t:[15.5,15.5,32],j:[16,16,21],p:[16,16,21],l:[16,16,21],e:[16,17,22],s:[16.5,17,18]};
const SIGN_OF={h:'hospital',j:'court',p:'police',l:'library',s:'school'};
const flags=new Image();flags.onload=()=>drawLabels();flags.src=GEO.FLAGS.img;
// A name goes straight under its own sign (or, for all but flags, straight over it), or not at all: set to one side
// in a crowd it reads as the next one's.
// A tap on a sign says what it is.
function underSign(g,name,x,y,r,fs,fill,test,mark,over){
  const cut=[...name.matchAll(/[ -]/g)].map(m=>m.index+1).sort((a,b)=>Math.abs(a-name.length/2)-Math.abs(b-name.length/2))[0];
  for(const lines of[[name],cut?[name.slice(0,cut).trim(),name.slice(cut).trim()]:null]){
    if(!lines)continue;
    const w=Math.max(...lines.map(l=>g.measureText(l).width)),h=lines.length*fs*1.08;
    const top=(over?[y+r+4,y-r-4-h]:[y+r+4]).find(t=>test(x-w/2-2,t,x+w/2+2,t+h)<=2);
    if(top===undefined)continue;
    mark(x-w/2-4,top,x+w/2+4,top+h+2,2);
    lines.forEach((t,i)=>{const lw=g.measureText(t).width,b=top+fs*1.08*(i+.5)+mid(g,t);g.lineWidth=3.5;g.strokeStyle=T.halo;g.strokeText(t,x-lw/2,b);g.fillStyle=fill;g.fillText(t,x-lw/2,b)});
    return;
  }
}
let hits=[]; // the signs on the map now, for tapping
map.on('click',e=>{
  if(!labelsOn.places)return;
  const p=map.latLngToContainerPoint(e.latlng);let best=null,near=1e9;
  for(const s of hits){if(map.getZoom()<15)break;const d=p.distanceTo(map.latLngToContainerPoint(s.ll));if(d<s.r&&d<near){near=d;best=s}}
  if(best){const el=document.createElement('b');el.textContent=best.name;L.popup({autoPan:false,offset:[0,-8]}).setLatLng(best.ll).setContent(el).openOn(map)}
});
// Called from labelling(): the signs go down before the street names (there are many places to write a street's name,
// only one for a hospital); their own names are returned, to be written after the streets where there is room.
function* closeUps({kinds,g,z,at,W,H,px,py,test,mark}){
  const names=[];hits=[];
  if(!labelsOn.places)return names;
  let n=0;
  for(const k of kinds){
    const[from,named,size]=POIS[k];if(z<from)continue;
    const s=size*(z>=17?1.15:1)*(innerWidth<600?.92:1),flag=k==='e',w=flag?s*1.15:s,h=flag?s*.84:s;
    for(const[name,lat,lng,art]of GEO.POIS[k]){
      const p=at(lat,lng);if(p[0]<-w||p[1]<-h||p[0]>W+w||p[1]>H+h)continue;
      // its own spot, or right beside it: never far, so that it still says where the place is
      let spot;
      for(const[dx,dy]of[[0,0],[0,-.7],[0,.7],[-.7,0],[.7,0],[-.8,-.8],[.8,-.8],[-.8,.8],[.8,.8]]){const x=p[0]+dx*w,y=p[1]+dy*h;if(test(x-w/2-1,y-h/2-1,x+w/2+1,y+h/2+1)<=2){spot=[x,y];break}}
      if(!spot)continue;
      const[x,y]=spot;mark(x-w/2,y-h/2,x+w/2,y+h/2,2);
      if(flag){const i=GEO.FLAGS.codes.indexOf(art);if(i<0||!flags.width)continue;
        g.fillStyle='rgba(20,12,30,.6)';g.fillRect(x-w/2-1,y-h/2-1,w+2,h+2);g.drawImage(flags,i%16*64,(i/16|0)*48,64,48,x-w/2,y-h/2,w,h)}
      else paint(g,SIGN_OF[k]||art,x,y,s);
      placed.places++;hits.push({ll:map.containerPointToLatLng([x-px,y-py]),r:Math.max(14,w/2+3),name});
      if(z>=named)names.push([name,x,y,h/2,!flag,'hct'.includes(k)]);
      if(!(++n&15))yield;
    }
  }
  return names;
}
