"""Exercise the measurement checks with altered in-memory records."""

import unittest
from unittest.mock import patch

import check
from world import ASSETS, World, read


class AlteredNetwork(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.world = World()

    def reject(self, name, change):
        data = read(ASSETS / (name + ".json"))
        change(data)
        with patch.object(check, "read", return_value=data), self.assertRaises(AssertionError):
            if name == "bridges":
                check.spans(self.world)
            else:
                check.rail(self.world, name)

    def test_vertical_step_next_to_train(self):
        def change(d):
            d["points"][d["stations"][2]["index"] + 1][2] += 0.08

        self.reject("express", change)

    def test_bent_platform(self):
        def change(d):
            d["points"][d["stations"][2]["index"] + 1][0] += 0.17

        self.reject("express", change)

    def test_missing_home_reservation(self):
        self.reject("express", lambda d: d["exclude"].pop())

    def test_unclosed_seam(self):
        def change(d):
            d["points"][-1][0] += 0.25

        self.reject("rim", change)

    def test_exposed_tunnel_crown(self):
        def change(d):
            bore = d["tunnels"][0]
            bore["inside"][0] = bore["start"] + 2

        self.reject("rim", change)

    def test_reduced_boat_clearance(self):
        def change(d):
            next(b for b in d if b["id"] == "east")["depth"] += 1.1

        self.reject("bridges", change)


if __name__ == "__main__":
    unittest.main()
