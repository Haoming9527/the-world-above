"""Geographic primitives in intrinsic metres. Source survey ©swisstopo."""

import gzip
import json
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import shapely
from PIL import Image
from scipy.ndimage import map_coordinates

PROJECT = Path(__file__).resolve().parents[2]
SURVEY = PROJECT / "public" / "geography"
ASSETS = Path(os.getenv("OWA_NETWORK", PROJECT / "public" / "network")).resolve()
WORK = Path(os.getenv("OWA_GEO", PROJECT / ".cache" / "geography")).resolve()
PLANS = os.getenv("OWA_NETWORK_PLANS")
CACHE = WORK / "network"
CACHE.mkdir(parents=True, exist_ok=True)
ASSETS.mkdir(parents=True, exist_ok=True)
RADIUS = 2560.0
PERIOD = np.pi * 2 * RADIUS
LENGTH = 20480.0
RIVER = -2.5

BRIDGE = np.array([300.5, 23.6])
ACROSS = np.array([113.1, -20.8]) / np.hypot(113.1, 20.8)
EAST = BRIDGE + ACROSS * (513.0 - BRIDGE[0]) / ACROSS[0]
ALONG = np.array([-ACROSS[1], ACROSS[0]])
EAST_RAIL = 21.5


def read(p):
    return json.loads(Path(p).read_text())


@lru_cache(maxsize=1)
def snapshot():
    with gzip.open(Path(__file__).with_name("alignments.json.gz"), "rt", encoding="utf-8") as f:
        return json.load(f)


def survey_plan(name):
    if PLANS:
        return read(Path(PLANS) / (name + ".json"))
    return snapshot()[name]


def save(path, data):
    path.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False) + "\n")
    print(path.name, path.stat().st_size, "bytes", flush=True)


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def normal(u):
    return np.stack([u[..., 1], -u[..., 0]], axis=-1)


def wrap(x):
    return (x + PERIOD * 0.5) % PERIOD - PERIOD * 0.5


def ease(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def xyz(p):
    s, z, h = np.moveaxis(np.asarray(p), -1, 0)
    a = s / RADIUS
    return np.stack([(RADIUS - h) * np.sin(a), RADIUS - (RADIUS - h) * np.cos(a), z], axis=-1)


def plan_lengths(p):
    """Distance in the local horizontal plane at rail height, then 3D length."""
    p = np.asarray(p)
    ds, dz, dh = np.diff(p, axis=0).T
    radial = 1.0 - (p[1:, 2] + p[:-1, 2]) / (2 * RADIUS)
    flat = np.hypot(ds * radial, dz)
    return flat, np.hypot(flat, dh)


def read_elevation(name):
    with Image.open(SURVEY / (name + ".png")) as f:
        rgb = np.asarray(f)
    return ((rgb[:, :, 0].astype(np.int32) * 256 + rgb[:, :, 1] - 128) * 0.1).astype(np.float32)


class World:
    def __init__(self):
        self.ground = read_elevation("ground")
        self.local = read_elevation("quay")
        self.river = np.asarray(read(SURVEY / "river.json"))
        self.canal = shapely.LineString(self.river[:, :2])
        self.homes = np.fromfile(
            SURVEY / "homes.bin",
            dtype=[("s", "<i2"), ("z", "<i2"), ("w", "u1"), ("d", "u1"), ("yaw", "u1"), ("kind", "u1")],
        )
        a = self.homes["yaw"] * (np.pi / 256.0)
        u = np.stack([np.cos(a), np.sin(a)], axis=1)
        self.centers = np.stack([self.homes["s"] * 0.5, self.homes["z"] * 0.5], axis=1)
        self.blocks = shapely.polygons(
            self.centers[:, None, :]
            + u[:, None, :]
            * self.homes["w"][:, None, None]
            * np.array([-0.5, 0.5, 0.5, -0.5])[None, :, None]
            + normal(u)[:, None, :]
            * self.homes["d"][:, None, None]
            * np.array([-0.5, -0.5, 0.5, 0.5])[None, :, None]
        )
        self.tree = shapely.STRtree(self.blocks)

    def height(self, p):
        """Numerical equivalent of src/land/survey.js including the inner district."""
        p = np.asarray(p)
        shape = p.shape[:-1]
        s, z = p[..., :2].reshape(-1, 2).T
        a = np.maximum(np.abs(s), np.abs(z))
        coord = ((z / LENGTH + 0.5) * 2048.0, (wrap(s) / PERIOD + 0.5) * 2048.0)
        coarse = map_coordinates(self.ground, coord, order=1, mode="nearest", output=np.float64)
        inside = a < 768.0
        if np.any(inside):
            fine = map_coordinates(
                self.local,
                (z[inside] + 768.0, s[inside] + 768.0),
                order=1,
                mode="nearest",
                output=np.float64,
            )
            coarse[inside] = fine + (coarse[inside] - fine) * ease((a[inside] - 672.0) / 96.0)
        return coarse.reshape(shape)

    def query(self, line, distance):
        return self.tree.query(line, predicate="dwithin", distance=distance)

    def exclude(self, points, stations, deck=7.5, platform=16.5):
        """Reserve substructure, handrails and rolling stock, including platforms."""
        intervals = [(shapely.LineString(points[:, :2]), deck)]
        for st in stations:
            mid = np.asarray(st["point"][:2])
            axis = np.asarray(st["tangent"])
            intervals.append(
                (
                    shapely.LineString(mid + axis * np.array([[-1.0], [1.0]]) * (st["length"] / 2 + 4)),
                    platform,
                )
            )
        skip = set()
        for line, buffer in intervals:
            for off in (-PERIOD, 0.0, PERIOD):
                if (
                    line.bounds[0] + off > PERIOD * 0.5 + buffer
                    or line.bounds[2] + off < -PERIOD * 0.5 - buffer
                ):
                    continue
                shifted = shapely.LineString(shapely.get_coordinates(line) + [off, 0])
                skip.update(map(int, self.query(shifted, buffer)))
        return sorted(skip)
