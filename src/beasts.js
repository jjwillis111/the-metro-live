// ── The edges of the map: how far it goes, and the creatures that live beyond the last stations ──
// The furthest out it zooms is just far enough to fit every line, Ashburn included.
const REACH=L.latLngBounds(stations.map(s=>s.pos));
function fence(){
  const least=Math.max(9,Math.min(11,map.getBoundsZoom(REACH)));
  map.setMinZoom(least);if(map.getZoom()<least)map.setZoom(least,{animate:false});
}
map.options.maxBoundsViscosity=1;
map.setMaxBounds(L.latLngBounds([38.62,-77.66],[39.28,-76.64]));
fence();map.on('resize',fence);

// Beyond the last stations, as old map makers filled the parts they hadn't explored. Each map has its own
// set, from its own time. Drawn in a 100 by 100 box; each part is [colour, path], '' being a line only.
const circle=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const eyes=(x,y,r=3.5)=>[['eye',circle(x,y,r)],['ink',circle(x+.8,y,r*.45)]];
const spark=(x,y,r)=>`M${x} ${y-r}L${x+r*.28} ${y-r*.28}L${x+r} ${y}L${x+r*.28} ${y+r*.28}L${x} ${y+r}L${x-r*.28} ${y+r*.28}L${x-r} ${y}L${x-r*.28} ${y-r*.28}Z`;
const sea=y=>`M2 ${y}q8-6 16 0t16 0 16 0 16 0 16 0 16 0`;
const SNALLY=[
    ['wing','M46 46Q30 8 2 14Q14 22 12 32Q22 28 24 40Q34 36 36 50ZM54 46Q70 8 98 14Q86 22 88 32Q78 28 76 40Q66 36 64 50Z'],
    ['body','M50 30Q64 32 64 50Q64 70 50 74Q36 70 36 50Q36 32 50 30Z'],['belly','M50 44Q58 48 57 60Q55 68 50 70Q45 68 43 60Q42 48 50 44Z'],
    ['','M42 70Q36 84 22 84Q16 84 18 78M48 74Q46 90 34 94M52 74Q56 92 70 92Q78 90 74 84M58 70Q66 82 80 80'],
    ['body','M38 22Q50 10 62 22Q62 36 50 38Q38 36 38 22Z'],['beak','M44 28L50 44L56 28Z'],['eye','M46 23a4 4 0 1 0 8 0a4 4 0 1 0-8 0'],['ink','M48.5 23a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0'],['beak','M40 18L36 6L46 14ZM60 18L64 6L54 14Z']]; // Maryland's winged, tentacled bird-dragon
const GOATMAN=[
    ['belly','M36 96L40 74L48 74L46 96ZM64 96L60 74L52 74L54 96Z'],['body','M34 46Q50 38 66 46L62 76Q50 82 38 76Z'],['','M35 50Q22 58 20 70M65 50Q78 56 82 44'],
    ['beak','M36 22Q14 22 14 6Q22 0 26 8Q20 8 22 14Q28 18 40 14ZM64 22Q86 22 86 6Q78 0 74 8Q80 8 78 14Q72 18 60 14Z'],
    ['wing','M36 26L20 28Q28 36 40 34ZM64 26L80 28Q72 36 60 34Z'],['body','M36 18Q50 8 64 18Q64 34 56 42Q50 48 44 42Q36 34 36 18Z'],['belly','M43 34Q50 30 57 34Q56 44 50 46Q44 44 43 34Z'],
    ['eye','M40 24a4 3 0 1 0 8 0a4 3 0 1 0-8 0M52 24a4 3 0 1 0 8 0a4 3 0 1 0-8 0'],['ink','M42.6 24h2.8v2h-2.8ZM54.6 24h2.8v2h-2.8ZM46 38h2v2h-2ZM52 38h2v2h-2Z'],['wing','M46 45L50 58L54 45Z']]; // of Prince George's County
const BUNNY=[
    ['body','M38 30Q26 2 38 2Q48 4 46 30ZM62 30Q74 2 62 2Q52 4 54 30Z'],['wing','M39 26Q32 8 38 7Q43 9 43 26ZM61 26Q68 8 62 7Q57 9 57 26Z'],
    ['body','M32 50Q32 28 50 28Q68 28 68 50Q66 62 50 62Q34 62 32 50Z'],['eye','M40 42a4 5 0 1 0 8 0a4 5 0 1 0-8 0M52 42a4 5 0 1 0 8 0a4 5 0 1 0-8 0'],['ink','M42 43a2 2 0 1 0 4 0a2 2 0 1 0-4 0M54 43a2 2 0 1 0 4 0a2 2 0 1 0-4 0M46 51h8l-4 4Z'],
    ['','M50 55V58M44 58Q50 62 56 58M36 50L20 48M36 54L22 58M64 50L80 48M64 54L78 58'],['body','M36 62Q50 56 64 62L70 94H30Z'],['belly','M50 66Q60 72 58 88H42Q40 72 50 66Z'],['belly','M26 94a8 4 0 1 0 16 0a8 4 0 1 0-16 0M58 94a8 4 0 1 0 16 0a8 4 0 1 0-16 0']]; // of Fairfax County
