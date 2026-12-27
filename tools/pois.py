# The places that show only close up (src/pois.js): hospitals with an emergency room, satellite campuses, theatres,
# courthouses, police stations, public libraries, schools and embassies. Writes data/pois.json.
#   pip install pyarrow shapely && python3 tools/places.py get && python3 tools/pois.py
# In DC: the city's own lists (maps2.dcgis.dc.gov). Outside it: OpenStreetMap by way of Overture (schools), and short
# lists picked by hand and located in the Overture places file. Embassies: tools/embassies.txt (Wikipedia's list,
# read 2026-12-21), each put on the city's address point. Anything not found is reported and left out.
# Then run tools/verify.py, which hides whatever a second source does not agree with (tools/unconfirmed.json).
import json,re,os,time,urllib.request,urllib.parse,shapely,pyarrow.parquet as pq
import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs
W,S,E,N=-77.55,38.70,-76.72,39.15
GIS='https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/'
def gis(layer,where='1=1',fields='*'):
    q=urllib.parse.urlencode(dict(where=where,outFields=fields,outSR=4326,f='geojson'))
    for go in range(4):
        try:d=json.load(urllib.request.urlopen(GIS+layer+'/query?'+q,timeout=90))['features'];break
        except Exception:
            if go==3:raise
            time.sleep(3)
    return [(f['properties'],f.get('geometry')) for f in d]
def mid(g):
    p=shapely.geometry.shape(g).representative_point() if isinstance(g,dict) else g.representative_point()
    return round(p.y,5),round(p.x,5)
places=pq.read_table('/tmp/walk/places.parquet').to_pylist()
def address(a):
    "a DC street address to the city's own point for it"
    a=a.upper().replace(' AVE ',' AVENUE ')
    hit=gis('Location_WebMercator/MapServer/0',f"ADDRESS='{a}'",'LATITUDE,LONGITUDE')
    if not hit:return None
    p=hit[0][0];return round(p['LATITUDE'],5),round(p['LONGITUDE'],5)
def find(nre,are):
    hits=[r for r in places if re.search(nre,((r['names'] or {}).get('primary') or ''),re.I) and re.match(are,((r['addresses'] or [{}])[0].get('freeform') or ''),re.I)]
    return mid(shapely.from_wkb(max(hits,key=lambda r:r['confidence'] or 0)['geometry'])) if hits else None
def picked(text):
    "lines of: name shown | DC address, or name pattern ~ address pattern | drawing (optional)"
    out=[]
    for line in text.strip().split('\n'):
        name,where,*art=[x.strip() for x in line.split(' | ')]
        p=find(*[x.strip() for x in where.split('~')]) if '~' in where else address(where)
        if not p:print('NOT FOUND',name,where);continue
        out.append([name,*p,*art])
    return out
out={}
# ── hospitals: an emergency room, and a whole hospital ──
DC_ER={'George Washington University Hospital':'GW Hospital','Sibley Memorial Hospital':'Sibley Hospital','MedStar Washington Hospital Center':'Washington Hospital Center',
 'Howard University Hospital':'Howard University Hospital','Medstar Georgetown University Hospital':'Georgetown Hospital',"Children's National Medical Center":"Children's National",
 'Cedar Hill Regional Medical Center':'Cedar Hill Hospital','Veterans Affairs Medical Center':'VA Hospital (veterans)'}
out['h']=[]
for p,g in gis('Health_WebMercator/MapServer/4'):
    n=re.sub(r'\s*\(.*\)$','',p['NAME'])
    if n in DC_ER:out['h'].append([DC_ER[n],*mid(g)])
out['h']+=picked(r'''
VHC Health Hospital | ^virginia hospital center$ ~ 1701 N
Inova Alexandria Hospital | ^inova alexandria hospital$ ~ 4320
Inova Fairfax Hospital | ^inova fairfax hospital$ ~ 8110
Inova Mount Vernon Hospital | ^inova mount vernon hospital$ ~ 2501
Inova Loudoun Hospital | ^inova loudoun hospital$ ~ 44045
Inova Fair Oaks Hospital | ^inova fair oaks hospital$ ~ 3600
Reston Hospital | ^reston hospital center$ ~ 1850
StoneSprings Hospital | stonesprings hospital ~ 24440
Holy Cross Hospital | ^holy cross hospital$ ~ 1500 Forest
Suburban Hospital | ^suburban hospital$ ~ 8600
Walter Reed (military) | ^walter reed national military medical center$ ~ 8901
Shady Grove Medical Center | shady grove medical center$ ~ 9901
White Oak Medical Center | white oak medical center$ ~ 11890
Fort Washington Medical Center | fort washington medical ~ 11711
MedStar Southern Maryland Hospital | medstar southern maryland hospital ~ 7503
Doctors Community Medical Center | doctors community medical center ~ 8118
Capital Region Medical Center | capital region medical center$ ~ 901
''')
out['h'].append(['UVA Health Prince William',38.76721,-77.48805]) # OpenStreetMap's campus
# the two White Oak records disagree; OpenStreetMap's campus is the right one
for h in out['h']:
    if h[0]=='White Oak Medical Center':h[1:3]=[39.04961,-76.95758]
