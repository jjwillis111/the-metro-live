# Streets, bridges and tunnels for data/network.json, from Overture Maps (transportation/segment,
# release 2026-12-16.0; OpenStreetMap data). pip install pyarrow shapely, then:
#   python3 tools/network.py get && python3 tools/network.py
# Every carriageway is kept as it really runs, cut where a bridge or tunnel starts, and the pieces are
# joined into long lines, so a street and its bridge always share the same points.
import sys,os,re,json,math,collections
import pyarrow.parquet as pq,shapely
from shapely.geometry import LineString,Polygon,box
from shapely.ops import substring,unary_union,linemerge
SEG='/tmp/rd/seg.parquet'
W,S,E,N=-77.55,38.70,-76.72,39.15 # the same box as data/water.json
def get():
    import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs
    s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
    f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)&pc.field('subtype').isin(['road','rail'])
    d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/',filesystem=s3,format='parquet')
    os.makedirs(os.path.dirname(SEG),exist_ok=True)
    pq.write_table(d.to_table(columns=['id','geometry','names','subtype','class','subclass','road_flags','rail_flags','routes','access_restrictions','level_rules'],filter=f),SEG)
if sys.argv[1:]==['get']:get();sys.exit()
KY=111320;KX=KY*math.cos(math.radians(38.9))
xy=lambda la,lo:((lo+77)*KX,(la-38.9)*KY)
def unpack(r):
    y=x=0;o=[]
    for i in range(0,len(r),2):y+=r[i];x+=r[i+1];o.append(xy(y/1e5,x/1e5))
    return o
parts=lambda g:[p for p in getattr(g,'geoms',[g]) if p.geom_type=='LineString' and p.length>0]
BOX=box(*xy(S,W),*xy(N,E))
WAT=json.load(open('data/water.json'));water=Polygon()
for p in sorted((Polygon(unpack(r)).buffer(0) for r in WAT['water'] if len(r)>=6),key=lambda p:-p.area):
    water=water.symmetric_difference(p) if water.intersects(p) and water.contains(p.representative_point()) else water.union(p)
shapely.prepare(water)
# ── what each street is called, and how much it matters ──
SHORT={'Avenue':'Ave','Street':'St','Road':'Rd','Boulevard':'Blvd','Parkway':'Pkwy','Highway':'Hwy','Drive':'Dr','Freeway':'Fwy','Turnpike':'Tpke','Expressway':'Expy','Place':'Pl','Lane':'Ln','Court':'Ct','Terrace':'Ter'}
ALIAS={'George Washington Memorial Pkwy':'George Washington Pkwy','Rock Creek and Potomac Pkwy':'Rock Creek & Potomac Pkwy','Baltimore-Washington Pkwy':'Baltimore-Washington Pkwy','Francis Scott Key Bridge':'Key Bridge','Arlington Memorial Bridge':'Memorial Bridge','Marion Barry Avenue':'Marion Barry Ave','Dulles Greenway':'Dulles Greenway','Custis Memorial Pkwy':'I-66','US 50 Bridge':'US 50'}
def called(r,whole=False): # whole: keep North, South, East, West, as side streets are named
    n=(r['names'] or {}).get('primary') or ''
    ref={(x['network'] or '',x['ref'] or '') for x in r['routes'] or []}
    for net,k in sorted(ref):
        if net in('US:I','US:I:Express','US:I:Spur') and k and r['class']=='motorway' :
            big=[q for m,q in ref if m.startswith('US:I') and q];return 'I-'+max(big,key=lambda q:(len(q),q))
    n=re.sub(r' (Northwest|Northeast|Southwest|Southeast|Soutwest)$','',n)
    if whole:n=re.sub(r'^(North|South|East|West) (?!Capitol )(?=.+ \w+$)',lambda m:m[1][0]+' ',n)
    else:n=re.sub(r'^(North|South|East|West) (?!Capitol|Dakota|Virginia|Carolina)(?=\w+ (Street|Avenue|Road|Boulevard|Drive|Highway)$)','',n)
    if not whole:n=re.sub(r'^(North|South) (?=George Mason|Glebe|Washington|Van Dorn|Fairfax)','',n)
    n=re.sub(r' \((Local|Express|Inner Loop|Outer Loop)\)$','',n)
    w=n.split(' ')
    if len(w)>1:w=w[:1]+[SHORT.get(q,q) for q in w[1:]]
    n=' '.join(w).replace(' Junior ',' Jr ').replace('Jr. ','Jr ').replace('Saint ','St ');n=ALIAS.get(n,n)
    if r['class']=='motorway' and ('US:US','50') in ref and not n.startswith(('New York','Constitution')):n='US 50'
    if ('US:VA','110') in ref:n='VA 110'
    return n
