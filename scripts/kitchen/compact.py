"""Build compact kitchen and archive maps from the shipped standard assets."""
from pathlib import Path
from io import BytesIO
from argparse import ArgumentParser
import json
import struct
import sys
import numpy as np
from PIL import Image, ImageFilter

ROOT=Path(__file__).resolve().parents[2]
PUBLIC=ROOT/'public'
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'scripts'))
from grafts.compact import color,normal,half_linear
from archive.pocket import build as assemble_folio


def rgb(value):
    return np.asarray(value.convert('RGB'),np.float32)/255


def half(value,kind):
    a=rgb(value)
    if kind=='normal':
        b=normal(a)
    elif kind=='roughness':
        # The GGX alpha is perceptual roughness squared. Average that lobe
        # parameter and convert it back, with no sRGB transform on data maps.
        b=np.sqrt(np.clip(half_linear(a*a),0,1))
    elif kind=='packed':
        b=half_linear(a)
        b[:,:,1]=np.sqrt(np.clip(half_linear(a[:,:,1:2]**2)[:,:,0],0,1))
    else:
        b=color(a)
    out=Image.fromarray(np.uint8(np.clip(np.rint(255*b),0,255)))
    if kind=='print':
        # Restore some ink edge contrast lost on letter strokes narrower
        # than a pixel at the smaller size. Keep paper grain subdued.
        out=out.filter(ImageFilter.UnsharpMask(radius=.8,percent=43,threshold=6))
    return out


def check(before,after,kind):
    assert before.size==tuple(2*d for d in after.size)
    a,b=rgb(before),rgb(after)
    if kind=='normal':
        v=2*b-1
        v/=np.maximum(1e-8,np.linalg.norm(v,axis=-1,keepdims=True))
        assert np.min(v[:,:,2])>-.15
        dot=(v*(2*normal(a)-1)).sum(axis=-1)
        angle=np.degrees(np.arccos(dot.clip(-1,1)))
        assert angle.mean()<4,(kind,angle.mean())
    elif kind=='roughness':
        assert abs(np.mean(a*a)-np.mean(b*b))<.015
    elif kind=='packed':
        assert abs(np.mean(a[:,:,1]**2)-np.mean(b[:,:,1]**2))<.015
        assert abs(np.mean(a[:,:,0])-np.mean(b[:,:,0]))<.015
        assert abs(np.mean(a[:,:,2])-np.mean(b[:,:,2]))<.015
    elif kind in ['color','print']:
        f=lambda q:np.where(q<=.04045,q/12.92,((q+.055)/1.055)**2.4)
        delta=abs(f(a).mean((0,1))-f(b).mean((0,1)))
        assert np.max(delta)<.024,(kind,delta)


def webp(path,dest,kind):
    image=Image.open(path)
    out=half(image,kind)
    if path.stem=='aggregate-n':
        # The honed aggregate varies by less than one encoded normal unit
        # in either tangent direction. Check the second reduction separately.
        check(image,out,kind)
        image=out
        out=half(out,kind)
    settings={'quality':{'normal':96,'roughness':86,'color':90,'print':94}[kind]}
    # A near-flat normal field compresses particularly well without chroma
    # subsampling. Preserve the faint pits and grout rather than quantizing.
    if kind=='normal' and path.stem in ['aggregate-n','kiln-n']:
        settings={'lossless':True}
    out.save(dest,method=6,**settings)
    check(image,Image.open(dest),kind)


def unpack(path):
    raw=path.read_bytes()
    magic,version,size,jslen,tag=struct.unpack_from('<4sIII4s',raw)
    assert magic==b'glTF' and version==2 and tag==b'JSON' and len(raw)==size
    data=json.loads(raw[20:20+jslen])
    n,chunk=struct.unpack_from('<I4s',raw,20+jslen)
    assert chunk==b'BIN\0' and n==size-28-jslen
    return data,raw[28+jslen:]


def payload(view,blob):
    offset=view.get('byteOffset',0)
    return blob[offset:offset+view['byteLength']]


def align(b,fill=b'\0'):
    return b+fill*((-len(b))%4)


def pears(path,dest):
    doc,original=unpack(path)
    kinds=('color','normal','packed')
    assert len(doc['images'])==3
    maps={v['bufferView']:k for v,k in zip(doc['images'],kinds)}
    blob=bytearray()
    for i,view in enumerate(doc['bufferViews']):
        part=payload(view,original)
        if i in maps:
            im=Image.open(BytesIO(part))
            out=BytesIO()
            half(im,maps[i]).save(out,'JPEG',quality=94,subsampling=0,optimize=True)
            part=out.getvalue()
            check(im,Image.open(BytesIO(part)),maps[i])
        view.update(byteOffset=len(blob),byteLength=len(part))
        blob.extend(align(part))
    doc['buffers'][0]['byteLength']=len(blob)
    encoded=align(json.dumps(doc,separators=(',',':')).encode('utf-8'),b' ')
    dest.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(blob)+len(encoded),len(encoded),b'JSON')+
        encoded+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
    source,a=unpack(path)
    small,b=unpack(dest)
    for key in ('meshes','nodes','accessors','materials','textures','images','asset'):
        assert source[key]==small[key],key
    for i,(v,w) in enumerate(zip(source['bufferViews'],small['bufferViews'])):
        if i not in maps:
            assert payload(v,a)==payload(w,b),('Changed mesh',i)


def footprint(p):
    """Decoded RGBA8 texel bytes, including all mip levels."""
    if p.suffix=='.glb':
        doc,blob=unpack(p)
        images=[Image.open(BytesIO(payload(doc['bufferViews'][i['bufferView']],blob))) for i in doc['images']]
    else:
        images=[Image.open(p)]
    total=0
    for im in images:
        w,h=im.size
        while True:
            total+=w*h*4
            if w==1 and h==1:break
            w,h=max(1,w//2),max(1,h//2)
    return total


def generate(room,destination):
    source=PUBLIC/room
    out=destination/room/'compact'
    out.mkdir(parents=True,exist_ok=True)
    full,small=[],[]
    for p in sorted(source.iterdir()):
        if p.suffix not in ['.webp','.glb']:continue
        full.append(p)
        if room=='archive' and p.stem in ['notices','maple']:
            small.append(p)
            continue
        q=out/p.name
        kind='print' if room=='archive' or p.stem=='marks' else 'color'
        if p.stem.endswith('-n'):kind='normal'
        if p.stem.endswith('-r'):kind='roughness'
        if p.stem=='folio':assemble_folio(p,q,destination==PUBLIC)
        elif p.suffix=='.glb':pears(p,q)
        else:webp(p,q,kind)
        small.append(q)
        print(p.name,q.stat().st_size)
    for tier,files in [('standard',full),('compact',small)]:
        total=sum(map(footprint,files))
        print(room,tier,'bytes',sum(p.stat().st_size for p in files),'GPU RGBA8 mip bytes',total,
              'MiB',round(total/1024**2,3))


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('destination',type=Path,nargs='?',default=PUBLIC)
    parser.add_argument('--room',choices=['archive','kitchen','both'],default='both')
    args=parser.parse_args()
    for name in ('archive','kitchen'):
        if args.room in (name,'both'):generate(name,args.destination)
