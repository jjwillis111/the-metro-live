# Parks for the zoomed-out map, added to region.js: "parksBig" (drawn at every overview zoom) and "parks" (from zoom 11).
# Inside the box of data/parks.json they are that file's own parks; outside it, Overture base/land_use (release 2026-12-16.0;
# OpenStreetMap data), the same classes, which cover 98.6% of parks.json where the two overlap. One set, merged and then
# sorted by size, so nothing changes where one source takes over from the other. pip install pyarrow shapely; then
#   python3 tools/regionparks.py get && python3 tools/regionparks.py
import sys,os,json,math,re
import pyarrow.parquet as pq,shapely
from shapely.geometry import box,Polygon
from shapely.ops import unary_union
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');RAW='/tmp/pk/use.parquet'
W,S,E,N=-77.88,38.14,-76.43,39.79 # as far as region.js goes
if sys.argv[1:]==['get']:
    import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs
    s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
    f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
    d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=base/type=land_use/',filesystem=s3,format='parquet')
    os.makedirs(os.path.dirname(RAW),exist_ok=True);pq.write_table(d.to_table(columns=['geometry','subtype','class'],filter=f),RAW);sys.exit()
CLASSES={('park','park'),('protected','nature_reserve'),('protected','national_park'),('protected','state_park'),('golf','golf_course'),('cemetery','cemetery')}
INNER=box(-77.55,38.70,-76.72,39.15);K=111.32**2*math.cos(math.radians(38.9)) # km2 to a square degree
t=pq.read_table(RAW).to_pylist();g=shapely.from_wkb([r['geometry'] for r in t])
osm=unary_union([shapely.make_valid(x) for r,x in zip(t,g) if (r['subtype'],r['class']) in CLASSES and x.geom_type.endswith('Polygon')])
ours=json.load(open(ROOT+'/data/parks.json'))
ours=unary_union([Polygon([c[::-1] for c in p[0]],[[c[::-1] for c in r] for r in p[1:]]).buffer(0) for p in ours])
u=unary_union([ours,osm.difference(INNER).intersection(box(W,S,E,N))])
u=u.buffer(1.5e-4).buffer(-1.5e-4) # join parcels a lane apart
out={'parksBig':[],'parks':[]};n={'parksBig':0,'parks':0}
def line(c):
    o=[];py=px=0
    for x,y in c:
        a,b=round((y-39)*1e4),round((x+77)*1e4)
        if o and a==py and b==px:continue
        o+=[a-py,b-px];py,px=a,b
    return o
for p in getattr(u,'geoms',[u]):
    a=p.area*K
    if a<.15:continue
    k='parksBig' if a>=.6 else 'parks';p=p.simplify(4e-4)
    for q in getattr(p,'geoms',[p]):
        if q.is_empty:continue
        out[k].append(line(q.exterior.coords[:-1]));n[k]+=1
        out[k]+=[line(i.coords[:-1]) for i in q.interiors if Polygon(i).area*K>=.1]
src=open(ROOT+'/region.js').read();head,body=src.split('drawRegionData(',1)
data=json.loads(body.rstrip().rstrip(';').rstrip()[:-1]);data.update(out)
head=re.sub(r'\n?// Parks:.*','',head.split('window.')[0].rstrip('\n'))
open(ROOT+'/region.js','w').write(head+'\n// Parks: Open Data DC, MWCOG and OpenStreetMap contributors (tools/regionparks.py).\nwindow.drawRegionData('+json.dumps(data,separators=(',',':'))+');\n')
print(n,{k:sum(map(len,v))//2 for k,v in out.items()},os.path.getsize(ROOT+'/region.js'))
