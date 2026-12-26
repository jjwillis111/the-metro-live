# data/trips.json: what each MARC and VRE train is timetabled to call at, and every Amtrak station's name, for the
# train cards and the path a tapped train shows. Run from the repository, pointing at a folder holding the unpacked
# current GTFS of MARC (g468/) and VRE (gv/) (see tools/rail.py for where they come from) and st.json
# (https://api.amtraker.com/v3/stations):   python3 tools/trips.py folder      pip install shapely
import csv,json,math,re,sys
from shapely.geometry import LineString,Point
D=sys.argv[1]+'/'
def rd(f):return list(csv.DictReader(open(D+f,encoding='utf-8-sig')))
KY=111320;KX=KY*math.cos(math.radians(38.9));xy=lambda a,o:((o+77)*KX,(a-38.9)*KY)
lines={k:LineString([xy(*p) for p in v]) for k,v in json.load(open('data/rail.json'))['lines'].items()}
def tidy(n):
    n=re.sub(r' MARC( eb| wb| sb| nb| Washington)?$','',n).replace(' W VA','')
    n=re.sub(r' MD$','',n).title()
    return n.replace('Bwi Rail Station','BWI Airport').replace('St Denis','St. Denis').replace('L Enfant',"L'Enfant").replace(' / ','-')
places,ids,trips={},{},{}
for folder,sys_ in (('g468','marc'),('gv','vre')):
    stops=rd(folder+'/stops.txt')
    at=lambda s:(round(float(s['stop_lat']),4),round(float(s['stop_lon']),4))
    named={at(s):s['stop_name'] for s in stops if len(s['stop_name'])>2 and s['stop_name']!='Lead'} # VRE names only the station, not its platforms
    for s in stops:
        n=s['stop_name'] if sys_=='marc' else named.get(at(s))
        if not n:continue
        n=tidy(n);ids[sys_+s['stop_id']]=n;places[n]=[round(float(s['stop_lat']),5),round(float(s['stop_lon']),5)]
    seq={}
    for r in rd(folder+'/stop_times.txt'):
        h,m,_=r['arrival_time'].split(':')
        if sys_+r['stop_id'] in ids:seq.setdefault(r['trip_id'],[]).append((int(r['stop_sequence']),ids[sys_+r['stop_id']],int(h)*60+int(m)))
    for t,v in seq.items():trips[sys_+t]=[[n,m] for _,n,m in sorted(v)]
amtrak={}
for code,s in json.load(open(D+'st.json')).items():
    n=s['name']
    if re.search(r'(Union|Penn|South|Back Bay)$',n):n+=' Station'
    n=n.replace('Baltimore Airport','BWI Airport')
    row=[n+(', '+s['state'] if s.get('state') else '')]
    if s.get('lat') and 38.47<s['lat']<39.33 and -77.66<s['lon']<-76.42:
        near=[k for k,l in lines.items() if l.distance(Point(xy(s['lat'],s['lon'])))<400]
        row+=[[round(s['lat'],5),round(s['lon'],5)],near[0] if len(near)==1 else ''] # which line it is on, if only one
    amtrak[code]=row
json.dump({'trips':trips,'ids':ids,'places':places,'amtrak':amtrak},open('data/trips.json','w'),separators=(',',':'))
print(len(trips),'trips',len(places),'places',{k:v for k,v in amtrak.items() if len(v)>1})
