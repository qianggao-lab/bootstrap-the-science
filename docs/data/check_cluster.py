"""Compare the two published LJ38 geometries (Python 3; fetches Cambridge data)."""
from decimal import Decimal
from fractions import Fraction
from hashlib import sha256
from itertools import combinations
from urllib.request import urlopen

SOURCE = "https://www-wales.ch.cam.ac.uk/~wales/CCD/jon/structures/LJ/points/"
SCALE = 10**12


def energy_interval(name):
    with urlopen(SOURCE + name, timeout=20) as response:
        data = response.read()
    rows = [list(map(Fraction, s.split())) for s in data.decode('ascii').splitlines() if s.strip()]
    if len(rows) != 38 or any(len(v) != 3 for v in rows):
        raise ValueError("Expected 38 coordinate triples")
    lower = upper = 0
    for a, b in combinations(rows, 2):
        r2 = sum((x-y)**2 for x, y in zip(a, b))
        u = 1 / r2**3
        pair = 4 * (u**2 - u) * SCALE
        lower += pair.numerator // pair.denominator
        upper += -(-pair.numerator // pair.denominator)
    print(name, "input SHA-256", sha256(data).hexdigest())
    return Decimal(lower)/SCALE, Decimal(upper)/SCALE


if __name__ == '__main__':
    fcc = energy_interval('38')
    ico = energy_interval('38i')
    print("Truncated octahedron energy interval:", *fcc)
    print("Icosahedral candidate energy interval:", *ico)
    print("Certified difference for these coordinates:", ico[0]-fcc[1], "to", ico[1]-fcc[0])
    assert ico[0]-fcc[1] > Decimal('0.676'), "Check the source coordinates and units"
