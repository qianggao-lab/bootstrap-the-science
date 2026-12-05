"""Repeat the Bootstrap the Science demos with Python 3 and no dependencies.

KATRIN upper limits at 90% CL: doi:10.1038/s41567-021-01463-1 (2022)
and doi:10.1126/science.adq9592 (2025). These are published fit results.
EROS LMC expected counts: Tisserand et al., arXiv:astro-ph/0607207,
equations 16–18 and figure 15. The small-cloud candidate is a different sample.
Free-wave check: periodic momenta and E = |p| in units with hbar = c = 1.
"""
from fractions import Fraction
from math import exp, isclose, log, pi


def katrin():
    earlier, later = Fraction(80, 100), Fraction(45, 100)
    print("KATRIN · effective electron-neutrino mass · 90% confidence")
    for step, before, after in [
        ("2022 baseline", earlier, earlier),
        ("2025 update", earlier, later),
        ("Replay of 2025", later, later),
    ]:
        gain = before - after
        print(f"  {step}: upper limit {float(after):.2f} eV, added width "
              f"{float(gain):.2f} eV ({float(100 * gain / before):.2f}% of previous width)")
    assert (earlier - later) / earlier == Fraction(7, 16)
    assert Fraction(30, 100) < later < Fraction(60, 100) < earlier
    planned = [Fraction(m, 100) for m in (20, 40, 50, 60, 70, 90)]
    prior_runs = [m for m in planned if m < earlier]
    skipped = [m for m in prior_runs if m >= later]
    print(f"  Illustration: {len(skipped)}/{len(prior_runs)} runs skipped. At 2 hours per "
          f"run and 1 hour to review, net time saved = {len(skipped)*2 - 1} hours.")
    assert len(prior_runs) == 5 and len(skipped) == 3


def eros():
    full_halo_count = 32 + 7  # EROS-2 and EROS-1 toward the Large Magellanic Cloud
    upper_fraction = -log(0.05) / full_halo_count
    prior_fraction = -log(0.05) / 7  # EROS-1 alone, using the final LMC selection
    print(f"EROS · 0.4 solar masses · 95% upper halo fraction {100 * upper_fraction:.2f}%")
    print(f"  EROS-1-only reconstruction: {100 * prior_fraction:.2f}%. "
          f"Additional exclusion = {100 * (prior_fraction - upper_fraction):.2f} percentage "
          f"points ({100 * (1 - upper_fraction / prior_fraction):.2f}% of earlier interval).")
    for percent in (0, 5, 7, 8, 20, 100):
        mean = full_halo_count * percent / 100
        p_zero = exp(-mean)
        verdict = "excluded" if p_zero < 0.05 else "compatible"
        print(f"  {percent:>3}% halo: expected {mean:.2f}, P(zero) = {100 * p_zero:.3g}%, {verdict}")
    assert isclose(exp(-full_halo_count * upper_fraction), 0.05)
    assert 0.0768 < upper_fraction < 0.0769


def periodic_box():
    floor = 0.20
    print("Free massless wave · proposed energy floor 0.20")
    remaining = [0.05, 0.10, 0.15, 0.20]
    for side in (8, 16, 32, 64, float("inf")):
        energy = 2 * pi / side
        verdict = "counterexample" if energy < floor else "passes at this size"
        newly_excluded = [candidate for candidate in remaining if candidate > energy]
        print(f"  L = {side:>3}, energy = {energy:.5f}, {verdict}; "
              f"{len(newly_excluded)}/{len(remaining)} remaining floors newly excluded")
        remaining = [candidate for candidate in remaining if candidate <= energy]
    assert not remaining
    assert 16 < 2 * pi / floor < 32
    assert isclose((2 * pi / 64) / (2 * pi / 32), 0.5)


if __name__ == "__main__":
    katrin()
    eros()
    periodic_box()
