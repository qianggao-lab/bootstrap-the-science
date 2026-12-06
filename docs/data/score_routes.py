"""Recalculate the historical physics route scores. Run with Python 3 (standard library).
Each ledger uses a fixed domain and nested sets of survivors; before and after are
counts or linear interval widths. In a general archive, subtract the union of all
prior exclusions before measuring a newly closed region.
"""
from math import exp, log, log2, pi
from typing import NamedTuple


class Step(NamedTuple):
    label: str
    before: float
    after: float

    def points(self, domain):
        assert 0 <= self.after <= self.before <= domain and domain > 0
        return 100 * (self.before - self.after) / domain


class Route(NamedTuple):
    slug: str
    title: str
    domain: float
    unit: str
    scope: str
    prior: str
    check: str
    closed: str
    survives: str
    survivor_label: str
    steps: list
    sources: list
    note: str


def kagome_shortfalls():
    # Iqbal et al., Table I, 48-site row, six DIRECT estimates (not extrapolations).
    energies = [-0.4293510, -0.4352562, -0.436712, -0.432130, -0.435834, -0.436942]
    se = [0.0000004, 0.0000003, 0.000001, 0.000002, 0.000003, 0.000002]
    exact = -0.438703897156  # Läuchli et al., same torus
    tolerance = 0.001
    misses = [abs(e - exact) - tolerance for e in energies]
    # A three-reported-standard-error sensitivity check, not a systematic error bound.
    assert all(miss > 3 * error for miss, error in zip(misses, se))
    return misses


def kagome48():
    misses = kagome_shortfalls()
    previous = min(misses[:-1])
    gain = 100 * (previous - misses[-1]) / previous
    return Route('kagome-48', 'Kagome magnet · 48 spins', len(misses), 'recipes',
        'Six published direct energy estimates on the same 48-site torus. Each uses the same Dirac starting state, with zero, one, or two Lanczos steps, with or without fixed-node projection.',
        'In this retrospective ordering, five published recipes are already scored as missing the target. The best of those uses two Lanczos steps and gives −0.436712 J per spin.',
        'Require an energy within 0.001 J per spin of the exact cluster value, −0.438703897156. The refined recipe gives −0.436942 ± 0.000002 J per spin (reported statistical error).',
        'Two Lanczos steps plus the published fixed-node refinement, with these settings, misses by 0.000762 J per spin beyond tolerance.',
        'Other starting states, larger computational budgets, and the infinite-lattice spin gap remain open to investigation.',
        'Outside this test',
        [Step('Five previously checked recipes, together', 6, 1), Step('Add the fixed-node refinement to the two-step state', 1, 0), Step('Replay the published refinement', 0, 0)],
        [('Published inputs · Table I', 'https://arxiv.org/pdf/1209.1858#page=2'), ('Exact cluster energy', 'https://arxiv.org/pdf/1611.06990#page=3')],
        f'Target-shortfall score: {gain:.2f}/100. The previous miss beyond tolerance was {previous:.6f} J per spin. The new miss is {misses[-1]:.6f}. The residual exceeds three quoted statistical errors. The tolerance and ordering were chosen retrospectively. This comparison tests the reported settings only.')


def eros_bounds():
    """One-sided 95% upper fractions for zero LMC events at 0.4 solar masses."""
    return -log(.05)/7, -log(.05)/39


def halo_evidence_bits(low_share, high_share):
    """Increment in log2 likelihood for low versus high share at 0.4 solar masses.

    Return the EROS-2 zero-count update and the upper bound for removing
    one MACHO candidate, holding exposure and event-rate models fixed.
    """
    if not 0 < low_share < high_share <= 1:
        raise ValueError('Use two ordered positive halo fractions at most one.')
    added_full_halo_yield = 32  # Tisserand et al., passage preceding Eq. 16.
    eros_bits = added_full_halo_yield * (high_share - low_share) / log(2)
    # Eq. 5 of Alcock et al.: (b + high*s)/(b + low*s) <= high/low for b,s >= 0.
    single_candidate_max_bits = log2(high_share / low_share)
    return eros_bits, single_candidate_max_bits


def route_shortfall(required, old_upper, new_upper):
    """A route needs at least 'required'. Return its shortfalls in the input unit."""
    return max(0, required - old_upper), max(0, required - new_upper)


