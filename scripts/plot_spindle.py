"""Draw the two unit rhombi in the Moser spindle."""
from math import hypot, sqrt
from pathlib import Path

import matplotlib.pyplot as plt


points = {'O': (0, 0), 'A': (-.5, sqrt(11)/2), 'B': (.5, sqrt(11)/2)}
fig, ax = plt.subplots(figsize=(6.2, 3.6))
fig.patch.set_facecolor('#fafbf7')
for tip, sides, colour in [('A', ('P', 'Q'), '#456556'), ('B', ('R', 'S'), '#88978e')]:
    x, y = points[tip]
    radius = hypot(x, y)
    for name, sign in zip(sides, (1, -1)):
        points[name] = ((x-sign*y/radius)/2, (y+sign*x/radius)/2)
        for end in ('O', tip):
            ax.plot(*zip(points[name], points[end]), lw=2, color=colour)
    ax.plot(*zip(points[sides[0]], points[sides[1]]), lw=2, color=colour)
ax.plot(*zip(points['A'], points['B']), lw=3.5, color='#9b4829')
for name, (x, y) in points.items():
    tip = name in 'OAB'
    ax.scatter(x, y, s=100 if tip else 55, zorder=3, linewidth=1.8,
               edgecolor='#235f49' if tip else '#456556',
               facecolor='#235f49' if tip else '#fafbf7')
    if tip:
        dy = -19 if name == 'O' else 8
        ax.annotate(name, (x, y), xytext=(0, dy), textcoords='offset points',
                    ha='center', color='#172a24', fontsize=15, weight='bold')
ax.set(aspect='equal', xlim=(-1.02, 1.02), ylim=(-.23, 1.93))
ax.axis('off')
fig.subplots_adjust(left=.02, right=.98, top=.98, bottom=.03)
dest = Path(__file__).resolve().parents[1] / 'docs/assets/moser-spindle.png'
fig.savefig(dest, dpi=160, facecolor=fig.get_facecolor(), bbox_inches='tight', pad_inches=.08)
plt.close(fig)
