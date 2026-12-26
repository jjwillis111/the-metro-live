import json,math,shapely,pyarrow.parquet as pq,collections,re
from shapely.geometry import LineString,Point,Polygon
from shapely.ops import substring,unary_union,linemerge
exec(open('tools/crossings.py').read().split("tun=[];bri=[]")[0].split("import sys,json,math,shapely,pyarrow.parquet as pq")[1].replace('from shapely.geometry import LineString,Polygon,Point','').replace('from shapely.ops import unary_union,substring,linemerge','')) # water polygons
def bridge_parts(f,col):
    for r in pq.read_table(f).to_pylist():
        fl=r[col] or []
        if not fl:continue
        g=shapely.from_wkb(r['geometry']);g=LineString([xy(y,x) for x,y in g.coords])
        for v in fl:
            if 'is_bridge' in v['values']:
                a,b=v.get('between') or (0,1);s=substring(g,a,b,normalized=True)
                if s.geom_type=='LineString' and s.length>0:yield s,r['class']
def parts(g):return [p for p in getattr(g,'geoms',[g]) if p.geom_type=='LineString' and not p.is_empty]
out={}
for key,cls in(('rail',('standard_gauge',)),('metro',('subway',))):
    ss=[s for s,c in bridge_parts('/tmp/ov/rail.parquet','rail_flags') if c in cls]
    m=linemerge(unary_union(ss));have=[];res=[]
    for l in sorted(parts(m),key=lambda l:-l.length):
        wet=l.intersection(water).length
        if wet<30:continue
        if any(l.distance(h)<40 and l.intersection(h.buffer(45)).length>.6*l.length for h in have):continue
        have.append(l);res.append([ll(*c) for c in l.simplify(3).coords])
    out[key]=res
# road over road: stretches of the drawn streets that sit on a bridge clear of the water
deck=[s for s,c in bridge_parts('/tmp/ov/roads.parquet','road_flags') if s.distance(water)>15]
tree=shapely.STRtree(deck)
def head(l,d):
    a=l.interpolate(max(0,d-6));b=l.interpolate(min(l.length,d+6));return math.atan2(b.y-a.y,b.x-a.x)
over=[]
for name,hw,lines in json.load(open('data/crossings.json'))['roads']:
    for l in lines:
        line=LineString([xy(*c) for c in l]);n=max(2,int(line.length/6)+1);run=[]
        for i in range(n+1):
            ok=False
            if i<n:
                d=line.length*i/(n-1);p=line.interpolate(d);h=head(line,d)
                for k in tree.query(p.buffer(22)):
                    t=deck[k]
                    if t.distance(p)<22 and abs((h-head(t,t.project(p))+math.pi/2)%math.pi-math.pi/2)<.4:ok=True;break
            if ok:run.append(d)
            else:
                if run and run[-1]-run[0]>=12:
                    s=substring(line,max(0,run[0]-8),min(line.length,run[-1]+8));over.append([hw,[ll(*c) for c in s.coords],name])
                run=[]
out['over']=over
X=json.load(open('data/crossings.json'));X.update(out);json.dump(X,open('data/crossings.json','w'))
print({k:len(v) for k,v in out.items()})
# busiest spots
pts=[xy(*o[1][len(o[1])//2]) for o in over]
best=[]
for p in pts:
    near=[q for q in pts if math.dist(p,q)<300];best.append((len(near),p))
seen=[]
for n,p in sorted(best,reverse=True):
    if all(math.dist(p,q)>1500 for _,q in seen):seen.append((n,p))
    if len(seen)==6:break
for n,p in seen:print(n,ll(*p))
