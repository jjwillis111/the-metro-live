# WMATA's own rail timetable and station layout, packed small for the trip planner (timetable.json).
# The source is WMATA's rail GTFS as republished by the Mobility Database (no key needed). Run daily by
# .github/workflows/timetable.yml. It writes nothing unless the new file passes its checks, so a broken
# download leaves the last good timetable in place.
#   python3 tools/timetable.py out/timetable.json [feed.zip]
import sys,io,csv,json,zipfile,collections,datetime,heapq,urllib.request,zoneinfo
URL='https://files.mobilitydatabase.org/mdb-1847/latest.zip'
DAYS=21
out=sys.argv[1]
if len(sys.argv)>2:z=zipfile.ZipFile(sys.argv[2])
else:z=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'timetable-fetch'}),timeout=120).read()))
def table(f):return csv.DictReader(io.TextIOWrapper(z.open(f),'utf-8-sig'))
stops={s['stop_id']:s for s in table('stops.txt')}
code=lambda stop:stop.split('_')[1] # PF_A15_C -> A15
LINE={'RED':'RD','BLUE':'BL','GREEN':'GR','YELLOW':'YL','ORANGE':'OR','SILVER':'SV'}
# ── which trips run on which day ──
today=datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date()
dates=[(today+datetime.timedelta(d)).strftime('%Y%m%d') for d in range(-1,DAYS)]
days=collections.defaultdict(list)
for c in table('calendar_dates.txt'):
    if c['date'] in dates and c['exception_type']=='1':days[c['date']].append(c['service_id'])
assert len(days)>=7,'the timetable covers only %d of the coming days'%len(days)
used={s for v in days.values() for s in v}
trips={t['trip_id']:t for t in table('trips.txt') if t['service_id'] in used and t['route_id'] in LINE}
calls=collections.defaultdict(list)
def mins(t):h,m,s=map(int,t.split(':'));return h*60+m+(s>=30)
for r in table('stop_times.txt'):
    if r['trip_id'] in trips:calls[r['trip_id']].append((int(r['stop_sequence']),r['stop_id'],mins(r['departure_time'])))
# trips with the same stops and run times share one pattern
pats={};runs=collections.defaultdict(list)
for tid,c in calls.items():
    c.sort();start=c[0][2];t=trips[tid]
    key=(LINE[t['route_id']],tuple(s for _,s,_ in c),tuple(m-start for _,_,m in c))
    p=pats.setdefault(key,len(pats));runs[t['service_id']]+=[p,start]
assert len(trips)>500 and len(pats)>10,'too few trips'
# ── minutes on foot inside each station, from WMATA's pathways ──
graph=collections.defaultdict(list)
for p in table('pathways.txt'):
    a,b=p['from_stop_id'],p['to_stop_id'];sec=float(p['traversal_time'] or 0) or float(p['length'] or 0)/1.2
    graph[a].append((b,sec))
    if p['is_bidirectional']=='1':graph[b].append((a,sec))
def walk(a):
    best={a:0};heap=[(0,a)]
    while heap:
        d,n=heapq.heappop(heap)
        if d>best[n]:continue
        for m,s in graph[n]:
            if d+s<best.get(m,1e9):best[m]=d+s;heapq.heappush(heap,(d+s,m))
    return best
plats={s for k in pats for s in k[1]}
doors=collections.defaultdict(list)
for sid,s in stops.items():
    if s['location_type']!='2':continue
    got=walk(sid);mine={p:max(1,round(got[p]/60)) for p in plats if p in got}
    if not mine:continue
    name=s['stop_name'].split(' - ',1)[-1] if ' - ' in s['stop_name'] else ''
    for c in s['parent_station'].split('_')[1:]:
        doors[c].append([round(float(s['stop_lat']),5),round(float(s['stop_lon']),5),name,mine])
assert len(doors)>=98,'entrances for only %d station codes'%len(doors)
change={}
for a in plats:
    got=walk(a)
    for b in plats:
        if a!=b and b in got:change[a+'>'+b]=max(1,round(got[b]/60))
json.dump({'made':today.isoformat(),'pats':[[l,list(s),list(o)] for l,s,o in pats],'days':days,'runs':runs,'doors':doors,'change':change},open(out,'w'),separators=(',',':'))
print(len(trips),'trips,',len(pats),'patterns,',len(days),'days')
