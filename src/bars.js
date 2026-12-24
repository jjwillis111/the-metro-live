// ── Nightlife: each bar district has its own hanging sign ──
// [name, lat, lng, first zoom level that names it, emblem, colour number]
const BARS=[
 ['U Street bars',38.9170,-77.0290,12,'note',0],
 ['14th Street bars',38.9133,-77.0320,13,'martini',1],
 ['Dupont bar row',38.9110,-77.0445,12,'mug',2],
 ['Adams Morgan bars',38.9214,-77.0422,12,'slice',3],
 ['Shaw bars',38.9113,-77.0220,14,'shaker',2],
 ['Chinatown bars',38.8978,-77.0219,13,'lantern',0],
 ['H Street bars',38.9001,-76.9920,12,'tram',1],
 ['Union Market bars',38.9078,-76.9978,13,'wine',3],
 ['Navy Yard bars',38.8748,-77.0045,12,'anchor',2],
 ['Wharf bars',38.8790,-77.0243,12,'sail',1],
 ['Barracks Row',38.8815,-76.9951,14,'stein',0],
 ['Georgetown bars',38.9050,-77.0630,12,'flute',3],
 ['Clarendon bars',38.8876,-77.0935,12,'dart',0]];
// emblems in a 24 by 24 box: filled shapes, then lines
const EMBLEM=Object.fromEntries(Object.entries({
  note:['M5 18a3 2.6 0 1 0 6 0a3 2.6 0 1 0-6 0ZM14 16a3 2.6 0 1 0 6 0a3 2.6 0 1 0-6 0ZM9.4 6L20 3.5V7L9.4 9.500Z','M10.2 18V7M19.2 16V5'],
  martini:['M4 5H20L12 14Z','M12 13V20M7.500 20.500H16.500M14.500 8L19 2'],
  mug:['M5 8H15V21H5ZM5 8a2.500 2.500 0 0 1 2.500-3.500a3 3 0 0 1 5.500 0a2.500 2.500 0 0 1 2 3.500Z','M15 11h2.500a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H15'],
  slice:['M3 6Q12 1.500 21 6L12 22Z',''],
  shaker:['M7 9H17L15.500 21H8.500ZM8 7Q9 4 10.500 4V2H13.500V4Q15 4 16 7Z',''],
  lantern:['M12 5C4 5 4 18 12 18S20 5 12 5ZM8.500 3H15.500V5H8.500ZM8.500 18H15.500V20H8.500Z','M12 1V3M12 20V23'],
  tram:['M5 6Q5 4 7 4H17Q19 4 19 6V18H5ZM7 19a1.800 1.800 0 1 0 3.600 0ZM13.400 19a1.800 1.800 0 1 0 3.600 0Z','M9 4L12 1L15 4M3 22H21'],
  wine:['M7 3H17C18 10 15 13 12 13S6 10 7 3Z','M12 13V20M7.500 20.500H16.500'],
  anchor:['M10 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0Z','M12 6V21M7.500 9.500H16.500M4 14Q5 21 12 21Q19 21 20 14'],
  sail:['M13 2Q21 9 20 16H13ZM11 5Q5 10 4 16H11ZM3 18H21L18 22H6Z',''],
  stein:['M6 6H16V21H6Z','M16 9h2a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H16M5 4H17'],
  flute:['M9 2H15Q16 10 12 12Q8 10 9 2Z','M12 12V20M8.500 20.500H15.500M18 5h.1M19.500 9h.1M5.500 7h.1'],
  dart:['M14 10L19 3L21 5L16 11ZM4 20L9 13L11 15Z','M9 15L15 9M16 6L14 3M18 8L21 10'],
}).map(([k,[f,l]])=>[k,[new Path2D(f),new Path2D(l)]]));
const SIGN={
  modern:{board:['#160c22','#160c22','#160c22','#160c22'],lit:['#ff4fb0','#35e0d0','#ffb02e','#a98bff'],name:'#ff9fd2'},
  pictorial:{board:pick(['#8e2150','#2f5578','#8a5a1e','#3f6b45'],['#5c1533','#1d3850','#5a3a12','#27452d']),lit:['#fbf1d8','#fbf1d8','#fbf1d8','#fbf1d8'],name:pick('#7c1c46','#f48ab2')},
  survey:{board:pick(['#5d1224','#2b1d14','#6b3312','#3d2a1c'],['#431020','#241810','#4a2410','#2e2014']),lit:['#f1dcbc','#f1dcbc','#f1dcbc','#f1dcbc'],name:pick('#6a1228','#eaa0ae')},
  fifties:{board:pick(['#c4217a','#1f8a94','#e0612a','#5a4a9c'],['#8a1656','#135d64','#9c3f17','#3d316e']),lit:['#fff6df','#fff6df','#fff6df','#fff6df'],name:pick('#a8186a','#ff8ac6')}}[LOOK];
