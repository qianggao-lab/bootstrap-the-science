const massCheck = document.getElementById('mass-check');
const kagomeCheck = document.getElementById('kagome-check');
const budgetCheck = document.getElementById('budget-check');
const haloCheck = document.getElementById('halo-check');
const boxCheck = document.getElementById('box-check');

function showResult(panel, metric, verdict) {
  panel.querySelector('[data-metric]').textContent = metric;
  panel.querySelector('[data-verdict]').textContent = verdict;
}

function updateKagome() {
  const step = document.getElementById('pairing-step').value;
  const target = Number(document.getElementById('pairing-target').value);
  const energies = kagomeCheck.dataset.energies.split(' ').map(Number);
  const energy = step === 'mix' ? Number(kagomeCheck.dataset.control) : Math.min(...energies.slice(0, step === 'one' ? 1 : energies.length));
  const difference = Math.abs(energy - target).toFixed(6) + ' J per spin';
  let verdict;
  if (step === 'mix') {
    verdict = energy <= target ? 'The mixed state beats the target by ' : 'The mixed state still misses the target by ';
    verdict += difference + '. This checks a different family of wavefunctions.';
  } else if (energy <= target) {
    verdict = (step === 'one' ? 'The first pairing meets' : 'All 32 pairings meet') +
      ' this target exactly. This check excludes zero pairings.';
  } else if (step === 'one') {
    verdict = 'The first pairing misses by ' + difference + '. One of 32 candidates is excluded (3.125%). The other 31 are untested at this step.';
  } else {
    const newlyExcluded = energies.slice(1).filter(e => e > target).length;
    verdict = 'All 32 pairings miss by ' + difference + '. Compared with the first failed pairing, this excludes ' +
      newlyExcluded + ' of the 31 remaining candidates.';
  }
  const newTests = step === 'one' ? energies.slice(0, 1) : energies.slice(1);
  const newlyClosed = newTests.filter(value => value > target).length;
  kagomeCheck.querySelector('[data-score]').textContent = step === 'mix'
    ? 'Outside the 32-pairing comparison. This control has no pairing exclusion score.'
    : 'Exclusion score for this step: ' + (100 * newlyClosed / energies.length) + '/100 across the 32 original pairings.';
  showResult(kagomeCheck, energy.toFixed(6).replace('-', '−') + ' J', verdict);
}

function updateMass() {
  const stage = document.getElementById('mass-stage').value;
  // Integer hundredths of an eV keep interval subtraction exact.
  const original = 80;
  const previous = stage === 'repeat' ? 45 : original;
  const current = stage === 'baseline' ? original : 45;
  const added = previous - current;
  const messages = {
    baseline: 'Starting interval. A prediction of 0.60 eV is still compatible with the 2022 upper limit.',
    update: (100 * added / previous).toFixed(2) + '% of the earlier interval. The 0.60 eV prediction is now excluded at 90% confidence.',
    repeat: 'The 0.60 eV prediction was already excluded. Recording the identical limit again adds no new mass range.'
  };
  showResult(massCheck, (added / 100).toFixed(2) + ' eV', messages[stage]);
  massCheck.querySelector('[data-score]').textContent = 'Exclusion score for this step: ' +
    (100 * added / original) + '/100 on the original linear mass interval.';
  massCheck.querySelector('.demo-scale i').style.width = (100 * current / original) + '%';
  massCheck.querySelector('[data-caption]').textContent =
    'Remaining mass interval · 0 to ' + (current / 100).toFixed(2) + ' eV on the original 0–0.80 eV scale';
}

