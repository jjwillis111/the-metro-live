# The places people most often mean, with the short names they use (data/known.json), so that "sec" or "the
# pentagon" goes to the right one first. Each is located by its record in the Overture places file (tools/places.py
# get), picked by name and street address; anything that doesn't match is reported and left out.
import json,re,shapely,pyarrow.parquet as pq
rows=pq.read_table('/tmp/walk/places.parquet').to_pylist()
# name shown | pattern for the record's name | pattern for its street address | short names, comma separated
LIST=r'''
U.S. Securities and Exchange Commission|securities and exchange|100 F S|sec
Federal Bureau of Investigation|federal bureau of investigation|935 Penn|fbi
Department of Justice|justice|950 Penn|doj,justice department
Department of State|department of state|2201 C|state department
U.S. Department of the Treasury|treasury|1500 Penn|treasury department
Internal Revenue Service|internal revenue|1111 Const|irs
Environmental Protection Agency|environmental protection|1200 Penn|epa
Department of Energy|department of energy|1000 Independence|doe,energy department
Department of Education|department of education|400 Maryland|education department
Department of Health and Human Services|health and human|200 Independence|hhs
U.S. Department of Agriculture|department of agriculture jamie|14 14th|usda,agriculture department
Department of Labor|^u\.?s\.? department of labor$|200 Const|dol,labor department
Department of Commerce|herbert c. hoover federal|1401 Const|commerce department
Department of Transportation|transportation|1200 New Jersey|dot
Department of the Interior|interior|1849 C|interior department
Department of Veterans Affairs|veterans|810 Vermont|va headquarters
General Services Administration|general services|1800 F|gsa
Office of Personnel Management|personnel management|1900 E|opm
Federal Communications Commission|federal communications|45 L|fcc
Federal Trade Commission|federal trade|600 Penn|ftc
Federal Reserve Board|federal reserve|20th|fed
Federal Deposit Insurance Corporation|deposit insurance|550 17th|fdic
U.S. Government Accountability Office|accountability office|441 G|gao
Consumer Financial Protection Bureau|consumer financial|1700 G|cfpb
Commodity Futures Trading Commission|commodity futures|1155 21st|cftc
Food and Drug Administration|food and drug|10903 New Hampshire|fda,white oak
National Institutes of Health|national institutes? of health|9000 Rockville|nih
National Aeronautics and Space Administration|nasa|300 E|nasa headquarters
National Archives Museum|national archives museum|701 Const|national archives
World Bank|world bank|1818 H|world bank
International Monetary Fund|international monetary|700 19th|imf
MedStar Washington Hospital Center|washington hospital center|110 Irving|hospital center
'''
out=[]
for line in LIST.strip().split('\n'):
    name,nre,are,short=line.split('|')
    hits=[r for r in rows if re.search(nre,((r['names'] or {}).get('primary') or ''),re.I) and re.match(are,((r['addresses'] or [{}])[0].get('freeform') or ''),re.I)]
    if not hits:print('NOT FOUND',name);continue
    r=max(hits,key=lambda r:(bool(re.match(r'(the |u\.?s\.? )*('+nre.lstrip('^')+')',r['names']['primary'],re.I)),r['confidence'] or 0))
    p=shapely.from_wkb(r['geometry']);a=r['addresses'][0]
    out.append([name,round(p.y,5),round(p.x,5),', '.join(x for x in(a.get('freeform'),a.get('locality'))if x),short])
    print(f"{name} <- {r['names']['primary']} | {a.get('freeform')} {a.get('locality')} | {p.y:.4f},{p.x:.4f} {r['confidence']:.2f}")
# The airports, at their Metro stations: the places file has wrong records for them (one puts Dulles at Reagan)
out+=[['Ronald Reagan Washington National Airport',38.85298,-77.04381,'Arlington','dca,reagan airport,national airport,reagan national,reagan national airport'],
      ['Washington Dulles International Airport',38.95578,-77.44815,'Dulles','iad,dulles,dulles airport']]
# hospitals, colleges, museums, government buildings and arenas, placed from OpenStreetMap's outlines (checked 2026-12-26)
out+=[r for r in json.load(open('data/known_more.json')) if r[0].lower() not in {o[0].lower() for o in out}]
json.dump(out,open('data/known.json','w'),separators=(',',':'))
