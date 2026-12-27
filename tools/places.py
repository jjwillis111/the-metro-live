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
    pq.write_table(d.to_table(columns=['geometry','names','taxonomy','confidence','addresses','operating_status'],filter=f),PQ);sys.exit()
SKIP=set('the of and at for in on a an dc llc inc us'.split())
def words(n):
    n=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower().replace('&',' and ').replace("'",'')
    n=re.sub(r'\b([a-z])\.(?=[a-z]\b)',r'\1',n) # U.S. -> us
    return re.findall(r'[a-z0-9]+',n)
BIG={'community_and_government','education','cultural_and_historic','arts_and_entertainment','travel_and_transportation','geographic_entities'}
out=collections.defaultdict(list);seen=set();n=0
# records pinned in the wrong spot: a one-of-a-kind place filed far from where it stands (checked 2026-12-26)
WRONG={tuple(r) for r in json.load(open('data/badplaces.json'))}
rows=pq.read_table(PQ).to_pylist();rows.sort(key=lambda r:-(r['confidence'] or 0))
for r in rows:
    name=((r['names'] or {}).get('primary') or '').strip()
    top=((r['taxonomy'] or {}).get('hierarchy') or [''])[0]
    big=top in BIG
    if not name or len(name)>70 or (r['confidence'] or 0)<(.6 if big else .8) or r['operating_status'] not in(None,'open'):continue
    w=words(name);key=[x for x in w if x not in SKIP]
    if not key:continue
    p=shapely.from_wkb(r['geometry']);la,lo=round(p.y,5),round(p.x,5)
    if (name,la,lo) in WRONG:continue
    k=(' '.join(key),round(la,3),round(lo,3))
    if k in seen:continue
    seen.add(k);n+=1
    a=(r['addresses'] or [{}])[0];addr=', '.join(x for x in((a.get('freeform') or '')[:40],a.get('locality')) if x)
    rec=[name,la,lo,addr,round((r['confidence'] or 0)*100)+(1000 if big else 0)]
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
