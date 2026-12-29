// node build.js : joins src/ and data/ into index.html. Run from this folder after npm install.
const fs=require('fs'),r=f=>fs.readFileSync(f,'utf8');
const geo=JSON.parse(r('data/geo.json'));
const NM={"U Street/African-Amer Civil War Memorial/Cardozo":"U Street","Ronald Reagan Washington National Airport":"National Airport (DCA)","Washington Dulles International Airport":"Dulles Airport (IAD)","Mt Vernon Sq 7th St-Convention Center":"Mt Vernon Square","Archives-Navy Memorial-Penn Quarter":"Archives","Woodley Park-Zoo/Adams Morgan":"Woodley Park","Grosvenor-Strathmore":"Grosvenor"};
geo.ST.forEach(s=>{s.n=NM[s.n]||s.n;delete s.p});
geo.NET=JSON.parse(r('data/network.json')); // every large street, cut where its bridges and tunnels begin, and Metro's own bridges (tools/network.py)
geo.SIDES=JSON.parse(r('data/sides.json')); // which squares of side streets exist in streets/
geo.WALK=JSON.parse(r('data/walk.json')); // which squares of paths are in walk/ (tools/walk.py)
geo.PLACES=JSON.parse(r('data/places.json')); // which files of place names are in places/ (tools/places.py)
geo.KNOWN=JSON.parse(r('data/known.json')); // big public buildings and their short names (tools/known.py)
geo.RAIL=JSON.parse(r('data/rail.json')); // the tracks Amtrak, MARC and VRE ride (tools/rail.py)
geo.TRIPS=JSON.parse(r('data/trips.json')); // where each train calls, for its card and path (tools/trips.py)
geo.BUSGAPS=JSON.parse(r('data/busgaps.json')); // the way between two bus stops where Metro's line has a gap (OpenStreetMap's bus routes, 2026-12-26)
geo.PARKS=JSON.parse(r('data/parks.json'));
geo.POIS=JSON.parse(r('data/pois.json'));geo.FLAGS=JSON.parse(r('data/flags.json')); // close-up places (tools/pois.py, tools/flags.js)
const css=r('node_modules/leaflet/dist/leaflet.css').replace(/url\(images\/[^)]*\)/g,'none');
const js='/* Leaflet 1.9.4, (c) 2010-2023 Vladimir Agafonkin, (c) 2010-2011 CloudMade, BSD-2-Clause, https://leafletjs.com */\n'+r('node_modules/leaflet/dist/leaflet.js').replace(/\/\/# sourceMappingURL.*/,'');
const put=(h,k,v)=>h.replace(k,()=>v);
const S=f=>r('src/'+f);
geo.STATES=JSON.parse(r('data/states.json'));
const wtr=JSON.parse(r('data/water.json'));geo.WATER=wtr.water;geo.STREAMS=wtr.streams; // every pond, pool, river and creek (tools/water.py)
geo.RIVERS=JSON.parse(r('data/rivers.json')); // middle lines the river names follow (tools/rivers.js)
geo.BLOCKS=JSON.parse(r('data/blocks.json'));
geo.OLDCITY=r('tools/oldcity.py').match(/CITY=ring\("""([^"]+)"""\)/)[1].trim().split(/\s+/).map(p=>p.split(',').map(Number)); // the old city's outline, as longitude,latitude
geo.AIR=JSON.parse(r('data/airport.json')); // Reagan National (tools/airport.py)
const app=[['/*THEME*/','looks.js'],['/*LETTERS*/','letters.js'],['/*ART*/','art.js'],['/*LANDMARKS*/','landmarks.js'],['/*BARS*/','bars.js'],['/*VEHICLES*/','vehicles.js'],['/*BOATS*/','boats.js'],['/*LABELS*/','labels.js'],['/*POIS*/','pois.js'],['/*SIDES*/','sides.js'],['/*BASE*/','base.js'],['/*SCHED*/','sched.js'],['/*WALK*/','walk.js'],['/*FIND*/','find.js'],['/*LEAVE*/','leave.js'],['/*PLANES*/','planes.js'],['/*BOATLIVE*/','boatlive.js'],['/*BUSES*/','buses.js'],['/*RAIL*/','rail.js'],['/*BEASTS*/','beasts.js'],['/*EXTRAS*/','extras.js'],['/*CLOSURES*/','closures.js'],['/*TRAFFIC*/','traffic.js'],['/*WEATHER*/','weather.js']].reduce((h,[k,f])=>put(h,k,S(f)),S('app.js').trim());
const h=[['/*LEAFLET_CSS*/',css],['/*PAPER_CSS*/',S('paper.css')],['<!--TITLES-->',S('titles.html')],['/*LEAFLET_JS*/',js],['/*GEO*/',JSON.stringify(geo)],['/*APP*/',app]].reduce((h,[k,v])=>put(h,k,v),S('page.html'));
fs.writeFileSync('index.html',h);console.log(h.length);