# ── satellite campuses: each its own drawing ──
out['c']=picked(r'''
Georgetown Law | 600 NEW JERSEY AVENUE NW | lawbooks
AU Law School | 4300 NEBRASKA AVENUE NW | gavel
Howard Law School | 2900 VAN NESS STREET NW | quill
GW Mount Vernon Campus | 2100 FOXHALL ROAD NW | cupola
Johns Hopkins (Penn Ave) | 555 PENNSYLVANIA AVENUE NW | bluejay
George Mason Arlington | university life mason square ~ 3351 | scroll
Virginia Tech Alexandria | ^virginia tech ~ 3625 | laptop
''')
# ── big theatres: each its own drawing (the Kennedy Center and Ford's are landmarks already) ──
out['t']=picked(r'''
National Theatre | ^national theatre ~ 1321 | masks
Arena Stage | ^arena stage$ ~ 1101 6th St SW | arena
Warner Theatre | ^warner theatre$ ~ 513 | marquee
Harman Hall | harman hall ~ 610 | curtain
Lincoln Theatre | 1215 U STREET NW | tophat
Howard Theatre | howard theatre$ ~ 620 T | mic
Studio Theatre | ^studio theatre$ ~ 1501 | ticket
Signature Theatre | ^signature theatre$ ~ 4200 | reel
Strathmore | strathmore ~ 5301 Tuckerman | violin
''')
# ── courthouses ──
out['j']=picked(r'''
U.S. District Courthouse | 333 CONSTITUTION AVENUE NW
DC Superior Court | 500 INDIANA AVENUE NW
DC Court of Appeals | 430 E STREET NW
Arlington Courthouse | ^arlington circuit court ~ 1425
Alexandria Courthouse | court ~ 520 King
Federal Courthouse, Alexandria | court ~ 401 Courthouse
Fairfax Courthouse | historic fairfax county courthouse ~ 4000 Chain
Rockville Courthouse | ^montgomery county circuit court$ ~ 50 Maryland
Federal Courthouse, Greenbelt | court ~ 6500 Cherrywood
''')
# ── police stations ──
out['p']=[]
for p,g in gis('Public_Safety_WebMercator/MapServer/11'):
    if p['TYPE'] in('Station','Substation'):
        n=p['NAME'].replace('Sixt ','Sixth ').replace(' District Station',' District Police').replace(' District Substation',' District Police Substation')
        out['p'].append([n,round(p['LATITUDE'],5),round(p['LONGITUDE'],5)])
out['p']+=picked(r'''
Arlington Police | ^arlington police department$ ~ 1425
Alexandria Police | ^alexandria police department$ ~ 2003
Falls Church Police | ^falls church police ~ 300 Park
Vienna Police | ^vienna police ~ 215
Herndon Police | ^herndon police ~ 397
Fairfax Police, McLean | mclean district station ~ 1437
Fairfax Police, Sully | ^sully police ~ 4900
Fairfax Police, West Springfield | west springfield district ~ 6140
Montgomery Police, Bethesda | montgomery county police department 2 ~ 4823
Montgomery Police, Silver Spring | ^montgomery county police department$ ~ 8110
Montgomery Police, 4th District | 4th district station ~ 2300
Rockville Police | ^rockville city police ~ 2 W
Takoma Park Police | takoma park police ~ 7500
College Park: University Police | university of maryland police ~ 7569
Hyattsville Police | ^hyattsville police ~ 4310
Riverdale Park Police | ^riverdale police ~ 5004
Greenbelt Police | ^greenbelt police ~ 550
Cheverly Police | ^cheverly police ~ 6401
New Carrollton Police | ^new carrollton police ~ 6016
Bowie Police | ^bowie police ~ 15901
PG Police, Oxon Hill | pg county police station ~ 5135
PG Police, Clinton | ^clinton police station ~ 6707
PG Police, Landover | (landover police station|county police department) ~ 7600
''')
# ── public libraries ──
out['l']=[]
for p,g in gis('Cultural_and_Society_WebMercator/MapServer/4'):
    if p['NAME']in('DC Jail Library','Arthur Capper TechExpress') or p['STATUS']!='Open':continue
    n=p['NAME'].split(' / ')[-1].replace('Martin Luther King Jr. Memorial','MLK Memorial')
    out['l'].append([n,round(p['LATITUDE'],5),round(p['LONGITUDE'],5)])
