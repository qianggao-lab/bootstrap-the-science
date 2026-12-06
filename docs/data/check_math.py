"""Reproduce the archive's Collatz, plane-colouring, and Ramsey examples offline.

The Ramsey input is Definition 1.2 of Ge et al., arXiv:2212.12630v3.
Uses only the Python standard library.
"""
from itertools import combinations, product


def collatz_witness(k, multiple=1):
    """Use T(n) = n/2 if even and (3n+1)/2 if odd."""
    if k < 1 or multiple < 1:
        raise ValueError("Choose positive integers for the cap and multiple.")
    start = multiple * 2**k - 1
    n = start
    for j in range(1, k + 1):
        assert n % 2 == 1
        n = (3*n + 1) // 2
        assert n == multiple * 3**j * 2**(k-j) - 1 and n > start
    return start, n


# Each diamond consists of two equilateral triangles sharing an edge.
# O is the shared tip; A and B are the other tips, joined at unit distance.
SPINDLE_EDGES = (
    ('O', 'P'), ('O', 'Q'), ('P', 'Q'), ('P', 'A'), ('Q', 'A'),
    ('O', 'R'), ('O', 'S'), ('R', 'S'), ('R', 'B'), ('S', 'B'), ('A', 'B'),
)


def spindle_colourings(colours):
    vertices = 'OABPQRS'
    edges = [(vertices.index(u), vertices.index(v)) for u, v in SPINDLE_EDGES]
    return sum(all(a[u] != a[v] for u, v in edges)
               for a in product(range(colours), repeat=len(vertices)))


def ramsey_edges():
    vertices = list(range(43))
    red_lengths = {1, 2, 7, 10, 12, 13, 14, 16, 18, 20, 21}
    recoloured = {(i, i+1) for i in (4, 5, 6, 7, 13, 14, 15, 16, 23, 24, 30, 33, 39, 40, 41)}
    recoloured.add((11, 32))
    all_edges = set(combinations(vertices, 2))
    red = {(i, j) for i, j in all_edges if min(j-i, 43-(j-i)) in red_lengths} - recoloured
    return vertices, red, all_edges - red


def cliques(vertices, edges, size):
    """List each clique once, in increasing vertex order."""
    if size == 1:
        for v in vertices:
            yield (v,)
        return
    for i, v in enumerate(vertices):
        neighbours = [w for w in vertices[i+1:] if (v, w) in edges]
        if len(neighbours) >= size-1:
            for tail in cliques(neighbours, edges, size-1):
                yield (v,) + tail


def count_extensions(vertices, red, blue):
    """Count legal ways to add a vertex to a given monochromatic-five-free core."""
    forbidden = []
    for edges in (red, blue):
        ending_at = {v: [] for v in vertices}
        for a, b, c, d in cliques(vertices, edges, 4):
            ending_at[d].append((1 << a) | (1 << b) | (1 << c))
        forbidden.append(ending_at)

    def search(i, red_neighbours, blue_neighbours):
        if i == len(vertices):
            return 1
        v = vertices[i]
        # Connecting to all four vertices of a same-colour clique completes a five.
        # Once this happens, no choice of the remaining edges repairs that branch.
        ways = 0
        if not any(red_neighbours & mask == mask for mask in forbidden[0][v]):
            ways += search(i+1, red_neighbours | (1 << v), blue_neighbours)
        if not any(blue_neighbours & mask == mask for mask in forbidden[1][v]):
            ways += search(i+1, red_neighbours, blue_neighbours | (1 << v))
        return ways

    return search(0, 0, 0)


def check_ramsey():
    vertices, red, blue = ramsey_edges()
    core = vertices[1:]
    assert not any(cliques(core, red, 5)) and not any(cliques(core, blue, 5))
    r = set(cliques(vertices, red, 5))
    b = set(cliques(vertices, blue, 5))
    assert (len(r), len(b)) == (4, 9)
    assert (0, 1, 2, 22, 23) in r
    print(f"Ge et al., Example 6.1: {len(r)} red and {len(b)} blue monochromatic fives.")
    # Example 6.2 also changes an edge INSIDE the core.
    changed = {(21, 22)}
    r2 = set(cliques(vertices, red - changed, 5))
    b2 = set(cliques(vertices, blue | changed, 5))
    assert (len(r2), len(b2)) == (1, 11) and b <= b2
    print(f"Example 6.2 as written: {len(r2)} red, {len(b2)} blue. New blue fives: {sorted(b2-b)}.")
    # Positive controls. A single red four forbids exactly one of 16 extensions.
    four = [1, 2, 3, 4]
    assert count_extensions(four, set(combinations(four, 2)), set()) == 15
    assert count_extensions(core[:-1], red, blue) > 0  # Original vertex 42 can be restored.
    valid = count_extensions(core, red, blue)
    assert valid == 0
    print(f"Fixed Exoo core: {valid} valid extensions among {2**len(core):,}. "
          f"Beyond Example 6.1: {2**len(core)-1:,} additional assignments excluded.")


if __name__ == '__main__':
    for k in range(1, 100):
        for m in (1, 2, 3):
            collatz_witness(k, m)
    start, end = collatz_witness(10)
    print(f"Collatz: {start} rises for 10 compressed steps to {end}. "
          "The archive record gives the induction for every deadline.")
    three, four = spindle_colourings(3), spindle_colourings(4)
    assert three == 0 and four > 0
    print(f"Moser spindle: {three} valid assignments with three colours, {four} with four.")
    check_ramsey()
