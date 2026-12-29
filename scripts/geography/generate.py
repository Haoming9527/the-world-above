"""Regenerate the geographical assets in an isolated workspace.

The checked-in runtime assets already work offline. Running this tool is only
necessary to revise the survey, terrain geometry, surface or urban plan.
"""

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
PROJECT = SCRIPTS.parents[1]
STAGES = [
    "retrieve",
    "vectors",
    "project",
    "channel",
    "wrap",
    "terrain",
    "transport",
    "land",
    "objects",
    "validate",
]


def run(stage, opts):
    script = SCRIPTS / (stage + ".py")
    command = [sys.executable, str(script)]
    env = os.environ.copy()
    env["OWA_GEO"] = str(opts.work)
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env["PYTHONHASHSEED"] = "0"
    if stage == "land":
        command += ["--quality", str(opts.quality)]
    print("Running", stage, flush=True)
    if stage == "validate":
        result = subprocess.run(command, env=env, stdout=subprocess.PIPE, text=True, check=True)
        print(result.stdout, flush=True)
        (opts.work / "checks.json").write_text(result.stdout)
    else:
        subprocess.run(command, env=env, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--work",
        type=Path,
        default=Path(os.environ.get("OWA_GEO", PROJECT / ".cache" / "geography")),
        help="Directory for cached surveys, intermediate grids and output.",
    )
    parser.add_argument("--from-stage", choices=STAGES, default="retrieve")
    parser.add_argument("--quality", type=int, default=83, choices=range(1, 101), metavar="1-100")
    parser.add_argument("--install", type=Path, help="Copy validated runtime assets to this directory.")
    opts = parser.parse_args()
    opts.work = opts.work.resolve()
    opts.work.mkdir(parents=True, exist_ok=True)
    for stage in STAGES[STAGES.index(opts.from_stage) :]:
        run(stage, opts)
    destination = opts.install.resolve() if opts.install else None
    if destination:
        destination.mkdir(exist_ok=True, parents=True)
        # Restrict installation to the fixed set used by the game.
        names = [
            "ground.png",
            "quay.png",
            "cover.webp",
            "horizon.webp",
            "river.json",
            "homes.bin",
            "land.webp",
            "land-00.webp",
            "land-01.webp",
            "land-10.webp",
            "land-11.webp",
        ]
        for name in names:
            target = destination / name
            temp = target.with_suffix(target.suffix + ".part")
            shutil.copyfile(opts.work / "output" / name, temp)
            temp.replace(target)
        from elevation import pack

        pack(destination)
        print("Installed", len(names) + 2, "verified files in", destination)


if __name__ == "__main__":
    main()
