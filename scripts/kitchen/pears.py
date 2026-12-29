"""Pack three CC0 scanned Asian pears and their PBR maps into one self-contained GLB."""
from pathlib import Path
from urllib.request import Request, urlopen
from io import BytesIO
import json
import struct
import sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / 'public' / 'kitchen' / 'pears.glb'
ASSET = 'food_pears_asian_01'
HOST = 'https://dl.polyhaven.org/file/ph-assets/Models'
LOCAL = Path(sys.argv[1]) if len(sys.argv) > 1 else None


def read(name, source='jpg/1k'):
    if LOCAL:
        return (LOCAL / name).read_bytes()
    url = f'{HOST}/{source}/{ASSET}/{name}'
    with urlopen(Request(url, headers={'User-Agent': 'TheWorldAbove/1.0 (kitchen model preparation)'}), timeout=60) as r:
        return r.read()


source = json.loads(read(f'{ASSET}_1k.gltf', 'gltf/1k'))
mesh_bytes = read(f'{ASSET}.bin', 'gltf/8k')
blob = bytearray()
out = {
    'asset': {'version': '2.0', 'generator': 'The World Above', 'copyright': 'Amal Kumar / Poly Haven, CC0'},
    'scene': 0, 'scenes': [{'nodes': [0, 1, 2]}],
    'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [],
    'images': [], 'textures': [],
    'materials': [{
        'name': 'Asian pear',
        'normalTexture': {'index': 1},
        'pbrMetallicRoughness': {
            'baseColorTexture': {'index': 0},
            'metallicFactor': 0,
            'metallicRoughnessTexture': {'index': 2}
        }
    }]
}


def align(data, char=b'\0'):
    return data + char * (-len(data) % 4)


def append_view(data, target=None):
    item = {'buffer': 0, 'byteLength': len(data), 'byteOffset': len(blob)}
    if target is not None:
        item['target'] = target
    out['bufferViews'].append(item)
    blob.extend(align(data))
    return len(out['bufferViews']) - 1


def accessor(i):
    old = source['accessors'][i]
    v = source['bufferViews'][old['bufferView']]
    start = v.get('byteOffset', 0)
    j = append_view(mesh_bytes[start:start + v['byteLength']], v['target'])
    out['accessors'].append({**old, 'bufferView': j})
    return len(out['accessors']) - 1


for node_index in (1, 2, 0):
    node = source['nodes'][node_index]
    original = source['meshes'][node['mesh']]['primitives'][0]
    out['nodes'].append({'name': node['name'], 'mesh': len(out['meshes']), 'rotation': node['rotation']})
    out['meshes'].append({'primitives': [{
        'attributes': {k: accessor(i) for k, i in original['attributes'].items()},
        'indices': accessor(original['indices']),
        'material': 0
    }]})

for k, size, quality in [('diff', 768, 90), ('nor_gl', 512, 88), ('arm', 512, 78)]:
    image = Image.open(BytesIO(read(f'{ASSET}_{k}_1k.jpg'))).convert('RGB')
    packed = BytesIO()
    image.resize((size, size), Image.Resampling.LANCZOS).save(packed, 'JPEG', quality=quality, optimize=True, subsampling=0)
    out['textures'].append({'source': len(out['images'])})
    out['images'].append({'bufferView': append_view(packed.getvalue()), 'mimeType': 'image/jpeg'})

out['buffers'] = [{'byteLength': len(blob)}]
doc = align(json.dumps(out, separators=(',', ':')).encode(), b' ')
DEST.parent.mkdir(parents=True, exist_ok=True)
DEST.write_bytes(
    struct.pack('<4sII', b'glTF', 2, 28 + len(doc) + len(blob)) +
    struct.pack('<I4s', len(doc), b'JSON') + doc +
    struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print(f'{DEST.name}: {DEST.stat().st_size} bytes')
