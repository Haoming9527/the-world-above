#!/usr/bin/env python3
"""Process ambientCG Marble 012 and draw the two local soap labels.

Uses the surface library's periodic map filter and linear decoder. The slab
assumes a one metre repeat. Honing reduces color contrast and spreads out
the specular lobe while preserving narrow differences in mineral hardness.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from io import BytesIO
from zipfile import ZipFile
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts'/'surfaces'))
from build import Finish, get_file, normal_map, roughness_map, color_map, linear

SOURCE = dict(
    url="https://ambientcg.com/get?file=Marble012_2K-PNG.zip",
    sha256="969c795f2fcb0ce2dd793a3bac31f2f07f70911bb6692cbcda794efebb88678b"
)
HONE = Finish("d6cbbe",.71,.36,.398,.94,(1024,512,384),89,1)

def stone(cache, dest):
    cache.mkdir(exist_ok=True,parents=True)
    with ZipFile(get_file((SOURCE,cache))) as source:
        for channel, tag, fn, props in [
            ('c','Color',color_map,dict(quality=HONE.color_quality)),
            ('r','Roughness',roughness_map,dict(quality=87)),
            ('n','NormalGL',normal_map,dict(lossless=True))
        ]:
            image = np.asarray(Image.open(BytesIO(source.read(f"Marble012_2K-PNG_{tag}.png"))), np.float32)/255
            field = fn(image, HONE)
            Image.fromarray(field).save(dest/f"hone-{channel}.webp", method=5, **props)
    with Image.open(dest/'hone-c.webp') as tile:
        rgb = linear(np.asarray(tile.convert('RGB'),np.float32)/255).mean(axis=(0,1),dtype=np.float64)
        print('Honed albedo for the static lighting pass',rgb.round(6).tolist())

def labels(dest,fonts):
    # A repeated leaf and moon mark for the public orchard co-op.
    image=Image.new("RGB",(960,710))
    p=ImageDraw.Draw(image)
    for idx,(line1,line2,color,text,emblem) in enumerate([
        ("Blossom wash","PEAR   /   NEROLI","#e5d5b7","#3e342c","#944429"),
        ("Leaf rinse","WILLOW   /   MINT","#a4b3a4","#1c2e25","#345137")
    ]):
        y=idx*355
        p.rectangle((0,y,959,y+354),fill=color)
        def word(x,z,word,size,style="DejaVuSans",c=text):
            p.text((x,y+z),word,font=ImageFont.truetype(str(fonts/(style+".ttf")),size),fill=c,anchor="mm")
        word(480,40,"T A M A R I N D     Q U A Y",18)
        p.line((300,y+61,660,y+61),fill=text,width=2)
        p.ellipse((442,y+84,483,y+125),fill=emblem)
        p.pieslice((485,y+78,561,y+155),180,270,fill=emblem)
        p.pieslice((444,y+40,521,y+117),0,90,fill=emblem)
        word(480,177,line1,47,"DejaVuSerif")
        word(480,233,line2,21)
        word(480,299,"Garden cooperative   ·   280 ml",16)
        for x in [82,856]:
            for j in range(22):
                if (j+idx*3)%5==0:continue
                a=x+j*4
                p.line((a,y+248,a,y+302),fill=text,width=2+j%2)
        word(118,97,"Return",23)
        word(118,129,"for refill",23)
        word(850,94,"No. 0"+str(idx+1),23)
        word(850,127,"18.04.6341",18)
    image.save(dest/'refill.webp',method=6,lossless=True)

def residue(dest):
    # Streaks remain mostly near the spray side and below the shower head.
    # Only microsurface roughness changes. No light is drawn into the mask.
    gen=np.random.default_rng(117153)
    h,w=1152,408
    d=np.full((h,w),43,np.uint8)
    paper=Image.fromarray(d)
    pen=ImageDraw.Draw(paper)
    for _ in range(2400):
        x=gen.uniform(0,w)
        y=float(gen.triangular(.06,.56,1.0))*h
        r=.25+gen.exponential(.39)
        a=int(np.clip(45+gen.exponential(34),46,215))
        pen.ellipse((x-r,y-r,x+r,y+r*1.1),outline=a)
        if r>1.1 and gen.random()<.32:
            fall=min(h-y,1+gen.exponential(38))
            x1=x+gen.normal(0,.45)
            pen.line((x,y,x1,y+fall),fill=int(.3*a+32))
            pen.ellipse((x1-r,y+fall-r,x1+r,y+fall+r),outline=a)
    paper.save(dest/'residue.webp',quality=84,method=6)

if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--cache',type=Path)
    args.add_argument('--out',type=Path,default=ROOT/'public'/'bath')
    args.add_argument('--fonts',type=Path,default=Path('/usr/share/fonts/truetype/dejavu'))
    opts=args.parse_args()
    opts.out.mkdir(exist_ok=True,parents=True)
    with TemporaryDirectory() as tmp:
        stone(opts.cache or Path(tmp),opts.out)
        labels(opts.out,opts.fonts)
        residue(opts.out)
    print('Total',sum(f.stat().st_size for f in opts.out.glob('*.webp')),'bytes')
