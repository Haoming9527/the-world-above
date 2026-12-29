"""Round furniture and tabletop objects, shared by the solver and ray caster."""

import itertools

import numpy as np

from finishes import color

MAX_PIECES = 24
GROUPS = 3
STRIDE = MAX_PIECES * 3 + 2
START = 76
SLOTS = START + GROUPS * STRIDE


class Arrangement:
    def __init__(self):
        self.parts = []

    def rod(self, p, q, r, s, tint, gloss=0.04):
        a = np.asarray(p, dtype=float)
        b = np.asarray(q, dtype=float)
        assert np.linalg.norm(a - b) > 0.001 and min(r, s) > 0
        self.parts.append((a, b, r, s, color(tint), gloss))

    def floor_rod(self, foot, top, r, s, tint):
        # Put the lowest point of an angled end cap exactly on the floor.
        foot = np.array(foot, dtype=float)
        top = np.array(top, dtype=float)
        distance = np.linalg.norm((top - foot)[[0, 2]])
        for _ in range(6):
            foot[1] = r * distance / np.linalg.norm(top - foot)
        self.rod(foot, top, r, s, tint)

    def upright(self, x, z, y0, y1, r0, r1, tint, gloss=0.04):
        self.rod([x, y0, z], [x, y1, z], r0, r1, tint, gloss)

    def oval(self, c, r, tint, gloss=0.04):
        self.parts.append((np.asarray(c), np.asarray(r), -1.0, 0.0, color(tint), gloss))

    def flower(self, c, r, tint, turn):
        self.parts.append((np.asarray(c), np.asarray(r), -2.0, turn, color(tint), 0.019))

    def bounds(self):
        points = []
        for a, b, r, s, _, _ in self.parts:
            if r < 0:
                points.extend([a - b, a + b])
            else:
                axis = (a - b) / np.linalg.norm(a - b)
                reach = np.sqrt(np.maximum(0, 1 - axis**2))
                points.extend([a - r * reach, a + r * reach, b - s * reach, b + s * reach])
        assert len(self.parts) <= MAX_PIECES
        return np.min(points, axis=0), np.max(points, axis=0)

    def record(self, row):
        low, high = self.bounds()
        row[0] = (*low, len(self.parts))
        row[1, :3] = high
        for j, (a, b, r, s, base, gloss) in enumerate(self.parts):
            row[2 + 3 * j] = (*a, r)
            row[3 + 3 * j] = (*b, s)
            row[4 + 3 * j] = (*base, gloss)

    def geometry(self, tri):
        # A lower tessellation suffices for indirect light and soft shadows.
        n = 11
        theta = np.arange(n + 1) * 2 * np.pi / n
        for a, b, r, s, base, _ in self.parts:
            if r < 0:
                u, v = np.meshgrid(theta, np.linspace(-np.pi * 0.5, np.pi * 0.5, 8))
                parts = a + b * np.stack([np.cos(v) * np.cos(u), np.sin(v), np.cos(v) * np.sin(u)], axis=2)
            else:
                axis = (a - b) / np.linalg.norm(a - b)
                right = np.cross(axis, [0, 0, 1] if abs(axis[2]) < 0.8 else [1, 0, 0])
                right /= np.linalg.norm(right)
                side = np.cross(axis, right)
                ring = np.cos(theta[:, None]) * right + np.sin(theta[:, None]) * side
                parts = np.stack([a + r * ring, b + s * ring])
                for i in range(n):
                    tri(a, parts[0, i + 1], parts[0, i], base)
                    tri(b, parts[1, i], parts[1, i + 1], base)
            for top, bottom in itertools.pairwise(parts):
                for i in range(n):
                    tri(top[i], top[i + 1], bottom[i + 1], base)
                    tri(top[i], bottom[i + 1], bottom[i], base)