function barSign(g,o,x,y,r){ // r is half the sign's width
  const board=SIGN.board[o.hue],lit=SIGN.lit[o.hue];
  g.save();g.translate(x,y);g.scale(r/16,r/16);g.lineCap=g.lineJoin='round';
  const shape=new Path2D();
  if(LOOK==='modern'){ // a neon tube on black glass
    shape.roundRect(-15,-15,30,30,9);
    g.shadowColor=lit;g.shadowBlur=r*1.1;g.fillStyle=board;g.fill(shape);g.strokeStyle=lit;g.lineWidth=2.4;g.stroke(shape);g.shadowBlur=r*.5;
  }else if(LOOK==='fifties'){ // a roadside marquee, ringed with bulbs under a star
    shape.roundRect(-15,-14,30,30,[15,15,6,6]);
    g.shadowColor='rgba(20,15,10,.45)';g.shadowBlur=r*.4;g.shadowOffsetY=r*.2;g.fillStyle=board;g.fill(shape);g.shadowColor='transparent';g.strokeStyle=lit;g.lineWidth=1.4;g.stroke(shape);
    g.strokeStyle='#ffd84d';g.lineWidth=2.4;g.setLineDash([.1,5.6]);g.stroke(shape);g.setLineDash([]);
    g.fillStyle='#ffd84d';g.beginPath();for(let i=0;i<8;i++){const t=i*Math.PI/4,q=i%2?2:7.5;g.lineTo(Math.sin(t)*q,-15-Math.cos(t)*q)}g.closePath();g.fill();g.strokeStyle='#8a5a00';g.lineWidth=.8;g.stroke();
  }else{ // a painted tavern sign on an iron bracket
    g.strokeStyle=NIGHT?'#b08a55':'#2b1d14';g.lineWidth=1.8;g.beginPath();g.moveTo(-17,-18);g.lineTo(17,-18);g.moveTo(-8,-18);g.lineTo(-8,-13);g.moveTo(8,-18);g.lineTo(8,-13);g.moveTo(17,-18);g.arc(19,-18,2,Math.PI,Math.PI*2.7);g.stroke();
    shape.addPath(new Path2D('M-15-13H15V5Q14 14 0 18Q-14 14-15 5Z'));
    g.shadowColor='rgba(30,18,8,.5)';g.shadowBlur=r*.4;g.shadowOffsetY=r*.2;g.fillStyle=board;g.fill(shape);g.shadowColor='transparent';g.lineWidth=1.6;g.stroke(shape);
    g.save();g.scale(.83,.83);g.strokeStyle='#d9a93c';g.lineWidth=1;g.stroke(shape);g.restore();
  }
  g.translate(-10.8,-10.8);g.scale(.9,.9);
  const[fill,line]=EMBLEM[o.emblem];g.fillStyle=g.strokeStyle=lit;g.lineWidth=2;g.fill(fill);g.stroke(line);
  if(o.emblem==='slice'){g.shadowBlur=0;g.fillStyle=board;for(const[a,b]of[[9,9],[14.5,8],[12,14]]){g.beginPath();g.arc(a,b,1.8,0,7);g.fill()}}
  g.restore();
}
