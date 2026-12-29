"""Fetch and verify only the scan maps listed in the redistributable manifest."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image

ASSETS = json.loads(Path(__file__).with_name('sources.json').read_text())


class Scans:
    def __init__(self, cache):
        self.directory = cache / 'src'
        self.directory.mkdir(parents=True, exist_ok=True)
        self.records = {
            (name, key): (self.directory / info['url'].split('/')[-1], info)
            for name, item in ASSETS.items()
            for key, info in item['files'].items()
        }

    def fetch(self):
        def get(pair):
            dst, info = pair
            if dst.is_file() and sha256(dst.read_bytes()).hexdigest() == info['sha256']:
                return
            tmp = dst.with_name(dst.name+'.part')
            subprocess.run(['curl', '-fsSL', '--retry', '3', '-A', 'TheWorldAbove_Grove/1.0',
                            '-o', str(tmp), info['url']], check=True)
            if sha256(tmp.read_bytes()).hexdigest() != info['sha256']:
                raise ValueError('Source changed: ' + info['url'])
            tmp.replace(dst)
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(get, self.records.values()))

    @lru_cache(maxsize=16)
    def image(self, name, key='Diffuse'):
        path, _ = self.records[name, key]
        with Image.open(path) as src:
            return np.asarray(src.convert('RGB'))

