"""Plot how removing each rejected MACHO candidate changes the optical depth."""
from pathlib import Path
import runpy

import matplotlib.pyplot as plt


ROOT = Path(__file__).resolve().parents[1]
weights = runpy.run_path(str(ROOT / 'docs/data/score_routes.py'))['MACHO_EVENT_WEIGHTS']
paper, ink, muted = '#fafbf7', '#172a24', '#42594f'
fig, ax = plt.subplots(figsize=(8.2, 4.5), facecolor=paper)
fig.subplots_adjust(left=.21, right=.94, top=.68, bottom=.24)
fig.text(.04, .91, 'Which candidate changed the measurement more?',
         fontsize=19, color=ink, family='DejaVu Serif')
fig.text(.04, .82, 'Decrease in estimated microlensing probability, in parts per billion',
         fontsize=12, color=muted)

ax.set_facecolor(paper)
for selection, offset, color, label in (
        ('A', .17, '#235f49', 'Strict selection (A)'),
        ('B', -.17, '#adbaaa', 'Broader selection (B)')):
    positions = [1 + offset, offset]
    values = [weights[selection][event] for event in (7, 23)]
    bars = ax.barh(positions, values, height=.26, color=color, label=label, zorder=2)
    ax.bar_label(bars, fmt='%.1f', padding=6, fontsize=12, color=ink)

ax.set(yticks=[1, 0], yticklabels=['LMC-7', 'LMC-23'], xlim=(0, 12), xticks=range(0, 13, 2))
ax.tick_params(axis='both', colors=ink, labelsize=12, length=0, pad=6)
ax.grid(axis='x', color='#d7dfd5', lw=.8)
for spine in ax.spines.values():
    spine.set_visible(False)
ax.legend(loc='upper left', bbox_to_anchor=(0, -.20), ncol=2, frameon=False,
          fontsize=11, borderaxespad=0, labelcolor=ink, handlelength=1.2)
fig.text(.04, .046, 'Event weights from Alcock et al. (2000), Table 7 of the arXiv version.',
         fontsize=9, color=muted)
fig.savefig(ROOT / 'docs/assets/macho-closures.png', dpi=160, facecolor=paper)
plt.close(fig)
