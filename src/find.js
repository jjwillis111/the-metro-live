// ── Finding a place by name, forgivingly: part of a name, a plural, a typo or its initials ──
// Names are in places/, filed by the first letters of their words (tools/places.py); only the files for what
// was typed are fetched, and the search itself happens here.
const fdBase=new URL('places/',location.protocol==='file:'?'https://jjwillis111.github.io/the-metro-live/':location.href),fdGot=new Map();
const FD_SKIP=new Set('the of and at for in on a an dc llc inc us'.split(' ')),FD_SOFT=new Set('headquarters hq building bldg office offices main'.split(' '));
const fdWords=s=>s.normalize('NFKD').replace(/[^\x00-\x7f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/'/g,'').replace(/\b([a-z])\.(?=[a-z]\b)/g,'$1').match(/[a-z0-9]+/g)||[];
function fdFile(h){
  if(!GEO.PLACES.includes(h))return[];
  if(!fdGot.has(h))fdGot.set(h,fetch(new URL(h+'.json',fdBase),{signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(v=>v.map(r=>{const w=fdWords(r[0]).filter(x=>!FD_SKIP.has(x));return{r,w,ini:w.filter(x=>x!=='united'&&x!=='states').map(x=>x[0]).join('')}})).catch(x=>{fdGot.delete(h);throw x}));
  return fdGot.get(h);
}
function fdTypo(a,b){ // one letter wrong, missing, extra or swapped
  if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;
  return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
function fdWord(q,w){
  if(q===w)return 10;if(w.startsWith(q))return 8;if(w.length>3&&w.length>=q.length-2&&q.startsWith(w))return 6;
  let n=0;while(n<q.length&&q[n]===w[n])n++;if(n>=Math.max(4,q.length*.75))return 6;
  return q.length>4&&fdTypo(q,w)?5:0;
}
// The places most often meant: the big public buildings (data/known.json) and the sights already on the map
const FD_ALSO={'US Capitol':'capitol','The Pentagon':'pentagon','Kennedy Center':'john f kennedy center','Convention Center':'walter e washington convention center','Capital One Arena':'verizon center','Nationals Park':'nats park,ballpark','George Washington University':'gwu,gw','American University':'au','Catholic University':'cua','Library of Congress':'loc','Supreme Court':'scotus','National Archives Museum':'national archives','African American History Museum':'nmaahc','WWII Memorial':'world war 2 memorial','Smithsonian Castle':'smithsonian'};
let fdTop=null;
function fdKnown(){
  if(!fdTop){
    const all=[...GEO.KNOWN.map(([name,la,lo,addr,also])=>({name,ll:[la,lo],addr,also})),...SIGHTS.map(s=>({name:s[0],ll:[s[2],s[3]],addr:'',also:FD_ALSO[s[0]]||''}))];
    fdTop=all.map(p=>{const w=fdWords(p.name).filter(x=>!FD_SKIP.has(x));return{...p,w,short:[...String(p.also).split(',').map(s=>fdWords(s).filter(x=>!FD_SKIP.has(x)&&!FD_SOFT.has(x)).join(' ')).filter(Boolean),w.filter(x=>x!=='united'&&x!=='states').map(x=>x[0]).join('')]}});
  }
  return fdTop;
}
// how well a name answers what was typed: null if a word of it has no match
function fdScore(q,core,c){
  let score=0;
  for(const w of q){let s=0;for(const x of c.w)s=Math.max(s,fdWord(w,x));if(!s&&!FD_SOFT.has(w))return null;score+=s}
  return score/q.length+(c.w[0]?.startsWith(core[0])?1.5:0)-Math.max(0,c.w.length-q.length)*.35;
}
async function findPlaces(text,max=5,near=[38.897,-77.026],again){
  const q=fdWords(text).filter(w=>!FD_SKIP.has(w));if(!q.length||q.join('').length<2)return[];
  const core=q.filter(w=>!FD_SOFT.has(w)),one=core.length===1&&core[0].length>1?core[0]:'',hits=[],seen=new Set();
  for(const c of fdKnown()){
    let score=fdScore(q,core.length?core:q,c);
    const phrase=core.join(' ');
    if(c.short.some(s=>s===phrase))score=14;else if(one.length>3&&c.short.some(s=>s.startsWith(one)))score=Math.max(score??0,9);
    if(score!==null&&score>=4)hits.push({score:score+8,main:c.w,name:c.name,ll:c.ll,addr:c.addr});
  }
  const heads=[...new Set(core.filter(w=>w.length>1).sort((a,b)=>b.length-a.length).map(w=>w.slice(0,2)))].slice(0,3);
  const lists=await Promise.all((heads.length?heads:[q[0].slice(0,2)]).map(fdFile));
  for(const c of lists.flat()){
    const id=c.r[0]+c.r[1];if(seen.has(id))continue;seen.add(id);
    const big=c.r[4]>=1000;
    let score=fdScore(q,core.length?core:q,c);
    if(one.length>2&&c.ini===one)score=Math.max(score??0,big?11:7);
    if(score===null||score<=0)continue;
    // surer records, public bodies and nearer branches first
    score+=(big?2.5:0)+(c.r[4]%1000-80)/8-Math.min(30,metres(near,[c.r[1],c.r[2]])/1000)*.06;
    hits.push({score,unsure:!!c.r[5],name:c.r[0],ll:[c.r[1],c.r[2]],addr:c.r[5]?['Location not confirmed',c.r[3]].filter(Boolean).join(' · '):c.r[3]});
  }
  hits.sort((a,b)=>b.score-a.score||a.name.length-b.name.length);
  // a second listing under a main building's own name, somewhere else, is usually out of date
  const mains=hits.filter(h=>h.main),copy=h=>{if(h.main)return false;const w=fdWords(h.name).filter(x=>!FD_SKIP.has(x)&&x!=='us');return w.length>1&&mains.some(m=>w.every(x=>m.main.includes(x)))};
  const same=(o,h)=>o.main&&h.main&&metres(o.ll,h.ll)<200&&h.main.some(w=>o.main.includes(w)); // one building under two of its names
  // names are filed by their first two letters, so a slip there finds nothing: try those letters swapped back
  if(!hits.length&&!again){const w=core[0]||q[0];for(const i of [0,1]){if(w.length<4)break;const v=await findPlaces(text.toLowerCase().replace(w,w.slice(0,i)+w[i+1]+w[i]+w.slice(i+2)),max,near,true);if(v.length)return v}}
  return hits.filter(h=>!copy(h)).filter((h,i,hits)=>!hits.slice(0,i).some(o=>same(o,h)||metres(o.ll,h.ll)<(h.name.toLowerCase()===o.name.toLowerCase()?900:250)&&fdWords(h.name).filter(w=>fdWords(o.name).includes(w)).length>=Math.min(2,fdWords(h.name).length))).slice(0,max);
}