const SERPENT=[
    ['body','M6 74Q8 46 22 46Q36 46 38 74L30 74Q29 58 22 58Q15 58 14 74ZM42 74Q44 52 56 52Q68 52 70 74L62 74Q61 63 56 63Q51 63 50 74Z'],
    ['body','M72 74Q70 40 76 26Q82 14 94 18Q100 26 94 32L84 32Q82 50 84 74Z'],['beak','M20 46L24 36L28 46ZM54 52L58 43L62 52ZM74 30L66 22L76 22Z'],
    ['eye','M83 23a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0'],['ink','M85.5 23a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0'],['','M96 29Q102 34 98 40M2 76q8-6 16 0t16 0 16 0 16 0 16 0 16 0M12 86q8-6 16 0t16 0 16 0 16 0 16 0']]; // Chessie, the Chesapeake's sea serpent
const DRAGON=[
    ['wing','M44 46Q40 10 72 6Q64 16 72 22Q62 24 66 36Q56 34 56 50Z'],['body','M18 62Q28 42 52 44Q74 46 72 66Q68 80 46 80Q22 80 18 62Z'],['belly','M26 68Q44 76 66 68Q60 80 46 80Q32 80 26 68Z'],
    ['body','M62 52Q66 30 80 26Q96 24 96 36L82 40Q76 44 76 60Z'],['beak','M78 27L76 14L86 25ZM36 46L40 36L46 45ZM24 54L22 42L34 49Z'],
    ['','M20 66Q2 70 4 54Q6 44 14 48M32 78L28 92H38M56 78L58 92H68M96 36Q100 44 92 46'],['eye','M82 31a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0'],['ink','M84.5 31a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0']];
const WIND=[
    ['belly','M20 40Q8 22 30 20Q34 4 52 12Q74 6 72 26Q90 34 76 50Q82 68 60 66Q48 78 34 66Q12 68 20 40Z'],['body','M30 36Q32 22 48 22Q64 22 64 42Q62 60 46 60Q30 58 30 36Z'],
    ['wing','M36 44a6 5 0 1 0 12 0a6 5 0 1 0-12 0'],['','M38 34q4-4 8 0M52 34q4-4 8 0M54 52a4 4 0 1 0 8 0a4 4 0 1 0-8 0M68 56Q80 66 96 62M64 62Q72 80 92 82M70 50Q84 52 98 46']];
// 1801: the sea and the unknown
const SURVEYSHIP=[['wood','M10 66H92L82 84H22Z'],['wood','M10 66L6 52H26L28 66Z'],['','M30 66V14M52 66V6M74 66V20M92 66L99 56'],
  ['paper','M18 20Q34 24 42 20Q38 34 42 46Q30 42 18 46Q24 34 18 20ZM40 12Q56 16 64 12Q60 30 64 48Q52 44 40 48Q46 30 40 12ZM66 26Q76 29 82 26Q80 36 82 48Q74 45 66 48Q70 37 66 26Z'],['wing','M52 6L66 9L52 13Z'],['',sea(88)+sea(95)]];
const KRAKEN=[['body','M32 44Q28 10 50 10Q72 10 68 44Q66 56 50 56Q34 56 32 44Z'],...eyes(43,38,4.5),...eyes(57,38,4.5),
  ['body','M36 50Q20 56 16 72Q12 84 4 76Q8 92 20 84Q28 70 40 56ZM44 54Q34 70 38 84Q40 94 30 94Q48 100 48 82Q46 70 52 56ZM56 54Q68 68 62 82Q58 94 74 90Q64 88 70 80Q74 66 62 52ZM64 48Q82 54 84 68Q86 80 98 72Q94 90 80 80Q74 66 60 56Z'],['',sea(96)]];
