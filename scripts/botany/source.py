"""Retrieve selected, directly addressed CC0 scan files and read their glTF primitives."""

import json
import subprocess
from pathlib import Path
from hashlib import sha256
from concurrent.futures import ThreadPoolExecutor
from functools import cache

import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation

sources = json.loads((Path(__file__).parent / 'sources.json').read_text())
CALATHEA = "calathea_orbifolia_01"
PACHIRA, HEART, ZEBRA, VINCA, SORREL, FERN, SOIL = (
    'pachira_aquatica_01', 'potted_plant_02', 'potted_plant_04',
    'periwinkle_plant', 'shrub_sorrel_01', 'fern_02', 'farm_soil'
)


class Scans:
    def __init__(self, cache_dir):
        self.folder = cache_dir
        self.files = {
            (asset, name): self.folder / asset / (
                (asset + '.' + name) if name in ('gltf', 'bin')
                else 'textures/' + url.split('/')[-1]
            )
            for asset, row in sources.items()
            for name, url in row['files'].items()
        }

    def fetch(self):
        def get(item):
            (asset, name), path = item
            url = sources[asset]['files'][name]
            path.parent.mkdir(parents=True, exist_ok=True)
            expected = sources[asset]['sha256'][name]
            if path.is_file() and sha256(path.read_bytes()).hexdigest() == expected:
                return
            tmp = path.with_name(path.name + '.part')
            subprocess.run(['curl', '-sSfL', '--retry', '3', '-A',
                            'TheWorldAbove_Botany/1.0', '-o', str(tmp), url], check=True)
            if sha256(tmp.read_bytes()).hexdigest() != expected:
                tmp.unlink()
                raise ValueError(f'Upstream data changed at {url}')
            tmp.replace(path)

        with ThreadPoolExecutor(3) as pool:
            list(pool.map(get, self.files.items()))

    def image(self, asset, name):
        return Image.open(self.files[asset, name])

    @cache
    def gltf(self, asset):
        return (json.loads(self.files[asset, 'gltf'].read_text()), self.files[asset, 'bin'].read_bytes())

    def read(self, asset, i, offset=False):
        doc, data = self.gltf(asset)
        node = doc['nodes'][i]
        primitive, = doc['meshes'][node['mesh']]['primitives']
        a = primitive['attributes']

        def accessor(idx):
            spec = doc['accessors'][idx]
            view = doc['bufferViews'][spec['bufferView']]
            assert 'byteStride' not in view and view['buffer'] == 0
            return np.frombuffer(
                data,
                dtype={5123: '<u2', 5125: '<u4', 5126: '<f4'}[spec['componentType']],
                offset=spec.get('byteOffset', 0) + view.get('byteOffset', 0),
                count=spec['count'] * {'VEC2': 2, 'VEC3': 3, 'SCALAR': 1}[spec['type']],
            ).reshape(spec['count'], -1).copy()

        pos = accessor(a['POSITION']).astype(float)
        nrm = accessor(a['NORMAL']).astype(float)
        uv = accessor(a['TEXCOORD_0']).astype(float)
        idx = accessor(primitive['indices']).reshape(-1, 3).astype(int)
        if 'rotation' in node:
            rot = Rotation.from_quat(node['rotation'])
            pos, nrm = rot.apply(pos), rot.apply(nrm)
        assert 'scale' not in node
        # Compound props retain their translations. A botany collection lays out
        # separate variants in a row. Center each of these at the original roots.
        if offset:
            pos += node.get('translation', (0, 0, 0))

        return pos, nrm, uv, idx

