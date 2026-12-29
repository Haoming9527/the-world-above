"""Encode the linear transfer coefficients. No input photographs are needed."""
from PIL import Image, ImageFilter, ImageChops
import sys
from pathlib import Path

src = Image.open(sys.argv[1])
root = Path(sys.argv[2])
root.mkdir(parents=True,exist_ok=True)
# Denoise the broad rain field and high-frequency first-hit access separately.
a,b,c = src.split()
field = Image.merge("RGB",(a.filter(ImageFilter.GaussianBlur(.57)),
                            b.filter(ImageFilter.GaussianBlur(.5)),
                            c.filter(ImageFilter.GaussianBlur(1.18))))
for key, plate in [("shelter",field),("shelter-small",field.resize((768,768),Image.Resampling.LANCZOS))]:
    path = root / (key + ".webp")
    plate.save(path,"WEBP",method=6,quality=94)
    encoded = Image.open(path).convert("RGB")
    from PIL import ImageStat
    e = ImageStat.Stat(ImageChops.difference(encoded,plate)).rms
    print(key,path.stat().st_size,'bytes',e,"RMS in 8-bit codes")
    assert max(e)<7
