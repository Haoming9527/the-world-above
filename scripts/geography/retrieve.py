"""Download only intersecting 2 m ortho and DTM tiles from swisstopo OGD.
Usage: python retrieve.py [--manifest] [--threads 3]
Use --manifest to refresh pinned imagery. The shipped tile index is sufficient
for reconstruction and avoids catalogue drift. Downloads are cached locally.
"""

import argparse
import concurrent.futures as cf
import hashlib
import json
import os
import threading
import time
from pathlib import Path

import requests
from pyproj import Transformer

from geography import RASTERS, survey_area, tile_grid

SOURCE = "https://data.geo.admin.ch"
SET = ("swissimage-dop10", "swissalti3d")
MANIFEST = Path(__file__).with_name("survey.json")
_local = threading.local()


def retrieve(url, headers=None):
    if not hasattr(_local, "session"):
        _local.session = requests.Session()
        _local.session.headers["User-Agent"] = "WorldAbove-SurveyBuilder/1.0"
    for attempt in range(5):
        try:
            r = _local.session.get(url, timeout=(10, 60), headers=headers)
            r.raise_for_status()
            return r
        except requests.RequestException as exc:
            if attempt == 4 or (exc.response is not None and exc.response.status_code == 404):
                raise
            print("Retry", url[:130], str(exc)[:100], flush=True)
            time.sleep(2**attempt)


def refresh(product):
    trans = Transformer.from_crs("EPSG:2056", "EPSG:4326", always_xy=True)
    bounds = trans.transform_bounds(*survey_area().bounds)
    bbox = ",".join(f"{v:.7f}" for v in bounds)
    url = f"{SOURCE}/api/stac/v0.9/collections/ch.swisstopo.{product}/items?bbox={bbox}&limit=100"
    wanted = set(tile_grid())
    chosen = {}
    while url:
        r = retrieve(url).json()
        for f in r["features"]:
            _, year, grid = f["id"].split("_")
            pair = tuple(map(int, grid.split("-")))
            if pair not in wanted or chosen.get(pair, ("0",))[0] >= year:
                continue
            for name, meta in f["assets"].items():
                if name.endswith(".tif") and meta.get("eo:gsd") == 2:
                    path = meta["href"].split(SOURCE)[1]
                    digest = meta["checksum:multihash"].lower()
                    assert digest.startswith("1220")
                    chosen[pair] = (year, path, digest[4:])
        print(f"{product} {len(chosen)}/{len(wanted)} {f['id']}", flush=True)
        url = next((i["href"] for i in r["links"] if i["rel"] == "next"), None)
        time.sleep(0.15)
    if set(chosen) != wanted:
        raise ValueError("Missing survey tiles " + str(wanted - set(chosen)))
    return [chosen[key][1:] for key in sorted(wanted)]


def fetch(entry):
    path, digest = entry
    dest = RASTERS / Path(path).name
    if dest.exists() and hashlib.sha256(dest.read_bytes()).hexdigest() == digest:
        return
    r = retrieve(SOURCE + path)
    if hashlib.sha256(r.content).hexdigest() != digest:
        raise ValueError("Source digest mismatch at " + path)
    tmp = dest.with_suffix(".download")
    tmp.write_bytes(r.content)
    os.replace(tmp, dest)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--manifest", action="store_true")
    args.add_argument("--threads", type=int, default=3)
    cfg = args.parse_args()
    RASTERS.mkdir(exist_ok=True, parents=True)
    if cfg.manifest:
        with cf.ThreadPoolExecutor(max_workers=2) as pool:
            lists = list(pool.map(refresh, SET))
        MANIFEST.write_text(json.dumps(dict(zip(SET, lists)), indent=2) + "\n")
    source = json.loads(MANIFEST.read_text())
    queue = [entry for k in SET for entry in source[k]]
    failures = []
    with cf.ThreadPoolExecutor(max_workers=max(1, min(cfg.threads, 4))) as pool:
        futures = {pool.submit(fetch, entry): entry for entry in queue}
        for i, f in enumerate(cf.as_completed(futures), 1):
            if f.exception():
                failures.append(futures[f][0])
                print("Failed", str(f.exception())[:300], flush=True)
            if i % 25 == 0 or i == len(queue):
                print(f"{i}/{len(queue)}", flush=True)
    if failures:
        raise RuntimeError(f"{len(failures)} failed. Rerun to resume.")
