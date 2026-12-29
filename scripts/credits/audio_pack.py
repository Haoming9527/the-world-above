"""Create a redistributable, verified source ZIP from the existing CC0 audio cache."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlparse
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / 'scripts/audio/sources.json'
README = """# The World Above · Original CC0 recordings

This optional pack contains 30 recordings by [Joseph Sardin, BigSoundBank](https://bigsoundbank.com/licenses.html)
and one [house sparrow recording by TheKingOfGeeks360](https://freesound.org/people/TheKingOfGeeks360/sounds/861888/)
from Freesound. Both sources identify these sounds as [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
Read the [full legal text](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en).
These credits concern the original sound files only.

Each file matches the source revision used in the project. The Freesound input
is the high-quality MP3 preview. The other inputs are WAV and FLAC files.
The enclosed sources.json lists each recording by title, source page, file
URL and SHA-256 digest. Its bytes match scripts/audio/sources.json in the
source project.

## Offline rebuild

Unpack the ZIP next to the project, so that audio-sources/ and the-world-above/
are siblings. Keep this folder outside the public website. All playback files
are already in the project. To recreate them with the dependencies described in
docs/audio.md, run from the project root

```sh
(cd ../audio-sources && sha256sum -c SHA256SUMS)
python3 scripts/audio/render.py --cache ../audio-sources
```

The renderer checks the original files and regenerates the ten MP3 banks and
the cue index. It does not need the network when the cache is complete.

## Recording index

"""


def write(handle, name, data):
    entry = ZipInfo('audio-sources/' + name, date_time=(1980, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    packed = ZIP_STORED if name.endswith(('.mp3', '.flac')) else ZIP_DEFLATED
    handle.writestr(entry, data, compress_type=packed, compresslevel=6)


def pack(cache, out):
    sources = json.loads(MANIFEST.read_bytes())
    files = {}
    notes = [README]
    for key, item in sources.items():
        url = urlparse(item['url'])
        filename = Path(url.path).name
        if filename in files:
            raise ValueError(f'Duplicate file {filename}')
        if url.hostname == 'bigsoundbank.com':
            artist = 'Joseph Sardin'
        elif key == '861888' and url.hostname == 'cdn.freesound.org':
            artist = 'TheKingOfGeeks360'
        else:
            raise ValueError(f'Check credit and rights for {filename}')
        files[filename] = item['sha256']
        notes.append(f"- `{filename}` · [{item['name']}]({item['source']}) · {artist}\n")
    if len(files) != 31 or '861888' not in sources:
        raise ValueError('Recheck recording counts and credits after updating the source list')
    checksums = ''.join(f'{digest}  {file}\n' for file, digest in sorted(files.items()))
    path = out.with_suffix('.partial.zip')
    try:
        with ZipFile(path, 'w') as handle:
            write(handle, 'README.md', ''.join(notes).encode())
            write(handle, 'SHA256SUMS', checksums.encode())
            write(handle, 'sources.json', MANIFEST.read_bytes())
            for file, digest in sorted(files.items()):
                data = (cache / file).read_bytes()
                if sha256(data).hexdigest() != digest:
                    raise ValueError('Input changed: ' + file)
                write(handle, file, data)
        with ZipFile(path) as handle:
            if len(handle.namelist()) != len(files) + 3:
                raise ValueError('Unexpected ZIP members')
            for name, digest in files.items():
                if sha256(handle.read('audio-sources/' + name)).hexdigest() != digest:
                    raise ValueError('ZIP content mismatch: ' + name)
        path.replace(out)
    finally:
        path.unlink(missing_ok=True)
    digest = sha256()
    with out.open('rb') as handle:
        for block in iter(lambda: handle.read(1048576), b''):
            digest.update(block)
    print(len(files), 'verified CC0 recordings,', out.stat().st_size, 'bytes')
    print(digest.hexdigest(), out.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    pack(args.cache, args.out)
