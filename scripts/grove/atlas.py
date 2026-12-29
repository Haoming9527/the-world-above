"""Bark scan tiles and leaf sprites for the twig atlas.

All images and UV coordinates have a top-left origin. A sprig grows from
the middle of its bottom edge. Existing source illumination is never added.
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d

cv2.setNumThreads(1)
BARK = ('japanese_sycamore','pine_bark','bark_willow_02','japanese_zelkova_bark')
BARK_SIZE = ((1.1,2.2),(2.,2.),(2.15,2.15),(1.8,1.8))
WOODSIDE = 640
SIDE = 2048
PAD = 6

# x, y, width, height. Conserve gutters between cutouts at lower mips.
TILES = {
    'plane0': (0,0,384,512), 'plane1': (384,0,384,512), 'planeM': (768,0,512,512),
    'planeLeaf':(1280,0,256,256), 'ivyLeaf':(1536,0,256,256),
    'shrubLeaf':(1792,0,128,256),'pearLeaf':(1920,0,128,256),
    'blossom':(1280,256,256,256),'pineLeaf':(1536,256,256,256),
    'willowCap':(1792,256,256,256),
    'pine0': (0,512,384,512),'pine1': (384,512,384,512),'pineM': (768,512,512,512),
    'pear0': (0,1024,384,512),'pear1': (384,1024,384,512),'pearM': (768,1024,512,512),
    'willow0':(1280,512,192,704),'willow1':(1472,512,192,704),'willowM':(1664,512,384,704),
    'grass0':(1280,1216,64,320),'grass1':(1344,1216,64,320),'grass2':(1408,1216,64,320),
    'grass3':(1472,1216,64,320),'ivyM':(1536,1216,512,320),
    'shrub0':(0,1536,320,512),'shrub1':(320,1536,320,512),'shrubM':(640,1536,448,512),
    'ivy0':(1088,1536,304,512),'ivy1':(1392,1536,304,512),'grassM':(1696,1536,352,512)
}


def rect(name):
    x,y,w,h = TILES[name]
    return np.array([x+PAD+.5,y+PAD+.5,w-2*PAD-1,h-2*PAD-1])/SIDE


def u8(v):
    return np.rint(v).clip(0,255).astype(np.uint8)


def bleed(img, mask):
    """Cover unpainted pixels with pigments from the nearest live leaf."""
    yy,xx = distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return img[yy,xx]


def bake_bark(scans, out):
    size = WOODSIDE
    maps = np.empty((2,2*size,2*size,3),dtype=np.uint8)
    for i,key in enumerate(BARK):
        x,y = i%2*size,i//2*size
        def png(name):
            return cv2.resize(scans.image(key,name),(size-2*PAD,)*2,interpolation=cv2.INTER_AREA)
        rgb=png('Diffuse').astype(float)
        # Keep deep fissures and the pale areas shed from older plane bark.
        rgb*=np.array([(.87,.90,.87),(1.06,1.,.90),(.78,.79,.74),(.84,.83,.80)][i])
        nr=png('nor_gl').copy()
        nr[:,:,2]=np.clip(png('arm')[:,:,1],132,242)
        for a,img in enumerate((u8(rgb),nr)):
            maps[a,y:y+size,x:x+size]=np.pad(img,((PAD,PAD),(PAD,PAD),(0,0)),mode='wrap')
    Image.fromarray(maps[0]).save(out/'wood.webp',quality=81,method=5)
    Image.fromarray(maps[1]).save(out/'wood-nr.jpg',quality=73,subsampling=0,optimize=True)


def specimen(scans, asset, colour, key='Diffuse', cut='Alpha', anchor=None,
             straighten=False, invert=False, vein=0.):
    """Extract one leaf from a multi-specimen opacity map and align its base."""
    rgb=scans.image(asset,key)
    if asset=='MapleLeaf01':
        r,g,b=rgb.astype(int).transpose(2,0,1)
        select=(g>r+7)&(g>b+6)&(g>55)&(g<194)
    elif asset=='RedcurrantLeaf02':
        select=rgb[:,:,1]>36
    else:
        select=scans.image(asset,cut)[:,:,0]>126
    _,labels,stats,_=cv2.connectedComponentsWithStats(select.astype('uint8'))
    if anchor:
        segment=labels[anchor[1],anchor[0]]
        assert segment>0,(asset,anchor)
    else:
        segment=np.argmax(stats[1:,4])+1
    x,y,w,h,_=stats[segment]
    mask=labels[y:y+h,x:x+w]==segment
    pigment=rgb[y:y+h,x:x+w].astype(float)
    if invert:
        mask=mask[::-1].copy()
        pigment=pigment[::-1].copy()
    base=np.nonzero(mask[int(h*.98):])[1].mean()
    top=np.nonzero(mask[:int(h*.02)])[1].mean()
    if asset=='MapleLeaf01':
        # Retain both basal lobes and the small insect holes in this specimen.
        base,top=420.,485.
        mask=np.pad(mask,((0,74),(0,0)))
        pigment=np.pad(pigment,((0,74),(0,0),(0,0)))
        h+=74
        cv2.line(mask.view('uint8'),(419,770),(420,h-1),1,12)
        cv2.line(pigment,(419,770),(420,h-1),(152,123,73),12)
    if asset=='RedcurrantLeaf02':
        mask[int(h*.89):]=False
        top,base=w*.5,w*.49
        cv2.line(mask.view('uint8'),(int(base),int(h*.58)),(int(base),h-1),1,14)
        cv2.line(pigment,(int(base),int(h*.58)),(int(base),h-1),(134,140,77),14)
    if asset=='shrub_02' and w>260:
        h=int(h*.87)
        mask=mask[:h]
        pigment=pigment[:h]
        mask=cv2.morphologyEx(mask.astype('uint8'),cv2.MORPH_OPEN,
                              cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(8,20)))>0
        mask[:,205:]=False
    if asset=='grass_medium_02' and w>160:
        mask=mask[int(h*.168):]
        pigment=pigment[int(h*.168):]
        h=len(mask)
    centre=np.linspace(top,base,h)
    if straighten:
        centre=(mask*np.arange(w)).sum(1)/np.maximum(mask.sum(1),1)
        centre=gaussian_filter1d(centre,3.)
    ys,xs=np.where(mask)
    dstwidth=int(np.ceil(abs(xs-centre[ys]).max()*2))+4
    # Straighten at the petiole only. Retain all natural edge losses.
    xx,yy=np.meshgrid(np.arange(dstwidth,dtype=np.float32),np.arange(h,dtype=np.float32))
    xx+=centre[:,None]-dstwidth*.5
    if asset=='RedcurrantLeaf02':
        # Ivy has longer, pointed lobes. Change the silhouette while
        # preserving the scanned leaf's central vein and surface mottling.
        u,v=xx/w-.5,yy/h
        xx+=w*(.041*np.sin(v*17)-.012)*u*2
    live=cv2.remap(mask.view('uint8'),xx,yy,cv2.INTER_NEAREST)>0
    if asset=='RedcurrantLeaf02':
        live &= v + .0043*np.sin(131*u) > np.minimum(np.abs(u)*1.44,.290+(.43-np.abs(u))*.56)
    pix=cv2.remap(pigment,xx,yy,cv2.INTER_LINEAR)
    avg=np.maximum(1,np.median(pix[live],axis=0))
    pix*=np.array(colour)[None,None,:]/avg
    if vein:
        dx=np.arange(dstwidth)/dstwidth-.5
        spine=np.exp(-(dx[None,:]/.009)**2)*vein
        pix+=spine[:,:,None]*np.array([70,57,42])
    # Work in premultiplied colour only until the final filtering pass.
    return u8(np.dstack([pix*live[:,:,None],255*live]))


def specimens(scans):
    return {
        'plane':specimen(scans,'MapleLeaf01',(100,129,70),key='BaseColor'),
        'pear':specimen(scans,'GreenLeaf07',(93,122,52),key='BaseColor',cut='Opacity'),
        'ivy':specimen(scans,'RedcurrantLeaf02',(60,98,65),key='BaseColor',vein=.37),
        'willow':specimen(scans,'shrub_02',(126,146,67),anchor=(1205,1260),straighten=True),
        'willowPale':specimen(scans,'shrub_02',(153,160,98),anchor=(1533,401),straighten=True),
        'shrub':specimen(scans,'shrub_04',(72,105,57),anchor=(574,1530),straighten=True),
        'shrubPale':specimen(scans,'shrub_04',(115,138,80),anchor=(986,1024),straighten=True),
        'pine':specimen(scans,'pine_tree_01',(73,103,63),key='twig_diff',cut='twig_alpha',anchor=(264,562)),
        'grass':specimen(scans,'grass_medium_02',(132,162,68),anchor=(775,1160),straighten=True,vein=.21),
        'grassB':specimen(scans,'grass_medium_02',(109,145,56),anchor=(1904,1639),straighten=True,vein=.32),
    }


def bake_foliage(scans, cache, out):
    from shoots import Twig
    base=specimens(scans)
    rgba=np.zeros((SIDE,SIDE,4),np.uint8)
    nr=np.empty((SIDE,SIDE,3),np.uint8)
    nr[:]=(128,128,159)
    occupied=np.zeros((SIDE,SIDE),bool)
    for k,(name,(x,y,w,h)) in enumerate(TILES.items()):
        assert not occupied[y:y+h,x:x+w].any()
        occupied[y:y+h,x:x+w]=True
        twig=Twig(base,w-2*PAD,h-2*PAD,k)
        pixels,finish=twig.draw(name)
        assert pixels.shape==(h-2*PAD,w-2*PAD,4)
        assert pixels[-2:,w//2-PAD-4:w//2-PAD+5,3].max()>80, name
        rgba[y:y+h,x:x+w]=np.pad(pixels,((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
        # Do not repeat opaque material into the next tile.
        rgba[y:y+PAD,x:x+w,3]=0
        rgba[y+h-PAD:y+h,x:x+w,3]=0
        nr[y:y+h,x:x+w]=np.pad(finish,((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
    Image.fromarray(rgba).save(out/'sprigs.webp',quality=85,method=5,exact=True)
    Image.fromarray(nr).resize((SIDE//2,SIDE//2),Image.Resampling.LANCZOS).save(
        out/'sprigs-nr.webp',quality=77,method=5)
    rgba[:,:,3].tofile(cache/'sprigs.mask')
    return rgba

