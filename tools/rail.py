# The railroad tracks Amtrak, MARC and VRE ride, for data/rail.json: from Union Station out along each of the five lines,
# on real track from Overture Maps (release 2026-12-16.0; OpenStreetMap data), steered by each railroad's own timetable
# shapes, which are too coarse to draw. pip install pyarrow shapely, then from an empty folder holding
#   g468/  MARC's GTFS (mdb-latest/us-maryland-maryland-transit-administration-gtfs-468.zip on storage.googleapis.com)
#   gv/    VRE's 2024 GTFS, whose shapes are far finer than today's (mdb-latest/us-virginia-virginia-railway-express-vre-gtfs-478.zip)
# run: python3 path/to/tools/rail.py   (writes rail.json there; copy it to data/)
import os,csv,json,math,collections,heapq,sys,re
import pyarrow.parquet as pq,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,shapely
from shapely.geometry import LineString,Point
if not os.path.exists('rail.parquet'):
    s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
    f=(pc.field('bbox','xmin')<-76.42)&(pc.field('bbox','xmax')>-77.66)&(pc.field('bbox','ymin')<39.33)&(pc.field('bbox','ymax')>38.47)&(pc.field('subtype')=='rail')
    d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/',filesystem=s3,format='parquet')
    pq.write_table(d.to_table(columns=['id','geometry','names','class','rail_flags','connectors'],filter=f),'rail.parquet')
W,S,E,N=-77.66,38.47,-76.42,39.33
KY=111320;KX=KY*math.cos(math.radians(38.9))
xy=lambda la,lo:((lo+77)*KX,(la-38.9)*KY)
ll=lambda x,y:(y/KY+38.9,x/KX-77)
G=collections.defaultdict(list);pos={}
for r in pq.read_table('rail.parquet').to_pylist():
    if r['class'] not in('standard_gauge','unknown'):continue
    g=shapely.from_wkb(r['geometry']);p=[(round(o,7),round(a,7)) for o,a in g.coords]
    for a,b in zip(p,p[1:]):
        pos[a]=xy(a[1],a[0]);pos[b]=xy(b[1],b[0]);d=math.dist(pos[a],pos[b]);G[a].append((b,d));G[b].append((a,d))
def rd(f):return list(csv.DictReader(open(f,encoding='utf-8-sig')))
def shapes(k,name):
    rid=[r['route_id'] for r in rd(f'g{k}/routes.txt') if r['route_long_name']==name][0]
    ids={t['shape_id'] for t in rd(f'g{k}/trips.txt') if t['route_id']==rid}
    sh=collections.defaultdict(list)
    for r in rd(f'g{k}/shapes.txt'):
        if r['shape_id'] in ids:sh[r['shape_id']].append((int(r['shape_pt_sequence']),float(r['shape_pt_lat']),float(r['shape_pt_lon'])))
    return [[(a,o) for _,a,o in sorted(v)] for v in sh.values()]
US=xy(38.8977,-77.0063)
out={}
for key,k,name in [('penn','468','PENN - WASHINGTON'),('camden','468','CAMDEN - WASHINGTON'),('brunswick','468','BRUNSWICK - WASHINGTON'),('fred','v','Fredericksburg Line'),('manassas','v','Manassas Line')]:
    s=max(shapes(k,name),key=len)
    if math.dist(xy(*s[0]),US)>math.dist(xy(*s[-1]),US):s=s[::-1]
    inside=[]
    for a,o in s:
        if not(S<a<N and W<o<E):break
        inside.append(xy(a,o))
    guide=LineString(inside);shapely.prepare(guide)
    near=lambda q:min(pos,key=lambda n:math.dist(pos[n],q))
    start,end=near(US),near(inside[-1])
    mids={}
    def pen(a,b):
        m=((pos[a][0]+pos[b][0])/2,(pos[a][1]+pos[b][1])/2);return 1+(guide.distance(Point(m))/60)**2
    D={start:0};P={};h=[(0,start)]
    while h:
        d,n=heapq.heappop(h)
        if n==end:break
        if d>D[n]:continue
        for m,l in G[n]:
            v=d+l*pen(n,m)
            if v<D.get(m,1e30):D[m]=v;P[m]=n;heapq.heappush(h,(v,m))
    path=[end]
    while path[-1]!=start:path.append(P[path[-1]])
    path=path[::-1];line=LineString([pos[n] for n in path])
    off=[line.distance(Point(q)) for q in inside]
    turns=[]
    for i in range(1,len(path)-1):
        a,b,c=pos[path[i-1]],pos[path[i]],pos[path[i+1]]
        t=abs((math.atan2(c[1]-b[1],c[0]-b[0])-math.atan2(b[1]-a[1],b[0]-a[0])+math.pi)%(2*math.pi)-math.pi)
        if t>math.radians(50):turns.append([round(v,5) for v in ll(*b)])
    print(key,'km %.1f'%(line.length/1000),'nodes',len(path),'start off US %.0f m'%math.dist(pos[start],US),'end',[round(v,4) for v in ll(*pos[end])],'guide pts',len(inside),'guide off track median %.0f max %.0f'%(sorted(off)[len(off)//2],max(off)),'sharp turns',turns[:5])
    sl=line.simplify(3)
    out[key]=[[round(v,5) for v in ll(x,y)] for x,y in sl.coords]
def tidy(n):
    n=re.sub(r' MARC( eb| wb| sb| nb| Washington)?$','',n).replace(' W VA','')
    n=re.sub(r' MD$','',n).title()
    return n.replace('Bwi Rail Station','BWI Airport').replace('St Denis','St. Denis')
stops={r['stop_id']:tidy(r['stop_name']) for r in rd('g468/stops.txt')}
json.dump({'lines':out,'marc':stops},open('rail.json','w'),separators=(',',':'))
