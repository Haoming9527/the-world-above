#!/usr/bin/env python3
"""Physical checks on measured scene-linear white diffuse transport."""
import argparse
from math import atan, pi, sqrt, isclose
from statistics import mean, stdev
from fixtures import BLACK, UP, DOWN, box, horizontal, quad, cornell, bake

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("exe")
parser.add_argument("--cpu", action="store_true")
parser.add_argument("--gpu", action="store_true")
parser.add_argument("--cross-check", action="store_true", help="compare accelerated to CPU on identical rays")
opt = parser.parse_args()


def run(faces, points, depth=3, *args, spp=256):
    opts = ["--spp", spp, "--bounces", depth, *args]
    if opt.cpu:
        opts.append("--cpu")
    if opt.gpu:
        opts.append("--gpu")
    return bake(opt.exe, faces, points, opts)


def average(rows):
    return tuple(map(mean, zip(*rows)))


def check(label, observed, expected, tolerance):
    assert len(observed) == len(expected)
    error = max(abs(a-b) for a, b in zip(observed, expected))
    print(label, "max error", f"{error:.7g}", flush=True)
    assert error <= tolerance, (label, observed, expected, tolerance)


def form(a, b, h):
    # Exact cosine-weighted solid angle divided by pi, normal facing the centre.
    x, z = sqrt(a*a+h*h), sqrt(b*b+h*h)
    return 2 / pi * (a/x*atan(b/x) + b/z*atan(a/z))


def vacuum():
    normals = (UP, DOWN, (1, 0, 0), (0, 0, -1), (0, 3, 4))
    sky = run([], [(0, 0, 0)+n for n in normals], spp=8192)
    for n, result in zip(normals, sky):
        norm = sqrt(sum(k*k for k in n))
        radiance = 0.8 + 0.2*(2/3)*n[1]/norm
        check(f"Empty scene, normal {n}", result, (radiance,)*3 + BLACK*2, 0.0002)

    # At 1 spp the two angular coordinates must still be independent. Check
    # against a horizontal normal, where azimuth visibly affects the integral.
    receivers = [(0, 0, 0, 1, 0, 0)]*16384
    for spp in (1, 7, 64):
        measured = [r[0] for r in run([], receivers, 0, spp=spp)]
        standard_error = stdev(measured)/sqrt(len(receivers))
        check(f"Scrambled gradient at {spp} spp", (mean(measured),), (0.8,), 4*standard_error)


def thin():
    # Light must stay out of this empty 0.4 mm gap even in metre coordinates
    # 54 m above the datum and at seams between reversed triangles.
    faces = box((-2, 54, -2), (2, 54.0004, 2), BLACK)
    points = [(x/16, 54, z/16)+UP for x in range(-6, 6) for z in range(-6, 6)]
    result = run(faces, points, 3, "--sun", 0, -1, 0, spp=512)
    check("Sealed reversed-winding cavity", tuple(max(row) for row in result), (0,)*len(points), 0)


def plate():
    # White, upward-facing rectangle below the measurement point. A primary
    # ray can see direct sky around the plate, but has no direct solar term.
    h, a, b = 1 - 0.00005, 1.25, 0.7
    rho = (0.65, 0.39, 0.1)
    faces = horizontal(-a, a, 0, -b, b, rho)
    points = [(0, 1, 0)+DOWN]*96
    options = ("--sky", 1, 1, 1, "--radius", 0,
               "--sun", 0, 1, 0, "--sun", 4, 3, 0,
               "--sun", 0, -1, 0, "--sun", 0, 1, -1)
    result = run(faces, points, 1, *options, spp=512)
    f = form(a, b, h)
    expected = tuple(1-f+f*x for x in rho)
    sun = tuple(f*x/pi for x in rho)
    expected += sun + BLACK + tuple(0.6*x for x in sun) + BLACK + tuple(x/sqrt(2) for x in sun)
    check("Colored plane, four solar directions", average(result), expected, 0.0015)
    check("Zero bounces removes solar transfer", average(run(faces, points, 0, *options))[3:], (0,)*15, 0)
    roof = horizontal(-a-0.1, a+0.1, 1.01, -b-0.1, b+0.1, BLACK)
    check("Sun blocked above donor", average(run(faces+roof, points, 1, *options))[3:6], BLACK, 0)


def lamps():
    # The area light is an absorbing surface. A sheet at half distance
    # completely covers it as measured from the receiver.
    e = (3.1, 0.45, 1.6)
    for a, b, h in [(0.01, 0.015, 2), (0.5, 0.25, 1), (3, 3, 0.11)]:
        panel = horizontal(-a, a, h, -b, b, BLACK, e)
        points = [(0, 0, 0)+UP]*192
        f = form(a, b, h-0.00005)
        expected = tuple(f*k for k in e)
        measured = average(run(panel, points, 0, spp=256))[6:]
        check(f"Lamp at {h:g} m", measured, expected, 0.004*max(expected))
        screen = horizontal(-a, a, h/2, -b, b, BLACK)
        blocked = average(run(panel+screen, points, 3))[6:]
        check("Black screen blocks area light", blocked, BLACK, 0)
        indirect = average(run(panel, points, 3, "--indirect-lamps"))[6:]
        check("Live lamp mode omits direct term", indirect, BLACK, 0)


