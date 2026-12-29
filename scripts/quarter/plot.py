from pathlib import Path
import sys,json
from PIL import Image,ImageDraw,ImageFont
import numpy as np

root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('../private/quarter/plan')
plan=json.loads((root/'layout.json').read_text())
survey=np.array(plan['survey'],dtype=np.float32)
lan=np.zeros((*survey.shape[:2],3),np.uint8)
lan[:]=[222,224,186]
lan[survey[:,:,0]<-81]=[82,128,148]
lan[(survey[:,:,0]<-81)&(survey[:,:,0]>-2500)]=[139,161,115]
lan[np.isfinite(survey[:,:,1])]=[171,173,181]
s=7
img=Image.fromarray(lan).resize((lan.shape[1]*s,lan.shape[0]*s),Image.Resampling.NEAREST).convert('RGBA')
a=ImageDraw.Draw(img,'RGBA')
def pt(x,z):return (int((x+250.5)*s),int((z+159.5)*s))
for f in plan['first']:
 if f['high']<=.097 or f['low']>=2.12 or not f['on']:continue
 x,z=f['x'],f['z']
 c='#b29e74' if f['high']<=1.5 else '#554f4a'
 if 'r'in f:
  r=f['r'];a.ellipse([*pt(x-r,z-r),*pt(x+r,z+r)],fill=c)
 else:
  a.polygon([pt(x+u*f['a']*f['c']+v*f['b']*f['s'],z-u*f['a']*f['s']+v*f['b']*f['c']) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]],fill=c)
a.rectangle([*pt(-224,-132),*pt(174,152)],outline='#b05e52',width=3)
for opt in (sys.argv[2:]):
 for item in json.loads(Path(opt).read_text()):
  name,x,z,w,h,c=item
  a.rectangle([*pt(x,z),*pt(x+w,z+h)],fill=c,outline='#6c5337')
  if name:a.text(pt(x+w/2,z+h/2),name,fill='#392e29',anchor='mm',font=ImageFont.truetype('DejaVuSans.ttf',17))
over=Image.new('RGBA',img.size);a=ImageDraw.Draw(over)
for x in range(-240,196,10):
 a.line([*pt(x,-159),*pt(x,181)],fill=(95,61,34,56 if x%20==0 else 24))
for z in range(-150,181,10):
 a.line([*pt(-250,z),*pt(195,z)],fill=(95,61,34,56 if z%20==0 else 24))
font=ImageFont.truetype('DejaVuSansMono.ttf',20)
for x in range(-240,196,20):
 for z in [-150,-60,80,160]:
  a.text(pt(x,z),str(x),anchor='mt',fill='#463e38',stroke_fill='#e2e0cd',stroke_width=3,font=font)
for z in range(-140,181,20):
 for x in [-242,-80,80,181]:
  a.text(pt(x,z),str(z),anchor='lm',fill='#463e38',stroke_fill='#e2e0cd',stroke_width=3,font=font)
Image.alpha_composite(img,over).convert('RGB').save(root/'map.png')
