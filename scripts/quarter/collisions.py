from shapely.geometry import Polygon,box,Point
from shapely.affinity import rotate,translate
from subprocess import check_output
import math, json, itertools
def read(name):
 return json.loads(check_output(['node','scripts/quarter/'+name+'.mjs']))
def slab(x,z,w,d,yaw):
 return translate(rotate(box(-w*.5,-d*.5,w*.5,d*.5),-yaw,use_radians=True),x,z)
a,b=read('survey'),read('fit')
roads=[(m['title'],Polygon(m['corners'])) for m in a['streets']]
roads+= [('Station',box(-65.375,-58.275,68.21,-37.764)),
 ('Square',box(-32.477,-37.764,32.477,12.115)),('Swift',box(-63,-110,-14,-73)),
 ('Court',box(-144,102,-124,122)),('Lido',box(122.696,-18.464,164.6,27.76)),('West',box(115,1,122.696,7)),('South',box(140.8,27.76,145.2,34)),('Prom',box(-190,-132,110,-118)),
 ('Quay Works',box(-166,-118,-78,-65))]
houses=[]
for f in a['plots']:
 offset=(.613 if f['family'] in ('screen','beacon') else .922)*.5
 e=f['yaw']
 houses.append((f['name'],slab(f['s']+offset*math.sin(e),f['z']+offset*math.cos(e),f['w']+.179,f['d']+2*offset+.191,e)))
pads=[(m['id'],slab(m['s'],m['z'],m['w'],m['d'],m['yaw'])) for m in b['pads']]
hard=[(f['name'],slab(f['x'],f['z'],2*f['a'],2*f['b'],math.atan2(f['s'],f['c']))) for f in b['hard']]
def overlaps(pairs,tolerance=.002):
 for (n,p),(m,q) in pairs:
  if not p.intersects(q):continue
  h=p.intersection(q)
  if h.area>tolerance:print(n,m,round(h.area,4),round(h.centroid.x,3),round(h.centroid.y,3))
print('Pads',len(pads))
overlaps(itertools.product(pads,roads+houses))
overlaps(itertools.combinations(pads,2))
print('Buildings')
overlaps(itertools.product(houses,roads))
print('Furniture',len(hard))
overlaps(itertools.combinations(hard,2),.023)