# Alcock et al., arXiv:astro-ph/0001272, Table 7. Each number is an
# event's additive contribution to the optical-depth estimate, in units of 1e-9.
MACHO_EVENT_WEIGHTS = {
    'A': {7: 10.7, 23: 9.1},
    'B': {7: 8.7, 23: 7.4},
}


def macho_correction(selection, removed, already_removed=()):
    """Decrease in the original estimate from newly removed candidates."""
    weights = MACHO_EVENT_WEIGHTS[selection]
    return sum(weights[event] for event in set(removed).difference(already_removed))


def route_scores():
    first_mass, later_mass = 0.80, 0.45
    old_fraction, new_fraction = eros_bounds()
    floors = [.05, .10, .15, .20]
    box_steps = []
    before = len(floors)
    for side in [32, 64, float('inf')]:
        after = sum(floor <= 2*pi/side for floor in floors)
        label = 'Take the infinite-volume limit' if side == float('inf') else f'Increase the box side to {side}'
        box_steps.append(Step(label, before, after))
        before = after
    return [
        kagome48(),
        Route('kagome-12', 'Kagome magnet · 12 spins', 32, 'pairings',
            'The 32 nearest-neighbor singlet-product pairings on the periodic 12-spin cluster. Each pairing counts once.',
            'Before the first test all 32 pairings were candidates. After one miss, 31 remained to be checked.',
            'Require energy at or below −0.400 J per spin. Each product contains six singlets and has exact energy −0.375 J per spin.',
            'Every single-pairing product misses the target by 0.025 J per spin. Changing partners cannot improve this energy.',
            'The tested mixed wavefunction reaches −0.417857 J per spin and passes on this cluster.',
            'Passes this check',
            [Step('Test the first pairing', 32, 31), Step('Check the other 31 pairings', 31, 0), Step('Repeat the enumeration', 0, 0)],
            [('Reproduce all 32 energies', 'data/check_kagome.py'), ('Change the energy target', 'physics-demos.html#quantum-magnet')],
            'The step scores sum to 100 across this finite pairing family. The mixed state lies outside that family. It serves as a positive control.'),
        Route('neutrinos', 'Neutrino mass · KATRIN', first_mass, 'eV',
            'Effective electron-neutrino masses from zero up to the 2022 upper limit of 0.80 eV. Measure width on a linear mass scale.',
            'A model predicting 0.60 eV was compatible with the 2022 direct limit.',
            'Compare the prediction against KATRIN’s 2025 upper limit of 0.45 eV at 90% confidence, using the same observable and units.',
            'Predictions in the interval from 0.45 up to, but excluding, 0.80 eV are newly excluded at 90% confidence.',
            'A prediction of 0.30 eV remains compatible with this measurement.',
            'Survives this check',
            [Step('Apply the 2025 limit to the 2022 interval', first_mass, later_mass), Step('Reapply the same limit', later_mass, later_mass)],
            [('2022 measurement', 'https://doi.org/10.1038/s41567-021-01463-1'), ('2025 measurement', 'https://doi.org/10.1126/science.adq9592')],
            'The newly excluded width is 0.35 eV. The 90% confidence level describes the experimental limit. The score measures how much of the specified interval it removes.'),
        Route('dark-matter', 'Compact dark matter · EROS', old_fraction, 'halo fraction',
            'Linear halo mass fraction at a lens mass of 0.4 solar masses in the EROS standard halo model. Start with the 95% interval reconstructed from EROS-1 exposure using the final event selection.',
            'Seven expected detections for a full halo and zero observed give an upper fraction of about 42.80% in the baseline reconstruction.',
            'EROS-1 and EROS-2 together expect 39 detections for a full halo toward the Large Magellanic Cloud. With zero observed, the Poisson probability exp(−39f) must be at least 0.05 to survive.',
            'The upper fraction drops to about 7.68%. A 20% fraction now predicts too many events and is excluded at 95% confidence.',
            'A 5% fraction survives. Other lens masses and halo models require their own check.',
            'Survives this check',
            [Step('Add the EROS-2 exposure', old_fraction, new_fraction), Step('Reapply the same exposure', new_fraction, new_fraction)],
            [('EROS analysis · equations 16–18', 'https://arxiv.org/html/astro-ph/0607207#S8.E16'), ('Value of closing the 20% route', 'scoring.html#open-route'), ('Explore the event count', 'physics-demos.html#dark-matter')],
            'The absolute gain is about 35.11 percentage points of halo fraction. Dividing the unrounded gain by the baseline width gives the score.'),
        Route('mass-gap', 'Yang–Mills · finite-box inference', len(floors), 'floors',
            'Four proposed positive energy floors for a free massless periodic wave in natural units: 0.05, 0.10, 0.15, and 0.20. All survive at box side 16.',
            'A finite box can give a positive lowest nonzero mode even for a free massless wave.',
            'A volume-independent floor must stay below or equal to the lowest nonzero energy at every box size. For this wave the energy is 2π/L.',
            'At side 32 the 0.20 floor fails. At 64 the 0.10 and 0.15 floors also fail. The analytic limit rules out 0.05 and every positive floor inferred solely from this free-box spacing.',
            'A dynamical gap in interacting Yang–Mills theory remains open. The free-wave check earns 0/100 on the archive’s continuum-construction milestone rubric.',
            'Outside this test',
            box_steps, [('Official open problem', 'https://www.claymath.org/millennium/yang-mills-the-maths-gap/'), ('Volume check and milestone', 'physics-demos.html#mass-gap')],
            'The denominator stays four even when only one floor survives. The last point of the argument covers all positive floors analytically. Only the four listed floors enter the numerical score.')
    ]


