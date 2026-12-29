"""Set copper street lanterns out against the as-built street and tree survey."""
from shapely.geometry import Polygon,box,Point
from shapely.ops import unary_union
from subprocess import check_output
from pathlib import Path
import gzip,json,math,sys
def read(name):
 return json.loads(check_output(['node','scripts/quarter/'+name+'.mjs']))
survey=read('survey')
strips=survey['streets']
# Regenerate the original set-out against the survey taken before the
# additional lamps were installed. A fresh unobstructed plan may instead
# be supplied by path. Exclude the installed lamp posts when resurveying.
plan=json.loads(Path(sys.argv[1]).read_text() if len(sys.argv)>1 else
                gzip.decompress(Path(__file__).with_name('fixtures.json.gz').read_bytes()))
def trunk(q):
 return Point(q['x'],q['z']).buffer(q['r']*.88)
# A horizontal gap beside a stoop lets a bicycle turn into the landing.
# The housing survey lists all stoops separately.
trees=[trunk(q) for q in plan['trees'] if q['height']>=2.56]
street=[Polygon(q['corners']) for q in strips]
standing=[(q['x'],q['z'],q.get('r',math.hypot(q.get('a',0),q.get('b',0))),q) for q in plan['fixed'] if q['high']>.52 and q['low']<4.6]
def clearance(x,z,p,q,v,o):
 if 'r' in o:return math.hypot(x-p,z-q)-v
 return math.hypot(max(0,abs((x-p)*o['c']-(z-q)*o['s'])-o['a']),max(0,abs((z-q)*o['c']+(x-p)*o['s'])-o['b']))
# Road number, standard pole height above pavement, nominal abscissas in m.
# The principal strips use a tall column. Narrow mews have a lower cut-off.
main=4.422
lane=3.857
yard=3.302
runs=[
 (3,lane,[-103,-74]),(8,main,[-104,-77]),(7,lane,[-60]),(15,main,[-105,-80,-63]),
 (18,main,[-28,-2,24,51]),(20,lane,[149]),(21,lane,[100]),(22,main,[100,127]),
 (24,lane,[-19,7]),(25,lane,[-19,6]),(26,lane,[-15,15]),
 (27,main,[57]),(28,main,[-197,-171,-145,-117,-91,-63]),
 (29,lane,[-29]),(30,lane,[23,47]),(31,lane,[-25]),(32,lane,[26,51]),(33,lane,[-24]),(34,lane,[21,46]),
 (36,lane,[-20]),(37,main,[34]),(38,main,[-177,-151,-125,-99,-73,-47,-21,5,31,57]),
 (76,yard,[-191]),(77,yard,[-72]),(78,yard,[-27]),(83,yard,[19]),(92,yard,[53.3]),
 (98,yard,[-147]),(99,yard,[-22]),(100,yard,[-146]),(101,yard,[-95]),(102,yard,[38]),(104,yard,[106]),
 (105,yard,[-71]),(107,yard,[42,66]),(110,yard,[83]),(111,yard,[-52]),(113,yard,[121]),
 (44,lane,[80]),(57,lane,[105]),(69,lane,[132]),(116,yard,[45,70]),(120,yard,[86])]
def emit(i,h,offsets):
 r=strips[i]
 face=street[i]
 other=[p.buffer(.54) for k,p in enumerate(street) if k!=i and p.distance(face)<.71]
 x,z,u,w,_=r['row0']
 a,b,c,d,_=r['row1']
 length=math.hypot(a-x,b-z)
 horizontal=abs(a-x)>abs(b-z)
 tx,tz=(a-x)/length,(b-z)/length
 nearby=[(p,q,v,l) for p,q,v,l in standing if face.distance(Point(p,q))<4.68+v]
 for n,o in enumerate(offsets):
  best=(9999,None)
  for j in range(-14,15):
   for sign in (-1,1):
    t=((o-x)/(a-x) if horizontal else (o-z)/(b-z))+j*.319/length
    if t<=.012 or t>=.988:continue
    vx,vz=(u+(c-u)*t),(w+(d-w)*t)
    k=sign*(1-.343/(vx*tz-vz*tx))
    px,pz=x+t*(a-x)+k*vx,z+t*(b-z)+k*vz
    pt=Point(px,pz)
    if face.boundary.distance(pt)<.27 or any(p.contains(pt) for p in other):continue
    gap=min([clearance(px,pz,p,q,v,l) for p,q,v,l in nearby]+[6.0])
    if gap<.481:continue
    source=Point(px-sign*tz*.521,pz+sign*tx*.521)
    leaf=min([source.distance(p) for p in trees]+[3.8])
    theta=math.atan2(-sign*tz,sign*tx)
    score=abs(j)*.633+max(0,2.1-gap)*2.1+max(0,1.09-leaf)*7+.9*(sign!=(-1)**(i+n))
    if score<best[0]:best=(score,(px,pz,theta,h))
  if best[1] is None:
   print('// REPOSITION',i,r['title'],o)
   continue
  x1,z1,t1,h1=best[1]
  heading=f'{t1:.6f}' if abs(t1)>=.0000005 else '0'
  print(f'  [{x1:.4f},{z1:.4f},{heading},{h1:.3f}], // {r["title"]}')
for i,h,L in runs:emit(i,h,L)