PARK=re.compile(r'^(George Washington|Clara Barton|Rock Creek & Potomac|Suitland|Baltimore-Washington) Pkwy$|^(Whitehurst Fwy|VA 110|E St Expy|Dulles)')
GRAND=re.compile(r'^(Connecticut|Massachusetts|Pennsylvania|Wisconsin|Georgia|New York|Rhode Island|Constitution|Independence|Maryland|Virginia) Ave$|^(16th|14th|K|North Capitol|South Capitol|East Capitol|7th|17th) St$|^(Key|Memorial|Chain|Roosevelt) Bridge$|Dupont Circle|Logan Circle|Washington Circle|Scott Circle|Thomas Circle|Sheridan Circle|Mount Vernon Sq|Ward Circle|Chevy Chase Circle|Lincoln Memorial Circle|Columbus Circle|Westmoreland Circle')
# through streets that the source counts as minor, but people steer by
THROUGH=re.compile(r'^(Crystal|Walter Reed|George Mason) Dr$|^(Kansas|Vermont|New Hampshire|Martin Luther King Jr|Alabama|Minnesota|Southern|Eastern|Nebraska|Maryland|New Jersey|Louisiana|Delaware|Mount Vernon|Eisenhower) Ave$|^(Columbia|Reno|Naylor|Wheeler|Seminary) Rd$|^(P|8th|9th|11th|13th|15th|Harvard) St$|^Williamsburg Blvd$')
# the avenues that keep their name across the District line
OUT=re.compile(r'^(Connecticut|Massachusetts|Pennsylvania|Wisconsin|Georgia|New York|Rhode Island) Ave$')
WIDE=box(*xy(38.72,-77.42),*xy(39.12,-76.80))
CORE=box(*xy(38.76,-77.28),*xy(39.05,-76.86))
DCBOX=box(*xy(38.79,-77.12),*xy(39.0,-76.91))
def rank(r,n,g):
    c=r['class'];link=r['subclass']=='link';gate=r['subclass']
    if link:
        if c in('motorway','trunk'):return 4
        return 4 if c in('primary','secondary') and g.intersects(CORE) else None
    if c=='motorway' or c in('trunk','primary','secondary') and PARK.search(n):return 0
    if (GRAND.search(n) and g.intersects(DCBOX) or OUT.search(n) and g.intersects(CORE)) and c in('trunk','primary','secondary','tertiary'):return 1
    if c in('trunk',):return 2
    if c=='primary':return 2
    if c=='secondary' and g.intersects(WIDE):return 3
    if c=='tertiary' and THROUGH.search(n) and g.intersects(CORE):return 3
    return None
def cuts(r,g):
    """pieces of one segment, as (line, kind, level): kind 0 ground, 1 bridge, 2 tunnel"""
    at={0.,1.};fl=[]
    for f in r['road_flags'] or []:
        for v in f['values']:
            if v in('is_bridge','is_tunnel','is_under_construction'):
                a,b=f.get('between') or (0,1);fl.append((v,a,b));at|={a,b}
    lv=[]
    for f in r['level_rules'] or []:
        a,b=f.get('between') or (0,1);lv.append((f['value'],a,b));at|={a,b}
    at=sorted(at)
    for a,b in zip(at,at[1:]):
        m=(a+b)/2;has={v for v,p,q in fl if p<=m<=q}
        if 'is_under_construction' in has or b-a<1e-9:continue
        k=2 if 'is_tunnel' in has else 1 if 'is_bridge' in has else 0
        z=next((v for v,p,q in lv if p<=m<=q),0)
        s=substring(g,a,b,normalized=True) if (a,b)!=(0,1) else g
        if s.geom_type=='LineString' and s.length>0:yield s,k,(max(1,z) if k==1 else 0 if k==0 else -1)
