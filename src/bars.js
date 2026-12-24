// ── Bar districts: a lit stretch along the street where the bars are, and a cocktail glass ──
// [name, the stretch as [lat,lng] points, first zoom level that names it]
const BARS=[
 ['U Street bars',[[38.9170,-77.0362],[38.9170,-77.0243]],12],
 ['14th Street bars',[[38.9097,-77.0319],[38.9180,-77.0320]],13],
 ['Dupont bar row',[[38.9047,-77.0409],[38.9078,-77.0424],[38.9112,-77.0444],[38.9136,-77.0464]],12],
 ['Adams Morgan bars',[[38.9170,-77.0419],[38.9227,-77.0423]],12],
 ['Shaw bars',[[38.9087,-77.0219],[38.9152,-77.0220]],14],
 ['Chinatown bars',[[38.8962,-77.0219],[38.9014,-77.0219]],13],
 ['H Street bars',[[38.9002,-77.0008],[38.9002,-76.9950],[38.9000,-76.9838]],12],
 ['Union Market bars',[[38.9067,-76.9983],[38.9101,-76.9976]],13],
 ['Union Station pubs',[[38.8971,-77.0113],[38.8972,-77.0072]],14],
 ['Navy Yard bars',[[38.8763,-77.0072],[38.8744,-77.0072],[38.8744,-76.9996]],12],
 ['Wharf bars',[[38.8809,-77.0272],[38.8788,-77.0243],[38.8766,-77.0222]],12],
 ['Barracks Row',[[38.8846,-76.9951],[38.8790,-76.9951]],14],
 ['Georgetown bars',[[38.9052,-77.0685],[38.9050,-77.0629],[38.9051,-77.0580]],12],
 ['Clarendon bars',[[38.8869,-77.0966],[38.8879,-77.0905]],12]];
const BAR=pick({modern:['#ff4fb0','#fff'],pictorial:['#8e2150','#fbf1d8'],survey:['#7c1631','#f1dcbc'],fifties:['#c4217a','#fff6df']}[LOOK],
  {modern:['#ff4fb0','#fff'],pictorial:['#f0679c','#1a1209'],survey:['#e2708a','#150d07'],fifties:['#ff5cb0','#0c1214']}[LOOK]);
function barStretch(g,pts,z){ // a soft wash down the street with a string of lights on it
  const w=z<13?7:z<14?10:z<15?15:19,line=()=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p))};
  g.save();g.lineCap=g.lineJoin='round';g.strokeStyle=BAR[0];
  line();g.globalAlpha=.28;g.lineWidth=w*1.7;g.stroke();g.globalAlpha=.55;g.lineWidth=w;g.stroke();
  g.globalAlpha=1;g.strokeStyle=BAR[1];g.lineWidth=Math.max(2,w*.2);g.setLineDash([.1,w*.62]);line();g.stroke();g.restore();
}
function barBadge(g,x,y,r){ // a cocktail glass in a round sign
  g.save();g.translate(x,y);g.scale(r/10,r/10);g.lineCap=g.lineJoin='round';
  g.fillStyle=BAR[0];g.strokeStyle=BAR[1];g.lineWidth=1.6;g.beginPath();g.arc(0,0,10,0,7);g.fill();g.stroke();
  g.fillStyle=BAR[1];g.beginPath();g.moveTo(-5.6,-4.6);g.lineTo(5.6,-4.6);g.lineTo(0,1.2);g.closePath();g.fill();
  g.lineWidth=1.5;g.beginPath();g.moveTo(0,.8);g.lineTo(0,5.4);g.moveTo(-3.2,5.8);g.lineTo(3.2,5.8);g.moveTo(1.6,-3);g.lineTo(5,-7);g.stroke();
  g.restore();
}
