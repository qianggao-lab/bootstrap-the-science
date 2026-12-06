const filters = document.querySelector('.filters');
if (filters) {
  const rows = [...document.querySelectorAll('.problem-row')];
  const tabs = [...filters.querySelectorAll('[data-filter]')];
  const fields = filters.querySelector('#field');
  const params = new URLSearchParams(location.search);
  let status = tabs.some(tab => tab.dataset.filter === params.get('status')) ? params.get('status') : 'open';
  if ([...fields.options].some(option => option.value === params.get('field'))) fields.value = params.get('field');

  function filterRows(updateUrl) {
    let visible = 0;
    for (const row of rows) {
      row.hidden = (status !== 'all' && row.dataset.status !== status) ||
        (fields.value !== 'all' && row.dataset.field !== fields.value);
      if (!row.hidden) visible++;
    }
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.filter === status));
    document.querySelector('#empty').hidden = visible !== 0;
    document.querySelector('#filter-feedback').textContent = visible + (visible === 1 ? ' problem shown.' : ' problems shown.');
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set('status', status);
      if (fields.value === 'all') url.searchParams.delete('field');
      else url.searchParams.set('field', fields.value);
      history.replaceState(null, '', url);
    }
  }
  for (const tab of tabs) tab.addEventListener('click', () => {
    status = tab.dataset.filter;
    filterRows(true);
  });
  fields.addEventListener('change', () => filterRows(true));
  document.querySelector('#clear-filter').addEventListener('click', () => {
    status = 'all';
    fields.value = 'all';
    filterRows(true);
  });
  filterRows(false);
  filters.hidden = false;
}

const upload = document.getElementById('direct-upload');
if (upload) {
  const {file, evidence} = upload.elements;
  const send = upload.querySelector('button[type=submit]');
  const status = document.getElementById('upload-status');
  function checkEvidence() {
    const selected = file.files[0];
    file.setCustomValidity(selected?.size > 1048576 ? 'This file exceeds 1 MiB. Remove it and paste a link instead.' :
      selected?.size === 0 ? 'This file is empty. Choose a different file or paste your evidence.' : '');
    evidence.setCustomValidity(!selected && !evidence.value.trim() ? 'Add evidence text, a link, or a file.' : '');
  }
  file.addEventListener('change', checkEvidence);
  evidence.addEventListener('input', checkEvidence);
  upload.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    checkEvidence();
    if (!upload.reportValidity()) return;
    const data = new FormData(upload);
    send.disabled = true;
    status.textContent = 'Sending your result…';
    try {
      const response = await fetch(upload.action, {
        method: 'POST', body: data, headers: {Accept: 'application/json'}, credentials: 'omit'
      });
      const result = await response.json();
      if (!response.ok) {
        status.textContent = result.error || 'Your submission could not be saved. Please try again.';
        return;
      }
      if (result.status !== 'received' || !/^BS-[0-9a-f]{20}$/.test(result.receipt)) throw new Error();
      const receipt = document.getElementById('upload-receipt');
      receipt.textContent = 'Your result was received for review. Keep your receipt, ' + result.receipt + '.';
      upload.closest('.review-gate').hidden = true;
      receipt.hidden = false;
      receipt.focus();
    } catch {
      status.textContent = 'We could not confirm delivery. Your entries are still here. Retry with the same text and file to recover your receipt.';
    } finally {
      send.disabled = false;
    }
  });
}

const stages = [...document.querySelectorAll('[data-stage]')];
const claimForm = document.getElementById('solution-claim');
if (claimForm) {
  const send = claimForm.querySelector('button[type=submit]');
  const status = document.getElementById('claim-status');
  const citation = document.getElementById('claim-citation');
  claimForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    const file = claimForm.elements.file.files[0];
    if (file && (!file.size || file.size > 1048576)) {
      status.textContent = 'Choose a nonempty file up to 1 MiB, or link to your evidence.';
      return;
    }
    if (!file && !claimForm.elements.evidence.value.trim()) {
      status.textContent = 'Add evidence text, a link, or a file before filing.';
      claimForm.elements.evidence.focus();
      return;
    }
    send.disabled = true;
    status.textContent = 'Filing your solution claim…';
    try {
      const response = await fetch(claimForm.action, {method:'POST', body:new FormData(claimForm),
        headers:{Accept:'application/json'}, credentials:'omit'});
      const result = await response.json();
      if (!response.ok) {
        status.textContent = result.error || 'Your claim could not be saved. Please retry.';
        return;
      }
      if (result.status !== 'under_review' || !result.citation?.text) throw new Error();
      citation.value = result.citation.text;
      document.getElementById('filed-bibliography').href = result.citation.url;
      document.getElementById('claim-confirmation').textContent =
        'Under review. Filed ' + new Date(result.filedAt).toUTCString() + '. Keep your receipt, ' + result.receipt + '.';
      const receipt = document.getElementById('claim-receipt');
      claimForm.hidden = true;
      receipt.hidden = false;
      receipt.focus();
    } catch {
      status.textContent = 'Delivery could not be confirmed. Retry with the same entries and file to recover your receipt.';
    } finally {
      send.disabled = false;
    }
  });
  document.getElementById('copy-citation').addEventListener('click', async () => {
    const feedback = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(citation.value);
      feedback.textContent = 'Citation copied.';
    } catch {
      citation.focus();
      citation.select();
      feedback.textContent = 'Citation selected. Use your device’s Copy command.';
    }
  });
}
if (stages.length) {
  // The image contains 60 × 60 cells. Test their centers using integer numerators
  // over 60 so candidates on a boundary receive the same result at every scale.
  const counts = [3600, 0, 0];
  for (let i = 0; i < 60; i++) {
    for (let j = 0; j < 60; j++) {
      const a = 2 * i - 59;
      const b = 2 * j - 59;
      if (a * a + b * b <= 48 ** 2) {
        counts[1]++;
        if (a + b >= 9 && a + b <= 27) counts[2]++;
      }
    }
  }
  const checks = ['No restrictions', 'a² + b² ≤ 0.64', 'Also 0.15 ≤ a + b ≤ 0.45'];
  const image = document.querySelector('#terrain');
  stages.forEach((button, stage) => {
    button.title = checks[stage];
    button.addEventListener('click', () => {
      image.src = 'assets/terrain-' + stage + '.png';
      image.alt = checks[stage] + '. Green patches pass all selected checks. Dim patches are excluded.';
      document.querySelector('#plot-status').textContent = counts[stage].toLocaleString('en-US') + ' candidates remain';
      for (const candidate of stages) candidate.setAttribute('aria-pressed', String(candidate === button));
      document.querySelector('.plot-title .mono').textContent = stage ? checks[stage] : 'a, b ∈ [−1, 1]';
    });
  });
  document.querySelector('.plot-switch').hidden = false;
}