def number(value):
    return f'{value:.6f}'.rstrip('0').rstrip('.') or '0'


def points(value):
    return f'{value:.3f}'.rstrip('0').rstrip('.')


def agent_coverage(sides):
    """Score a replay of the four-floor benchmark. Each step uses one proposal."""
    floors = (0.05, 0.10, 0.15, 0.20)
    closed = set()
    coverage = []
    for side in sides:
        if side is not None:  # An inconclusive proposal still uses its slot.
            closed.update(floor for floor in floors if floor > 2*pi/side)
        coverage.append(100 * len(closed) / len(floors))
    return coverage, sum(coverage) / len(coverage)


if __name__ == '__main__':
    for low_share in (.05, .02):
        eros_bits, candidate_max = halo_evidence_bits(low_share, .20)
        print(f'{low_share:.0%} versus 20% halo share: EROS-2 adds {eros_bits:.2f} bits '
              f'({2**eros_bits:.1f}×); removing LMC-7 adds 0 to {candidate_max:.2f} bits '
              f'(1× to {2**candidate_max:g}×) toward the smaller share.')
    for selection in MACHO_EVENT_WEIGHTS:
        event_23 = macho_correction(selection, [23])
        event_7 = macho_correction(selection, [7], already_removed=[23])
        both = macho_correction(selection, [23, 7])
        repeat = macho_correction(selection, [7], already_removed=[23, 7])
        print(f'MACHO selection {selection}, decrease in optical depth (×10⁻⁹): '
              f'remove #23 = {event_23:.1f}, then #7 = {event_7:.1f}, '
              f'combined = {both:.1f}, repeat #7 = {repeat:.1f}. '
              f'#7 has a {100 * (event_7 / event_23 - 1):.1f}% larger effect.')
    old_upper, new_upper = eros_bounds()
    for required in (0.05, 0.20, 0.50):
        before, after = route_shortfall(required, old_upper, new_upper)
        print(f'EROS route requiring at least {required:.0%}: shortfall '
              f'{100*before:.2f} → {100*after:.2f} percentage points; '
              f'new closure = {before == 0 and after > 0}.')
    print(f'At f = 0.20: P(zero) = {exp(-7*.20):.3%} before, {exp(-39*.20):.4%} after.')
    for route in route_scores():
        print(route.title)
        for step in route.steps:
            print(f'  {step.label}: {number(step.before - step.after)} / '
                  f'{number(route.domain)} {route.unit} = {points(step.points(route.domain))}/100')
        print(' ', route.note)
    for order in ((32, 32, 64), (32, 64, 32)):
        coverage, average = agent_coverage(order)
        print(f'AI replay {order}: cumulative {coverage}; mean verified coverage {average:.2f}/100')
