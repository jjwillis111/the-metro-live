# Checks every pin tools/places.py would publish against two other sources, and writes data/placefix.json:
# official street address points (Overture addresses, from the National Address Database) and the named
# outlines that come from OpenStreetMap (Overture buildings and land use). A pin that disagrees with both
# its own address and nothing backs it up is moved to the address, or hidden when that is doubtful.
#   pip install pyarrow shapely && python3 tools/places.py get && python3 tools/placecheck.py && python3 tools/places.py
import json,re,math,collections,unicodedata
import pyarrow.parquet as pq,shapely
D='/tmp/walk/'
AB=dict(x.split(':') for x in 'street:st avenue:ave av:ave road:rd drive:dr boulevard:blvd lane:ln court:ct place:pl highway:hwy parkway:pkwy pky:pkwy circle:cir circuit:cir terrace:ter square:sq center:ctr plaza:plz turnpike:tpke route:rt north:n south:s east:e west:w northwest:nw northeast:ne southwest:sw southeast:se first:1st second:2nd third:3rd fourth:4th fifth:5th sixth:6th seventh:7th eighth:8th ninth:9th tenth:10th fort:ft mount:mt saint:st'.split())
TYPES=set('st ave rd dr blvd ln ct pl hwy pkwy cir ter sq pike plz way tpke trl loop row walk xing aly'.split());QUAD={'nw','ne','sw','se'}
def toks(s):return[AB.get(t,t) for t in re.findall(r'[a-z0-9]+',s.lower().replace('.','').replace("'",''))]
def street(tk):
    q=next((t for t in reversed(tk) if t in QUAD),None);tk=[t for t in tk if t not in QUAD];ty=None
    for i in range(len(tk)-1,0,-1):
        if tk[i] in TYPES:ty=tk[i];tk=tk[:i];break
    return ' '.join(tk),ty,q
def parse(free):
    m=re.match(r'\s*(\d+)[a-z]?\s+(.*)',(free or '').lower())
    if not m:return None
    n,rest=m.groups();tk=toks(re.split(r',|#|\bsuite\b|\bste\b|\bunit\b|\bapt\b|\bfl\b|\bfloor\b|\brm\b|\broom\b|\bbldg\b',rest)[0])
    for i,t in enumerate(tk):
        if i and t in TYPES:
            j=i+1
            while j<len(tk) and tk[j] in TYPES:j+=1
            if j<len(tk) and tk[j] in QUAD:j+=1
            tk=tk[:j];break
    return(n,street(tk)) if tk else None
def dist(a,b):return math.hypot((a[0]-b[0])*111200,(a[1]-b[1])*86600)
def norm(n):
    n=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower().replace('&',' and ').replace("'",'')
    return ' '.join(w for w in re.findall(r'[a-z0-9]+',n) if w not in('the','of','and','at','llc','inc'))

t=pq.read_table(D+'places.parquet')
rows=t.to_pylist()
P={}
_src=open('tools/places.py').read()
exec(_src[_src.index('def words('):_src.index('# -- end --')])
for r in published(rows,set()):P[(r['name'],r['la'],r['lo'])]=r['row']

# address points, only the numbers and streets some place uses
want={}
for k,o in P.items():
    p=parse((o['addresses'] or [{}])[0].get('freeform'))
    if p:want[k]=p
need={(n,s[0]) for n,s in want.values()}
a=pq.read_table(D+'addresses.parquet');idx=collections.defaultdict(list);cache={}
g=shapely.from_wkb(a['geometry'].to_numpy(zero_copy_only=False))
for lo,la,n,s,z in zip(shapely.get_x(g).tolist(),shapely.get_y(g).tolist(),a['number'].to_pylist(),a['street'].to_pylist(),a['postcode'].to_pylist()):
    if not n or not s:continue
    k=cache.get(s) or cache.setdefault(s,street(toks(s)))
    n=n.lower().split('-')[0].strip()
    if(n,k[0]) in need:idx[(n,k[0])].append(((la,lo),k[1],k[2],(z or '')[:5]))
del a,g
def tight(c):return bool(c) and max(dist(c[0][0],x[0]) for x in c)<250
def address(k):
    """(metres from the pin to its address, the address point, whether that point is certain)"""
    if k not in want:return None
    n,(core,ty,q)=want[k];c=[x for x in idx.get((n,core),[]) if(not ty or not x[1] or x[1]==ty) and(not q or not x[2] or x[2]==q)]
    if not c:return None
    pin=k[1:];zp=((P[k]['addresses'] or [{}])[0].get('postcode') or '')[:5];z=[x for x in c if zp and x[3]==zp]
    near=min(c,key=lambda x:dist(pin,x[0]))
    if dist(pin,near[0])<=400:return dist(pin,near[0]),near[0],True
    best=min(z or c,key=lambda x:dist(pin,x[0]))
    return dist(pin,best[0]),best[0],tight(z) or(bool(ty) and tight(c))

