"""Regenerate the jacket, canvas bag, garden clogs and braided sun hat."""

import sys


def main():
    sys.dont_write_bytecode = True
    import clogs
    import coat
    import hat
    import tote
    from model import Model

    m = Model()
    coat.build(m)
    tote.build(m)
    clogs.build(m)
    hat.build(m)
    m.write()


if __name__ == "__main__":
    main()
