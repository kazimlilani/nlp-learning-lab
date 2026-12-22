/* Module 7 — Analogy Reasoning with pretrained GloVe */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  const FIELD_IDS = { positive1: 'anaPos1', positive2: 'anaPos2', negative: 'anaNeg' };
  let presets = [];
  let activePreset = null;
  let busy = false;
  const els = {};

  function grab() {
    els.presets = document.getElementById('anaPresets');
    els.pos1 = document.getElementById('anaPos1');
    els.pos2 = document.getElementById('anaPos2');
    els.neg = document.getElementById('anaNeg');
    els.run = document.getElementById('anaRunBtn');
    els.reset = document.getElementById('anaResetBtn');
    els.result = document.getElementById('anaResult');
  }

  function inputs() {
    return { positive1: els.pos1.value.trim().toLowerCase(), positive2: els.pos2.value.trim().toLowerCase(), negative: els.neg.value.trim().toLowerCase() };
  }

  function renderPresets() {
    els.presets.innerHTML = presets.map((preset, index) =>
      '<button type="button" class="chip-btn ana-preset' + (activePreset && activePreset.id === preset.id ? ' active' : '') + '" data-preset-index="' + index + '" title="' + esc(preset.note || '') + '">' +
        NLP.icon('calculator') + '<span>' + esc(preset.label) + '</span>' + (preset.expected ? '<small>hint: ' + esc(preset.expected) + '</small>' : '') +
      '</button>'
    ).join('');
    NLP.$$('[data-preset-index]', els.presets).forEach((chip) => chip.addEventListener('click', () => {
      const preset = presets[Number(chip.getAttribute('data-preset-index'))];
      loadPreset(preset, true);
    }));
  }

  function loadPreset(preset, run) {
    activePreset = preset;
    els.pos1.value = preset.positive1;
    els.pos2.value = preset.positive2;
    els.neg.value = preset.negative;
    renderPresets();
    if (run) runAnalysis();
  }

  function render(data) {
    const top = data.results[0];
    const excludedText = data.excluded_inputs.join(', ');
    const expected = activePreset && activePreset.expected ? activePreset.expected : null;
    const matchesExpected = expected && top && top.word.toLowerCase() === expected.toLowerCase();
    let hintBadge = '';
    if (expected) {
      hintBadge = matchesExpected
        ? '<span class="badge-soft badge-green">' + NLP.icon('check') + 'Matches classroom hint: ' + esc(expected) + '</span>'
        : '<span class="badge-soft badge-neutral">Classroom hint was “' + esc(expected) + '” — measured top result is “' + esc(top ? top.word : '—') + '”</span>';
    }

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.model) + '</span>' +
        hintBadge +
      '</div>' +

      '<div class="analogy-equation-card">' +
        '<div class="ae-row">' +
          '<span class="ae-chip pos">' + esc(data.positive1) + '</span><span class="ae-op">+</span>' +
          '<span class="ae-chip pos">' + esc(data.positive2) + '</span><span class="ae-op">−</span>' +
          '<span class="ae-chip neg">' + esc(data.negative) + '</span>' +
          '<span class="ae-arrow">≈</span>' +
          '<span class="ae-chip result">' + esc(top.word) + '</span>' +
        '</div>' +
        '<div class="ae-sub">Vector(' + esc(data.positive1) + ') + Vector(' + esc(data.positive2) + ') − Vector(' + esc(data.negative) + ') lands closest to <strong>' + esc(top.word) + '</strong> (cosine similarity ' + top.similarity.toFixed(3) + ').</div>' +
      '</div>' +

      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Closest word</span><span class="metric-value" style="font-size:1.28rem;">' + esc(top.word) + '</span><span class="metric-sub">rank 1 of 5 results</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Cosine similarity</span><span class="metric-value">' + top.similarity.toFixed(4) + '</span><span class="metric-sub">combined vector ↔ ' + esc(top.word) + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Lead over 2nd</span><span class="metric-value">' + (data.gap_to_runner_up !== null ? NLP.signed(data.gap_to_runner_up, 4) : '—') + '</span><span class="metric-sub">' + (data.results[1] ? 'runner-up: ' + esc(data.results[1].word) : 'no runner-up') + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Vector dimensions</span><span class="metric-value">' + data.dimensions + '</span><span class="metric-sub">' + Number(data.vocab_size).toLocaleString() + ' words searched</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Nearest five words to the combined vector</span><span class="count">Input words excluded: ' + esc(excludedText) + '</span></div>' +
        '<div class="split-60-40">' +
          '<div>' + NLP.rankBars(data.results.map((item) => ({ word: item.word, score: item.similarity })), { digits: 3, showRank: true }) + '</div>' +
          '<div>' +
            '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>#</th><th>Word</th><th class="num">Cosine</th></tr></thead><tbody>' +
              data.results.map((item) => '<tr' + (item.rank === 1 ? ' class="top-row"' : '') + '><td class="mono">#' + item.rank + '</td><td class="strong">' + esc(item.word) + '</td><td class="num">' + item.similarity.toFixed(4) + '</td></tr>').join('') +
            '</tbody></table></div>' +
            '<div class="callout measured" style="margin-top:11px;">' + NLP.icon('check-circle') + '<div><span class="callout-title">How to read this result</span>' + esc(data.note) + '</div></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    NLP.clearLoading(els.result);
  }

  async function runAnalysis() {
    if (busy) return;
    const vals = inputs();
    if (!vals.positive1 || !vals.positive2 || !vals.negative) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter all three words: two positive words and one negative word.' });
      return;
    }
    busy = true;
    try {
      if (!NLP.model || !NLP.model.loaded) {
        NLP.showLoading(els.result, 'Loading pretrained GloVe…', 'The model loads once and stays cached for later analogies.');
        await NLP.loadModel();
      }
      NLP.showLoading(els.result, 'Adding and subtracting real vectors…', 'Ranking vocabulary words by cosine similarity to the combined vector.');
      const data = await NLP.api('/api/analogy', vals);
      render(data);
      await NLP.markComplete('analogy');
    } catch (err) {
      NLP.showError(els.result, err, {
        onSuggestion: (suggestion) => {
          const missing = (err.details && err.details.missing) || [];
          let field = null;
          for (const item of missing) {
            if ((item.suggestions || []).indexOf(suggestion) !== -1) { field = item.field; break; }
          }
          if (!field && missing.length) field = missing[0].field;
          if (field && FIELD_IDS[field]) {
            document.getElementById(FIELD_IDS[field]).value = suggestion;
            activePreset = null;
            renderPresets();
            runAnalysis();
          }
        }
      });
    } finally {
      busy = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.pos1) return;
    presets = (NLP.samples.analogy_examples || []).slice();
    renderPresets();
    loadPreset(presets[0] || { id: 'classic', positive1: 'king', positive2: 'woman', negative: 'man', expected: 'queen' }, false);
    els.run.addEventListener('click', () => NLP.withButton(els.run, 'Calculating…', runAnalysis));
    els.reset.addEventListener('click', () => {
      if (presets.length) loadPreset(presets[0], true); else runAnalysis();
    });
    [els.pos1, els.pos2, els.neg].forEach((input) => input.addEventListener('input', () => {
      const vals = inputs();
      activePreset = presets.find((p) => p.positive1 === vals.positive1 && p.positive2 === vals.positive2 && p.negative === vals.negative) || null;
      renderPresets();
    }));
    [els.pos1, els.pos2, els.neg].forEach((input) => input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); els.run.click(); }
    }));
    runAnalysis();
  });
})();
