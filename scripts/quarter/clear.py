"""Check surveyed clearances in metres and print a map for construction."""
from pathlib import Path
from subprocess import check_output
import sys,json,itertools
from PIL import Image,ImageDraw,ImageFont
from shapely.geometry import box,Polygon

root = Path(sys.argv[1] if len(sys.argv)>1 else '../private/quarter/current')
root.mkdir(exist_ok=True,parents=True)
survey=json.loads(check_output(['node','scripts/quarter/survey.mjs']))
plots,streets=survey['plots'],survey['streets']
paved=[(r['title'],Polygon(r['corners'])) for r in streets]+[
 ('Station',box(-65.375,-58.275,68.21,-37.764)),
 ('Railway',box(-243,-55,155,-41)),
 ('Tamarind',box(-32.477,-37.764,32.477,12.115)),('Swift',box(-63,-110,-14,-73)),
 ('Market',box(-7.064,-118,7.064,-58.275)),('East Lido',box(115,-26,169,34)),
 ('Old Seed',box(9.747,-114.372,60.896,-65.313)),('Wall',box(-190,-132,110.001,-118)),
 ('Quay Works',box(-166,-118,-78,-65))]
rooms=[(p['name'],Polygon(p['corners'])) for p in plots]
resolution=6.2
out=Image.new('RGB',(round(440*resolution),round(320*resolution)),'#c9d4aa')
a=ImageDraw.Draw(out)
def pt(p):return (int((p[0]+240)*resolution),int((p[1]+150)*resolution))
font=ImageFont.truetype('DejaVuSans.ttf',18)
def mark(geom,c,edge,margin=1):
 a.polygon([pt(t) for t in geom.exterior.coords],fill=c,outline=edge,width=margin)
a.rectangle([*pt((-240,-150)),*pt((200,-132))],fill='#789aab')
for x in range(-230,200,10):
 a.line([pt((x,-150)),pt((x,170))],fill='#b6c29c');a.text(pt((x,155)),str(x),font=font,fill='#425b50')
for z in range(-130,160,10):
 a.line([pt((-240,z)),pt((200,z))],fill='#b6c29c');a.text(pt((172,z)),str(z),font=font,fill='#425b50')
for title,p in reversed(paved):mark(p,'#ece7d8','#ae9e86')
for (name,p),l in zip(rooms,plots):
 mark(p,dict(screen='#e2c383',loft='#9f6745',store='#99473c',beacon='#446d70')[l['family']],'#705443',3)
 a.line([pt(l['corners'][0]),pt(l['corners'][1])],fill='#fffff4',width=7)
 a.text(pt(p.centroid.coords[0]),name,anchor='mm',font=font,fill='#2d302c',stroke_width=2,stroke_fill='#e7e2ce')
bad=0
for ((name,p),(other,b)) in list(itertools.combinations(rooms,2))+list(itertools.product(rooms,paved)):
 d=p.distance(b)
 if name==other:continue
 if d < (3 if (other,b) in rooms else 1.39):
  print(name,other,round(d,2),'m',round(p.intersection(b).area,3),'m²')
  if d<.43:bad+=1
for (i,p),(j,q) in itertools.combinations(enumerate(paved),2):
 area=p[1].intersection(q[1]).area
 if (i>=74 or j>=74) and i<len(streets) and j<len(streets) and area>.00005:print('road overlap',i,j,p[0],q[0],round(area,5))
for e in survey['entry']:
 if not e.get('onto'):print('no outlet',e['name'],e['p1'][:2])
out.save(root/'streets.png')
print('House count',len(rooms),'road pieces',len(streets),'conflicts',bad)
if bad:raise SystemExit(1)
