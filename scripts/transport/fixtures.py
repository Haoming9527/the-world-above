"""Small metric scenes and raw I/O shared by the validation and benchmark scripts."""
from pathlib import Path
from struct import Struct
from subprocess import run
from tempfile import TemporaryDirectory

BLACK = (0.0,) * 3
NEUTRAL = (0.65,) * 3
UP = (0, 1, 0)
DOWN = (0, -1, 0)
WHITE = (1.0,) * 3


def quad(a, b, c, d, paint=NEUTRAL, emission=BLACK):
    # Test both triangle windings, including a shared edge with reversed faces.
    return [(a+b+c+paint+emission), (a+d+c+paint+emission)]


def horizontal(x0, x1, y, z0, z1, *material):
    return quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), *material)


def box(minimum, maximum, paint=NEUTRAL, emission=BLACK):
    x0, y0, z0 = minimum
    x1, y1, z1 = maximum
    faces = []
    for y in [y0, y1]:
        faces += horizontal(x0, x1, y, z0, z1, paint, emission)
    for x in [x0, x1]:
        faces += quad((x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1), paint, emission)
    for z in [z0, z1]:
        faces += quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), paint, emission)
    return faces


def cornell(left=(0.68, 0.075, 0.05)):
    faces = horizontal(-1, 1, 0, -1, 1)
    faces += horizontal(-1, 1, 2, -1, 1)
    faces += quad((-1, 0, -1), (1, 0, -1), (1, 2, -1), (-1, 2, -1))
    faces += quad((-1, 0, -1), (-1, 0, 1), (-1, 2, 1), (-1, 2, -1), left)
    faces += quad((1, 0, -1), (1, 0, 1), (1, 2, 1), (1, 2, -1), (0.06, 0.56, 0.085))
    faces += horizontal(-0.24, 0.24, 1.997, -0.35, 0.24, BLACK, (6, 5, 4))
    faces += box((0.1, 0, -0.66), (0.63, 1.15, 0.03))
    faces += box((-0.65, 0, -0.16), (-0.22, 0.54, 0.36))
    return faces


def records(path, rows, width):
    pack = Struct(f"<{width}f").pack
    with path.open("wb") as f:
        for row in rows:
            f.write(pack(*row))


def bake(exe, faces, points, args=(), verbose=False):
    width = 18 if "--folds" in args else 6 + 3 * max(1, args.count("--sun"))
    with TemporaryDirectory() as folder:
        td = Path(folder)
        tri, samples, out = td/"triangles", td/"samples", td/"irradiance"
        records(tri, faces, 15)
        records(samples, points, 6)
        result = run([exe, tri, samples, out, *map(str, args)], capture_output=True, text=True)
        if result.returncode:
            raise RuntimeError(result.stderr.strip())
        if verbose:
            print(result.stderr.strip())
        raw = out.read_bytes()
        assert len(raw) == len(points)*width*4
        return list(Struct(f"<{width}f").iter_unpack(raw))
