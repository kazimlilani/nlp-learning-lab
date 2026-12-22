/* Module 1 — One-Hot Encoding: vectors, easy step-by-step calculations, full formulas and CSV export */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let currentData = null;
  let traceMode = 'easy';       // 'easy' | 'full'
  let activeFormula = null;     // 'mapping' | 'dimension' | 'similarity' | 'matrix' | null

  const els = {};
  function grab() {
    els.words = document.getElementById('ohWords');
    els.run = document.getElementById('ohRunBtn');
    els.reset = document.getElementById('ohResetBtn');
    els.csv = document.getElementById('ohCsvBtn');
    els.result = document.getElementById('ohResult');
  }

  function vectorHtml(vector, activeIndex) {
    return '<div class="vec-row">' + vector.map((value, index) =>
      '<span class="vec-cell ' + (value === 1 ? 'vec-one' : 'vec-zero') + (index === activeIndex ? ' vec-active' : '') + '" title="index ' + index + '">' + value + '</span>'
    ).join('') + '</div>';
  }

  // ---------------------------------------------------------------------
  // Difference between two vectors
  // ---------------------------------------------------------------------
  function renderDifference(diff) {
    if (!diff) {
      return NLP.emptyHtml('Add at least two words to compare their one-hot vectors.', 'compare');
    }
    const diffCells = diff.difference_vector.map((value) =>
      '<span class="vec-cell diff-cell ' + (value > 0 ? 'diff-plus' : value < 0 ? 'diff-minus' : 'diff-zero') + '">' + (value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '0') + '</span>'
    ).join('');
    return '' +
      '<div class="formula-box diff-equation">' +
        '<span class="formula-label">Subtract slot by slot: x(A) − x(B)</span>' +
        '<div class="formula-text">x(' + esc(diff.word_a) + ') <span class="minus">−</span> x(' + esc(diff.word_b) + ') = [' + diffCells + ']</div>' +
        '<div class="formula-sub">+1 marks position ' + diff.index_a + ' (word “' + esc(diff.word_a) + '”); −1 marks position ' + diff.index_b + ' (word “' + esc(diff.word_b) + '”); all other ' + Math.max(0, diff.difference_vector.length - 2) + ' positions are 0.</div>' +
      '</div>' +
      '<div class="metric-grid" style="margin-top:12px;">' +
        '<div class="metric-tile"><span class="metric-label">Dot product a · b</span><span class="metric-value">' + diff.dot_product + '</span><span class="metric-sub">No position where both are 1</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Cosine similarity</span><span class="metric-value">' + diff.cosine_similarity.toFixed(4) + '</span><span class="metric-sub">0 / (1 × 1) = 0 (orthogonal)</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Hamming distance</span><span class="metric-value">' + diff.hamming_distance + '</span><span class="metric-sub">Positions where a ≠ b</span></div>' +
        '<div class="metric-tile"><span class="metric-label">L1 / L2 distance</span><span class="metric-value">' + NLP.trimNum(diff.l1_distance) + ' / ' + diff.euclidean_distance.toFixed(4) + '</span><span class="metric-sub">L2 = √' + diff.l2_squared + ' = √2</span></div>' +
      '</div>' +
      '<div class="callout info" style="margin-top:12px;">' + NLP.icon('info') + '<div>' + esc(diff.explanation) + '</div></div>';
  }

  // ---------------------------------------------------------------------
  // Step-by-step trace: easy explanation (default) or full formulas
  // ---------------------------------------------------------------------
  function renderDerivation(d) {
    const isEasy = traceMode === 'easy';
    const hasPair = (d.steps || []).some((step) => step.title.indexOf('Compare') === 0);
    const pairBadge = hasPair
      ? '<span class="badge-soft badge-neutral">Pair trace included</span>'
      : '<span class="badge-soft badge-amber">Add a 2nd word for pair trace</span>';

    const steps = (d.steps || []).map((step) => {
      const formulaBox = '<div class="trace-line formula"><span class="trace-tag">Formula</span><code>' + esc(step.formula) + '</code></div>';
      const formulaHtml = isEasy
        ? '<details class="trace-formula-details"><summary>' + NLP.icon('calculator') + ' Show the formula for this step</summary>' + formulaBox + '</details>'
        : formulaBox;
      const calcHtml = isEasy
        ? '<div class="trace-line plain-calc"><span class="trace-tag">Use your numbers</span><code>' + esc(step.simple_calculation || step.substitution) + '</code></div>'
        : '<div class="trace-line subst"><span class="trace-tag">Substitute values</span><code>' + esc(step.substitution) + '</code></div>';
      const simpleHtml = isEasy && step.simple ? '<p class="trace-simple">' + esc(step.simple) + '</p>' : '';
      return '<li class="trace-step">' +
        '<div class="trace-rail"><span class="trace-num">' + step.number + '</span></div>' +
        '<div class="trace-body">' +
          '<h4>' + esc(step.title) + '</h4>' +
          simpleHtml +
          calcHtml +
          '<div class="trace-result"><span class="trace-tag">' + (isEasy ? 'Answer' : 'Result') + '</span><strong>' + esc(step.result) + '</strong></div>' +
          formulaHtml +
          (step.note ? '<p class="trace-note">' + NLP.icon('info') + '<span>' + esc(step.note) + '</span></p>' : '') +
        '</div>' +
      '</li>';
    }).join('');

    const m = d.matrix || {};
    const norms = d.norms || {};
    return '' +
      '<div class="trace-head">' +
        '<div><span class="kicker">' + (isEasy ? 'Easy walkthrough · numbers from your vocabulary' : 'Full mathematical trace · every formula substituted') + '</span><h3>' + (isEasy ? 'Step-by-step calculation for “' + esc(d.focus_word) + '” (index ' + d.focus_index + ')' : 'Mathematical trace for focus word “' + esc(d.focus_word) + '” at index ' + d.focus_index) + '</h3></div>' +
        '<div class="trace-head-badges"><span class="badge-soft badge-teal">' + NLP.icon('check-circle') + ' Computed in Python</span>' + pairBadge + '</div>' +
      '</div>' +
      '<div class="trace-mode-wrap">' +
        '<span class="small-note">Choose how each step is explained:</span>' +
        '<div class="trace-mode-switch" role="group" aria-label="Choose explanation style">' +
          '<button type="button" class="trace-mode-btn' + (isEasy ? ' active' : '') + '" data-trace-mode="easy" aria-pressed="' + (isEasy ? 'true' : 'false') + '">' + NLP.icon('bulb') + ' Easy explanation</button>' +
          '<button type="button" class="trace-mode-btn' + (!isEasy ? ' active' : '') + '" data-trace-mode="full" aria-pressed="' + (!isEasy ? 'true' : 'false') + '">' + NLP.icon('calculator') + ' Full formulas</button>' +
        '</div>' +
      '</div>' +
      '<div class="callout info trace-estimation-note">' + NLP.icon('info') + '<div><span class="callout-title">Where is the estimation step?</span>' + esc(d.estimation_note) + '</div></div>' +
      '<ol class="trace-steps ' + (isEasy ? 'mode-easy' : 'mode-full') + '">' + steps + '</ol>' +
      '<div class="trace-summary-grid">' +
        '<div class="metric-tile"><span class="metric-label">Identity matrix</span><span class="metric-value">X = ' + esc(m.identity_label || ('I_' + m.rows)) + '</span><span class="metric-sub">' + m.rows + ' × ' + m.columns + ' = ' + m.cells + ' cells</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Ones / zeros in X</span><span class="metric-value">' + m.ones + ' / ' + m.zeros + '</span><span class="metric-sub">matrix sparsity ' + m.sparsity_percent + '%</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Vector norms</span><span class="metric-value">‖x‖₁ = ' + norms.l1 + ' · ‖x‖₂ = ' + norms.l2 + '</span><span class="metric-sub">Σx<sub>k</sub> = ' + norms.sum + ' · zero entries = ' + norms.zeros + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Dense float32 cost</span><span class="metric-value">' + m.dense_float32_bytes + ' bytes</span><span class="metric-sub">4V² for X · 1 vector = ' + m.vector_float32_bytes + ' bytes</span></div>' +
      '</div>';
  }

  // ---------------------------------------------------------------------
  // Clickable formula cards → simple, fully calculated explanation
  // ---------------------------------------------------------------------
  function renderWalkthroughHtml(w, d) {
    const steps = (w.steps || []).map((step) => '<li>' + esc(step) + '</li>').join('');
    return '' +
      '<div class="walkthrough-head">' +
        '<div><span class="kicker">Formula explained · calculated with your current vocabulary</span><h3>' + esc(w.title) + '</h3></div>' +
        '<button type="button" class="icon-btn" id="ohWalkthroughClose" aria-label="Close formula explanation">' + NLP.icon('close') + '</button>' +
      '</div>' +
      '<div class="walkthrough-grid">' +
        '<div class="walkthrough-simple">' +
          '<span class="walkthrough-label">In simple words</span>' +
          '<p>' + esc(w.simple) + '</p>' +
          '<div class="walkthrough-formula"><span class="walkthrough-label">Formula</span><code>' + esc(w.formula) + '</code></div>' +
          '<div class="walkthrough-context">' + NLP.icon('info') + '<span>Using your current lab values: focus word “' + esc(d.focus_word) + '” · V = ' + (d.matrix ? d.matrix.rows : '') + '. For pair calculations the trace uses the Vector A / Vector B selected below.</span></div>' +
        '</div>' +
        '<div class="walkthrough-calc">' +
          '<span class="walkthrough-label">Step-by-step calculation</span>' +
          '<ol class="walkthrough-steps">' + steps + '</ol>' +
          '<div class="walkthrough-result"><span class="walkthrough-label">Answer</span><strong>' + esc(w.result) + '</strong></div>' +
        '</div>' +
      '</div>';
  }

  function updateWalkthrough(scrollIntoView) {
    const panel = document.getElementById('ohWalkthrough');
    if (!panel) return;
    NLP.$$('.formula-tile[data-formula-topic]').forEach((btn) => {
      const active = activeFormula === btn.getAttribute('data-formula-topic');
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-expanded', active ? 'true' : 'false');
      const cta = btn.querySelector('.ft-cta');
      if (cta) {
        cta.innerHTML = (active ? 'Hide calculation ' : 'See calculation ') + NLP.icon(active ? 'chevron-down' : 'arrow-right');
      }
    });
    if (!activeFormula || !currentData || !currentData.walkthroughs) {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    const w = currentData.walkthroughs.find((item) => item.id === activeFormula);
    if (!w) { panel.hidden = true; return; }
    panel.hidden = false;
    panel.innerHTML = renderWalkthroughHtml(w, currentData.derivation);
    const closeBtn = document.getElementById('ohWalkthroughClose');
    if (closeBtn) closeBtn.addEventListener('click', () => { activeFormula = null; updateWalkthrough(false); });
    if (scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function openWalkthrough(topic) {
    if (!currentData) return;
    activeFormula = activeFormula === topic ? null : topic;
    updateWalkthrough(true);
  }

  // ---------------------------------------------------------------------
  // Main result
  // ---------------------------------------------------------------------
  function render(data) {
    currentData = data;
    const words = data.words;
    const derivation = data.derivation || { steps: [], matrix: {}, norms: {}, focus_word: words[0], focus_index: 0, estimation_note: '' };
    let compareA = words[0], compareB = words[1] || '';
    if (data.difference) { compareA = data.difference.word_a; compareB = data.difference.word_b; }

    const rows = data.vectors.map((item, idx) =>
      '<tr>' +
        '<td class="mono muted">' + (idx + 1) + '</td>' +
        '<td class="strong">' + esc(item.word) + '</td>' +
        '<td><span class="word-chip">' + item.active_index + '</span></td>' +
        '<td>' + vectorHtml(item.vector, item.active_index) + '</td>' +
      '</tr>'
    ).join('');

    const zeroPct = data.zero_percent;
    const onePct = 100 - zeroPct;
    const compareSelects = words.length >= 2 ? '' +
      '<div class="oh-compare-controls trace-pair-controls">' +
        '<div class="field-group"><label class="form-label" for="ohCompareA">Focus word · Vector A</label><select class="form-select" id="ohCompareA">' +
          words.map((w) => '<option value="' + esc(w) + '"' + (w === compareA ? ' selected' : '') + '>' + esc(w) + '</option>').join('') +
        '</select></div>' +
        '<span class="oh-minus-sign">−</span>' +
        '<div class="field-group"><label class="form-label" for="ohCompareB">Vector B</label><select class="form-select" id="ohCompareB">' +
          words.map((w) => '<option value="' + esc(w) + '"' + (w === compareB ? ' selected' : '') + '>' + esc(w) + '</option>').join('') +
        '</select></div>' +
        '<span class="small-note trace-pair-hint">Changing this pair recalculates the step-by-step trace, the formula calculations above and the difference below.</span>' +
      '</div>' : '';

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft"><span class="tag-dot"></span>Calculated by Python</span>' +
        '<span class="badge-soft badge-neutral">' + data.dimensions + ' dimension' + (data.dimensions === 1 ? '' : 's') + '</span>' +
        '<span class="badge-soft badge-neutral">X = ' + esc(data.matrix_identity) + '</span>' +
        (data.duplicates_removed.length ? '<span class="badge-soft badge-amber">Removed duplicates: ' + esc(data.duplicates_removed.join(', ')) + '</span>' : '') +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Vector dimension</span><span class="metric-value">' + data.dimensions + '</span><span class="metric-sub">dim(x) = V = ' + data.dimensions + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Sparsity S</span><span class="metric-value">' + data.sparsity.toFixed(4) + '</span><span class="metric-sub">(V−1)/V = ' + data.zero_cells_per_vector + '/' + data.dimensions + ' = ' + zeroPct + '% zeros</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Identity matrix</span><span class="metric-value">X = ' + esc(data.matrix_identity) + '</span><span class="metric-sub">' + data.matrix_cells + ' cells · ' + data.matrix_ones + ' ones · ' + data.matrix_zeros + ' zeros</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Dense float32 storage</span><span class="metric-value">' + data.dense_float32_bytes + ' B</span><span class="metric-sub">4V² bytes for the V × V matrix</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Step-by-step calculation</span><span class="count">Easy explanation by default · formulas optional</span></div>' +
        compareSelects +
        '<div id="ohTrace" class="trace-box">' + renderDerivation(derivation) + '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Vocabulary &amp; one-hot vectors</span><span class="count">One 1 per row · x<sub>k</sub> = δ(k, i)</span></div>' +
        '<div class="table-wrap"><table class="data-table onehot-table"><thead><tr><th>#</th><th>Word</th><th>Index</th><th>Vector of length V = ' + data.dimensions + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Sparsity accounting</span><span class="count">S = (V − 1)/V = ' + data.sparsity.toFixed(4) + '</span></div>' +
        '<div class="split-60-40">' +
          '<div>' +
            '<div class="ratio-bar" role="img" aria-label="' + onePct + '% ones and ' + zeroPct + '% zeros">' +
              '<div class="ratio-one" style="width:' + onePct + '%"></div><div class="ratio-zero" style="width:' + zeroPct + '%"></div>' +
            '</div>' +
            '<div class="ratio-legend"><span><i class="legend-dot amber"></i>1 active value (' + NLP.fmt(onePct, 2) + '%)</span><span><i class="legend-dot slate"></i>' + data.zero_cells_per_vector + ' zeros (' + zeroPct + '%)</span></div>' +
            '<p class="small-note" style="margin-top:10px;">' + esc(data.explanation) + '</p>' +
            '<div class="matrix-accounting">' +
              '<div><span>Per vector</span><strong>1 one + ' + data.zero_cells_per_vector + ' zeros = ' + data.dimensions + ' entries</strong></div>' +
              '<div><span>Whole matrix X</span><strong>' + data.matrix_ones + ' ones + ' + data.matrix_zeros + ' zeros = ' + data.matrix_cells + ' cells (V²)</strong></div>' +
              '<div><span>Dense float32</span><strong>4V² = ' + data.dense_float32_bytes + ' bytes (each vector ' + (data.dimensions * 4) + ' bytes)</strong></div>' +
            '</div>' +
          '</div>' +
          '<div class="callout tip">' + NLP.icon('bulb') + '<div><span class="callout-title">Why sparsity matters</span>A vector is <strong>sparse</strong> when most entries are zero. One-hot encoding is maximally sparse: density = 1/V. Each new vocabulary word adds one dimension to every vector (V → V + 1) and adds one more zero, so dense storage grows quadratically: (V + 1)² − V² = 2V + 1 new cells.</div></div>' +
        '</div>' +
      '</div>' +

      '<div class="result-block" id="ohDifferenceBlock">' +
        '<div class="result-block-title"><span>Vector difference for the selected pair</span><span class="count">Same numbers as the trace above</span></div>' +
        '<div id="ohDiff" class="oh-diff">' + renderDifference(data.difference) + '</div>' +
      '</div>';

    const selA = document.getElementById('ohCompareA');
    const selB = document.getElementById('ohCompareB');
    if (selA && selB) {
      selA.addEventListener('change', fetchDifference);
      selB.addEventListener('change', fetchDifference);
    }
    updateWalkthrough(false);
  }

  async function fetchDifference() {
    const selA = document.getElementById('ohCompareA');
    const selB = document.getElementById('ohCompareB');
    const box = document.getElementById('ohDiff');
    const traceBox = document.getElementById('ohTrace');
    if (!selA || !selB || !box || !els.words.value.trim()) return;
    const a = selA.value, b = selB.value;
    if (a === b) {
      box.innerHTML = '<div class="inline-alert">' + NLP.icon('info') + '<div>Choose two different words to see a non-zero difference vector and a pair trace.</div></div>';
      return;
    }
    box.innerHTML = NLP.loadingHtml('Recomputing difference and trace…', '', true);
    if (traceBox) traceBox.innerHTML = NLP.loadingHtml('Rebuilding calculation for the new pair…', '', true);
    try {
      const data = await NLP.api('/api/one-hot', { words: els.words.value, compare_a: a, compare_b: b });
      currentData = data;
      box.innerHTML = renderDifference(data.difference);
      if (traceBox) traceBox.innerHTML = renderDerivation(data.derivation);
      updateWalkthrough(false);
    } catch (err) {
      NLP.showError(box, err);
    }
  }

  async function runAnalysis() {
    const raw = els.words.value.trim();
    if (!raw) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter at least one word, for example: Apple, Mango, Banana, Orange.' });
      return;
    }
    NLP.showLoading(els.result, 'Encoding words and preparing the calculation steps in Python…', 'Building the vocabulary, one-hot vectors, norms, distances and storage accounting.');
    try {
      const data = await NLP.api('/api/one-hot', { words: raw });
      render(data);
      NLP.clearLoading(els.result);
      await NLP.markComplete('one-hot');
    } catch (err) {
      NLP.showError(els.result, err, { onSuggestion: () => {} });
    }
  }

  async function downloadCsv() {
    const raw = els.words.value.trim();
    if (!raw) {
      NLP.toast('Enter at least one word before downloading CSV.', { title: 'Nothing to export', type: 'warn' });
      return;
    }
    try {
      await NLP.withButton(els.csv, 'Preparing CSV…', async () => {
        let response;
        try {
          response = await fetch('/api/one-hot/export', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'text/csv' },
            body: JSON.stringify({ words: raw })
          });
        } catch (err) {
          throw new NLP.NLPError('Could not reach the Flask server to export the CSV.', 'NETWORK_ERROR', 0);
        }
        if (!response.ok) {
          let message = 'Could not export the CSV. Check your words and try again.';
          try {
            const body = await response.json();
            if (body && body.error && body.error.message) message = body.error.message;
          } catch (err) { /* ignore */ }
          throw new NLP.NLPError(message, 'EXPORT_FAILED', response.status);
        }
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'one_hot_vectors.csv';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        NLP.toast('one_hot_vectors.csv was downloaded with the real Python-computed vectors.', { title: 'CSV ready', type: 'success' });
      });
    } catch (err) {
      NLP.toast(err.message || 'Could not download the CSV.', { title: 'Export failed', type: 'error' });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.words) return;
    els.words.value = (NLP.samples.one_hot_words || ['Apple', 'Mango', 'Banana', 'Orange']).join(', ');
    els.run.addEventListener('click', () => NLP.withButton(els.run, 'Calculating…', runAnalysis));
    els.words.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); els.run.click(); }
    });
    els.reset.addEventListener('click', () => {
      els.words.value = (NLP.samples.one_hot_words || ['Apple', 'Mango', 'Banana', 'Orange']).join(', ');
      els.run.click();
    });
    els.csv.addEventListener('click', downloadCsv);

    // Formula cards are clickable and show a plain-English calculation for current numbers.
    NLP.$$('.formula-tile[data-formula-topic]').forEach((btn) => {
      btn.addEventListener('click', () => openWalkthrough(btn.getAttribute('data-formula-topic')));
    });

    // Easy / Full explanation toggle inside the trace (event delegation survives re-renders).
    document.addEventListener('click', (event) => {
      const modeBtn = event.target.closest ? event.target.closest('[data-trace-mode]') : null;
      if (!modeBtn) return;
      const nextMode = modeBtn.getAttribute('data-trace-mode');
      if (nextMode === traceMode) return;
      traceMode = nextMode;
      const traceBox = document.getElementById('ohTrace');
      if (traceBox && currentData && currentData.derivation) {
        traceBox.innerHTML = renderDerivation(currentData.derivation);
      }
    });

    runAnalysis();
  });
})();
