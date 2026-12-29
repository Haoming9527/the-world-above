"""Inspector for a bare section of wall, value in relative illumination.
Inspect raw, guided filtering and WebP storage on real transport outputs."""
import numpy as np, json, argparse
from PIL import Image
import cv2
from pathlib import Path
from pack import smooth, compress, encode

def residual(image):
    data=np.asarray(image,dtype='f4')
    luma=data@np.array([.2126,.7152,.0722],np.float32)
    yy,xx=np.mgrid[:luma.shape[0],:luma.shape[1]]
    Y=yy.ravel()/luma.shape[0]
    X=xx.ravel()/luma.shape[1]
    b=np.c_[np.ones_like(X),X,Y,Y*X,X*X,Y*Y,X**3,Y**3,Y*X**2,X*Y**2]
    fit=(b@np.linalg.lstsq(b,luma.ravel(),rcond=None)[0]).reshape(luma.shape)
    return {'mean':float(np.mean(luma)), 'relative RMS':float((luma-fit).std()/luma.mean())}

def evaluate(root,which,dst):
    d=json.loads((root/'meta.json').read_text())
    data=np.memmap(root/'response.bin',dtype='<f4',mode='r').reshape(-1,18)
    chosen=min(d['charts'],key=lambda c:sum(abs(g-p) for g,p in zip(c['q'],[float(which)*4.2,-.02,-3.82,0,0,8.04,0,3.04,0,-float(which),0,0])))
    beg=0
    for item in d['charts']:
        if item is chosen:break
        beg+=item['w']*item['h']
    w,h,x,y=[chosen[k] for k in ['w','h','x','y']]
    print(root,'at',chosen['q'][:3])
    # An unbroken section of high plaster, away from windows and trim.
    a,b=np.rint(np.array([.65,.85])*h).astype(int)
    c,e=np.rint(np.array([.231,.472])*w).astype(int)
    if which<0:
        c,e=np.rint(np.array([.616,.751])*w).astype(int)
        a,b=np.rint(np.array([.52,.877])*h).astype(int)
    tile=compress(data[beg:beg+w*h]).reshape(h,w,12)
    guide=np.log(.026+tile[:,:,:1]+tile[:,:,1:2]+tile[:,:,2:3])*.333
    name='lamp'
    def report(group,values):
        print(group,json.dumps(residual(values[a:b,c:e]/2.5)))
    report('Raw',tile[:,:,6:9])
    for n in [1,2,3]:
        shade=smooth(tile[:,:,6:9],guide,n)
        report('Filter '+str(n),shade)
        report('Quantized '+str(n),(encode(shade)/255.)**2)
    page=np.asarray(Image.open(root/dst/(name+'.webp')))
    decoded=page[y:y+h,x:x+w]
    report('Cached',(decoded/255.)**2)
    src=(root/'settings.json').read_text()
    print(src)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folders',type=Path,nargs='+')
    parser.add_argument('--side',type=int,default=-1)
    parser.add_argument('--dest',default='deploy')
    args=parser.parse_args()
    for root in args.folders:evaluate(root,args.side,args.dest)
