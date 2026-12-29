"""Run from the project root after npm ci. See docs/botany.md."""
import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from atlas import make_atlases
from inside import money_tree, arrowhead, haworthia, calathea
from source import Scans
from pachira import crowns, write as write_crown
from tomato import tomatoes
from troughs import herbs, flowers


def build(cache, out):
    scans = Scans(cache)
    scans.fetch()
    room, terrace = make_atlases(scans)
    for atlas in (room, terrace):
        atlas.save(cache, out)
    write_crown(crowns(scans),cache)
    batch = [money_tree(scans,room),arrowhead(scans,room),haworthia(scans,room),calathea(scans,room),
             herbs(scans,terrace),flowers(scans,terrace),tomatoes(terrace)]
    manifest = [plant.write(cache) for plant in batch]
    (cache/'data.json').write_text(json.dumps(manifest))
    subprocess.run(['node',str(Path(__file__).with_name('pack.mjs')),str(cache),str(out)], check=True)


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache',type=Path,help='Persistent private folder for source downloads and intermediate data')
    parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'public/botany')
    args = parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp:
        build(args.cache or Path(tmp), args.out)

