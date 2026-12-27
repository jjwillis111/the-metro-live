# Keeps in data/pois.json only what a second source agrees with, for the kinds that came from a single list: embassies
# (Wikipedia) and everything picked outside DC (Overture places, or OpenStreetMap for schools). Run after tools/pois.py.
# Second sources: Overture's places file and OpenStreetMap's named buildings and grounds (by way of Overture).
#   python3 tools/verify.py   (needs /tmp/walk/places.parquet, /tmp/poi/bld.parquet; see below)
import json,re,math,unicodedata,shapely,pyarrow.parquet as pq,collections
def norm(s):return unicodedata.normalize('NFKD',s or '').encode('ascii','ignore').decode().lower().replace('&','and').replace("'",'')
def recs(path,cats=False):
    out=[]
    for r in pq.read_table(path).to_pylist():
        n=norm((r['names'] or {}).get('primary'))
        if not n:continue
        g=shapely.from_wkb(r['geometry']);p=g.representative_point()
        out.append((n,p.y,p.x,((r.get('taxonomy') or {}).get('primary') or '') if cats else r.get('class') or '',g))
    return out
PL=recs('/tmp/walk/places.parquet',True)
OSM=recs('/tmp/poi/bld.parquet')+recs('/tmp/poi/lu.parquet')
def metres(a,b,c,d):return math.hypot((a-c)*111000,(b-d)*86700)
def near(src,lat,lng,reach):
    for r in src:
        if abs(r[1]-lat)<.02 and abs(r[2]-lng)<.02:
            d=0 if r[4].geom_type!='Point' and r[4].distance(shapely.Point(lng,lat))<.0002 else metres(lat,lng,r[1],r[2])
            if d<=reach:yield r
ALIAS={'ci':'ivoire|ivory coast','cd':'democratic republic of (the )?congo|dr congo','cg':'republic of (the )?congo|congo','va':'holy see|nunciature|vatican','mm':'myanmar|burma','sz':'eswatini|swaziland','cv':'cabo verde|cape verde',
 'tr':'turkey|turkiye|turkish','gb':'british|united kingdom','kr':'korea','nl':'netherlands|dutch','ch':'swiss|switzerland','fr':'france|french','de':'german','es':'spain|spanish','jp':'japan','cn':'china|chinese','gr':'greece|greek|hellenic',
 'dk':'denmark|danish','se':'sweden|swedish','no':'norway|norwegian','fi':'finland|finnish','is':'iceland','ie':'ireland|irish','it':'italy|italian','pt':'portugal|portuguese','pl':'poland|polish|polan','br':'brazil','mx':'mexic','ca':'canad','be':'belgium|belgian',
 'at':'austria','au':'australia','th':'thai','ph':'philippine','id':'indonesia','in':'india(n)?\\b','il':'israel','eg':'egypt','sa':'saudi','ae':'arab emirates|uae','vn':'viet','la':'\\blao','lc':'lucia','kn':'kitts','vc':'vincent','ag':'antigua','tt':'trinidad',
 'ba':'bosnia','mk':'macedonia','cz':'czech','sk':'slovak','si':'sloven','do':'dominican','dm':'dominica(?!n)','gn':'(?<!equatorial )(?<!new )guinea(?!-| bissau)','gq':'equatorial guinea','pg':'papua','sd':'(?<!south )sudan','ss':'south sudan','ne':'niger(?!ia)','ng':'nigeria','ga':'gabon','gm':'gambia','ge':'georgia(?!town| ave)',
 'ma':'morocc','za':'south africa','nz':'new zealand','lk':'sri lanka','uz':'uzbek','kz':'kazakh','kg':'kyrgyz','tj':'tajik','tm':'turkmen','az':'azerbaijan','am':'armenia','ru':'russia','ua':'ukrain','by':'belarus','md':'moldova','mn':'mongol','np':'nepal','pk':'pakistan','bd':'bangladesh'}
