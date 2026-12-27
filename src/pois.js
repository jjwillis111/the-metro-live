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
  gavel:[['t','M14 13.2l3.8 3.8L7.2 27.6a2.7 2.7 0 0 1-3.8-3.8Z'],['t','M15 6L25 16 20 21 10 11Z'],['y','M16.5 1.5L20.5 5.5 9.5 16.5 5.5 12.5ZM25.5 10.5L29.5 14.5 18.5 25.5 14.5 21.5Z'],['s','M16 27H30V30.5H16Z']],
  quill:[['w','M28 2Q14 4 10 15L8 24L15 20Q27 14 28 2Z'],['s','M28 2Q18 9 8 24L7 27L9.500 25Q17 13 28 2Z'],['k','M12 23H24V30H12Z'],['s','M11 21.500H25V24H11Z']],
  cupola:[['r','M4 20H28V30H4Z'],['w','M10 14H22V20H10ZM12 9H20V14H12Z'],['g','M11 9Q16 1 21 9Z'],['y','M15.400 1h1.200v4h-1.200Z'],['d','M7 23h3v4H7ZM14.500 23h3v7h-3ZM22 23h3v4h-3ZM14.700 10h2.600v4h-2.600Z']],
  bluejay:[['k','M4 30L12 21 15 24 8 31.500Z'],['b','M1.500 27L11 18 14 22 4.500 30.500Z'],['k','M16 27h1.400v4.500H16ZM20.500 26.500h1.400v5h-1.400Z'],['b','M9 20Q10 12 15 9L11 1.500 21 6Q27 7 27 12Q28 16 27 19Q26 27 18 28Q9 28 9 20Z'],['w','M27 15.500Q27.500 26 18 28Q15 26 18 23Q22 20 22 16Z'],['w','M20 9.500Q24 8 27 11.500L27 15Q23 17 19 15Q18 12 20 9.500Z'],['k','M26.500 10.500L32 13.500 26.500 15.500Z'],['k','M14 10.500Q14.500 19 27.500 16.500L27 18.500Q13 22 12.500 11.500ZM20 11.500h7v1.600h-7Z'],['k',disc(22.500,12,1.800)],['w',disc(22,11.500,.6)],['b','M9.500 19Q14 13.500 20 18Q18 24 11 24Z'],['b','M10.500 18.500Q15 14.500 19 18.500Q17 22.500 11.500 22.500Z'],['w','M11.500 20.200l6.500-1.700.400 1.400-6.500 1.700Z']],
  scroll:[['c','M7 5H25V27H7Z'],['s','M4 2H28V7H4ZM4 25H28V30H4Z'],['k','M10 10.5h12v1.600H10ZM10 14h12v1.600H10ZM10 17.500h7v1.600h-7Z'],['g','M18 21l-1.500 9 4-2.500 4 2.500-1.500-9Z'],['y',disc(20.500,21,4.200)],['g',disc(20.500,21,1.800)]],
  laptop:[['s','M5 5H27V22H5Z'],['d','M7 7H25V20H7Z'],['y','M13 9.500L14.500 11 12 13.500 14.500 16 13 17.500 9 13.500ZM19 9.500L23 13.500 19 17.500 17.500 16 20 13.500 17.500 11Z'],['c','M1 23H31L29 27H3Z'],['s','M12.500 23h7v1.600h-7Z']],
  masks:[['y','M2 5q8 3 15 0v9q-1 9-7.500 11Q3 23 2 14Z'],['b','M15 11q8 3 15 0v9q-1 9-7.500 11Q16 29 15 20Z'],['d',disc(6.500,12,1.700)+disc(12.500,12,1.700)+'M5.500 17q4 5 8 0Z'+disc(19.500,18,1.700)+disc(25.500,18,1.700)+'M18.500 26q4-5 8 0Z']],
  arena:[['s',disc(16,18,15,11)],['r',disc(16,17,11,7.500)],['y',disc(16,17,6.500,4)],['c','M3 9h2v9H3ZM27 9h2v9h-2ZM15 2h2v7h-2Z'],['b','M17 2h6l-2 2.500 2 2.500h-6Z']],
  marquee:[['r','M3 7H29V23H3Z'],['y','M7 2H25V7H7Z'],['w','M7 11H25V19H7Z'],['d','M9 13h14v1.500H9ZM11 16h10v1.500H11Z'],['y',[6,11,16,21,26].map(x=>disc(x,25.500,1.600)+disc(x,9,.9)).join('')],['s','M6 27H9V31H6ZM23 27h3v4h-3Z']],
  curtain:[['y','M2 2H30V6H2Z'],['t','M3 26H29V30H3Z'],['r','M4 6H15Q14 19 4 26ZM28 6H17Q18 19 28 26Z'],['q','M4 6h4Q8 15 4 22ZM28 6h-4q0 9 4 16Z'],['y',disc(6.500,19,1.500)+disc(25.500,19,1.500)]],
  tophat:[['k','M8 4H24L23 23H9Z'],['r','M8.700 17H23.300L23.100 21H8.900Z'],['k','M2 23Q16 19 30 23Q27 29 16 29T2 23Z'],['w','M11 6h2v9h-2Z']],
  mic:[['s',disc(16,9.500,7.500)],['k','M10 7h12v1.500H10ZM10 11h12v1.500H10Z'],['y','M11.500 15.500h9L18 22h-4Z'],['s','M15 22h2v6h-2ZM9 28h14v3H9Z']],
  ticket:[['y','M2 8H30V13a3 3 0 0 0 0 6V24H2V19a3 3 0 0 0 0-6Z'],['r','M17 11.500l1.5 3 3.3.4-2.4 2.3.7 3.3-3.1-1.7-3.1 1.7.7-3.3-2.4-2.3 3.3-.4Z'],['k','M7 10h1.400v2.500H7ZM7 14.800h1.400v2.500H7ZM7 19.500h1.400V22H7Z']],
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