// 1926: the age of the airship
const ZEPPELIN=[['metal','M4 44Q12 24 50 24Q86 24 94 44Q86 64 50 64Q12 64 4 44Z'],['wing','M86 36L99 22V42ZM86 52L99 66V46Z'],['','M24 27Q18 44 24 61M46 24Q40 44 46 64M68 26Q62 44 68 62M36 63L42 74M66 63L60 74'],['body','M38 73H64L60 82H42Z'],['eye','M44 75h4v4h-4ZM51 75h4v4h-4ZM58 75h3v4h-3Z']];
const BIPLANE=[['wing','M14 26H80Q86 30 80 34H14Q8 30 14 26Z'],['','M24 34V60M44 34V50M66 34V60M24 36L44 52M66 36L44 52'],['body','M18 48H70L92 42V54L70 62H26Q14 58 18 48Z'],['wing','M84 44L90 26H98L94 46Z'],['wing','M12 60H78Q84 64 78 68H12Q6 64 12 60Z'],['ink',circle(32,76,7)+circle(58,76,7)],['eye',circle(32,76,2.5)+circle(58,76,2.5)],['','M30 68L32 76M56 68L58 76M14 36V74'],['beak','M46 48Q46 36 54 38Q60 40 58 48Z']];
const BALLOON=[['wing','M50 4Q84 6 82 36Q80 54 60 70H40Q20 54 18 36Q16 6 50 4Z'],['belly','M50 4Q68 12 64 38Q62 56 55 70H45Q38 56 36 38Q32 12 50 4Z'],['','M42 70L44 82M58 70L56 82M50 70V82'],['wood','M41 82H59L56 94H44Z']];
// 1950s: tomorrow, and after the bomb
const FUTURE=[['metal','M6 82Q6 54 30 54Q54 54 54 82Z'],['belly','M52 82Q52 62 70 62Q90 62 90 82Z'],['','M12 68H48M22 57Q18 68 18 82M40 57Q44 68 44 82M58 72H86'],['wing','M58 82L62 28H66L70 82Z'],['body','M46 30Q46 20 64 20Q82 20 82 30Q82 36 64 36Q46 36 46 30Z'],['eye','M52 27h6v4h-6ZM61 27h6v4h-6ZM70 27h6v4h-6Z'],['','M64 20V6M2 46Q30 34 62 48Q84 56 98 44'],['beak',circle(64,5,3.5)],['wing','M22 40H34Q38 42 34 45H22Q18 42 22 40Z'],['ink','M2 82H98V88H2Z']];
const ROCKET=[['metal','M50 2Q70 22 66 66H34Q30 22 50 2Z'],['wing','M36 48L18 78L36 70ZM64 48L82 78L64 70ZM46 52H54V80H46Z'],['body',circle(50,30,9)],['eye',circle(50,30,5)],['ink','M38 66H62L58 72H42Z'],['beak','M42 74Q36 88 50 98Q64 88 58 74Z'],['belly','M46 74Q44 84 50 90Q56 84 54 74Z'],['ink',spark(14,22,6)+spark(86,14,5)+spark(88,48,4)]];
const SAUCER=[['body','M32 42Q34 18 50 18Q66 18 68 42Z'],['eye','M40 32Q42 24 50 23'],['metal','M4 52Q18 40 50 40Q82 40 96 52Q82 66 50 66Q18 66 4 52Z'],['beak',circle(20,53,4)+circle(35,57,4)+circle(50,58,4)+circle(65,57,4)+circle(80,53,4)],['belly','M36 66L22 96H78L64 66Z'],['','M50 18V6'],['wing',circle(50,6,4)]];
const WASTES=[['beak','M2 84Q24 74 50 82Q76 90 98 80V94H2Z'],['body','M20 84V34Q20 26 26 26Q32 26 32 34V54H38V44Q38 40 42 40Q46 40 46 44V58Q46 64 40 64H32V84Z'],['body','M20 66H14Q8 66 8 58V48Q8 44 11 44Q14 44 14 48V58H20Z'],['metal','M62 54H86V82H62Z'],['beak','M62 60H86V76H62Z'],['ink',circle(74,68,2.5)+'M74 68L70 61H78ZM74 68L82 70L78 76ZM74 68L70 76L66 70Z'],['body','M66 54Q62 40 72 46Q70 34 80 42Q90 38 82 54Z'],['','M52 24a14 6 0 1 0 28 0a14 6 0 1 0-28 0M59 13a7 14 60 1 0 14 22a7 14 60 1 0-14-22M73 13a7 14-60 1 0-14 22a7 14-60 1 0 14-22'],['wing',circle(66,24,4)]];
const DINO=[['body','M8 76Q22 70 30 58Q38 42 56 44Q66 46 68 40L72 16Q76 6 88 10Q96 14 92 22L82 24Q80 46 76 62Q74 70 68 72V88H60V74H44V88H36V70Q24 82 8 76Z'],['belly','M40 68Q52 72 70 62Q70 70 62 72H46Z'],...eyes(84,16,3),['','M82 22Q88 24 92 21'],['ink','M28 90H76V95H28Z'],['wing','M2 36H34V50H2Z'],['','M18 50V94'],['eye',spark(10,43,4)+spark(26,43,4)]];
const ROBOT=[['metal','M32 14H68V40H32Z'],...eyes(42,26,5),...eyes(58,26,5),['','M50 14V4M42 34H58'],['wing',circle(50,4,3.5)],['body','M26 44H74L68 78H32Z'],['belly','M38 50H62V64H38Z'],['','M41 60L47 54L53 58L59 52'],['','M26 48L10 58V72M74 48L90 36V22'],['metal',circle(10,76,5)+circle(90,18,5)],['metal','M36 78H44V92H32V88H36ZM56 78H64V88H68V92H56Z']];
// today: deep space
const SATELLITE=[['body','M38 40H62V62H38Z'],['wing','M4 42H32V60H4ZM68 42H96V60H68Z'],['','M32 51H38M62 51H68M13 42V60M22 42V60M77 42V60M86 42V60M50 40V28M38 22Q50 34 62 22'],['eye',circle(50,51,5)],['',circle(50,28,2.5)+spark(16,16,6)+spark(84,84,5)]];
const SATURN=[['body',circle(50,50,24)],['','M29 40Q50 46 71 40M27 55Q50 61 73 55'],['','M28 58Q2 70 6 74Q14 82 52 68Q92 52 96 36Q98 26 72 32'],['eye',spark(14,24,7)+spark(86,76,6)+circle(78,14,2)]];
const COMET=[['body',circle(70,70,14)],['eye',circle(70,70,6)],['','M60 60L8 10M58 70L6 40M70 58L40 6M62 76L26 62'],['wing',spark(20,76,6)+spark(84,22,7)]];
const ASTRONAUT=[['body',circle(50,28,19)],['wing','M38 28Q40 16 50 16Q62 16 62 28Q60 38 50 38Q40 38 38 28Z'],['body','M36 48Q50 42 64 48L66 70H58V90H52V74H48V90H42V70H34Z'],['body','M36 50L18 40L14 48L34 64ZM64 50L82 62L78 70L66 66Z'],['eye','M45 54h10v8H45Z'],['','M64 56Q92 52 90 20Q88 6 98 2'],['',spark(14,16,6)+spark(20,82,4)]];
const DIPPER=[['','M6 24L24 30L40 40L54 52L58 74L84 80L90 56L54 52'],['eye',spark(6,24,6)+spark(24,30,6)+spark(40,40,6)+spark(54,52,6)+spark(58,74,7)+spark(84,80,7)+spark(90,56,7)]];
const ORION=[['','M26 14L42 46L30 86M72 20L58 52L76 82M42 46L50 49L58 52M26 14L50 4L72 20'],['eye',spark(26,14,8)+spark(72,20,6)+spark(42,46,5)+spark(50,49,5)+spark(58,52,5)+spark(30,86,6)+spark(76,82,8)+spark(50,4,3)]];