groups=collections.defaultdict(list)
for r in pq.read_table(SEG,filters=[('subtype','=','road'),('class','in',['motorway','trunk','primary','secondary','tertiary'])]).to_pylist():
    g=shapely.from_wkb(r['geometry']);g=LineString([xy(y,x) for x,y in g.coords])
    if not g.intersects(BOX):continue
    n=called(r);k=rank(r,n,g)
    if k is None:continue
    one=any(a['access_type']=='denied' and (a.get('when') or {}).get('heading')=='backward' and not (a['when'].get('mode')) for a in r['access_restrictions'] or [])
    if k==4:n='' if r['class'] in('motorway','trunk') else ' '
    for s,kind,z in cuts(r,g):groups[(k,n,kind,z,one)].append(s)
# a scrap of a grand avenue cut off from the rest of it is drawn as an ordinary street
for n in {n for k,n,*_ in groups if k==1 and n.endswith((' Ave',' St'))}:
    mine=[q for q in groups if q[0]==1 and q[1]==n];blob=unary_union([s for q in mine for s in groups[q]]).buffer(40)
    small=[b for b in getattr(blob,'geoms',[blob]) if b.area/80<600]
    for q in mine:
        scrap=[s for s in groups[q] if any(b.intersects(s) for b in small)]
        if scrap:groups[q]=[s for s in groups[q] if s not in scrap];groups[(3,)+q[1:]]+=scrap
groups={k:v for k,v in groups.items() if v}
# round to the stored grid first, so that pieces that met still meet
Q=5e-6
grid=lambda c:(round((c[1]/KY+38.9-39)/Q),round(c[0]/KX/Q))
back=lambda c:xy(39+c[0]*Q,-77+c[1]*Q)
def enc(pts):
    o='';py=px=0
    for y,x in pts:
        for v in(y-py,x-px):
            v=v<<1 if v>=0 else ~(v<<1)
            while v>=32:o+=chr((32|v&31)+63);v>>=5
            o+=chr(v+63)
        py,px=y,x
    return o
def thin(l,k):
    if l.length<25:return l
    return l.simplify(.8 if l.intersects(DCBOX) else 1.6 if l.intersects(CORE) else 4)
out=[];stat=collections.Counter()
for (k,n,kind,z,one),ss in sorted(groups.items(),key=lambda q:tuple(map(str,q[0]))):
    m=linemerge(ss) if len(ss)>1 else ss[0];ls=[]
    for l in parts(m):
        l=l.intersection(BOX)
        for p in parts(l):
            if kind==2 and p.length<140:kk,zz=0,-1  # a short underpass is just a street passing below another
            else:kk,zz=kind,z
            wet=int(kk==1 and p.intersection(water).length>=15)
            q=[grid(c) for c in thin(p,k).coords];q=[c for i,c in enumerate(q) if not i or c!=q[i-1]]
            if len(q)<2:continue
            ls.append((3 if kk==2 else 2 if wet else kk,zz,enc(q)));stat[(k,kk)]+=len(q)
    by=collections.defaultdict(list)
    for a,b,c in ls:by[(a,b)].append(c)
    for (a,b),c in by.items():out.append([5 if n==' ' else k,n.strip(),a,b,int(one),c]) # kind: 0 ground, 1 bridge, 2 bridge over water, 3 tunnel
# ── where Metro crosses the water on a bridge of its own ──
decks=[]
for r in pq.read_table(SEG,filters=[('subtype','=','rail'),('class','=','subway')]).to_pylist():
    g=shapely.from_wkb(r['geometry']);g=LineString([xy(y,x) for x,y in g.coords])
    for f in r['rail_flags'] or []:
        if 'is_bridge' in f['values']:
            a,b=f.get('between') or (0,1);s=substring(g,a,b,normalized=True)
            if s.length>0:decks.append(s)