function updateHalo() {
  const percent = Number(document.getElementById('halo-fraction').value);
  const expected = 39 * percent / 100;
  const probability = Math.exp(-expected);
  const probabilityPercent = 100 * probability;
  const display = probabilityPercent < 0.001 ? probabilityPercent.toExponential(2) : probabilityPercent.toPrecision(3);
  const verdict = probability < 0.05
    ? 'Seeing zero excludes a ' + percent + '% halo fraction at 95% confidence under this model.'
    : 'A ' + percent + '% halo fraction is compatible with zero detections at 95% confidence under this model.';
  document.getElementById('halo-value').textContent = percent + '%';
  showResult(haloCheck, display + '%', expected.toFixed(2) + ' events expected. ' + verdict);
  const oldUpper = -100 * Math.log(0.05) / 7;
  const newUpper = -100 * Math.log(0.05) / 39;
  const miss = Math.max(0, percent - newUpper);
  let decision = 'remains viable under this check and has zero shortfall.';
  if (percent > oldUpper) {
    decision = 'was already excluded by the earlier limit. The new shortfall is ' + miss.toFixed(2) +
      ' percentage points. This adds no second closure.';
  } else if (miss > 0) {
    decision = 'was viable under the earlier limit. It is now ' + miss.toFixed(2) +
      ' percentage points short at 95% confidence.';
  }
  document.getElementById('halo-shortfall').textContent = 'A route needing at least ' + percent + '% ' + decision;
}

function updateBudget() {
  const planned = [20, 40, 50, 60, 70, 90]; // Predicted masses in hundredths of an eV.
  const skipped = planned.filter(mass => mass < 80 && mass >= 45).length;
  const perRun = Number(document.getElementById('hours-per-run').value);
  const review = Number(document.getElementById('review-hours').value);
  const saved = skipped * perRun - review;
  showResult(budgetCheck, saved + (saved === 1 ? ' hour' : ' hours'),
    skipped + ' skipped runs × ' + perRun + ' hours − ' + review + (review === 1 ? ' hour' : ' hours') +
    ' of review. ' + (saved < 0 ? 'For this plan, verification takes more time than the runs saved.' :
      'This estimate assumes those runs were planned and can now be dropped.'));
}

function updateBox() {
  const stage = document.getElementById('box-side').value;
  const limit = stage === 'limit';
  const side = limit ? Infinity : Number(stage);
  const energy = 2 * Math.PI / side;
  const floors = [0.05, 0.10, 0.15, 0.20];
  const previousSide = limit ? 64 : side / 2;
  const previous = floors.filter(floor => floor <= 2 * Math.PI / previousSide);
  const excluded = previous.filter(floor => floor > energy);
  const verdict = energy < 0.20
    ? 'Below the claimed 0.20 floor at L = ' + side + '. This box is a counterexample to the proposed bound for the free wave.'
    : 'Above the claimed 0.20 floor at L = ' + side + '. This box passes. A volume-independent floor would have to survive every larger box.';
  showResult(boxCheck, limit ? '0 in the limit' : energy.toFixed(5), limit
    ? 'Every positive floor eventually fails because 2π/L tends to zero as the side length grows.'
    : verdict);
  document.getElementById('floor-gain').textContent = side === 8
    ? 'Starting set of 4 proposed floors. All 4 survive at L = 8.'
    : 'Compared with L = ' + previousSide + ', this check newly excludes ' + excluded.length + ' of ' +
      previous.length + ' surviving ' + (previous.length === 1 ? 'floor' : 'floors') +
      ' (' + Number((100 * excluded.length / previous.length).toFixed(1)) + '%).';
  boxCheck.querySelector('[data-score]').textContent = 'Exclusion score for this step: ' +
    (100 * excluded.length / floors.length) + '/100 across the four original floors.';
  boxCheck.querySelector('.demo-scale i').style.width = (100 * energy / 0.80) + '%';
}

for (const [panel, update] of [[kagomeCheck, updateKagome], [massCheck, updateMass], [budgetCheck, updateBudget], [haloCheck, updateHalo], [boxCheck, updateBox]]) {
  const controls = panel.querySelector('.demo-controls');
  controls.addEventListener('input', update);
  update();
  controls.hidden = false;
}