// where each one lives: beyond the ends of the lines, north-west round to north
// a phone is tall and narrow, so there they sit above and below the lines instead
const SPOTS=innerWidth<600?[[39.21,-77.37],[39.21,-76.84],[38.66,-77.36],[38.6,-77.09],[38.66,-76.83],[39.215,-77.07]]
  :[[39.095,-77.375],[39.045,-76.79],[38.79,-77.385],[38.73,-77.033],[38.765,-76.77],[39.145,-76.97]];
const SETS={
  modern:[['Satellite',SATELLITE],['Saturn',SATURN],['Orion',ORION],['Comet',COMET],['Big Dipper',DIPPER],['Spacewalk',ASTRONAUT]],
  pictorial:[['The Snallygaster',SNALLY],['The Goatman',GOATMAN],['The Bunny Man',BUNNY],['Balloon Ascent',BALLOON],['The Barnstormer',BIPLANE],['The Airship',ZEPPELIN]],
  survey:[['Here be Dragons',DRAGON],['Terra Incognita',WIND],['A Survey Ship',SURVEYSHIP],['Sea Serpent',SERPENT],['The Kraken',KRAKEN],['The North Wind',WIND]],
  fifties:[['Futureville',FUTURE],['Moon Rocket',ROCKET],['Atomic Wastes',WASTES],['Dinoland',DINO],['Flying Saucer',SAUCER],['Robot Ranch',ROBOT]]};
