"""Check decoded film at real contacts and verify the exposed mip scales."""
import argparse
from pathlib import Path
import numpy as np
import cv2
from PIL import Image
import build


def grid(nx,ny,x,z):
    return ((np.arange(nx,dtype='f')[None,:]+.5)/nx-.5)*x, ((np.arange(ny,dtype='f')[:,None]+.5)/ny-.5)*z


def validate(directory):
    cv2.setNumThreads(1)
    field=np.zeros((1536,2048),'f')
    field[:,:1536]=build.boards()
    field[:896,1536:]=build.table()
    field[928:,1536:]=build.chair()
    code=np.clip(np.rint(field*127+128),0,255).astype('uint8')
    for scale,key in [(1,'oil'),(2,'oil-small')]:
        src=code if scale==1 else cv2.resize(code,(1024,768),interpolation=cv2.INTER_AREA)
        path=directory/(key+'.webp')
        recovered=np.asarray(Image.open(path).convert('RGB')).astype('f')
        assert recovered.shape[:2]==src.shape and np.isfinite(recovered).all()
        rms=np.sqrt(np.mean((recovered[:,:,0]-src)**2))
        assert rms<2.5
        film=(recovered[:,:,0]-128.)/127.
        floor=film[:,:1536//scale]
        table=film[:896//scale,1536//scale:].T
        chair=film[928//scale:,1536//scale:]
        x,z=grid(*floor.shape[::-1],8.54,8.54)
        travel=floor[(abs(x+.25)<.15)&(z<-.35)&(z>-2.70)].mean()
        quiet=floor[(x<-.85)&(x>-1.12)&(z>2.2)&(z<3.04)].mean()
        mat=floor[(x>1.2)&(x<1.8)&(z<-.6)&(z>-2.2)].mean()
        gate=floor[(abs(x+.25)<.44)&(z<-3.29)&(z>-3.71)].mean()
        assert .34<travel<.74 and abs(quiet)<.12 and gate<-.12 and abs(mat)<.03
        # The high contact area is exactly the lip adjacent to the chair.
        # Quiet comparison is on the opposite arc of the same worktop.
        x,z=grid(*table.shape[::-1],1.216,.696)
        r=np.hypot(x/.575,z/.32)
        trim=(r>.952)&(r<1)
        front=table[trim&(x>.05)&(z<.11)].mean()
        back=table[trim&(x<-.05)&(z>.1)].mean()
        assert .48<front<.88 and front-back>.41
        x,z=grid(*chair.shape[::-1],.808,.876)
        palm=chair[(abs(abs(x)-.316)<.032)&(z>.169)&(z<.288)].mean()
        root=chair[(abs(abs(x)-.305)<.032)&(z<-.068)&(z>-.192)].mean()
        assert .32<palm<.75 and abs(root)<.15 and palm-root>.25
        print(path,path.stat().st_size,'bytes, RMS level',round(float(rms),3))
        print('Travel / quiet / rug / gate',np.round([travel,quiet,mat,gate],4))
        print('Table lip / rear, armrest / root',np.round([front,back,palm,root],4))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',nargs='?',type=Path,default=Path('public/home'))
    validate(parser.parse_args().root)
