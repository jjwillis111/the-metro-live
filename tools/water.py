# pip install pyarrow shapely; fetch Overture base/water for the region into ov.parquet first
import os,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,pyarrow.parquet as pq
kw=dict(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
ca=os.path.expanduser('~/.ccr/ca-bundle.crt')
try: s3=fs.S3FileSystem(tls_ca_file_path=ca,**kw)
except TypeError: s3=fs.S3FileSystem(**kw)
d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=base/type=water/',filesystem=s3,format='parquet')
f=(pc.field('bbox','xmin')<-76.43)&(pc.field('bbox','xmax')>-77.88)&(pc.field('bbox','ymin')<39.79)&(pc.field('bbox','ymax')>38.14)
t=d.to_table(columns=['geometry','names','subtype','class','is_intermittent'],filter=f)
pq.write_table(t,'/tmp/water/ov.parquet');print(t.num_rows)
# Water outlines for data/water.json, from Overture Maps (base/water, release 2026-12-16.0; OpenStreetMap data)
import pyarrow.parquet as pq,shapely,math,json
from shapely.geometry import box
from shapely.ops import unary_union,linemerge
t=pq.read_table('/tmp/water/ov.parquet').to_pylist();g=shapely.from_wkb([r['geometry'] for r in t])
METRO=box(-77.55,38.70,-76.72,39.15);DC=box(-77.12,38.79,-76.91,39.0)
K=111320*math.cos(math.radians(38.9))*111320
name=lambda r:(r['names'] or {}).get('primary')
polys=[];lines=[]
for r,x in zip(t,g):
    if not x.intersects(METRO) or r['is_intermittent']:continue
    if x.geom_type.endswith('Polygon'):
        if r['class'] in('swimming_pool','wastewater') or name(r)=='Reflecting Pool':continue # the Reflecting Pool is drawn from DC GIS
        if x.area*K>=(500 if x.intersects(DC) else 6000):polys.append(x.intersection(METRO))
    elif x.geom_type in('LineString','MultiLineString') and r['class'] in('river','stream','canal') and name(r):
        lines.append((name(r),x.intersection(METRO)))
u=unary_union([p.buffer(2e-6) for p in polys]).buffer(-2e-6)
u=unary_union([u.intersection(DC).simplify(2.5e-5),u.difference(DC).simplify(1.2e-4)]).buffer(1e-6).buffer(-1e-6).simplify(5e-6)
# the two levels of detail don't quite meet along the box, which left a hairline across the Potomac: close it
seam=DC.exterior.buffer(4e-4);u=unary_union([u,u.intersection(seam).buffer(1.5e-4,join_style='mitre').buffer(-1.5e-4,join_style='mitre').intersection(seam)])
def pack(c):
    o=[];py=px=0
    for x,y in c:
        a,b=round(y*1e5),round(x*1e5);o+=[a-py,b-px];py,px=a,b
    return o
rings=[]
for p in getattr(u,'geoms',[u]):
    if p.area*K<400:continue
    rings.append(pack(p.exterior.coords[:-1]))
    rings+=[pack(i.coords[:-1]) for i in p.interiors if shapely.Polygon(i).area*K>=600]
# named streams and canals, where they are not already inside a drawn shape
by={}
for n,x in lines:by.setdefault(n,[]).extend(getattr(x,'geoms',[x]))
out=[]
for n,parts in by.items():
    m=unary_union(parts);m=linemerge(m) if m.geom_type=='MultiLineString' else m
    if m.length*96000<2500 or n=='Washington City Canal':continue # buried since the 1870s
    d=m.difference(u.buffer(5e-5))
    for l in getattr(d,'geoms',[d]):
        if l.is_empty or l.length*96000<150:continue
        s=l.simplify(3e-5 if l.intersects(DC) else 1.5e-4);out.append(pack(s.coords))
import sys;sys.path.insert(0,'/home/user/the-metro-live/tools');from crisp import crisp;crisp(rings) # square up the man-made pools
json.dump({'water':rings,'streams':out},open('/home/user/the-metro-live/data/water.json','w'),separators=(',',':'))
print(len(rings),sum(map(len,rings))//2,len(out),sum(map(len,out))//2,len(open('/home/user/the-metro-live/data/water.json').read()))
dcn=sorted({n for n,p in by.items() if unary_union(p).intersects(DC)});print(dcn)
