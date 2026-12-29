"""Bake independent skylight, local emitter and four bounced sun responses."""
from pathlib import Path
from PIL import Image
import numpy as np
import json, subprocess, argparse, sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'yard'))
from pack import pack

def solve(args):
    root=args.directory
    meta=json.loads((root/'intake.json').read_text())
    assert (root/'points.bin').stat().st_size==24*meta['vertices']
    assert (root/'tri.bin').stat().st_size==60*meta['count']
    out=root/'points.lit'
    cmd=[str(args.tracer.resolve()),str(root/'tri.bin'),str(root/'points.bin'),str(out),
         '--spp',str(args.spp),'--bounces',str(args.bounces),'--batch','8388608',
         '--sky','.38','.82','1.12','--epsilon','0.00035']
    for sun in meta['suns']:cmd+=['--sun',*map(str,sun)]
    if not args.packonly:subprocess.run(cmd,check=True)
    data=np.fromfile(out,'<f4').reshape(meta['vertices'],18)
    assert np.isfinite(data).all()
    # Eight separate grayscale planes. No U/V chroma averaging between the
    # physically independent responses. Adjacent rows are closely related
    # points on a common wall, ceiling cell or grille.
    image=pack(data)
    cols=1024
    rows=(len(image)+cols-1)//cols
    result=np.pad(image.T,((0,0),(0,cols*rows-len(image))),mode='edge').reshape(8*rows,cols)
    args.out.parent.mkdir(parents=True,exist_ok=True)
    Image.fromarray(result).save(args.out,quality=args.quality,method=5)
    restored=np.array(Image.open(args.out).convert('L'),dtype=np.float32)
    print(args.out,args.out.stat().st_size,'bytes, RMS %.2f codes'%np.sqrt(((restored-result)**2).mean()))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('tracer',type=Path)
    p.add_argument('--spp',type=int,default=2048)
    p.add_argument('--bounces',type=int,default=5)
    p.add_argument('--quality',type=int,default=85)
    p.add_argument('--out',type=Path,default=Path('public/intake/radiance.webp'))
    p.add_argument('--packonly',action='store_true')
    solve(p.parse_args())
