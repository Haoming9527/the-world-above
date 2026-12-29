#!/usr/bin/env python3
"""Reproducible, synthetic stress test. Does not use or modify the art assets."""
from argparse import ArgumentParser
from pathlib import Path
import random
from fixtures import UP, WHITE, BLACK, box, quad, horizontal, records, bake


def stress(n):
    faces = []
    # A chamber open to -Z. Samples see occluders, windows, and indirect light.
    faces += horizontal(-4, 4, 0, -4, 4)
    faces += horizontal(-4, 4, 3, -4, 4)
    faces += quad((-4,0,4),(4,0,4),(4,3,4),(-4,3,4))
    for x in [-4,4]:
        faces += quad((x,0,-4),(x,0,4),(x,3,4),(x,3,-4))
    for x in range(-3,4,2):
        faces += box((x-0.02,0,-4),(x+0.02,3,-3.85))
        faces += horizontal(x-0.4, x+0.4, 2.95, -0.22, 0.22, BLACK, WHITE)
    rng = random.Random(42)
    for i in range(n):
        k = (-1)**i
        x = rng.uniform(1.8,3.9)*k
        z = rng.uniform(-3.9,3.9)
        y = rng.uniform(0.05,2.95)
        w = rng.uniform(0.005,0.05)
        faces += box((x-w,y-w,z-w),(x+w,y+w,z+w))
    return faces


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("exe")
    parser.add_argument("--side", type=int, default=128)
    parser.add_argument("--spp", type=int, default=64)
    parser.add_argument("--bounces", type=int, default=3)
    parser.add_argument("--suns", type=int, choices=[1,2,3,4], default=4)
    parser.add_argument("--boxes", type=int, default=6000)
    parser.add_argument("--keep", type=Path, help="optional input directory for repeated timings")
    args, extra = parser.parse_known_args()
    d = args.side
    points = [(3*((x+0.5)/d-0.5), 0., 8*((z+0.5)/d-0.5))+UP for z in range(d) for x in range(d)]
    faces = stress(args.boxes)
    if args.keep:
        args.keep.mkdir(parents=True,exist_ok=True)
        records(args.keep / "triangles.bin", faces, 15)
        records(args.keep / "samples.bin", points, 6)
    options = ["--spp", args.spp, "--bounces", args.bounces]
    for d in [(1700,1884,-10240),(0,1,-3),(0,1,-1),(-1,1,2)][:args.suns]:
        options.extend(["--sun", *d])
    result = bake(args.exe, faces, points, options+extra, verbose=True)
    print("Center sample", " ".join(f"{x:.6f}" for x in result[len(points)//2+args.side//2]))


if __name__ == "__main__":
    main()
