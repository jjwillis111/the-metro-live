# pip install pyarrow shapely. Writes data/crossings.json from data/roads.json and data/water.json:
# which stretches of the drawn streets run in a tunnel, and where a road crosses water on a bridge.
# Road flags come from Overture Maps (transportation/segment, release 2026-12-16.0; OpenStreetMap data).
# Usage: python3 tools/crossings.py roads.parquet
# (the parquet is that release's road segments, motorway to tertiary, for the Metro area)
import sys,json,math,shapely,pyarrow.parquet as pq
from shapely.geometry import LineString,Polygon,Point
from shapely.ops import unary_union,substring,linemerge
KY=111320;KX=KY*math.cos(math.radians(38.9))
xy=lambda la,lo:(lo*KX,la*KY)
ll=lambda x,y:[round(y/KY,5),round(x/KX,5)]
def unpack(r):
    y=x=0;o=[]
    for i in range(0,len(r),2):y+=r[i];x+=r[i+1];o.append(xy(y/1e5,x/1e5))
    return o
W=json.load(open('data/water.json'))
water=unary_union([]);rings=sorted((Polygon(unpack(r)).buffer(0) for r in W['water'] if len(r)>=6),key=lambda p:-p.area)
for p in rings: water=water.symmetric_difference(p) if water.intersects(p) and water.contains(p.representative_point()) else water.union(p)
# the Lincoln Memorial pool is drawn by the page itself
water=water.union(Polygon([xy(*c) for c in [(38.88964,-77.04115),(38.88952,-77.04824),(38.88908,-77.04824),(38.88918,-77.04111)]]))
# creeks are inked as lines over the streets, so a street crossing one needs a bridge too
water=water.union(unary_union([LineString(unpack(r)).buffer(8) for r in W['streams'] if len(r)>=4]))
tun=[];bri=[]
for r in pq.read_table(sys.argv[1]).to_pylist():
    flags=r['road_flags'] or []
    if not flags:continue
    g=shapely.from_wkb(r['geometry']);g=LineString([xy(y,x) for x,y in g.coords])
    for f in flags:
        v=f['values'];a,b=f.get('between') or (0,1)
        for key,out in(('is_tunnel',tun),('is_bridge',bri)):
            if key in v:
                s=substring(g,a,b,normalized=True)
                if s.geom_type=='LineString' and s.length>0:out.append((s,r['class'],(r['names'] or {}).get('primary')))
def heading(line,d):
    a=line.interpolate(max(0,d-6));b=line.interpolate(min(line.length,d+6))
    return math.atan2(b.y-a.y,b.x-a.x)
def along(a,b):d=abs(a-b)%math.pi;return min(d,math.pi-d)
tt=shapely.STRtree([t[0] for t in tun])
def covered(line,d):
    p=line.interpolate(d);h=heading(line,d)
    for i in tt.query(p.buffer(28)):
        t=tun[i][0]
        if t.distance(p)<28 and along(h,heading(t,t.project(p)))<.45:return True
    return False
roads=json.load(open('data/roads.json'));surface=[];tunnels=[]
for name,hw,lines in roads:
    keep=[]
    for l in lines:
        line=LineString([xy(*c) for c in l]);n=max(2,int(line.length/8)+1);ds=[line.length*i/(n-1) for i in range(n)]
        flag=[covered(line,d) for d in ds]
        runs=[];i=0
        while i<n:
            j=i
            while j+1<n and flag[j+1]==flag[i]:j+=1
            runs.append([flag[i],ds[i],ds[j]]);i=j+1
        # close pinholes, and ignore covers too short to see (a footbridge deck, a cross street)
        for k,r in enumerate(runs):
            if r[0] and r[2]-r[1]<60:r[0]=False
            if not r[0] and 0<k<len(runs)-1 and r[2]-r[1]<40:r[0]=True
        merged=[]
        for r in runs:
            if merged and merged[-1][0]==r[0]:merged[-1][2]=r[2]
            else:merged.append(r)
        if len(merged)==1 and not merged[0][0]:keep.append(l);continue
        for k,(t,a,b) in enumerate(merged):
            if k:a=(merged[k-1][2]+a)/2
            if k<len(merged)-1:b=(b+merged[k+1][1])/2
            s=substring(line,a,b)
            if s.length>5:(tunnels if t else keep).append([ll(*c) for c in s.coords])
    if keep:surface.append([name,hw,keep])
# bridges: every drawn street where it is over water, then real road bridges over water that no street covers
def parts(g):return [p for p in getattr(g,'geoms',[g]) if p.geom_type=='LineString' and not p.is_empty]
def over(line):
    """stretches of a line over water, each run on to the banks"""
    spans=[]
    for p in parts(line.intersection(water)):
        a,b=sorted((line.project(Point(p.coords[0])),line.project(Point(p.coords[-1]))))
        if b-a<12:continue
        spans.append([max(0,a-35),min(line.length,b+35)])
    spans.sort();out=[]
    for a,b in spans:
        if out and a-out[-1][1]<90:out[-1][1]=max(out[-1][1],b)
        else:out.append([a,b])
    return [substring(line,a,b) for a,b in out]
bridges=[];mine=[]
for name,hw,lines in surface:
    for l in lines:
        line=LineString([xy(*c) for c in l])
        for s in over(line):bridges.append([hw,s,name])
have=unary_union([b[1] for b in bridges]) if bridges else LineString()
# join the pieces of each real bridge's carriageway, longest first, and keep one line per crossing
by={}
for s,c,n in bri:
    if c in('motorway','trunk','primary','secondary','tertiary'):by.setdefault((n,c),[]).append(s)
cand=[]
for(n,c),ss in by.items():
    m=unary_union(ss);m=linemerge(m) if m.geom_type=='MultiLineString' else m
    for l in parts(m):
        if parts(l.intersection(water)) and l.intersection(water).length>=25:cand.append((l.intersection(water).length,l,c,n))
extra=[]
for wet,l,c,n in sorted(cand,key=lambda q:-q[0]):
    for s in over(l):
        near=have.buffer(70)
        if s.intersection(near).length>.5*s.length:continue
        big=1 if c in('motorway','trunk') else 0
        bridges.append([big,s,n]);extra.append((n,c,round(wet)));have=have.union(s)
pk=lambda pts:[list(c) for c in pts]
json.dump({'roads':surface,'tunnels':tunnels,'bridges':[[hw,[ll(*c) for c in s.simplify(3).coords],n or ''] for hw,s,n in bridges]},open('data/crossings.json','w'),separators=(',',':'))
print('tunnel pieces',len(tunnels),'bridges',len(bridges),'added',len(extra))
for e in sorted(extra,key=lambda e:-e[2]):print('  +',e)
from collections import Counter
print(sorted(Counter(b[2] for b in bridges).items(),key=str))
