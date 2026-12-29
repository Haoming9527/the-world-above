#!/usr/bin/env python3
"""Run the same analytic checker used for the published engineering notes."""
from pathlib import Path
from runpy import run_path

if __name__ == '__main__':
    run_path(str(Path(__file__).resolve().parents[1] / 'scripts' / 'engineering' / 'check.py'),
             run_name='__main__')
