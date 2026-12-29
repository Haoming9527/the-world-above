#!/usr/bin/env python3
"""Independent SI geometry and mechanics for The World Above, Python 3.10+.

With no arguments this tests the design assumptions, not the renderer. Supply
--samples PATH to compare runtime world points to the analytic cylinder.
"""
from __future__ import annotations
import argparse
from dataclasses import asdict, dataclass
import json
import math as m
from pathlib import Path

G = 9.80665
AIR_R = 287.05  # J kg^-1 K^-1
S = m.sin
C = m.cos


def require(condition, message):
    if not condition:
        raise ValueError(message)


def near(actual, expected, tolerance, context):
    require(m.isfinite(actual) and abs(actual - expected) <= tolerance,
            f"{context} {actual} expected {expected} ± {tolerance}")


def dot(a, b):
    return sum(x * y for x, y in zip(a, b, strict=True))


def unit(v):
    n = m.hypot(*v)
    return tuple(x / n for x in v)


def angle_deg(a, b):
    a, b = unit(a), unit(b)
    return m.degrees(m.acos(max(-1, min(1, dot(a, b)))))


@dataclass(frozen=True)
class Habitat:
    radius: float = 2560.
    length: float = 20480.
    water: float = -2.5
    apartment: float = 54.

    @property
    def w(self):
        return m.sqrt(G / self.radius)

    def height(self, p):
        return self.radius - m.hypot(p[0], p[1] - self.radius)

    def point(self, s, h, z):
        a = s / self.radius
        r = self.radius - h
        return r * S(a), self.radius - r * C(a), z

    def up(self, s):
        a = s / self.radius
        return -S(a), C(a), 0.

    def potential_m(self, h):
        # Radial integral of g(h) divided by standard gravity.
        return h * (1 - h / (2 * self.radius))

    def atm_kpa(self, h, temp_k=295.15, p_rim=101.325):
        return p_rim * m.exp(-G * self.potential_m(h) / (AIR_R * temp_k))

    def apparent_weight_g(self, h=0., tangential_speed=0.):
        r = self.radius - h
        return (self.w * r + tangential_speed) ** 2 / (r * G)

    def free_drop(self, h):
        # Inertial straight line as floor rotates past. No atmospheric drag.
        # theta is angle traversed by the floor while a radial point drops.
        r = self.radius - h
        theta = m.sqrt((self.radius / r)**2 - 1)
        t = theta / self.w
        drift = self.radius * (m.atan(theta) - theta)
        return t, drift

    def cloud_base(self, spread_kelvin):
        # Estimate the lifting condensation level for a co-rotating air parcel.
        # FAA lapse convergence ≈ 4.4°F per 1000 ft in *geopotential* metres.
        H = spread_kelvin / ((4.4 * 5 / 9) / 304.8)
        q = 1 - 2 * H / self.radius
        return self.radius * (1 - m.sqrt(q)) if q >= 0 else None


def extinction(mor_m):
    return -m.log(0.05) / mor_m


def sun_stats(origin, source, span=6.0):
    x, y, z = vector = tuple(b-a for a, b in zip(origin, source, strict=True))
    distance = m.hypot(*vector)
    return {
        "source_xyz": source, "direction_to_source": unit(vector),
        "range_m": distance, "right_deg": m.degrees(m.atan2(x, -z)),
        "elevation_deg": m.degrees(m.atan2(y, m.hypot(x, z))),
        "solar_image_diameter_m": 2 * distance * m.tan(m.radians(0.53) / 2),
        "ray_offset_xyz_m_at_depth": (span*x/z, span*y/z, span),
    }