DIPLO=r'embassy|embajada|ambassade|chancery|nunciature|mission of|consular section'
# not the embassy itself
NOT=r'residence|consulate|school|cultural|attache|office of|trade|commercial|military|defense|education|information|press|tourism'
data=json.load(open('data/pois.json'));hidden=collections.defaultdict(list)
# Looked up by hand on 2026-12-26, one by one, where the second source had nothing or disagreed.
# Moved: the list this site started from had the old or wrong address.
MOVED={'Fiji':(38.90402,-77.03926), # 1707 L St NW: foreignaffairs.gov.fj
 'Inova Fairfax Hospital':(38.85741,-77.22849), # 3300 Gallows Rd: inova.org; position from OpenStreetMap
 'Alexandria Police':(38.80722,-77.09171), # 3600 Wheeler Ave: alexandriava.gov
 'Montgomery Police, Silver Spring':(39.04515,-76.99034), # 1002 Milestone Dr: montgomerycountymd.gov
 'Fairfax Courthouse':(38.84358,-77.30957), # 4110 Chain Bridge Rd: fairfaxcounty.gov
 'Kingstowne Library':(38.76332,-77.15554)} # 7130 Silver Lake Blvd since April 2026: fairfaxcounty.gov
# Right as they were: the official site (or another independent page) gives the same address.
OK={'Ireland','Qatar','Somalia','Saint Kitts and Nevis','Arlington Police','Falls Church Police','Herndon Police','Fairfax Police, McLean','Fairfax Police, West Springfield',
 'Riverdale Park Police','Cheverly Police','New Carrollton Police','Bowie Police','PG Police, Landover','Sterling Library','Silver Spring Library','Takoma Park, MD Library'}
for v in data.values():
    for x in v:
        if x[0] in MOVED:x[1],x[2]=MOVED[x[0]];OK.add(x[0])
def keep(kind,fn):
    out=[]
    for x in data[kind]:
        (out if x[0] in OK or fn(x) else hidden[kind]).append(x)
    data[kind]=out
src={}
def embassy(e):
    name,lat,lng,cc=e;who=ALIAS.get(cc) or re.escape(norm(name))
    for label,s in(('places',PL),('osm',OSM)):
        for r in near(s,lat,lng,120):
            if re.search(who,r[0]) and (re.search(DIPLO,r[0]) or r[3]=='embassy') and not re.search(NOT,r[0]):src[name]=label;return True
    return False
keep('e',embassy)
dc=shapely.union_all([shapely.geometry.shape(f['geometry']) for f in json.load(open('/tmp/poi/dc.json'))['features']])
inDC=lambda x:dc.contains(shapely.Point(x[2],x[1]))
def second(src_,word,reach,cats=None):
    return lambda x:inDC(x) or any(re.search(word,r[0]) or (cats and r[3] in cats) for r in near(src_,x[1],x[2],reach))
keep('h',second(OSM,'hospital|medical center|health',450))
keep('l',second(OSM,'librar',200))
keep('p',second(OSM,'police|public safety',250))
keep('j',second(OSM,'court|justice|judicial',200))
def campus(x):return inDC(x) or any(re.search(r'university|virginia tech|mason|academic|hall',r[0]) for r in near(OSM,x[1],x[2],200))
keep('c',campus)
keep('t',lambda x:inDC(x) or any(re.search('theat|strathmore|music center|signature|library',r[0]) for r in near(OSM,x[1],x[2],200)))
# schools outside DC came from OpenStreetMap: the places file has to have a school there too
SCHOOL={'school','elementary_school','middle_school','high_school','public_school','private_school','religious_school','charter_school','specialty_school','montessori_school','preschool','college_university'}
def school(x):
    if inDC(x):return True
    words={w for w in re.findall(r'[a-z]{4,}',norm(x[0]))}-{'school','elementary','middle','high','academy','center','saint','christian','montessori'}
    for r in near(PL,x[1],x[2],300):
        if (r[3] in SCHOOL or 'school' in r[0]) and (not words or any(w in r[0] for w in words)):return True
    return False
keep('s',school)
json.dump(data,open('data/pois.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(hidden,open('tools/unconfirmed.json','w'),indent=1,ensure_ascii=False)
print('kept',{k:len(v) for k,v in data.items()});print('hidden',{k:len(v) for k,v in hidden.items()});print('embassy sources',collections.Counter(src.values()))
for k,v in hidden.items():
    if k!='s':print(k,[x[0] for x in v])
