"""Compare paired material captures in display RGB. Use --max 0 for exact tests."""
from pathlib import Path
import argparse
import json

import numpy as np
from PIL import Image


def compare(a, b):
    x, y = [json.loads((folder / "views.json").read_text()) for folder in (a, b)]
    assert x["set"] == y["set"] and x["hour"] == y["hour"]
    assert x["poses"] == y["poses"] and list(x["poses"]) == list(y["poses"])
    total, absolute, squares, peak = 0, 0, 0, 0
    for name in x["poses"]:
        assert Path(name).name == name
        images = [np.asarray(Image.open(p / (name + ".png")).convert("RGB"), dtype=np.int32)
                  for p in (a, b)]
        assert images[0].shape == images[1].shape
        delta = np.abs(images[1] - images[0])
        total += delta.size
        absolute += int(delta.sum())
        squares += int((delta * delta).sum())
        peak = max(peak, int(delta.max()))
        print(name, "MAE", round(delta.mean(), 6), "Max", delta.max())
    print(len(x["poses"]), "views,", total, "components", "MAE", round(absolute / total, 6),
          "RMS", round((squares / total) ** .5, 6), "Max", peak)
    return peak


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--max", type=int)
    args = parser.parse_args()
    worst = compare(args.reference, args.candidate)
    if args.max is not None and worst > args.max:
        raise ValueError("Image error exceeds tolerance")