metro=[];near=60 # metres of deck kept past each bank
for l in sorted(parts(linemerge(unary_union(decks))),key=lambda l:-l.length):
    wet=[p for p in parts(l.intersection(water)) if p.length>=8]
    if not wet:continue
    d=sorted(l.project(shapely.Point(c)) for p in wet for c in(p.coords[0],p.coords[-1]))
    s=substring(l,max(0,d[0]-near),min(l.length,d[-1]+near))
    if any(s.distance(o)<40 and s.intersection(o.buffer(40)).length>.5*s.length for o in metro):continue # the other track
    metro.append(s);print('metro bridge',round(s.length),'m, over water',round(sum(p.length for p in wet)),[round(v,4) for v in(s.centroid.y/KY+38.9,s.centroid.x/KX-77)])
json.dump({'q':Q,'metro':[enc([grid(c) for c in s.simplify(1).coords]) for s in metro],'net':out},open('data/network.json','w'),separators=(',',':'))
print(len(out),os.path.getsize('data/network.json'),sorted(stat.items()))
# ── side streets: every other street, in squares that the modern map fetches only up close (streets/) ──
TS,TW=.04,.05 # one square, in degrees of latitude and longitude
side=collections.defaultdict(list)
for r in pq.read_table(SEG,filters=[('subtype','=','road'),('class','in',['motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','pedestrian'])]).to_pylist():
    if r['subclass']=='link':continue
    g=shapely.from_wkb(r['geometry']);g=LineString([xy(y,x) for x,y in g.coords])
    if not g.intersects(BOX):continue
    n=called(r,True)
    if r['class']=='pedestrian' and n!='Beach Dr':continue # its car-free stretches through Rock Creek Park are still the road people know
    if r['class']=='service': # only those with a street's name: no alleys, driveways or parking, nothing shut to all
        if not n or r['subclass'] or any(a['access_type']=='denied' and not a.get('when') for a in r['access_restrictions'] or []):continue
    elif r['class'] not in('residential','unclassified','living_street','pedestrian') and rank(r,n,g) is not None:continue # already a large street
    tier=int(r['class'] not in('residential','living_street','service'))  # car-free Beach Drive keeps a through road's width # 1: a street that leads somewhere, drawn a little wider
    for s,kind,z in cuts(r,g):
        if kind!=2:side[(n,tier)].append(s)
tiles=collections.defaultdict(lambda:collections.defaultdict(list))
for (n,tier),ss in sorted(side.items()):
    m=linemerge(ss) if len(ss)>1 else ss[0]
    for l in parts(m):
        for p in parts(l.intersection(BOX)):
            p=p.simplify(1 if p.intersects(CORE) else 2)
            a,b,c,d=p.bounds;a,c=a/KX-77,c/KX-77;b,d=b/KY+38.9,d/KY+38.9
            for i in range(int((b-S)//TS),int((d-S)//TS)+1):
                for j in range(int((a-W)//TW),int((c-W)//TW)+1):
                    for q in parts(p.intersection(box(*xy(S+i*TS,W+j*TW),*xy(S+(i+1)*TS,W+(j+1)*TW)))):
                        q=[grid(c) for c in q.coords];q=[c for k,c in enumerate(q) if not k or c!=q[k-1]]
                        if len(q)>1:tiles[(i,j)][(n,tier)].append(enc(q))
os.makedirs('streets',exist_ok=True)
for old in os.listdir('streets'):os.remove('streets/'+old)
for (i,j),t in tiles.items():
    json.dump([[n,tier,ls] for (n,tier),ls in t.items()],open(f'streets/{i}_{j}.json','w'),separators=(',',':'))
json.dump({'s':S,'w':W,'ds':TS,'dw':TW,'keys':sorted(f'{i}_{j}' for i,j in tiles)},open('data/sides.json','w'),separators=(',',':'))
print('side streets:',len(tiles),'squares',sum(os.path.getsize('streets/'+f) for f in os.listdir('streets')),'bytes')