def cavity():
    rho, e = (0.35, 0.63, 0.8), (0.65, 0.5, 0.4)
    faces = box((-1, -1, -1), (1, 1, 1), rho, e)
    points = [(0.25, -0.24, 0.06)+UP]*320
    for depth in (0, 1, 4):
        expected = tuple(light*sum(x**i for i in range(depth+1)) for light, x in zip(e, rho))
        result = run(faces, points, depth, spp=256)
        check(f"Uniform luminous enclosure, {depth} bounces", average(result), BLACK*2+expected, 0.005)
    indirect = average(run(faces, points, 1, "--indirect-lamps", spp=256))
    check("Enclosure, reflected emission only", indirect, BLACK*2+tuple(k*x for k,x in zip(e,rho)), 0.005)


def portal():
    z = -3.786
    a, b = 3.85, 1.3185
    cy, pz = 55.3735, 3.20
    points = [(0, cy, pz, 0, 0, -1)]*512
    options = ("--sky", 1, 1, 1)
    extra = ("--portal", -a, cy-b, a, cy+b, z)
    def panel(x0, y0, x1, y1, plane=z):
        return quad((x0,y0,plane),(x1,y0,plane),(x1,y1,plane),(x0,y1,plane),BLACK)
    # Five black faces of a room whose sixth side is the aperture. Every
    # seam has matching endpoints so this also exercises watertight edges.
    wall = panel(-a,cy-b,a,cy+b,pz+1)
    for y in [cy-b,cy+b]:
        wall += horizontal(-a,a,y,z,pz+1,BLACK)
    for x in [-a,a]:
        wall += quad((x,cy-b,z),(x,cy+b,z),(x,cy+b,pz+1),(x,cy-b,pz+1),BLACK)
    # The same sky must be measured with and without the aperture sampler.
    ref = run(wall, points, 0, *options, spp=64)
    importance = run(wall, points, 0, *options, *extra, spp=64)
    exact = form(a,b,pz-z-0.00005)
    check("Window, uniform sky", average(importance), (exact,)*3+BLACK*2, 0.0005)
    ref_noise = stdev(r[0] for r in ref)
    probe_noise = stdev(r[0] for r in importance)
    print("Window standard deviation at 64 spp", f"{ref_noise:.8f} -> {probe_noise:.8f}")
    assert probe_noise < ref_noise
    sheet = panel(-a-1, cy-b-1, a+1, cy+b+1, z-0.1)
    check("Exterior blocker beyond portal", average(run(wall+sheet,points,0,*options,*extra,spp=64)), BLACK*3, 0)
    check("Portal over open sky", average(run([],points,0,*options,*extra,spp=2048)), (1,)*3+BLACK*2, 0.0006)
    enclosure = box((-5,53,-6),(5,57,5),(0.55,0.42,0.68),(0.7,0.3,0.8))
    interior = run(enclosure, points, 3, *options, spp=64)
    sampled = run(enclosure, points, 3, *options, *extra, spp=64)
    check("Portal leaves lamp paths unchanged", average(sampled), average(interior), 0)


def check_cornell():
    # Two equally bright donors. An upward-facing exterior point shields
    # the control from local tint. Removing bounces should remove the change.
    blue = (0.05, 0.179, 0.88)
    red = (0.68, 0.075, 0.05)
    assert isclose(sum(a*b for a, b in zip(red,(0.2126,0.7152,0.0722))),
                   sum(a*b for a, b in zip(blue,(0.2126,0.7152,0.0722))), abs_tol=0.001)
    receiver = [(-0.8, 0, 0.48)+UP]*96
    control = [(0, 2.1, 0)+UP]*8
    faces = cornell(red)
    a = run(faces, receiver+control, 3, "--sun", 1, 0.2, 1)
    b = run(cornell(blue), receiver+control, 3, "--sun", 1, 0.2, 1)
    check("Unchanged control", average(a[-8:]), average(b[-8:]), 0)
    ra = average(a[:-8])
    rb = average(b[:-8])
    print("Cornell, red vs blue lamp transfer", ra[6:], rb[6:])
    assert ra[6] > rb[6] and ra[8] < rb[8]
    direct_a = run(faces, receiver, 0)
    direct_b = run(cornell(blue), receiver, 0)
    check("Transfer disappears without bounces", average(direct_a), average(direct_b), 0)
    check("Repeatability", average(run(faces, receiver, 0)), average(direct_a), 0)
    if opt.cross_check:
        pose = receiver + control
        settings = ["--spp", 256, "--bounces", 3, "--sun", 1, 0.2, 1]
        reference = bake(opt.exe, faces, pose, settings+["--cpu"])
        gpu = bake(opt.exe, faces, pose, settings+["--gpu"])
        check("CPU and GPU", average(reference), average(gpu), 0.0006)


if __name__ == "__main__":
    vacuum()
    thin()
    plate()
    lamps()
    cavity()
    check_cornell()
    portal()
    print("All transport checks passed.")