// survey repeats the wind only once: its empty north-east is left to the lettering
SETS.survey[1]=['Terra Incognita',[]];
const BEASTS=SETS[LOOK].map(([name,art],i)=>[name,...SPOTS[i],art]);
// each map draws in its own hand
const BEASTART=(()=>{
  const night=NIGHT||LOOK==='modern';
  if(LOOK==='modern')return{line:'#5fd7c8',width:1.6,text:'#7fbfb6',fill:{eye:'#c9fff6',wing:'#1b4a52'}};
  if(LOOK==='survey'){const ink=night?'#c79f72':'#4a3222',paper=night?'#000':'#e3c79c';return{line:ink,width:1.4,text:ink,
    fill:{paper,body:night?'#2a1f14':'#c9a878',belly:paper,wing:night?'#4a3524':'#a98457',beak:paper,wood:night?'#5a4029':'#8a6841',eye:paper,ink}}}
  if(LOOK==='fifties')return{line:night?'#000':'#2f3a44',width:2,misprint:night?'#e8705c':'#e2513d',text:night?'#e8b9a0':'#a8432c',
    fill:{body:'#2f8f8a',wing:'#e2513d',belly:'#f3d98b',beak:'#f08a3c',eye:'#fff6df',ink:'#22160d',metal:'#b9c8cc'}};
  return{line:night?'#000':'#22160d',width:1.8,text:night?'#d9c9a4':'#6b3f2a',
    fill:{body:'#7a9a62',wing:'#b4553f',belly:'#e8cf96',beak:'#d9a441',eye:'#fffaf0',ink:'#22160d',metal:'#b8b3a2',wood:'#8a5a3a',paper:'#fffaf0'}};
})();
map.createPane('beasts').style.cssText+='z-index:170;pointer-events:none';
// Where a map has real period engravings, they are printed straight onto it and grow with it, like the
// pictures on an old chart. Each is [file, latitude, longitude, width in degrees of longitude, height / width].
// A phone is tall and narrow, so there they sit above and below the lines.
const PRINTS=innerWidth<600?{
  survey:[['woodcut',39.225,-77.29,.34,.55],['oldwind',39.24,-76.9,.17,1.3],['serpent',38.66,-77.27,.36,.54],['kraken',38.65,-76.87,.34,.47],['rose',38.53,-77.07,.23,.95]]}:{
  survey:[['woodcut',39.078,-77.36,.21,.57],['serpent',38.862,-77.40,.23,.54],['kraken',38.752,-76.82,.23,.47],['rose',38.985,-76.725,.125,.95],['oldwind',39.075,-76.935,.12,1.3]]};
function beastIcon([name,,,art]){
  const parts=art;
  const z=map.getZoom(),s=(z<10?58:z<11?84:z<12?100:120)*(innerWidth<600?.8:1),A=BEASTART;
  const paths=parts.map(([c,d])=>`<path d="${d}" fill="${c&&A.fill[c]||'none'}" stroke="${A.line}" stroke-width="${A.width*100/s}" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  const shadow=A.misprint?`<g transform="translate(2.500 2)" opacity=".55">${parts.filter(([c])=>c).map(([,d])=>`<path d="${d}" fill="${A.misprint}"/>`).join('')}</g>`:'';
  return L.divIcon({className:'beast',iconSize:[s,s],iconAnchor:[s/2,s/2],html:`<svg viewBox="0 0 100 100" width="${s}" height="${s}" overflow="visible">${shadow}${paths}</svg><i style="color:${A.text};font-size:${(s<70?11:13)*(art.length?1:1.35)}px${art.length?'':';top:40%;letter-spacing:.2em'}">${name}</i>`});
}
if(PRINTS[LOOK]){
  for(const[file,lat,lng,w,ratio]of PRINTS[LOOK]){
    const h=w*ratio*Math.cos(lat*Math.PI/180);
    L.imageOverlay(`art/${LOOK}-${file}.webp`,[[lat-h/2,lng-w/2],[lat+h/2,lng+w/2]],{pane:'beasts',className:'print'+(NIGHT?(file==='rose'?' dim':' night'):''),interactive:false,alt:''}).addTo(map);
  }
}else{
  const beasts=BEASTS.map(b=>({b,m:L.marker([b[1],b[2]],{pane:'beasts',icon:beastIcon(b),interactive:false,keyboard:false}).addTo(map)}));
  map.on('zoomend',()=>beasts.forEach(o=>o.m.setIcon(beastIcon(o.b))));
}