out['l']+=picked('\n'.join(f'{n} Library | {p} ~ {a}' for n,p,a in [l.split(';') for l in '''Arlington Central;^central library;1015
Shirlington;^shirlington library;4200
Columbia Pike;^columbia pike library;816
Aurora Hills;^aurora hills library;735
Glencarlyn;^glencarlyn library;300
Westover;^westover library;1644
Cherrydale;^cherrydale library;2190
Beatley Central;beatley;5005
Duncan;duncan branch library;2501
Barrett;barrett branch library;717
Falls Church;mary riley styles;120
Tysons-Pimmit;tysons-pimmit;7584
Dolley Madison;^dolley madison library$;1244
Great Falls;^great falls library;9830
Oakton;^oakton library;10304
Patrick Henry;^patrick henry library;
Reston Regional;^reston regional library;11925
Herndon Fortnightly;herndon fortnightly;768
Chantilly Regional;^chantilly regional library;4000
Centreville Regional;^centreville regional library;14200
City of Fairfax Regional;city of fairfax regional library;10360
George Mason Regional;^george mason regional library;7001
Thomas Jefferson;^thomas jefferson library;7415
Richard Byrd;^richard byrd library;7250
Kings Park;^kings park library;9000
Burke Centre;^burke centre library;5935
Pohick Regional;^pohick regional library;6450
Kingstowne;^kingstowne library;6500
John Marshall;^john marshall library;6209
Sherwood Regional;^sherwood regional library;2501
Martha Washington;^martha washington library;6614
Cascades;^cascades library;21030
Sterling;^sterling library;22330
Ashburn;^ashburn library;43316
Silver Spring;(mcgee library|^silver spring library);900
Long Branch;^long branch library;8800
Takoma Park, MD;takoma park maryland library;101
Bethesda;^connie morella library;7400
Chevy Chase, MD;chevy chase maryland library;8005
Little Falls;^little falls library;5501
Hillcrest Heights;hillcrest heights branch;2398
Oxon Hill;oxon hill branch;6200'''.split('\n')]))
# ── schools: DC's own list in the city, OpenStreetMap outside it ──
dc=[];seen=[]
for layer in(25,3):
    for p,g in gis(f'Education_WebMercator/MapServer/{layer}'):
        n=(p.get('NAME') or '').strip()
        if not n or not g:continue
        dc.append([n,*mid(g)])
border=shapely.union_all([shapely.geometry.shape(g) for p,g in gis('Administrative_Other_Boundaries_WebMercator/MapServer/10')])
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=base/type=land_use/',filesystem=s3,format='parquet')
lu=d.to_table(columns=['geometry','names','class'],filter=f&(pc.field('class')=='school')).to_pylist()
for r in lu:
    n=((r['names'] or {}).get('primary') or '').strip()
    if not n or re.search(r'driving|closed|former|site\b|bus |parking|field',n,re.I):continue
    g=shapely.from_wkb(r['geometry'])
    if border.contains(g.representative_point()):continue
    dc.append([n,*mid(g)])
for n,a,b in dc:
    n=re.sub(r'\bPublic Charter School\b|\bPCS\b','Charter',n).replace('Elementary School','Elementary').strip()
    if not any(abs(a-x)<.0012 and abs(b-y)<.0015 and n.split()[0]==m.split()[0] for m,x,y in seen):seen.append((n,a,b))
out['s']=[list(x) for x in seen]
# ── embassies ──
out['e']=[]
for line in open('tools/embassies.txt'):
    if line.startswith('#') or '|' not in line:continue
    name,code,where=[x.strip() for x in line.split(' | ')]
    p=tuple(float(x) for x in where.split(',')) if re.match(r'[\d.]+,-',where) else address(where)
    if not p:print('NOT FOUND embassy',name,where);continue
    out['e'].append([name,*p,code])
json.dump(out,open('data/pois.json','w'),separators=(',',':'),ensure_ascii=False)
print({k:len(v) for k,v in out.items()})
