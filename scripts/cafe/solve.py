"""Bake the isolated café with unrestricted sky and local sun vectors."""
from pathlib import Path
import json,subprocess,sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'light'))
from solve import generate_points

root=Path(sys.argv[1]).resolve()
meta=json.loads((root/'meta.json').read_text())
generate_points(root,meta)
spp=int(sys.argv[3])
args=[sys.argv[2],root/'tri.bin',root/'samples.bin',root/'response.bin','--spp',str(spp),'--bounces','4']
for sun in meta['suns']:args+=['--sun',*map(str,sun)]
subprocess.run(args,check=True)
(root/'settings.json').write_text(json.dumps(dict(samples=spp,bounces=4)))
