"""Enumerate a 12-site periodic kagome energy benchmark using Python 3 alone.

H/J is the sum of S_i dot S_j over the nearest-neighbour bonds, with spin 1/2.
In the bit basis, 4H/J has diagonal +1 (-1) per parallel (opposite) bond,
and off-diagonal +2 when an opposite pair flips. All amplitudes are integers.
The finite-cluster target E/(12J) <= -2/5 is chosen for this demonstration.
Optionally pass --plot FILE.png to export the energy plot with Matplotlib.
"""
from collections import Counter
from fractions import Fraction


def kagome_bonds():
    def site(x, y, sublattice):
        return 3 * (2 * (y % 2) + x % 2) + sublattice

    bonds = set()
    for y in range(2):
        for x in range(2):
            a, b, c = [site(x, y, k) for k in range(3)]
            bonds.update(tuple(sorted(pair)) for pair in (
                (a, b), (a, c), (b, c), (a, site(x-1, y, 1)),
                (a, site(x, y-1, 2)), (b, site(x+1, y-1, 2)),
            ))
    return sorted(bonds)


def coverings(free_sites, bonds):
    if not free_sites:
        yield ()
        return
    first = min(free_sites)
    for a, b in bonds:
        if a == first and b in free_sites:
            for tail in coverings(free_sites - {a, b}, bonds):
                yield ((a, b),) + tail


def singlet_product(pairs):
    # A singlet has amplitudes +1 and -1 on its two opposite-spin configurations.
    state = {0: 1}
    for a, b in pairs:
        extended = {}
        for bits, amplitude in state.items():
            extended[bits | (1 << a)] = amplitude
            extended[bits | (1 << b)] = -amplitude
        state = extended
    return state


def apply_four_h(state, bonds):
    image = Counter()
    for bits, amplitude in state.items():
        for a, b in bonds:
            different = ((bits >> a) ^ (bits >> b)) & 1
            if different:
                image[bits ^ (1 << a) ^ (1 << b)] += 2 * amplitude
            image[bits] += -amplitude if different else amplitude
    return image


def energy_per_site(state, bonds):
    image = apply_four_h(state, bonds)
    norm = sum(value * value for value in state.values())
    return Fraction(sum(value * image[bits] for bits, value in state.items()), 4 * 12 * norm)


def benchmark():
    bonds = kagome_bonds()
    assert len(bonds) == 24 and all(sum(i in pair for pair in bonds) == 4 for i in range(12))
    pairs = list(coverings(set(range(12)), bonds))
    assert len(set(pairs)) == len(pairs) == 32
    target = Fraction(-2, 5)
    states = [singlet_product(covering) for covering in pairs]
    energies = [energy_per_site(state, bonds) for state in states]
    assert set(energies) == {Fraction(-3, 8)}
    # One imaginary-time step with the diagonal expectation subtracted:
    # phi = [1 - (H/J + 9/2)/4] psi, multiplied by 16 to keep integer amplitudes.
    first = states[0]
    image = apply_four_h(first, bonds)
    mixed = {bits: -2 * first.get(bits, 0) - image[bits] for bits in first.keys() | image.keys()}
    control = energy_per_site(mixed, bonds)
    assert control == Fraction(-117, 280) and control < target
    return pairs, energies, control


def plot_energies(path, energies, control, target):
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(7, 3.2))
    fig.subplots_adjust(left=.17, bottom=.16, right=.98, top=.95)
    ax.scatter(range(1, len(energies) + 1), list(map(float, energies)), s=18,
               color="#396e57", label="Individual pairings")
    ax.scatter([36], [float(control)], marker="D", color="#803d25", s=54)
    ax.axhline(float(target), color="#616961", linestyle="--", linewidth=1.3)
    ax.text(1, -.372, "32 individual pairings", fontsize=13)
    ax.text(1, -.398, "Benchmark target", fontsize=12)
    ax.annotate("Mixed state", (36, float(control)), xytext=(-8, 0),
                textcoords="offset points", ha="right", va="center", fontsize=13)
    ax.set(xlim=(0, 38), ylim=(-.425, -.364), xticks=[1, 8, 16, 24, 32],
           yticks=[-.375, -.400, -.418], xlabel="Pairing tested")
    ax.spines[["top", "right"]].set_visible(False)
    ax.tick_params(labelsize=11)
    fig.savefig(path, dpi=150, transparent=True)
    plt.close(fig)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plot", metavar="FILE")
    args = parser.parse_args()
    pairs, energies, control = benchmark()
    target = Fraction(-2, 5)
    print(f"{len(energies)} coverings, {sum(e <= target for e in energies)} pass. "
          f"Best = {min(energies)}, miss = {min(energies) - target} J/site.")
    print(f"Control from covering {pairs[0]}: {control} = {float(control):.6f} J/site; "
          f"target = {float(target):.3f}.")
    if args.plot:
        plot_energies(args.plot, energies, control, target)
