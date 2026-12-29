// ── Names lettered off to one side ────────────────────────────────
// labelling() works out on the page where every name goes, but only notes the drawing down; a worker draws it and
// hands back the finished picture, so that the work of drawing does not hold up a zoom or a drag.
// To go back to drawing on the page: add ?names=page to the address, or take this file out (revert its commit).
window.Path2D=class extends Path2D{ // remembers how a shape was made, so that the worker can make it again
  constructor(d){super(...arguments);if(typeof d==='string')this.d=d}
  roundRect(...a){(this.more??=[]).push(['roundRect',a]);return super.roundRect(...a)}
  addPath(p){(this.more??=[]).push(['addPath',[p.d]]);return super.addPath(p)}
};
const letters=(()=>{
  function work(){ // runs in the worker, so it must stand alone
    const shapes=[],images=[];
    async function load(css){ // the page's own web fonts: a worker has none of its own
      const r=await fetch(css);if(!r.ok)throw new Error('fonts '+r.status);
      await Promise.all([...(await r.text()).matchAll(/@font-face\s*{([^}]*)}/g)].map(([,b])=>{
        const get=k=>b.match(new RegExp(k+'\\s*:\\s*([^;]+)'))?.[1].trim(),range=get('unicode-range');
        if(range&&!/U\+(0000|0100)-/i.test(range))return; // latin and its accented letters
        const f=new FontFace(get('font-family').replace(/['"]/g,''),get('src').match(/url\([^)]*\)/)[0],{style:get('font-style')||'normal',weight:get('font-weight')||'normal',...range&&{unicodeRange:range}});
        self.fonts.add(f);return f.load();
      }));
    }
    onmessage=async({data:m})=>{
      try{
        if(m.css){await load(m.css);postMessage({ready:true});return}
        for(const[id,d,more]of m.shapes){const p=d===undefined?new Path2D():new Path2D(d);for(const[n,a]of more||[])n==='addPath'?p.addPath(new Path2D(a[0])):p[n](...a);shapes[id]=p}
        for(const[id,picture]of m.images)images[id]=picture;
        const c=new OffscreenCanvas(m.W,m.H),g=c.getContext('2d',{willReadFrequently:true});
        for(const[n,...a]of m.ops)if(n==='=')g[a[0]]=a[1];else g[n](...a.map(v=>v?.shape!==undefined?shapes[v.shape]:v?.image!==undefined?images[v.image]:v));
        const picture=c.transferToImageBitmap();postMessage({n:m.n,picture},[picture]);
      }catch(e){postMessage({failed:String(e)})}
    };
  }
  let worker=null,ready=false,count=0;
  const waiting=new Map(),shapeIds=new Map(),imageIds=new Map(),sent=new Set();
  const give=(why)=>{ // anything going wrong puts the drawing back on the page for good
    if(!worker)return;console.warn('Names are drawn on the page:',why);worker.terminate();worker=null;ready=false;
    for(const done of waiting.values())done(null);waiting.clear();drawLabels();
  };
  try{
    const css=document.querySelector('link[href*="fonts.googleapis.com/css"]')?.href;
    if(css&&typeof OffscreenCanvas==='function'&&window.createImageBitmap&&new URLSearchParams(location.search).get('names')!=='page'){
      worker=new Worker(URL.createObjectURL(new Blob([`(${work})()`],{type:'text/javascript'})));
      worker.onmessage=({data})=>{if(data.ready)ready=true;else if(data.failed)give(data.failed);else{const done=waiting.get(data.n);waiting.delete(data.n);done?done(data.picture):data.picture.close()}};
      worker.onerror=e=>give(e.message);
      worker.postMessage({css});
    }
  }catch(e){worker=null}
  // a stand-in for a canvas's pen: it measures for real and notes everything else
  function sheet(){
    if(!ready)return null;
    const real=document.createElement('canvas').getContext('2d'),ops=[],shapes=new Map(),images=new Map();let bad='';
    const note=v=>{
      if(!v||typeof v!=='object'||Array.isArray(v))return v;
      if(v instanceof Path2D&&(v.d!==undefined||v.more)){const key=JSON.stringify([v.d,v.more]);let id=shapeIds.get(key);if(id===undefined)shapeIds.set(key,id=shapeIds.size);shapes.set(id,[id,v.d,v.more]);return{shape:id}}
      if(v instanceof HTMLImageElement){let id=imageIds.get(v);if(id===undefined)imageIds.set(v,id=imageIds.size);images.set(id,v);return{image:id}}
      bad='something that cannot be passed on';return null;
    };
    const g=new Proxy(real,{
      get(t,n){const v=t[n];if(typeof v!=='function')return v;
        if(n==='measureText')return s=>t.measureText(s);
        if(/^(create|get|is)/.test(n))return(...a)=>{bad=n;return v.apply(t,a)};
        return(...a)=>{if(/^(save|restore|translate|rotate|scale|setTransform|transform)$/.test(n))v.apply(t,a);ops.push([n,...a.map(note)])}},
      set(t,n,v){t[n]=v;if(v&&typeof v==='object')bad=n;ops.push(['=',n,v]);return true}
    });
    // the finished picture, or null if it has to be drawn on the page after all
    async function draw(W,H){
      if(!worker)return null;
      if(bad){give(bad);return null}
      try{
        const fresh=await Promise.all([...images].filter(([id])=>!sent.has('i'+id)).map(async([id,img])=>[id,await createImageBitmap(img)]));
        if(!worker)return null;
        const defs=[...shapes.values()].filter(([id])=>!sent.has(id));
        for(const[id]of defs)sent.add(id);for(const[id]of fresh)sent.add('i'+id);
        const n=++count,late=setTimeout(give,8000,'no answer');
        return await new Promise(done=>{waiting.set(n,p=>{clearTimeout(late);done(p)});worker.postMessage({n,W,H,ops,shapes:defs,images:fresh},fresh.map(f=>f[1]))});
      }catch(e){give(e);return null}
    }
    return{g,draw};
  }
  return{sheet};
})();
