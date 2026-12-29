"""Build network alignments, exclusion masks and measurement results offline."""

import argparse
import gzip
import json
import os
import shutil
from pathlib import Path

SOURCE = Path(__file__).resolve().parent
FILES = ("bridges.json", "express.json", "rim.json", "streets.bin")
PLANS = ("bridges", "express", "roads", "paths", "rails")


def archive(plans):
    """Optionally replace the local survey snapshot after reprojecting geography."""
    data = {
        "credit": "swissTLM3D and swissALTI3D ©swisstopo",
        "terms": "https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices",
    }
    for name in PLANS:
        data[name] = json.loads((plans / (name + ".json")).read_text())
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    target = SOURCE / "alignments.json.gz"
    target.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    print("Replaced", target, target.stat().st_size, "bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--work",
        type=Path,
        default=SOURCE.parents[1] / ".cache" / "geography",
        help="Working folder. Intermediates are stored under network/.",
    )
    parser.add_argument("--plans", type=Path, help="Use the transport/ folder from a geography build.")
    parser.add_argument(
        "--snapshot", action="store_true", help="Replace alignments.json.gz with --plans input."
    )
    parser.add_argument(
        "--install", type=Path, help="Install the four validated browser assets in this directory."
    )
    parser.add_argument("--skip-masks", action="store_true", help="Omit 8k woodland exclusions.")
    args = parser.parse_args()
    root = args.work.resolve()
    os.environ["OWA_GEO"] = str(root)
    os.environ["OWA_NETWORK"] = str(root / "network" / "output")
    if args.plans:
        os.environ["OWA_NETWORK_PLANS"] = str(args.plans.resolve())
    if args.snapshot:
        if not args.plans:
            parser.error("--snapshot requires --plans")
        archive(args.plans)
    import bridges
    import check
    import clearance
    import express
    import rim
    import streets
    from world import ASSETS, CACHE, World

    world = World()
    express.build(world)
    rim.build(world)
    bridges.build(world)
    streets.build(world)
    if not args.skip_masks:
        clearance.build(world)
    report = json.dumps(check.validate(world), indent=2)
    (CACHE / "checks.json").write_text(report + "\n")
    print(report)
    if args.install:
        destination = args.install.resolve()
        destination.mkdir(parents=True, exist_ok=True)
        for name in FILES:
            if (destination / name) == (ASSETS / name):
                continue
            tmp = destination / (name + ".part")
            shutil.copyfile(ASSETS / name, tmp)
            tmp.replace(destination / name)
        print("Installed", len(FILES), "assets in", destination)


if __name__ == "__main__":
    main()
