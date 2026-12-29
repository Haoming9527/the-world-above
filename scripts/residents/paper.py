"""A reader's copy of a weather record in the Quay archive."""
import os
from pathlib import Path
from types import SimpleNamespace
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter
from anatomy import FIXED

def chart():
    return SimpleNamespace(label='Reading page',style=FIXED,image=('generated','gauge-6'),
        scale=1.,detail=None,uv=np.array([[0.,0.],[1.,0.],[1.,1.],[0.,1.]]),
        ix=np.array([[0,1,2],[2,3,0]],np.int32))

def sheet():
    fonts=Path(os.environ.get('URW_FONTS','/usr/share/fonts/opentype/urw-base35'))
    r=np.random.default_rng(6168)
    sheet=Image.new('RGB',(720,960),'#e6dab9')
    page=ImageDraw.Draw(sheet)
    ink='#28322d'
    sienna='#893a28'
    green='#345246'
    family=['P052-Roman','P052-Italic','NimbusSans-Bold','Z003-MediumItalic']
    def text(x,y,s,size,face=0,pigment=ink,anchor='lm'):
        font=ImageFont.truetype(str(fonts/(family[face]+'.otf')),size)
        page.text((x,y),s,font=font,fill=pigment,anchor=anchor)
    def line(x,y,xx,yy,color=ink,width=2):page.line((x,y,xx,yy),color,width)
    text(61,63,'Q U A Y    W O R K S     /     W A T E R',17,2)
    text(658,63,'6   •   6341',22,2,sienna,'rm')
    line(61,85,659,85)
    text(61,143,'The lower gauge',60,0,green)
    text(63,199,'Watch notes     ·     18–24 April     ·     Ferry steps',26,1)
    line(61,234,659,234)
    # A measured limnograph trace on blue-grey ruled stock.
    value=np.interp(np.arange(574),[0,48,107,219,281,337,384,421,477,487,523,573],
                    [42,96,74,66,125,51,39,31,74,119,107,93])
    value+=gaussian_filter(r.normal(0,7,len(value)),2.23)
    for j in range(6):
        line(72,277+j*31,648,277+j*31,'#738379',1)
        for i in range(22):line(72+27*i,277+j*31,72+27*i,272+j*31,'#738379',1)
    for j in range(8):
        x=72+82*j
        line(x,269,x,442,'#738379',1)
        if j<7:text(x+40,461,str(18+j),22,0,ink,'mm')
    page.line([(72+i,int(439-v)) for i,v in enumerate(value)],sienna,4)
    text(70,502,'Water level above the lowest step, in millimetres',23,1)
    for j in range(5):line(68,565+52*j,649,565+52*j,'#798e81',1)
    for x in [68,196,393,526,649]:line(x,565,x,773,'#798e81',1)
    for x,t in [(86,'Day'),(218,'Keeper'),(411,'First'),(542,'Last')]:text(x,593,t,23,2)
    for i,row in enumerate([['18','I. Kari','42','84'],['21','M. Neri','90','33'],['24','E. Öst','115','93']]):
        for x,t in zip([86,218,411,542],row):text(x,647+52*i,t,28,1)
    text(65,829,'Low on the twenty-second. Check the seal.',32,3,'#344448')
    text(65,889,'DUPLICATE     •     READING ROOM',17,2,sienna)
    page.ellipse((523,794,658,922),outline=sienna,width=3)
    page.ellipse((528,799,653,917),outline=sienna,width=1)
    text(591,859,'06',58,0,sienna,'mm')
    a=np.asarray(sheet,dtype=np.float32)
    y,x=np.mgrid[:960,:720]
    stipple=r.normal(0.,4.7,(960,720))
    dust=gaussian_filter(stipple,4.2)*3.1
    crease=6.41*np.exp(-((y-482+.005*x)/1.58)**2)-5.11*np.exp(-((y-486+.004*x)/3.6)**2)
    a+=(stipple+dust+crease)[:,:,None]
    return Image.fromarray(np.uint8(np.clip(a,0,255))).resize((360,480),Image.Resampling.LANCZOS).convert('RGBA')

