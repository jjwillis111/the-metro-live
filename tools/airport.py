# Reagan National's runways, taxiways, aprons, buildings and gates for data/airport.json,
# from Overture Maps (release 2026-12-16.0; OpenStreetMap data). Run tools/airport_get.py first.
import pyarrow.parquet as pq,shapely,json,re
rows=lambda f:[(r,shapely.from_wkb(r['geometry'])) for r in pq.read_table(f'/tmp/air/{f}.parquet').to_pylist()]
inf=rows('infrastructure')
field=next(g for r,g in inf if r['subtype']=='airport' and r['class']=='airport' and 'Reagan' in ((r['names'] or {}).get('primary') or ''))
near=field.buffer(2e-4)
def pack(c):
    o=[];py=px=0
    for x,y in c:
        a,b=round(y*1e5),round(x*1e5);o+=[a-py,b-px];py,px=a,b
    return o
tag=lambda r,k:dict(r['source_tags'] or []).get(k)
air={'field':pack(field.simplify(3e-5).exterior.coords[:-1]),'aprons':[],'taxi':[],'runways':[],'buildings':[],'gates':[],'names':[]}
ends={}
for r,g in inf:
    if r['subtype']!='airport' or not g.intersects(near):continue
    c=r['class']
    if c=='apron':air['aprons'].append(pack(g.simplify(1e-5).exterior.coords[:-1]))
    elif c in('taxiway','taxilane'):air['taxi'].append(pack(g.simplify(1e-5).coords))
    elif c in('runway','stopway'):
        if c=='runway':ends.setdefault(tag(r,'ref'),[]).extend(g.coords)
    elif c=='airport_gate':
        n=tag(r,'ref') or (r['names'] or {}).get('primary')
        if n:air['gates'].append([round(g.y,5),round(g.x,5),re.sub(r'^Gate ','',n)])
# one straight strip per runway, from its two far ends; the number is painted at the end you start from
import math
for ref,pts in ends.items():
    a,b=max(((p,q) for p in pts for q in pts),key=lambda s:math.hypot((s[0][0]-s[1][0])*.78,s[0][1]-s[1][1]))
    one,two=ref.split('/');h=math.radians(int(one)*10-11) # magnetic numbers, true map
    if (a[0]*.78*math.sin(h)+a[1]*math.cos(h))>(b[0]*.78*math.sin(h)+b[1]*math.cos(h)):a,b=b,a
    air['runways'].append([one,two,pack([a,b])])
for r,g in rows('building'):
    if g.intersects(field) and r['class']!='train_station' and g.area*86700*111320>=200:
        p=g.simplify(2e-5)
        air['buildings'].append(pack(p.exterior.coords[:-1]))
        n=(r['names'] or {}).get('primary')
        if n and re.match(r'Terminal \d',n):
            c=p.representative_point();air['names'].append([round(c.y,5),round(c.x,5),n])
# one label for each terminal
best={}
for y,x,n in air['names']:best.setdefault(n,[y,x,n])
air['names']=list(best.values())
json.dump(air,open('data/airport.json','w'),separators=(',',':'))
print({k:len(v) for k,v in air.items()},[r[:2] for r in air['runways']],sorted({g[2] for g in air['gates']})[:60],air['names'])
