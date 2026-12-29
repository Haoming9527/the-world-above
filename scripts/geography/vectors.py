"""Collect selected River Aare land-cover and building vectors, ©swisstopo.
The source is a national ZIP. This reads only the western region, validates
the compressed stream against its ZIP member CRC and subsets to our region.
"""

import io
import struct
import zipfile
import zlib

from geography import VECTORS, survey_area
from retrieve import retrieve

URL = (
    "https://data.geo.admin.ch/ch.swisstopo.swisstlm3d/swisstlm3d_2026-02/"
    "swisstlm3d_2026-02_2056_5728.shp.zip"
)
LENGTH = 3591345815
LAYERS = ["BODENBEDECKUNG_WEST", "GEBAEUDE_FOOTPRINT_WEST", "EISENBAHN", "STRASSE", "FLIESSGEWAESSER"]
_CHUNK = 16 * 1024**2


def fetch_range(start, end):
    r = retrieve(URL, {"Range": f"bytes={start}-{end - 1}"})
    if r.status_code != 206 or len(r.content) != end - start:
        raise OSError("Server must support byte ranges")
    return r.content


def unpack(member, start, dest):
    """Deflated member of a ZIP, all compressed sizes below ZIP64 limit."""
    if dest.exists() and dest.stat().st_size == member.file_size:
        return
    assert member.compress_type == zipfile.ZIP_DEFLATED
    buffer = fetch_range(start, start + 512)
    name_len, extra_len = struct.unpack_from("<HH", buffer, 26)
    assert buffer[30 : 30 + name_len].decode() == member.filename
    pos = start + 30 + name_len + extra_len
    end = pos + member.compress_size
    dec = zlib.decompressobj(-15)
    partial = dest.with_suffix(dest.suffix + ".pending")
    crc = 0
    print("Retrieving", member.filename, flush=True)
    with partial.open("wb") as f:
        for i in range(pos, end, _CHUNK):
            chunk = dec.decompress(fetch_range(i, min(i + _CHUNK, end)))
            crc = zlib.crc32(chunk, crc)
            f.write(chunk)
            if end - pos > _CHUNK:
                print(f"  {(min(i + _CHUNK, end) - pos) / (end - pos):.0%}", flush=True)
        f.write(dec.flush())
    if partial.stat().st_size != member.file_size or crc != member.CRC:
        raise OSError("Incomplete member " + member.filename)
    partial.replace(dest)


def acquire(layers=LAYERS):
    VECTORS.mkdir(parents=True, exist_ok=True)
    index_start = LENGTH - 65536
    tail = fetch_range(index_start, LENGTH)
    with zipfile.ZipFile(io.BytesIO(tail)) as archive:
        for name in layers:
            for ext in ["dbf", "shx", "prj", "shp"]:
                filename = "swissTLM3D_TLM_" + name + "." + ext
                (member,) = [f for f in archive.infolist() if f.filename.endswith(filename)]
                unpack(member, index_start + member.header_offset, VECTORS / (name + "." + ext))


def crop(name):
    # Local import keeps the download step independent of the GDAL bindings.
    import numpy as np
    import shapely
    from pyogrio.raw import read

    sho = VECTORS / (name + ".shp")
    bbox = survey_area().bounds
    meta, _, shape, fields = read(sho, bbox=bbox, force_2d=False, encoding="UTF-8")
    identity = meta["fields"].tolist().index("OBJEKTART")
    area = survey_area()
    shapely.prepare(area)
    take = shapely.intersects(area, shapely.from_wkb(shape))
    dest = sho.with_suffix(".npz")
    parts = shape[take]
    offsets = np.cumsum([0] + [len(b) for b in parts], dtype=np.int64)
    packed = np.frombuffer(b"".join(parts), dtype=np.uint8)
    labels = {}
    for key in ["KUNSTBAUTE", "NAME", "GEWAESSERN"]:
        if key in meta["fields"].tolist():
            labels[key] = fields[meta["fields"].tolist().index(key)][take].astype(str)
    np.savez_compressed(
        dest, wkb=packed, offset=offsets, code=fields[identity][take].astype(str), **labels
    )
    print(name, len(shape), "cropped to", take.sum(), dest)
    print("Land classes", np.unique(fields[identity], return_counts=True))


if __name__ == "__main__":
    requested = [
        layer
        for layer in LAYERS
        if any(not (VECTORS / (layer + "." + ext)).exists() for ext in ("shp", "shx", "dbf", "prj"))
    ]
    if requested:
        acquire(requested)
    for layer in LAYERS:
        crop(layer)