osm=collections.defaultdict(list)
for f in('building','land_use','infrastructure','land'):
    for o in pq.read_table(D+f+'.parquet').to_pylist():
        if any(s['dataset']=='OpenStreetMap' for s in o['sources']):
            osm[norm(o['names']['primary'])].append((shapely.from_wkb(o['geometry']),o['class'] or ''))
def metres(g):return shapely.affinity.affine_transform(g,[86600,0,0,111200,0,0])
import shapely.affinity
names=collections.Counter(norm(k[0]) for k in P)
def outline(k):
    """the one OpenStreetMap outline with this name: (metres from a point to it, its centre, its class)"""
    n=norm(k[0]);o=osm.get(n)
    if not o or len(n.split())<2 or names[n]>2:return None
    c=[(g.centroid.y,g.centroid.x) for g,_ in o]
    if max(dist(c[0],x) for x in c)>300:return None
    gs=[metres(g) for g,_ in o]
    return(lambda p:min(shapely.distance(shapely.Point(p[1]*86600,p[0]*111200),g) for g in gs)),c[0],o[0][1]

def cat(o):
    h=(o['taxonomy'] or {}).get('hierarchy') or []
    return(h+['',''])[:2]
# one campus address for many buildings (a university's) says nothing about where each one is
at=collections.Counter(want[k] for k in want if cat(P[k])[0]=='education')
def public(o):
    a,b=cat(o)
    return a in('education','arts_and_entertainment','geographic_entities','cultural_and_historic','community_and_government') and b not in('place_of_worship','religious_organization','civic_organization','social_or_community_service')
def outdoors(k,o):return cat(o)[1] in('park','air_transport_facility_or_service') or cat(o)[0]=='geographic_entities' or re.search(r'\b(park|trail|airport|terminal|concourse|cemetery|forest)\b',k[0].lower()) or re.search(r'saarinen|aviation cir',str((o['addresses'] or [{}])[0].get('freeform')).lower())
SCHOOL={'school','university','college','kindergarten','hospital'}

closed=collections.defaultdict(list)
for o in rows:
    if o['operating_status']=='permanently_closed':
        p=shapely.from_wkb(o['geometry']);closed[norm((o['names'] or {}).get('primary') or '')].append(((p.y,p.x),parse((o['addresses'] or [{}])[0].get('freeform'))))

move={};hide={};unsure=set();stat=collections.Counter()
for k,o in P.items():
    pin=k[1:];A=address(k);S=outline(k)
    stat['places']+=1;stat['address checked']+=bool(A);stat['outline checked']+=bool(S)
    if any(dist(pin,c)<100 and p and p==want.get(k) for c,p in closed.get(norm(k[0]),())):hide[k]='listed as closed';continue
    if A and A[0]>600:stat['pin over 600 m from its address']+=1
    if S and S[0](pin)<150:stat['backed by OpenStreetMap']+=1;continue
    if A and A[0]>600:unsure.add(k) # disagrees with its address: stays marked unless OpenStreetMap settles it
    if A and A[0]<=600:continue
    if outdoors(k,o):continue
    if A:
        d,pt,sure=A
        if S and S[0](pt)<200:move[k]=(pt,'address and OpenStreetMap agree')
        elif at[want[k]]>=3:continue
        elif public(o):
            if d>3000:hide[k]='public place far from its address'
        elif sure:move[k]=(pt,'moved to its address')
        elif d>1000:hide[k]='far from its address, which is uncertain'
    elif S and S[0](pin)>500:
        if S[2] in SCHOOL and cat(o)[0] in('education','health_care'):move[k]=(S[1],'moved to OpenStreetMap outline')
        elif S[0](pin)>1500 and public(o):hide[k]='far from OpenStreetMap, no address'
unsure-=set(hide)
unsure-={k for k,v in move.items() if v[1]!='moved to its address'} # OpenStreetMap agrees with these
unsure|={k for k,v in move.items() if v[1]=='moved to its address'} # one source only
stat['marked Location not confirmed']=len(unsure)
for k,v in hide.items():stat['hidden: '+v]+=1
for k,v in move.items():stat[v[1]]+=1
for s,n in sorted(stat.items()):print(n,s)
json.dump({'move':[[*k,round(v[0][0],5),round(v[0][1],5)] for k,v in sorted(move.items())],'hide':[list(k) for k in sorted(hide)],'unsure':[list(k) for k in sorted(unsure)]},open('data/placefix.json','w'),separators=(',',':'),ensure_ascii=False)