def design_checks(hab, sun, span, eye, visibility):
    R = hab.radius
    w = hab.w
    require(R > 0 and hab.length > 0 and visibility > 0, "Invalid extent")
    require(hab.water < 0 < hab.apartment < R - eye, "Habitat heights reversed")
    require(sun[2] < 0 and abs(sun[2]) <= hab.length/2 + .001,
            "Dawn source expected within the forward cylinder half")
    require(hab.height(sun) > 0, "Sun outside the endcap")
    near(hab.apparent_weight_g(), 1, 1e-12, "Rim weight")
    # Match derivative and implied pressure gradient independently.
    for h in [hab.water, 0, hab.apartment, 0.45*R, 0.999*R]:
        p = hab.atm_kpa(h)
        dp_dh = (hab.atm_kpa(h+.1) - hab.atm_kpa(h-.1)) / .2
        near(dp_dh, -p * w*w*(R-h) / (AIR_R * 295.15), 1e-10, "Hydrostatic gradient")
    for i in range(-32, 33):
        s, z = i * R * m.pi / 32, i * hab.length / 64
        for h in [0., hab.water, hab.apartment]:
            p, u = hab.point(s, h, z), hab.up(s)
            near(hab.height(p), h, 1e-10, "Height")
            near(m.hypot(*u), 1, 1e-12, "Up length")
            near(m.dist(p, (0, R, z)), R-h, 1e-10, "Axis distance")
            ahead = hab.point(s + .1, h, z)
            behind = hab.point(s - .1, h, z)
            d = tuple(5*(a-b) for a, b in zip(ahead, behind))
            near(dot(d, u), 0, 1e-10, "Tangent/up")
            near(m.hypot(*d), (R-h)/R, 1e-8, "Walk chart speed")
    near(m.dist(hab.point(m.pi*R, 0, 0), hab.point(-m.pi*R, 0, 0)), 0, 1e-10, "Wrap seam")
    near(m.exp(-extinction(visibility) * visibility), .05, 1e-14, "Visibility")
    # Validate the inertial drop by rotating a material floor point to intercept it.
    for h in [1.6, hab.apartment]:
        t, drift = hab.free_drop(h)
        target = hab.point(t*w*R + drift, 0, 0)
        inertial = (t*w*(R-h), h, 0.)
        near(m.dist(target, inertial), 0, 1e-9, "Inertial release")
    origin = (0., hab.apartment + eye, 0.)
    stats = sun_stats(origin, sun, span)
    near(angle_deg(stats["direction_to_source"], stats["ray_offset_xyz_m_at_depth"]),
         180, 2e-6, "Window ray")
    require(stats["elevation_deg"] > 0, "Source below chosen horizon")
    return {
        "geometry": asdict(hab),
        "rpm": w*60/m.tau, "period_s": m.tau/w, "rim_speed_m_s": w*R,
        "circumference_m": m.tau*R, "area_km2": m.tau*R*hab.length/1e6,
        "apartment_weight_g": hab.apparent_weight_g(hab.apartment),
        "axis_air_kpa": hab.atm_kpa(R), "apartment_air_kpa": hab.atm_kpa(hab.apartment),
        "rim_weight_g_by_tangential_speed_m_s":
            {v: hab.apparent_weight_g(0, v) for v in [-20, -10, -1.5, 0, 1.5, 10, 20]},
        "coriolis_side_m_s2_at_lift_3m_s": 2*w*3,
        "ballistic_drop_s_drift_m": {h: hab.free_drop(h) for h in [1.6, hab.apartment]},
        "rise_m_by_pavement_arc_m": {s: hab.point(s, 0, 0)[1]
                                       for s in [5, 10, 30, 50, 100, 250, 500, 1000, 2000, 4000]},
        "cloud_base_m_by_dewpoint_spread_K": {d: hab.cloud_base(d) for d in [3, 5, 7, 9, 12]},
        "eye_xyz": origin, "dawn_example": stats,
        "extinction_per_m": extinction(visibility),
        "transmittance_by_range_m":
            {d: m.exp(-extinction(visibility) * d)
             for d in [50, 500, 1000, 2500, 2*R, hab.length/2]},
    }


def compare_runtime(hab, path, tolerance):
    # Optional samples of an independently implemented renderer.
    data = json.loads(path.read_text())
    points = data.get("points", [])
    require(len(points) > 0, "Supply at least one runtime point")
    errors = []
    for i, record in enumerate(points):
        s, h, z = record["shz"]
        x, y, zz = xyz = record["xyz"]
        err = m.dist(xyz, hab.point(s, h, z))
        near(err, 0, tolerance, f"Point {i} XYZ metres")
        errors.append(err)
        if "up" in record:
            near(m.hypot(*record["up"]), 1, .0001, f"Point {i} up length")
            near(angle_deg(record["up"], hab.up(s)), 0, .01, f"Point {i} up degrees")
        if record.get("water"):
            near(hab.height(xyz), hab.water, tolerance, f"Point {i} calm water datum")
    if "omega" in data:
        near(data["omega"], hab.w, 1e-7, "Spin rad/s")
    if "sun" in data:
        s = data["sun"]
        # The axial noon source lies in the receiver's Z plane. Its direction
        # is well defined even though its ray never crosses the window.
        expected = tuple(b - a for a, b in zip(s["receiver"], s["source"], strict=True))
        near(angle_deg(s["toSource"], expected), 0, .01, "Light / visible source degrees")
    return {"checked_points": len(points), "max_position_error_m": max(errors)}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--samples", type=Path)
    p.add_argument("--radius", type=float, default=2560.)
    p.add_argument("--length", type=float, default=20480.)
    p.add_argument("--water", type=float, default=-2.5)
    p.add_argument("--apartment", type=float, default=54.)
    p.add_argument("--sun", nargs=3, type=float, metavar=("X", "Y", "Z"))
    p.add_argument("--eye", type=float, default=1.60)
    p.add_argument("--depth", type=float, default=6.)
    p.add_argument("--mor", type=float, default=17000.)
    p.add_argument("--tolerance", type=float, default=.003)
    a = p.parse_args()
    hab = Habitat(a.radius, a.length, a.water, a.apartment)
    sun = a.sun or (1700*a.radius/2560, 1940*a.radius/2560, -a.length/2)
    summary = design_checks(hab, sun, a.depth, a.eye, a.mor)
    summary["runtime_comparison"] = compare_runtime(hab, a.samples, a.tolerance) if a.samples else None
    print(json.dumps(summary, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
