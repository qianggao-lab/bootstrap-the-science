"""Export the scored 48-spin route map used on the public physics page."""
from pathlib import Path
import runpy

import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
scoring = runpy.run_path(str(ROOT / 'docs/data/score_routes.py'))
route = scoring['kagome48']()
points = route.steps[1].points(route.domain)
misses = scoring['kagome_shortfalls']()
old_miss = min(misses[:-1])
recovered = 100 * (old_miss - misses[-1]) / old_miss
paper = '#fafbf7'
ink = '#172a24'
muted = '#42594f'
rust = '#8c3c23'
green = '#235f49'

fig = plt.figure(figsize=(12, 7.7), facecolor=paper)
ax = fig.add_axes([0, 0, 1, 1])
ax.set(xlim=(0, 1), ylim=(0, 1))
ax.axis('off')


def label(x, y, text, size, color=ink, weight='normal', serif=False):
    ax.text(x, y, text, fontsize=size, color=color, weight=weight, ha='left', va='top',
            fontfamily='DejaVu Serif' if serif else 'DejaVu Sans', linespacing=1.35)


def line(xs, ys, color='#9aaba1', width=1.1, **style):
    ax.plot(xs, ys, color=color, linewidth=width, solid_capstyle='round', **style)


label(.055, .949, 'BOOTSTRAP THE SCIENCE     /     QUANTUM MAGNETISM', 10, green, 'bold')
label(.055, .898, 'Which numerical route is closed?', 31, serif=True)
label(.055, .821, '48-spin kagome magnet  ·  energy per spin in exchange units J', 14, muted)
line([.055, .945], [.763, .763])
label(.055, .722, 'PROPOSED ROUTE', 10, muted, 'bold')
label(.055, .680, 'Use two Lanczos steps, then apply\nfixed-node Monte Carlo.', 15)
label(.53, .722, 'REQUIRED ACCURACY', 10, muted, 'bold')
label(.53, .680, 'Within 0.001 J per spin of the exact\nenergy on this same cluster.', 15)
line([.485, .485], [.744, .600], '#c5d0c6')
# The observed test branches into the failed claim and the scope it leaves open.
line([.50, .50], [.590, .566])
line([.255, .745], [.566, .566])
for x in (.255, .745):
    ax.annotate('', (x, .527), (x, .566), arrowprops={'arrowstyle':'-|>', 'color':muted, 'lw':1.2})
label(.055, .498, '×   CLOSED FOR THESE SETTINGS', 12, rust, 'bold')
label(.055, .447, 'Error  0.001762 J per spin', 18, rust, serif=True)
label(.055, .391, 'The miss beyond tolerance is 0.000762 J.\nReported statistical error is 0.000002 J.', 12)
label(.53, .498, '→   OUTSIDE THIS TEST', 12, green, 'bold')
label(.53, .447, 'Other wavefunctions and budgets', 17, green, serif=True)
label(.53, .391, 'A different starting state or more steps can be\ntested. The infinite-lattice spin gap is open.', 12)
line([.055, .945], [.301, .301])
label(.055, .270, f'{points:.2f}/100', 26, rust, 'bold')
label(.055, .193, 'Exclusion points', 13, ink, 'bold')
label(.055, .156, '1 additional recipe out of 6 in the fixed comparison.', 11, muted)
label(.53, .270, f'{recovered:.2f}/100', 26, green, 'bold')
label(.53, .193, 'Previous shortfall recovered', 13, ink, 'bold')
label(.53, .156, 'Miss reduced from 0.000992 to 0.000762 J per spin.', 11, muted)
label(.055, .071, 'Retrospective tolerance and comparison order.  Sources: Iqbal et al., Table I (2013)  ·  Läuchli et al., 48-site benchmark (2019).', 9, muted)
fig.savefig(ROOT / 'docs/assets/kagome-route-map.png', dpi=160, facecolor=paper)
plt.close(fig)
