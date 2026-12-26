# The walking network the trip planner routes on (walk/*.json) and where each station's doors are (data/entrances.json).
# Paths, pavements, steps and streets come from Overture transportation/segment (release 2026-12-16.0; OpenStreetMap
# data), within 3 km of a station. Doors come from DC GIS "Metro Station Entrances (Regional)".
#   pip install pyarrow shapely && python3 tools/walk.py get && python3 tools/walk.py
import sys,os,json,math,collections,glob,urllib.request,shutil
import pyarrow.parquet as pq,shapely
from shapely.geometry import LineString
SEG='/tmp/walk/seg.parquet';ENT='/tmp/walk/ent.json'
W,S,E,N=-77.55,38.70,-76.72,39.15
def get():
    import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs
    os.makedirs('/tmp/walk',exist_ok=True)
    s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
    f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)&(pc.field('subtype')=='road')
    d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/',filesystem=s3,format='parquet')
    pq.write_table(d.to_table(columns=['geometry','class','subclass','access_restrictions','connectors'],filter=f),SEG)
    urllib.request.urlretrieve('https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Transportation_Rail_Bus_WebMercator/MapServer/111/query?where=1%3D1&outFields=NAME&outSR=4326&f=geojson',ENT)
if sys.argv[1:]==['get']:get();sys.exit()
Q=1e-5;DS,DW=.01,.013
KY=111000;KX=86640
stations=json.load(open('data/geo.json'))['ST']
P=[s['p'] for s in stations]
def dist(a,b):return math.hypot((a[1]-b[1])*KX,(a[0]-b[0])*KY)
# doors, by the nearest station
doors=collections.defaultdict(list)
for f in json.load(open(ENT))['features']:
    lo,la=f['geometry']['coordinates'][:2]
    d,i=min((dist((la,lo),p),i) for i,p in enumerate(P))
    if d<600:doors[i].append([round(la,5),round(lo,5)])
json.dump({stations[i]['n']:v for i,v in sorted(doors.items())},open('data/entrances.json','w'),separators=(',',':'))
print('stations with doors',len(doors),'of',len(stations),'; without:',[s['n'] for i,s in enumerate(stations) if i not in doors])
def enc(pts):
    o='';py=px=0
    for y,x in pts:
        for v in(y-py,x-px):
            v=v<<1 if v>=0 else ~(v<<1)
            while v>=32:o+=chr((32|v&31)+63);v>>=5
            o+=chr(v+63)
        py,px=y,x
    return o
# squares of ground within 3 km of a station
def cell(la,lo):return int((la-S)//DS),int((lo-W)//DW)
near=set()
for p in P:
    ci,cj=cell(*p)
    for i in range(ci-4,ci+5):
        for j in range(cj-4,cj+5):
            c=(S+(i+.5)*DS,W+(j+.5)*DW)
            if dist(c,p)<3000:near.add((i,j))
def barred(rules):
    shut=False
    for r in rules or []:
        w=r.get('when') or {};modes=w.get('mode')
        if r.get('between'):continue
        if modes and 'foot' in modes and r['access_type'] in('allowed','designated'):return False
        if r['access_type']=='denied' and not any(w.get(k) for k in w if k!='mode') and (not modes or 'foot' in modes):shut=True
    return shut
BACK={'alley','parking_aisle','driveway','drive_through'} # ways behind and between buildings: used, but not as short cuts
tiles=collections.defaultdict(lambda:[[],[],[]]);n=0;edges=[]
t=pq.read_table(SEG)
for batch in t.to_batches(20000):
    for r in batch.to_pylist():
        if r['class']=='motorway' or barred(r['access_restrictions']):continue
        g=shapely.from_wkb(r['geometry'])
        x0,y0,x1,y1=g.bounds
        if cell(y0,x0) not in near and cell(y1,x1) not in near:continue
        # Overture says where along a street each junction is, as a share of its length on the ground; the junction
        # is a corner of the line, so take that corner exactly, or the streets meeting there won't join
        ll=list(g.coords);run=[0]
        for p,q in zip(ll,ll[1:]):run.append(run[-1]+math.hypot((q[0]-p[0])*KX,(q[1]-p[1])*KY))
        cuts={0,len(ll)-1}
        for c in r['connectors'] or []:cuts.add(min(range(len(ll)),key=lambda i:abs(run[i]-c['at']*run[-1])))
        cuts=sorted(cuts)
        for a,b in zip(cuts,cuts[1:]):
            s=LineString(ll[a:b+1]).simplify(2.5e-5)
            pts=[(round((y-39)/Q),round((x+77)/Q)) for x,y in s.coords]
            if pts[0]==pts[-1] and len(pts)<3:continue
            k=cell(39+pts[0][0]*Q,-77+pts[0][1]*Q)
            if k not in near:continue
            edges.append((k,1 if r['class']=='steps' else 2 if r['subclass'] in BACK else 0,pts))
# drop scraps that join nothing (a path round a courtyard), so a walk never starts out stranded on one
up={}
def top(x):
    while up.setdefault(x,x)!=x:up[x]=up[up[x]];x=up[x]
    return x
for k,st,pts in edges:up[top(pts[0])]=top(pts[-1])
size=collections.Counter(top(p[0]) for k,st,p in edges)
for k,st,pts in edges:
    if size[top(pts[0])]>=150:tiles[k][st].append(enc(pts));n+=1
big=size.most_common(5);print('largest joined pieces',[c for _,c in big],'of',len(edges),'edges')
shutil.rmtree('walk',ignore_errors=True);os.mkdir('walk')
for (i,j),v in tiles.items():
    json.dump([' '.join(x) for x in v],open(f'walk/{i}_{j}.json','w'),separators=(',',':'))
json.dump({'s':S,'w':W,'ds':DS,'dw':DW,'q':Q,'keys':sorted(f'{i}_{j}' for i,j in tiles)},open('data/walk.json','w'),separators=(',',':'))
print(n,'edges in',len(tiles),'squares')