def chair(x, z, angle, wood="744732", fabric="c89f69", stool=False):
    a = Arrangement()
    c, s = np.cos(angle), np.sin(angle)

    def local(u, y, v):
        return [x + c * u + s * v, y, z - s * u + c * v]

    height = 0.614 if stool else 0.424
    for side in [-1, 1]:
        for end in [-1, 1]:
            a.floor_rod(
                local(0.164 * side, 0, 0.16 * end),
                local(0.117 * side, height, 0.112 * end),
                0.017,
                0.025,
                wood,
            )
        a.rod(local(0.149 * side, 0.194, -0.145), local(0.149 * side, 0.194, 0.145), 0.009, 0.009, wood)
    a.upright(x, z, height - 0.019, height + 0.019, 0.186, 0.203, wood)
    a.upright(x, z, height + 0.019, height + 0.045, 0.203, 0.194, fabric)
    if stool:
        a.rod(local(-0.155, 0.197, 0.149), local(0.155, 0.197, 0.149), 0.013, 0.013, "675346")
    else:
        for side in [-1, 1]:
            a.rod(
                local(0.114 * side, height - 0.018, -0.129),
                local(0.178 * side, 0.869, -0.224),
                0.024,
                0.015,
                wood,
            )
        a.rod(local(-0.189, 0.842, -0.219), local(0.189, 0.842, -0.219), 0.043, 0.043, wood)
        a.rod(local(-0.156, 0.696, -0.189), local(0.156, 0.696, -0.189), 0.016, 0.016, wood)
    return a


def pears(a, x, y, z):
    a.upright(x, z, y, y + 0.009, 0.082, 0.085, "755943")
    a.upright(x, z, y + 0.009, y + 0.081, 0.108, 0.163, "b88f6a")
    a.upright(x, z, y + 0.079, y + 0.085, 0.158, 0.162, "683f2c")
    for i, (u, v, tint) in enumerate(
        [
            (-0.056, -0.045, "b48935"),
            (0.055, -0.053, "a24e24"),
            (0.077, 0.034, "b6a653"),
            (-0.057, 0.048, "c2a457"),
            (0.017, -0.016, "ba7838"),
        ]
    ):
        h = y + 0.101 + (i == 4) * 0.065
        a.oval([x + u, h, z + v], [0.048, 0.052, 0.048], tint, 0.088)


def tea(a, x, y, z, tint="485245"):
    a.oval([x, y + 0.081, z], [0.119, 0.081, 0.112], tint, 0.196)
    a.upright(x, z, y + 0.15, y + 0.162, 0.071, 0.053, "433527")
    a.upright(x, z, y + 0.159, y + 0.176, 0.013, 0.021, "393125")
    a.rod([x - 0.089, y + 0.065, z], [x - 0.133, y + 0.107, z], 0.035, 0.023, tint)
    a.rod([x - 0.13, y + 0.104, z], [x - 0.154, y + 0.148, z], 0.024, 0.013, tint)
    a.rod([x - 0.151, y + 0.146, z], [x - 0.18, y + 0.166, z], 0.013, 0.016, tint)
    theta = np.linspace(-0.086, np.pi + 0.086, 11)
    handle = np.c_[x + 0.104 * np.cos(theta), y + 0.123 + 0.139 * np.sin(theta), z + 0 * theta]
    for j, (p, q) in enumerate(itertools.pairwise(handle)):
        t = (q - p) * 0.072
        a.rod(p - t, q + t, 0.009, 0.009, "a07954" if 2 <= j <= 7 else "503525")
    for dx, dz in [(0.196, 0.142), (-0.127, 0.188)]:
        a.upright(x + dx, z + dz, y, y + 0.074, 0.031, 0.044, "c6b898", 0.127)
        a.upright(x + dx, z + dz, y + 0.073, y + 0.075, 0.037, 0.037, "553122")


def cotton(a, x, y, z, tint="b28c62"):
    a.upright(x, z, y, y + 0.147, 0.08, 0.116, tint, 0.132)
    a.upright(x, z, y + 0.147, y + 0.26, 0.116, 0.048, tint, 0.131)
    a.upright(x, z, y + 0.26, y + 0.29, 0.048, 0.048, tint, 0.132)
    for i in range(5):
        angle = 2.388 * i + 0.43
        v = 0.157 + 0.091 * np.sin(angle * 1.4)
        end = np.array(
            [x + v * np.sin(angle), y + 0.57 + 0.122 * np.cos(angle * 1.75), z + v * np.cos(angle)]
        )
        a.rod([x, y + 0.238, z], end, 0.005, 0.0036, "69552e")
        a.oval(end, [0.034, 0.048, 0.036], ["d8cfb5", "ceb477", "bb673d"][i % 3])


