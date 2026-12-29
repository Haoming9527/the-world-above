"""Rebuild private alleys, public hardstands and the garden wall survey.

Run after steps.py and gardens.py. --check compares every packed byte.
"""
from argparse import ArgumentParser
from tempfile import TemporaryDirectory
from pathlib import Path

import numpy as np

from layout import ASSET, Conditions, original_steps, write_plots
from gardens_access import routes, paving, utilities
from garden_edges import boundary
from waterfront import promenade


def generate(output):
    options = Conditions()
    extra = routes(options)
    options.set_routes(extra)
    pads = paving(options)
    civic = utilities(options, pads)
    edges = boundary(options, pads, civic)
    extra, pads, civic = promenade(extra, pads, civic)
    output.mkdir(exist_ok=True, parents=True)
    np.concatenate([original_steps(), extra]).tofile(output/'steps.bin')
    write_plots(output/'plots.bin', edges, pads, civic)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ASSET)
    parser.add_argument('--check', action='store_true')
    opt = parser.parse_args()
    if not opt.check:
        generate(opt.output)
        return
    with TemporaryDirectory() as temp:
        folder = Path(temp)
        generate(folder)
        for file in ['steps.bin', 'plots.bin']:
            assert (folder/file).read_bytes() == (opt.output/file).read_bytes(), file


if __name__ == '__main__':
    main()

