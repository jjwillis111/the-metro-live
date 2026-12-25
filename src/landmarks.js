// ── Close-up landmark drawings, in a 100 by 100 box standing on y = 94, painted back to front ──
const box=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}Z`;
const row=(x0,x1,n,y,w,h)=>Array.from({length:n},(_,i)=>box(+(x0+(x1-x0)*(n>1?i/(n-1):.5)-w/2).toFixed(1),y,w,h)).join('');
const arch=(x,y,w,h)=>`M${x} ${y+h}V${y+w/2}a${w/2} ${w/2} 0 0 1 ${w} 0V${y+h}Z`;
const arches=(x0,x1,n,y,w,h)=>Array.from({length:n},(_,i)=>arch(+(x0+(x1-x0)*(n>1?i/(n-1):.5)-w/2).toFixed(1),y,w,h)).join('');
const lawn=['h','M0 92Q50 82 100 92V98H0Z'],round=(x,y)=>disc(x,y,5,6);
const BIG=Object.fromEntries(Object.entries({
  house:[lawn,['c',box(6,52,88,38)],['s',box(4,48,92,5)+box(14,40,5,8)+box(81,40,5,8)],['d',row(12,30,4,58,3.2,8)+row(12,30,4,74,3.2,10)+row(70,88,4,58,3.2,8)+row(70,88,4,74,3.2,10)],['c','M34 90V44Q50 36 66 44V90Z'],['s','M32 48Q50 39 68 48V44Q50 34 32 44Z'],['d',row(41,59,4,56,3.6,12)+row(41,59,4,74,3.6,14)],['c',row(36,64,6,48,2.4,42)],['s','M34 71Q50 68 66 71V73.500Q50 70.500 34 73.500Z'],['s',box(49.3,16,1.4,20)],['r',box(50.7,16,12,7.5)],['g',round(6,87)+round(94,87)+round(22,90)+round(78,90)]],
  dome:[lawn, // the Capitol: two long wings, a pedimented front and the tall tiered dome
    ['s','M2 92L8 86H92L98 92Z'],['s',box(29,61,42,25)],['c',box(1,64,28,22)+box(71,64,28,22)],
    ['s',box(0,61,30,3.5)+box(70,61,30,3.5)],['c','M3 61L15 55L27 61ZM73 61L85 55L97 61Z'],
    ['d',row(5,26,7,68,1.7,13)+row(74,95,7,68,1.7,13)],['c',box(31,63,38,23)],['d',row(35,65,8,68,2.2,14)],['s',box(29,59,42,4)],['c','M33 59L50 50L67 59Z'],['s','M25 93L36 83H64L75 93Z'],
    ['c',box(34,45,32,9)],['d',row(36,64,11,46.5,1.1,6)],['s',box(32,42.5,36,3)],
    ['c',box(36,33,28,9.5)],['d',row(38,62,9,34.5,1.3,6.5)],['s',box(34,30.5,32,3)],
    ['c','M37 31C36 17 43 11 50 10C57 11 64 17 63 31Z'],['s','M50 10C57 11 64 17 63 31H57C58 20 55 13 50 10Z'],
    ['d','M44 30Q43 18 49 11L50 11Q45 19 45.500 30ZM56 30Q57 18 51 11L50 11Q55 19 54.500 30Z'],
    ['c',box(46.500,5.500,7,5)],['d',row(48,52,3,6.500,.9,3)],['y',box(49,2.500,2,3)+disc(50,2,1.600,2)]],
  obelisk:[lawn,['s','M30 91Q50 84 70 91Q50 97 30 91Z'],['c','M50 1L55.500 10L60 91H40L44.500 10Z'],['s','M50 1L55.500 10L60 91H50Z'],['s','M43 42L57.300 42V43.500H42.900Z'],['d',box(47,12,2.2,2)+box(51,12,2.2,2)],['k',row(24,76,6,76,.9,17)],['r',row(28,80,6,76,7,4.500)]],
  temple:[lawn,['s',box(2,86,96,7)],['c',box(6,81,88,6)],['s',box(10,77,80,5)],['c',box(16,28,68,9)],['s',box(14,26,72,3)],['c',box(8,37,84,9)],['s',box(6,44,88,3)],['d',box(11,47,78,30)],['s','M43 77V61Q43 55 47 54Q46 48 50 48Q54 48 53 54Q57 55 57 61V77Z'],['c',row(13,40,4,47,4.6,30)+row(60,87,4,47,4.6,30)],['g',round(4,86)+round(96,86)]],
  rotunda:[lawn,['s','M8 92L18 84H82L92 92Z'],['c',box(14,79,72,6)],['c','M22 42C22 20 78 20 78 42Z'],['s','M50 25.500C70 26 78 33 78 42H66C66 34 60 28 50 25.500Z'],['s',box(18,41,64,5)],['d',box(20,46,60,33)],['c',row(22,78,9,46,4,33)],['c',box(33,50,34,4)+'M31 50L50 39L69 50Z'],['s','M38 49L50 42L62 49Z'],['c',row(36,64,4,54,4.4,26)],['q',disc(5,82,9)+disc(95,82,9)],['p',disc(9,77,7)+disc(1,78,6)+disc(91,77,7)+disc(99,78,6)]],
  gate:[['s',box(10,90,16,5)+box(33,90,11,5)+box(56,90,11,5)+box(74,90,16,5)],['r',box(14,44,8,47)+box(35,44,7,47)+box(58,44,7,47)+box(78,44,8,47)],['b',box(12,50,76,7)],['y',box(12,47,76,3)+box(12,57,76,2.500)+row(20,80,7,51.500,4,4)],['g','M0 42Q8 42 14 34H34Q36 41 30 46H4Q0 45 0 42ZM100 42Q92 42 86 34H66Q64 41 70 46H96Q100 45 100 42Z'],['r',box(30,28,40,16)],['y',box(30,38,40,2.500)+box(38,30,24,6)],['g','M20 29Q30 28 36 18H64Q70 28 80 29Q80 33 76 33H24Q20 33 20 29Z'],['y','M34 18H66V15H34Z'],['g','M36 14Q42 12 44 5H56Q58 12 64 14V16H36Z'],['y',disc(50,3.500,2.600)]],
  church:[lawn,['s','M32 90V44L50 26L68 44V90Z'],['c',box(10,24,22,66)+box(68,24,22,66)],['s',box(26,24,6,66)+box(84,24,6,66)],['c','M10 24L12 8L14 24ZM19 24L21 12L23 24ZM28 24L30 8L32 24ZM68 24L70 8L72 24ZM77 24L79 12L81 24ZM86 24L88 8L90 24Z'],['d',arches(16,26,2,30,4.4,20)+arches(74,84,2,30,4.4,20)+arches(16,26,2,58,4.4,14)+arches(74,84,2,58,4.4,14)],['b',disc(50,52,9)],['c',disc(50,52,3)],['d',arch(42,68,16,22)+arch(16,78,10,12)+arch(74,78,10,12)]],
  station:(()=>{ // Union Station from Columbus Circle: a tall front of three deep arches and four columns with statues,
    // long low arcades to a pavilion at each end, flags and the Columbus fountain out in front
    const cols=[30,43,57,70],flags=[32,50,68];
    return[['s',box(0,87,100,6)],
      ['c',box(8,68,20,20)+box(72,68,20,20)],['s',box(8,65,20,3.500)+box(72,65,20,3.500)],
      ['d',arches(10,26,5,72,3,16)+arches(74,90,5,72,3,16)],
      ['c',box(0,60,9,28)+box(91,60,9,28)],['s',box(-.5,56,10,4.500)+box(90.500,56,10,4.500)],['d',arch(1.800,69,5.400,19)+arch(92.800,69,5.400,19)],
      ['c',box(27,38,46,50)],['s',box(25.500,35.500,49,3.500)+box(25.500,52,49,3.500)],['s',box(34,41,9,7)+box(45.500,41,9,7)+box(57,41,9,7)],
      ['d',arch(32.200,58,10,30)+arch(45,56,10,32)+arch(57.800,58,10,30)],['b',arch(34.200,66,6,22)+arch(47,64,6,24)+arch(59.800,66,6,22)],
      ['c',cols.map(x=>box(x-1.600,55,3.200,32)+box(x-2.400,54,4.800,2.500)).join('')],
      ['w',cols.map(x=>disc(x,42,1.700,2)+`M${x-2.600} 52L${x-1.200} 44H${x+1.200}L${x+2.600} 52Z`).join('')],
      ['k',flags.map(x=>box(x-.45,x===50?14:22,.9,x===50?74:68)).join('')],
      ['r',flags.map(x=>box(x+.45,x===50?14:22,9,6)).join('')],['b',flags.map(x=>box(x+.45,x===50?14:22,3.800,3)).join('')],
      ['s',box(36,89,28,5)],['b',box(38,90,24,2)],['w','M47.500 90V74L50 70L52.500 74V90Z'+disc(50,68,2,2.400)]];
  })(),
  umarket:[ // the Union Market rooftop sign: tall letters on an open steel frame
    ['s',box(0,91,100,4)],['c',box(3,68,94,24)],['s',box(1,66,98,4)],['d',row(10,90,7,76,7,9)],['o',row(10,90,7,73.500,10,3)],
    ['k',row(4,96,9,14,1.200,52)+box(3,34,94,1.200)+box(3,63,94,1.500)]],
  castle:[lawn,['r',box(8,62,84,28)],['t',box(8,59,84,4)+row(11,89,14,56,3,4)],['r',box(24,34,13,56)+box(56,22,14,68)+box(80,46,10,44)+box(6,50,10,40)],['t','M22 34L30.500 14L39 34ZM54 22L63 4L72 22ZM79 46L85 34L91 46ZM5 50L11 40L17 50Z'],['y',arches(30.500,30.500,1,42,4,10)+arches(63,63,1,30,4.500,11)+arches(63,63,1,50,4.500,11)+arches(43,51,2,68,4,12)+arches(74,74,1,68,4,12)+arches(20,20,1,68,4,12)],['d',arch(58.500,76,9,14)]],
  kennedy:[['b','M0 90q6-4 12.500 0t12.500 0 12.500 0 12.500 0 12.500 0 12.500 0 12.500 0 12.500 0V97H0Z'],['c',box(14,46,72,38)],['d',box(18,52,64,26)],['s',box(2,40,96,7)],['c',box(2,37,96,4)],['c',box(4,82,92,7)],['y',row(7,93,11,47,1.700,35)]],
  library:[['s','M4 93L14 84H86L96 93Z'],['c',box(4,54,92,31)],['s',box(2,50,96,4.500)],['d',arches(12,30,3,60,4.600,20)+arches(70,88,3,60,4.600,20)],['c',box(36,44,28,40)],['s',box(34,41,32,4)],['d',arches(42,58,3,62,5,22)],['c',box(38,32,24,9)],['h','M36 32Q38 16 50 14Q62 16 64 32Z'],['g','M50 14Q62 16 64 32H56Q56 20 50 14Z'],['y',box(48,7,4,8)+'M48.500 7L50 1L51.500 7Z']],
  mlk:[lawn,['s','M4 92L12 34L26 26L32 92ZM68 92L74 28L90 36L96 92Z'],['c','M34 93L37 16L50 8L63 14L67 93Z'],['s','M56 11L63 14L67 93H58Z'],['s','M46 24a5 6 0 1 0 9 0a5 6 0 1 0-9 0ZM41 60Q40 40 46 34H55Q61 40 60 60L56 88H45Z'],['c','M43 48L58 44L59 49L44 54Z']],
  wwii:[lawn,['b','M14 84a36 10 0 1 0 72 0a36 10 0 1 0-72 0Z'],['c',box(2,42,16,46)+box(82,42,16,46)],['d',arch(6,54,8,34)+arch(86,54,8,34)],['s',box(0,39,20,4)+box(80,39,20,4)],['c',row(26,74,7,56,4.4,22)],['h',row(26,74,7,60,2.4,6)],['w','M47 84Q48 58 44 54Q50 56 50 64Q50 56 56 54Q52 58 53 84Z']],
  wall:[lawn,['d','M0 78L50 52L100 78V88L50 92L0 88Z'],['k','M50 52L100 78V88L50 92Z'],['s',row(12,42,6,76,1,9)+row(58,88,6,76,1,9)],['r',disc(30,91,2)+disc(66,91,2)],['h',disc(14,60,9,11)+disc(86,60,9,11)],['g',disc(22,58,7,9)+disc(79,57,7,9)]],
}).map(([k,v])=>[k,v.map(([c,d])=>[INK[c],new Path2D(d)])]));
// The black map draws its landmarks flat and simple on a strip of lawn, so these two follow suit there.
if(LOOK==='modern')Object.entries({
  station:[lawn,['s',box(4,87,92,5)],
    ['c',box(3,62,25,26)+box(72,62,25,26)],['s',box(1,57,29,5)+box(70,57,29,5)],['d',arches(9,22,3,68,6,20)+arches(78,91,3,68,6,20)],
    ['c',box(26,36,48,52)],['s',box(23,31,54,6)+box(23,50,54,4)],['c','M34 31Q50 17 66 31Z'],
    ['d',arch(30.5,59,11,29)+arch(44.5,56,11,32)+arch(58.5,59,11,29)],['s',row(36,64,3,40,6,8)],
    ['s',box(49.3,8,1.4,16)],['r',box(50.7,8,12,7.5)],['g',round(7,87)+round(93,87)]],
  umarket:[lawn,['s',box(4,87,92,5)],['c',box(8,50,84,38)],['s',box(5,46,90,6)],['d',row(16,84,5,64,11,24)],
    ['r','M8 58H92L96 67Q90 71 84 67Q78 71 72 67Q66 71 60 67Q54 71 48 67Q42 71 36 67Q30 71 24 67Q18 71 12 67Q8 70 4 67Z'],
    ['k',row(24,76,2,36,2,10)],['r',box(10,11,80,28)],['g',round(7,87)+round(93,87)]],
}).forEach(([k,v])=>BIG[k]=v.map(([c,d])=>[INK[c],new Path2D(d)]));
function paintBig(g,name,x,y,size){
  const u=size/100,shapes=BIG[name];g.save();g.translate(x-size/2,y-size/2);g.scale(u,u);g.lineJoin='round';
  g.strokeStyle=T.edge;g.lineWidth=5/u;shapes.forEach(([,p])=>g.stroke(p));
  const line=T.engrave||T.misprint||'rgba(20,12,30,.55)';
  shapes.forEach(([c,p])=>{g.fillStyle=c;g.fill(p);g.save();if(T.misprint)g.translate(1/u,.8/u);g.strokeStyle=line;g.lineWidth=.8/u;g.stroke(p);g.restore()});
  if(name==='umarket'&&LOOK==='modern'){g.font='700 13px Oswald,"Arial Narrow","Roboto Condensed",sans-serif';g.textAlign='center';g.fillStyle='#fff';
    g.fillText('UNION',50,23.5,72);g.fillText('MARKET',50,35.5,72)}
  else if(name==='umarket'){g.font='700 27px Oswald,"Arial Narrow","Roboto Condensed",sans-serif';g.textAlign='center';g.textBaseline='alphabetic';const red=LOOK==='survey';g.strokeStyle=red?INK.c:'#14100e';g.fillStyle=red?INK.r:'#fff';g.lineWidth=red?4:5;
    for(const[t,b]of[['UNION',36],['MARKET',63]]){g.strokeText(t,50,b,92);g.fillText(t,50,b,92)}}
  g.restore();
}