def desk(a, x, y, z):
    a.upright(x, z, y, y + 0.113, 0.048, 0.052, "576355")
    a.upright(x, z, y + 0.109, y + 0.114, 0.042, 0.043, "312a1e")
    for i in range(6):
        angle = 2.388 * i + 0.74
        end = np.array(
            [x + 0.052 * np.sin(angle), y + 0.224 + 0.043 * np.cos(angle * 1.75), z + 0.046 * np.cos(angle)]
        )
        a.rod([x, y + 0.07, z], end, 0.005, 0.005, ["b99476", "8a5344", "415264"][i % 3])
    a.upright(x + 0.202, z - 0.125, y, y + 0.111, 0.048, 0.049, "d9ccb2")
    a.upright(x + 0.202, z - 0.125, y + 0.109, y + 0.113, 0.042, 0.042, "433429")


def vase(a, x, y, z, height, profile, tint):
    # Lathed stoneware. Narrow dark openings and rolled rims are separate
    # pieces, so their silhouettes survive a rising viewpoint.
    outline = {
        "jar": [
            (0, 0.211),
            (0.049, 0.222),
            (0.128, 0.249),
            (0.243, 0.302),
            (0.419, 0.369),
            (0.563, 0.377),
            (0.689, 0.355),
            (0.789, 0.293),
            (0.856, 0.193),
            (0.902, 0.142),
            (0.964, 0.137),
        ],
        "bottle": [
            (0, 0.127),
            (0.043, 0.14),
            (0.168, 0.155),
            (0.295, 0.183),
            (0.393, 0.191),
            (0.486, 0.182),
            (0.552, 0.142),
            (0.601, 0.087),
            (0.647, 0.067),
            (0.769, 0.063),
            (0.96, 0.062),
        ],
        "bowl": [
            (0, 0.329),
            (0.101, 0.329),
            (0.153, 0.487),
            (0.274, 0.713),
            (0.451, 0.897),
            (0.636, 0.989),
            (0.788, 1.018),
            (0.966, 1.041),
        ],
    }[profile]
    for i, ((h0, r0), (h1, r1)) in enumerate(itertools.pairwise(outline)):
        gloss = 1.126 if 0 < i < len(outline) - 2 else 0.126
        a.upright(x, z, y + h0 * height, y + h1 * height, r0 * height, r1 * height, tint, gloss)
    h, r = outline[-1]
    a.upright(x, z, y + h * height, y + height, r * height, (r + 0.018) * height, tint, 0.173)
    a.upright(x, z, y + height, y + height + 0.0013, (r - 0.011) * height, (r - 0.011) * height, "423525")


def flowers(a, x, y, z, idx, scale, tint):
    rnd = np.random.default_rng(4627 + idx)
    a.upright(x, z, y, y + 0.229 * scale, 0.099 * scale, 0.112 * scale, tint, 0.131)
    a.upright(x, z, y + 0.229 * scale, y + 0.264 * scale, 0.112 * scale, 0.078 * scale, tint, 0.144)
    for i in range(6):
        angle = i * 2.399 + idx * 0.897
        radius = rnd.uniform(0.103, 0.271)
        height = rnd.uniform(0.536, 0.805)
        head = (
            np.array([x, y, z]) + np.array([radius * np.cos(angle), height, radius * np.sin(angle)]) * scale
        )
        a.rod([x, y + 0.139 * scale, z], head, 0.006 * scale, 0.0048 * scale, "50613d")
        palette = [
            ["d8cba5", "cda351", "aa542a"],
            ["bad470", "d6c799", "cecca8"],
            ["c77341", "aa523e", "d6b05e"],
        ][idx]
        r = rnd.uniform(0.041, 0.073) * scale
        a.flower(head, [r, 1.13 * r, r], palette[i % 3], angle)
        if i < 5:
            start = np.array([x, y + 0.139 * scale, z]) * 0.49 + head * 0.51
            tip = (
                start
                + np.array([0.061 * np.cos(angle + 0.86), 0.068, 0.047 * np.sin(angle + 0.86)]) * scale
            )
            a.rod(start, tip, 0.004, 0.003, "415136")
            a.oval(
                tip, [0.026 * scale, 0.069 * scale, 0.024 * scale], ["637444", "525735", "697652"][i % 3]
            )


