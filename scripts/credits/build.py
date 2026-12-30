"""Refresh the static source lists, notices and fonts. Requires npm ci, no network."""
from collections import defaultdict
from html import escape
import argparse
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PUBLIC = ROOT / 'public'
NPM = ROOT / 'node_modules'
PAGE = PUBLIC / 'credits.html'


def read(path):
    return path.read_text(encoding='utf-8')


def json_data(path):
    return json.loads(read(path))


def artists():
    """Collect credits once per asset. Match exact archive names and co-authors."""
    assets = {}
    haven = 'https://polyhaven.com/a/'
    for folder in ('surfaces', 'fieldmats', 'botany', 'grove', 'pear', 'understory'):
        for item in json_data(ROOT / f'scripts/{folder}/sources.json').values():
            url = item['source']
            if not url.startswith(haven):
                continue  # ambientCG and cgbookcase have their own paragraphs.
            name = item.get('title') or item.get('name') or url.rsplit('/', 1)[1].replace('_', ' ').title()
            by = item.get('artist') or ', '.join(item['artists'])
            if url in assets and assets[url] != (by, name):
                raise ValueError(f'Conflicting scan credits for {url}')
            assets[url] = (by, name)
    # Additional inputs in cycles/leather.json, kitchen/pears.py,
    # forest/litter.py, riparian/sources.json and plummet/source.json.
    floor = json_data(ROOT / 'scripts/plummet/source.json')
    assets.update({
        haven + 'stone_wall': ('Charlotte Baglioni, Dario Barresi', 'Stone Wall'),
        haven + 'brown_leather': ('Rob Tuytel', 'Brown Leather'),
        haven + 'food_pears_asian_01': ('Amal Kumar', 'Pears Asian 01'),
        haven + 'forest_leaves_03': ('Dimitrios Savva, Rob Tuytel', 'Forest Leaves 03'),
        haven + 'rock_moss_set_01': ('Kless Gyzen', 'Rock Moss Set 01'),
        haven + 'rock_moss_set_02': ('Kless Gyzen', 'Rock Moss Set 02'),
        floor['source']: (floor['author'], 'Forest Ground 03'),
    })
    grouped = defaultdict(list)
    for url, (by, name) in sorted(assets.items(), key=lambda pair: pair[1]):
        grouped[by.replace(', ', ' and ')].append((name, url))
    return grouped


def sound():
    recordings = json_data(ROOT / 'scripts/audio/sources.json')
    groups = {
        'Footsteps': '0165 0179 0510 0514 0854 1516',
        'Inside the building': '0336 0652 1232 1712 1204 1250',
        'City and river': '0278 0904 1445 2457 2754 3515',
        'Birds and insects': '0935 1020 2891 3002',
        'Rain': '0555 1019',
        'Blackbird calls': '3475 3482 3487 3491 3496 3501',
    }
    # Freesound contributor has a separate credit in the main text.
    used = [key for group in groups.values() for key in group.split()] + ['861888']
    if sorted(used) != sorted(recordings):
        raise ValueError('Update credits for changes in scripts/audio/sources.json')
    return {title: [(recordings[i]['name'], recordings[i]['source']) for i in keys.split()]
            for title, keys in groups.items()}


def directory(title, groups):
    count = sum(map(len, groups.values()))
    lines = [f'<summary>{escape(title)} <span>({count})</span></summary>', '<dl class="works">']
    for heading, entries in groups.items():
        links = [f'<a href="{escape(url)}">{escape(label)}</a>' for label, url in entries]
        lines.extend([f'<dt>{escape(heading)}</dt>', '<dd>' + ', '.join(links) + '</dd>'])
    return '\n'.join(lines + ['</dl>'])


def software():
    # Three embeds these two libraries as source. Their notices are retained
    # beside this script. Revisit these pins when upgrading Three.js.
    pins = [('src/extras/lib/earcut.js', 'earcut version 3.0.2'),
            ('examples/jsm/libs/fflate.module.js', 'version 0.8.4'),
            ('examples/jsm/libs/meshopt_decoder.module.js', 'from meshoptimizer 1.3')]
    for path, name in pins:
        if name not in read(NPM / 'three' / path)[:500]:
            raise ValueError(f'Please recheck the notice for {path}')
    chunks = ['The World Above\nThird-party software notices']
    for package, label, filename in [
        ('three', 'Three.js and addons', 'LICENSE'),
        ('meshoptimizer', 'meshoptimizer', 'LICENSE.md'),
        ('three-mesh-bvh', 'three-mesh-bvh', 'LICENSE'),
        ('vite', 'Vite core', 'LICENSE.md'),
    ]:
        directory = NPM / package
        version = json_data(directory / 'package.json')['version']
        text = read(directory / filename)
        if package == 'vite':
            text, marker, _ = text.partition('# Licenses of bundled dependencies')
            if not marker:
                raise ValueError('Check Vite core license')
        chunks.append(f'{label} {version}\n\n{text.strip()}')
    for key, name in [('earcut', 'Earcut 3.0.2'), ('fflate', 'fflate 0.8.4')]:
        chunks.append(f'{name}\n\n{read(HERE / (key + ".txt")).strip()}')
    return ('\n\n' + '─' * 48 + '\n\n').join(chunks) + '\n'


def outputs():
    page = read(PAGE)
    for key, heading, entries in [('scans', 'Poly Haven works by artist', artists()),
                                  ('recordings', 'BigSoundBank recordings', sound())]:
        begin, end = f'<!-- {key} -->', f'<!-- /{key} -->'
        if page.count(begin) != 1 or page.count(end) != 1:
            raise ValueError(f'Missing or repeated {key} markers')
        page = page.split(begin)[0] + begin + '\n' + directory(heading, entries) + '\n' + end + page.split(end)[1]
    # Catch new published asset links even if their generator uses another manifest format.
    docs = '\n'.join(read(path) for path in (ROOT / 'docs').glob('*.md'))
    patterns = [r'https://polyhaven\.com/a/[\w-]+', r'https://ambientcg\.com/a/\w+',
                r'https://www\.cgbookcase\.com/textures/[\w-]+']
    for url in re.findall('|'.join(patterns), docs):
        if f'href="{url}"' not in page:
            raise ValueError(f'Missing asset credit for {url}')
    for item in json_data(ROOT / 'scripts/audio/sources.json').values():
        if f'href="{item["source"]}"' not in page:
            raise ValueError(f'Missing recording credit for {item["name"]}')
    yield PAGE, page.encode()
    folder = PUBLIC / 'credits'
    yield folder / 'software.txt', software().encode()
    for family, variants in [('manrope', ['wght-normal']), ('newsreader', ['standard-normal', 'standard-italic'])]:
        package = NPM / '@fontsource-variable' / family
        yield folder / f'{family}-OFL.txt', (package / 'LICENSE').read_bytes()
        for variant in variants:
            name = f'{family}-latin-{variant}.woff2'
            yield folder / name, (package / 'files' / name).read_bytes()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verify generated files without writing')
    args = parser.parse_args()
    for path, content in list(outputs()):
        if not path.exists() or path.read_bytes() != content:
            if args.check:
                raise SystemExit(f'{path.relative_to(ROOT)} is out of date')
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(content)
        print(path.relative_to(ROOT), len(content))
