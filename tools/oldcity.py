# The old city's blocks: data/blocks.json. 2010 census blocks cut to the city's official "L'Enfant Plan
# Boundary" (DC GIS, DCGIS_DATA/Historic_WebMercator layer 7), plus Georgetown, which was its own town.
# Needs shapely and maps/census-blocks-2010.geojson from github.com/benbalter/dc-maps:
#   python3 tools/oldcity.py census-blocks-2010.geojson
import json,sys
from shapely.geometry import Polygon,shape
def ring(s): return Polygon([tuple(map(float,p.split(','))) for p in s.split()]).buffer(0)
CITY=ring("""-77.0592,38.8985 -77.0583,38.8973 -77.0576,38.8921 -77.0392,38.8859 -77.0322,38.8824 -77.027,38.879
-77.0231,38.875 -77.0204,38.8701 -77.0199,38.8672 -77.0197,38.8564 -77.0181,38.8586 -77.0114,38.8618 -77.0099,38.8629
-77.0046,38.87 -77.0028,38.8712 -77.0002,38.8714 -76.9956,38.8701 -76.9938,38.8701 -76.9816,38.8757 -76.9738,38.8781
-76.9726,38.8788 -76.9691,38.8835 -76.9658,38.8859 -76.9651,38.8869 -76.9652,38.8936 -76.9837,38.8935 -76.9837,38.9
-77.0241,38.917 -77.024,38.9177 -77.0258,38.9204 -77.0269,38.9207 -77.0365,38.9192 -77.0402,38.9181 -77.0409,38.9172
-77.046,38.9145 -77.0487,38.9117 -77.0492,38.91 -77.0507,38.9089 -77.0531,38.9087 -77.0542,38.9076 -77.0558,38.9046
-77.0584,38.9012 -77.0574,38.8999 -77.0575,38.8994""")
# Georgetown, west of Rock Creek (drawn by hand)
TOWN=ring("""-77.08,38.9025 -77.079,38.9185 -77.059,38.9185 -77.053,38.9122 -77.0505,38.9089 -77.0558,38.9046
-77.0584,38.9012 -77.06,38.9 -77.06,38.89""").difference(CITY)
AREA=CITY.union(TOWN)
M2=86640*110990  # square degrees to square metres here
out=[]
for f in json.load(open(sys.argv[1]))['features']:
    if not f['geometry']: continue
    g=shape(f['geometry']).buffer(0)
    for p in getattr(g,'geoms',[g]):
        if not 900<=p.area*M2<=160000: continue  # slivers, and parks or federal grounds
        c=p.intersection(AREA)
        for q in getattr(c,'geoms',[c]):
            if q.geom_type!='Polygon' or q.area*M2<900: continue
            r=list(q.exterior.simplify(5e-5).coords)[:-1]
            if len(r)<3: continue
            py=px=0;row=[]
            for x,y in r:
                Y,X=round(y*1e5),round(x*1e5);row+=[Y-py,X-px];py,px=Y,X
            out.append(row)
json.dump(out,open('data/blocks.json','w'),separators=(',',':'));print(len(out),'blocks')
