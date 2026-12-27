# The names the trip planner's "Where To?" box searches (places/*.json), from Overture places (release
# 2026-12-16.0). Each place is filed under the first two letters of every word in its name, so a search
# only fetches the files for what was typed.
#   pip install pyarrow shapely && python3 tools/places.py get && python3 tools/places.py
import sys,os,re,json,collections,shutil,unicodedata
import pyarrow.parquet as pq,shapely
PQ='/tmp/walk/places.parquet'
W,S,E,N=-77.55,38.70,-76.72,39.15
if sys.argv[1:]==['get']:
    import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs
    os.makedirs('/tmp/walk',exist_ok=True)
    s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
    f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
    d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=places/type=place/',filesystem=s3,format='parquet')
    pq.write_table(d.to_table(columns=['geometry','names','taxonomy','confidence','addresses','operating_status'],filter=f),PQ)
    # what tools/placecheck.py compares them with
    for theme,typ,cols in(('addresses','address',['number','street','postcode','geometry']),*((th,ty,['geometry','names','class','sources']) for th,ty in(('buildings','building'),('base','land_use'),('base','infrastructure'),('base','land')))):
        d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/',filesystem=s3,format='parquet')
        pq.write_table(d.to_table(columns=cols,filter=f if typ=='address' else f&pc.field('names','primary').is_valid()),f'/tmp/walk/{"addresses" if typ=="address" else typ}.parquet')
    sys.exit()
SKIP=set('the of and at for in on a an dc llc inc us'.split())
def words(n):
    n=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower().replace('&',' and ').replace("'",'')
    n=re.sub(r'\b([a-z])\.(?=[a-z]\b)',r'\1',n) # U.S. -> us
    return re.findall(r'[a-z0-9]+',n)
BIG={'community_and_government','education','cultural_and_historic','arts_and_entertainment','travel_and_transportation','geographic_entities'}
# -- published records --
def published(rows,wrong):
    seen=set()
    SKIP=set('the of and at for in on a an dc llc inc us'.split())
    BIG={'community_and_government','education','cultural_and_historic','arts_and_entertainment','travel_and_transportation','geographic_entities'}
    for r in sorted(rows,key=lambda r:-(r['confidence'] or 0)):
        name=((r['names'] or {}).get('primary') or '').strip()
        top=((r['taxonomy'] or {}).get('hierarchy') or [''])[0]
        big=top in BIG
        if not name or len(name)>70 or (r['confidence'] or 0)<(.6 if big else .8) or r['operating_status'] not in(None,'open'):continue
        key=[x for x in words(name) if x not in SKIP]
        if not key:continue
        p=shapely.from_wkb(r['geometry']);la,lo=round(p.y,5),round(p.x,5)
        if (name,la,lo) in wrong:continue
        k=(' '.join(key),round(la,3),round(lo,3))
        if k in seen:continue
        seen.add(k);yield dict(name=name,la=la,lo=lo,key=key,top=top,big=big,row=r)
# -- end --
# records pinned in the wrong spot: a one-of-a-kind place filed far from where it stands (checked 2026-12-26)
WRONG={tuple(r) for r in json.load(open('data/badplaces.json'))}
# every other pin, checked against its street address and OpenStreetMap (tools/placecheck.py)
FIX=json.load(open('data/placefix.json'))
MOVE={tuple(r[:3]):r[3:] for r in FIX['move']}
WRONG|={tuple(r) for r in FIX['hide']}
UNSURE={tuple(r) for r in FIX['unsure']} # shown as Location not confirmed
out=collections.defaultdict(list);n=0;at=set()
rows=pq.read_table(PQ).to_pylist()
for x in published(rows,WRONG):
    r,name,key,top,big=x['row'],x['name'],x['key'],x['top'],x['big']
    la,lo=MOVE.get((name,x['la'],x['lo']),(x['la'],x['lo']))
    k=(' '.join(key),round(la,3),round(lo,3))
    if k in at:continue
    at.add(k);n+=1
    a=(r['addresses'] or [{}])[0];addr=', '.join(x for x in((a.get('freeform') or '')[:40],a.get('locality')) if x)
    rec=[name,la,lo,addr,round((r['confidence'] or 0)*100)+(1000 if big else 0)]
    if (name,x['la'],x['lo']) in UNSURE:rec.append(1)
    heads={x[:2] for x in key if len(x)>1}
    # short names for public bodies, schools and hospitals: U.S. Securities and Exchange Commission is also SEC
    if big or top=='health_care':
        ini=''.join(x[0] for x in key if x not in('united','states'))
        if len(ini)>2:heads.add(ini[:2])
    for h in heads:out[h].append(rec)
shutil.rmtree('places',ignore_errors=True);os.mkdir('places')
for h,v in out.items():
    json.dump(v,open(f'places/{h}.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(sorted(out),open('data/places.json','w'),separators=(',',':'))
print(n,'places in',len(out),'files')
