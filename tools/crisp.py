# Man-made pools and basins that are square or round in life. The map data is thinned and traced by hand,
# which leaves their sides a few metres crooked, so they are redrawn true here.
# tools/water.py runs this on what it writes; python3 tools/crisp.py redoes data/water.json by itself.
import json,math,os
FILE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','water.json')
KY=111320;KX=111320*math.cos(math.radians(38.9))
# (middle of the shape, what it really is)
SHAPES=[((38.89121,-77.03133),'box'),((38.88380,-77.02088),'box'),((38.89599,-77.03296),'box'),
 ((38.89437,-77.00906),'cut'),((38.88713,-77.01267),'oval'),((38.89361,-77.00906),'oval'),((38.90151,-77.06009),'oval'),
 ((38.89727,-77.06402),'oval'),((38.89727,-77.06400),'oval'),((38.87885,-77.01939),'oval'),((38.88941,-77.04051),'wwii')]
def unpack(r):
    y=x=0;o=[]
    for i in range(0,len(r),2):
        y+=r[i];x+=r[i+1];o.append((x/1e5*KX,y/1e5*KY)) # metres east, north
    return o
def pack(c):
    o=[];py=px=0
    for x,y in c:
        a,b=round(y/KY*1e5),round(x/KX*1e5);o+=[a-py,b-px];py,px=a,b
    return o
def box_of(p):
    xs=[a for a,b in p];ys=[b for a,b in p];return min(xs),min(ys),max(xs),max(ys)
def lean(p): # how far the sides are turned from the compass, long sides counting most
    s=c=0
    for (ax,ay),(bx,by) in zip(p,p[1:]+p[:1]):
        w=(bx-ax)**2+(by-ay)**2;t=4*math.atan2(by-ay,bx-ax);s+=w*math.sin(t);c+=w*math.cos(t)
    return math.atan2(s,c)/4
def turn(p,t):
    c,s=math.cos(t),math.sin(t);return [(x*c-y*s,x*s+y*c) for x,y in p]
def square(p,cut=False): # each side goes midway between the corners that make it
    t=lean(p);t=0 if abs(t)<.07 else t;q=turn(p,-t) # within a few degrees of the compass means on it
    x0,y0,x1,y1=box_of(q)
    side=lambda k,v,far:(lambda m:sum(m)/len(m))([c[k] for c in q if abs(c[k]-v)<far])
    far=min(x1-x0,y1-y0)*.12
    a,b,c,d=side(0,x0,far),side(1,y0,far),side(0,x1,far),side(1,y1,far)
    if not cut:return turn([(a,b),(c,b),(c,d),(a,d)],t)
    n=(c-a)*.14;m=(d-b)*.11
    return turn([(a+n,b),(c-n,b),(c,b+m),(c,d-m),(c-n,d),(a+n,d),(a,d-m),(a,b+m)],t)
def oval(p):
    x0,y0,x1,y1=box_of(p);cx,cy,rx,ry=(x0+x1)/2,(y0+y1)/2,(x1-x0)/2,(y1-y0)/2
    if abs(rx-ry)<.12*max(rx,ry):rx=ry=(rx+ry)/2 # a round fountain
    return [(cx+rx*math.cos(i*math.pi/18),cy+ry*math.sin(i*math.pi/18)) for i in range(36)]
def wwii(p): # the Rainbow Pool: straight sides, a step in, and a rounded end north and south (as OpenStreetMap draws it)
    cx,cy=-77.040535*KX,38.889447*KY;w,h,r,d=20.8,20.2,16.5,15.4
    end=lambda s:[(cx+s*r*math.cos(i*math.pi/12),cy+s*(h+d*math.sin(i*math.pi/12))) for i in range(13)]
    return [(cx+w,cy-h),(cx+w,cy+h)]+end(1)+[(cx-w,cy+h),(cx-w,cy-h)]+end(-1)
def crisp(rings):
    done=set()
    for (lat,lon),kind in SHAPES:
        best=None
        for i,r in enumerate(rings):
            if i in done:continue
            p=unpack(r);x0,y0,x1,y1=box_of(p)
            if x1-x0>200 or y1-y0>200:continue
            d=math.hypot((x0+x1)/2-lon*KX,(y0+y1)/2-lat*KY)
            if d<8 and (best is None or d<best[0]):best=(d,i,p)
        if not best:print('not found:',lat,lon,kind);continue
        _,i,p=best
        rings[i]=pack({'box':square,'cut':lambda q:square(q,True),'oval':oval,'wwii':wwii}[kind](p));done.add(i)
    return rings
if __name__=='__main__':
    j=json.load(open(FILE));crisp(j['water']);json.dump(j,open(FILE,'w'),separators=(',',':'))