def collection(room):
    groups = []

    def group():
        groups.append(Arrangement())
        return groups[-1]

    match room.name:
        case "Basin tea counter":
            tea(group(), 1.236, 1.094, 1.612, "513c2f")
            a = group()
            for i in range(6):
                x = 0.517 + 0.296 * i
                top = 1.716 + 0.042 * np.sin(i * 2.416)
                a.upright(x, 3.861, 1.504, top, 0.109, 0.108, "72523c", 0.174)
                a.upright(x, 3.861, top, top + 0.048, 0.113, 0.113, "cda971", 0.211)
            a = group()
            vase(a, 2.668, 1.985, 3.871, 0.338, "jar", "887766")
            vase(a, 2.193, 1.985, 3.874, 0.116, "bowl", "caaf84")
        case "Seed exchange":
            flowers(group(), 2.022, 1.149, 1.773, 0, 0.986, "e6d6af")
            flowers(group(), 2.847, 1.149, 1.782, 2, 1.216, "655441")
            flowers(group(), 1.744, 1.071, 3.462, 1, 1.292, "aa7653")
        case "Bindery":
            ladder = group()
            for x in (0.954, 1.382):
                ladder.floor_rod([x, 0, 2.793], [x, 3.116, 3.622], 0.023, 0.023, "a67a4a")
            for y in np.arange(0.24, 3.111, 0.313):
                z = 2.793 + (3.622 - 2.793) * (y - 0.006) / 3.11
                ladder.rod([0.951, y, z], [1.385, y, z], 0.021, 0.021, "af8153")
            desk(group(), 2.016, 1.032, 1.319)
            a = group()
            a.upright(2.363, 3.811, 1.037, 1.346, 0.119, 0.125, "50443a")
            for i in range(4):
                u = np.cos(i * 1.57)
                v = np.sin(i * 1.57)
                a.rod(
                    [2.363 + 0.064 * u, 1.321, 3.811 + 0.064 * v],
                    [2.363 + 0.144 * u, 1.893 - 0.041 * i, 3.811 + 0.124 * v],
                    0.041,
                    0.042,
                    ["ccbe91", "a77557"][i % 2],
                )
        case "Clay archive":
            a = group()
            vase(a, 0.763, 1.114, 1.317, 0.572, "jar", "964f2b")
            vase(a, 0.544, 1.114, 1.521, 0.078, "bowl", "503e29")
            a = group()
            vase(a, 1.535, 1.344, 1.497, 0.714, "bottle", "48595a")
            vase(a, 2.463, 1.036, 2.237, 0.281, "bowl", "b68549")
            a = group()
            vase(a, 3.367, 1.816, 2.408, 0.348, "jar", "778582")
            vase(a, 3.378, 2.465, 2.694, 0.137, "bowl", "533822")
        case "Reader":
            tea(group(), 2.048, 0.346, 1.863)
            cotton(group(), 4.006, 0.71, 1.983, "5a695a")
        case "Evening shift":
            groups.append(chair(1.514, 1.953, 0.089, "715440", "af8566", True))
            groups.append(chair(2.539, 1.891, -0.19, "715440", "af8566", True))
            kitchen = group()
            pears(kitchen, 2.573, 0.958, 2.738)
            chrome = "8b8b83"
            kitchen.upright(2.731, 5.404, 0.906, 1.223, 0.018, 0.016, chrome, 0.284)
            kitchen.rod([2.731, 1.212, 5.404], [2.731, 1.27, 5.337], 0.016, 0.016, chrome, 0.284)
            kitchen.rod([2.731, 1.267, 5.341], [2.731, 1.267, 5.169], 0.016, 0.016, chrome, 0.284)
            kitchen.upright(2.731, 5.169, 1.204, 1.272, 0.017, 0.016, chrome, 0.284)
            kitchen.upright(2.884, 5.391, 0.906, 0.993, 0.033, 0.026, chrome, 0.284)
        case "Sleeping alcove":
            a = group()
            a.oval([3.173, 0.601, 4.18], [0.085, 0.061, 0.082], "ae7b52")
            a.upright(3.173, 4.18, 0.646, 0.718, 0.032, 0.03, "ae7b52")
            a.upright(3.368, 3.921, 0.54, 0.636, 0.039, 0.047, "d8c193")
        case "The long table":
            groups.append(chair(1.958, 1.724, -0.075, "64442e", "996347"))
            groups.append(chair(2.929, 1.594, -0.42, "64442e", "996347"))
            cotton(group(), 2.465, 0.75, 2.632, "c5b288")
        case "Propagation":
            a = group()
            for j in range(3):
                x = 1.956 + 0.446 * j
                a.upright(x, 3.43, 1.051, 1.18, 0.056, 0.088, "ab6442")
                a.oval([x, 1.207 + 0.029 * j, 3.43], [0.083, 0.117 + 0.029 * j, 0.073], "616737")
        case "Screens":
            tea(group(), 2.061, 0.299, 2.021, "874626")
            a = group()
            a.oval([1.301, 0.077, 1.824], [0.252, 0.077, 0.221], "b79455")
            a.oval([2.74, 0.069, 1.411], [0.234, 0.069, 0.208], "a37344")
        case "Drawing studio":
            groups.append(chair(2.391, 1.981, -0.343, "786148", "75593f"))
            desk(group(), 1.284, 0.767, 2.94)
            a = group()
            for i, (x, z, dx, dz, h) in enumerate(
                [
                    (1.621, 5.497, 0.05, 0.035, 1.071),
                    (1.42, 5.511, -0.053, 0.096, 1.24),
                    (1.541, 5.354, 0.147, 0.237, 1.311),
                ]
            ):
                a.floor_rod([x, 0, z], [x + dx, h, z + dz], 0.059, 0.059, ["c7b790", "a77e53", "d2c4aa"][i])
        case "Vestibule":
            a = group()
            for x, z in [(0.238, 1.349), (0.437, 1.252)]:
                a.oval([x, 0.054, z], [0.069, 0.054, 0.138], "785138")
                a.oval([x, 0.093, z + 0.07], [0.047, 0.023, 0.053], "392921")
        case "Cove":
            tea(group(), 2.158, 0.424, 2.159, "544833")
            pole = group()
            x, y, z, _, h, *_ = room.light
            pole.upright(x, z, 0, 0.027, 0.148, 0.131, "574132", 0.144)
            pole.upright(x, z, 0.027, y - h, 0.017, 0.012, "8b6045", 0.206)
            a = group()
            for x, z, tint, accent in [
                (1.762, 4.063, "beb293", "8e7540"),
                (2.919, 4.064, "d7a06c", "87524a"),
            ]:
                a.rod([x - 0.218, 0.603, z], [x + 0.218, 0.603, z], 0.117, 0.117, tint)
                for side in [-1, 1]:
                    a.rod([x + 0.192 * side, 0.603, z], [x + 0.203 * side, 0.603, z], 0.119, 0.119, accent)
                    a.oval([x + 0.218 * side, 0.603, z], [0.027, 0.116, 0.116], tint)
        case "Play room":
            a = group()
            a.oval([1.308, 0.153, 1.779], [0.153, 0.153, 0.153], "bb6f36")
            a.oval([2.568, 0.121, 1.661], [0.121, 0.121, 0.121], "5e7881")
            a.upright(2.205, 1.389, 0, 0.093, 0.094, 0.094, "c4ab74")
            a.upright(2.205, 1.389, 0.093, 0.239, 0.058, 0.058, "9a543e")
            a.upright(2.205, 1.389, 0.239, 0.314, 0.046, 0.046, "777f5a")
            a.oval([2.205, 0.352, 1.389], [0.038, 0.038, 0.038], "a88852")
        case "Correspondence":
            groups.append(chair(2.251, 2.846, 0.598, "7f563e", "43574e"))
            desk(group(), 2.419, 0.753, 3.601)
    assert len(groups) <= GROUPS
    for g in groups:
        lo, hi = g.bounds()
        assert np.all(lo >= -0.004) and np.all(hi <= np.array(room.extent) + 0.004), (room.name, lo, hi)
    return groups
