"""Check exposed controls against walls, guard posts, coamings and eaves."""
from PIL import Image
from pathlib import Path
import sys
import json
root = Path(sys.argv[1]) if len(sys.argv)>1 else Path("public/sky")
checks = {}
for name in ("shelter","shelter-small"):
    im = Image.open(root / (name + ".webp")).convert("RGB")
    assert im.size == ((1536,1536) if name=="shelter" else (768,768))
    scale = im.width/1536
    def get(i,j,x,y,density=32):
        return im.getpixel((int((i+x*density)*scale),int((j+y*density)*scale)))
    deck = [get(16,16,10.52,m) for m in (3.2,5.86,6.34,.28)]
    assert deck[0][0]-deck[2][0]>75
    assert deck[1][1]-deck[3][1]>25
    assert deck[0][2]-deck[3][2]>120
    roof = [get(728,16,9.11,m) for m in (2.22,3.98,4.2)]
    assert roof[0][0]>roof[1][0]>roof[2][0]
    assert roof[0][0]-roof[2][0]>60
    eave = [get(16,1074,9.045,m) for m in (2.123,4.02)]
    assert eave[0][0]-eave[1][0]>54
    assert eave[0][2]-eave[1][2]>206
    hinge = [get(1340,321,x,1.33,64) for x in (.31,.44,.55,.70)]
    assert hinge[1][1]<32
    assert hinge[0][0]>hinge[2][0] and hinge[3][0]>hinge[2][0]
    checks[name] = dict(deck=deck,roof=roof,eave=eave,hinge=hinge)
print(json.dumps(checks))
