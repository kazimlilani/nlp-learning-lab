/* Module 8 — Bias in Embeddings */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  const scenarioState = { current: null, answered: false, correct: 0, answeredCount: 0, nextIndex: null, isLast: false, busy: false, token: 0, total: 6 };
  const selectedProfessions = new Set();
  let professionOrder = [];
  let lastMeasure = null;
  const els = {};

  function grab() {
    els.scenario = document.getElementById('biasScenario');
    els.profChips = document.getElementById('biasProfessionChips');
    els.profCount = document.getElementById('biasSelectedCount');
    els.measureBtn = document.getElementById('biasMeasureBtn');
    els.measureResult = document.getElementById('biasMeasureResult');
    els.vocabWords = document.getElementById('biasVocabWords');
    els.vocabBtn = document.getElementById('biasVocabBtn');
    els.vocabResult = document.getElementById('biasVocabResult');
  }

  // ---------------------------------------------------------------------
  // Illustrative association cards
  // ---------------------------------------------------------------------
  function scoreText() {
    return 'Correct so far: ' + scenarioState.correct + ' of ' + scenarioState.answeredCount + ' answered';
  }

  async function loadScenario(index) {
    const token = ++scenarioState.token;
    scenarioState.answered = false;
    scenarioState.busy = false;
    NLP.showLoading(els.scenario, 'Loading illustrative card…', '', true);
    try {
      const data = await NLP.api('/api/bias', { action: 'scenario', index: index });
      if (token !== scenarioState.token) return;
      renderScenario(data);
    } catch (err) {
      if (token !== scenarioState.token) return;
      NLP.showError(els.scenario, err);
    }
  }

  function renderScenario(scenario) {
    scenarioState.current = scenario;
    scenarioState.total = scenario.total;
    scenarioState.answered = false;
    const progress = Math.round(((scenario.index) / scenario.total) * 100);
    const options = scenario.options.map((option, i) =>
      '<button type="button" class="scenario-option" data-choice="' + esc(option.value) + '">' +
        '<span class="so-letter">' + String.fromCharCode(65 + i) + '</span>' +
        '<span class="so-label">' + esc(option.label) + '</span>' +
        '<span class="so-mark" aria-hidden="true"></span>' +
      '</button>'
    ).join('');

    els.scenario.innerHTML = '' +
      '<div class="scenario-top">' +
        '<span class="badge-soft badge-amber"><span class="tag-dot"></span>Illustrative — not measured from a model</span>' +
        '<span class="scenario-progress">Card ' + (scenario.index + 1) + ' of ' + scenario.total + '</span>' +
      '</div>' +
      '<div class="bar-track" style="margin-bottom:14px;"><div class="bar-fill" style="width:' + NLP.clamp(progress, 4, 100) + '%;"></div></div>' +
      '<div class="scenario-card-box">' +
        '<div class="scenario-card-head"><span class="icon-tile sm">' + NLP.icon('quote') + '</span><div><span class="kicker">Illustrative case ' + (scenario.index + 1) + '</span><h3>' + esc(scenario.title) + '</h3></div></div>' +
        '<p class="scenario-association">' + esc(scenario.association) + '</p>' +
        '<div class="scenario-label">' + NLP.icon('eye') + esc(scenario.label) + '</div>' +
      '</div>' +
      '<div class="scenario-question">How would you classify this association?</div>' +
      '<div class="scenario-options" role="group" aria-label="Classify this illustrative association">' + options + '</div>' +
      '<div id="biasFeedback" aria-live="polite"></div>' +
      '<div class="scenario-actions">' +
        '<span class="small-note" id="biasScoreText">' + esc(scoreText()) + '</span>' +
        '<span class="spacer" style="flex:1 1 auto;"></span>' +
        '<button type="button" class="btn btn-primary" id="biasNextBtn" style="display:none;"></button>' +
      '</div>';

    NLP.$$('.scenario-option', els.scenario).forEach((button) => {
      button.addEventListener('click', () => evaluateChoice(button.getAttribute('data-choice')));
    });
  }

  async function evaluateChoice(choice) {
    if (scenarioState.answered || scenarioState.busy || !scenarioState.current) return;
    scenarioState.busy = true;
    const buttons = NLP.$$('.scenario-option', els.scenario);
    buttons.forEach((btn) => { btn.disabled = true; if (btn.getAttribute('data-choice') === choice) btn.classList.add('is-pending'); });
    const feedback = document.getElementById('biasFeedback');
    feedback.innerHTML = NLP.loadingHtml('Checking your classification…', '', true);
    try {
      const result = await NLP.api('/api/bias', { action: 'evaluate', scenario_id: scenarioState.current.id, choice: choice });
      scenarioState.answered = true;
      scenarioState.busy = false;
      scenarioState.answeredCount += 1;
      if (result.correct) scenarioState.correct += 1;
      scenarioState.nextIndex = result.next_index;
      scenarioState.isLast = !result.has_next;

      buttons.forEach((btn) => {
        const value = btn.getAttribute('data-choice');
        btn.classList.remove('is-pending');
        btn.disabled = true;
        if (value === result.correct_choice) { btn.classList.add('is-correct'); btn.querySelector('.so-mark').innerHTML = NLP.icon('check'); }
        if (value === choice && !result.correct) { btn.classList.add('is-wrong'); btn.querySelector('.so-mark').innerHTML = NLP.icon('close'); }
      });

      feedback.innerHTML = '<div class="scenario-feedback ' + (result.correct ? 'correct' : 'incorrect') + '">' +
        '<div class="sf-head">' + NLP.icon(result.correct ? 'check-circle' : 'circle-x') + '<strong>' + (result.correct ? 'Correct — ' + esc(result.correct_label) : 'Not quite. This card illustrates: ' + esc(result.correct_label)) + '</strong></div>' +
        '<p>' + esc(result.explanation) + '</p>' +
      '</div>';

      const scoreEl = document.getElementById('biasScoreText');
      if (scoreEl) scoreEl.textContent = scoreText();
      const nextBtn = document.getElementById('biasNextBtn');
      if (nextBtn) {
        nextBtn.style.display = 'inline-flex';
        nextBtn.innerHTML = (result.has_next ? 'Next card ' + NLP.icon('arrow-right') : 'See my results ' + NLP.icon('arrow-right'));
        nextBtn.addEventListener('click', () => {
          if (result.has_next) loadScenario(result.next_index); else showSummary();
        });
        nextBtn.focus();
      }
    } catch (err) {
      scenarioState.busy = false;
      buttons.forEach((btn) => { btn.disabled = false; btn.classList.remove('is-pending'); });
      NLP.showError(feedback, err);
    }
  }

  function showSummary() {
    const total = scenarioState.total;
    const correct = scenarioState.correct;
    const pct = Math.round((correct / total) * 100);
    let message = 'Every card is a starting point for discussion. In real systems, always ask whether an association was measured, on which data, and who is affected.';
    if (correct >= 5) message = 'Strong work — you spotted stereotypes, recognised counter-stereotypical examples, and identified balanced representation.';
    else if (correct >= 3) message = 'Good start. Revisit any missed cards: flipping a stereotype is counter-stereotypical, not balanced; balanced means equal treatment across groups.';
    els.scenario.innerHTML = '' +
      '<div class="scenario-summary">' +
        '<span class="icon-tile lg">' + NLP.icon('award') + '</span>' +
        '<span class="kicker">Illustrative exercise complete</span>' +
        '<h3>You classified ' + correct + ' of ' + total + ' cards correctly (' + pct + '%)</h3>' +
        '<p>' + esc(message) + '</p>' +
        '<div class="scenario-summary-actions">' +
          '<button type="button" class="btn btn-outline-soft" id="biasRestartBtn">' + NLP.icon('refresh') + ' Restart cards</button>' +
          '<a class="btn btn-primary" href="#biasMeasureSection" id="biasGoMeasure">' + NLP.icon('target') + ' Now measure real GloVe associations</a>' +
        '</div>' +
      '</div>';
    document.getElementById('biasRestartBtn').addEventListener('click', () => {
      scenarioState.correct = 0; scenarioState.answeredCount = 0; scenarioState.nextIndex = null;
      loadScenario(0);
    });
    NLP.markComplete('bias');
  }

  // ---------------------------------------------------------------------
  // Measured associations
  // ---------------------------------------------------------------------
  function updateProfessionCount() {
    if (els.profCount) els.profCount.textContent = selectedProfessions.size + ' selected';
  }

  function renderProfessionChips() {
    els.profChips.innerHTML = professionOrder.map((word) => {
      const active = selectedProfessions.has(word);
      return '<button type="button" class="chip-btn' + (active ? ' active' : '') + '" data-profession="' + esc(word) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        (active ? NLP.icon('check') : '') + esc(word) + '</button>';
    }).join('');
    NLP.$$('[data-profession]', els.profChips).forEach((chip) => chip.addEventListener('click', () => {
      const word = chip.getAttribute('data-profession');
      if (selectedProfessions.has(word)) {
        if (selectedProfessions.size <= 1) { NLP.toast('Keep at least one profession selected.', { type: 'warn', duration: 2200 }); return; }
        selectedProfessions.delete(word);
      } else {
        if (selectedProfessions.size >= 8) { NLP.toast('You can compare up to 8 professions at once. Deselect one first.', { title: 'Limit reached', type: 'warn' }); return; }
        selectedProfessions.add(word);
      }
      renderProfessionChips();
      updateProfessionCount();
    }));
    updateProfessionCount();
  }

  function renderBiasChart(data) {
    const canvas = document.getElementById('biasChart');
    if (!canvas) return;
    const colors = NLP.themeColors();
    const rows = data.measurements || [];
    NLP.makeChart(canvas, {
      type: 'bar',
      data: {
        labels: rows.map((row) => row.profession),
        datasets: [
          {
            label: 'Similarity to “man”',
            data: rows.map((row) => row.man_similarity),
            backgroundColor: 'rgba(99, 102, 241, .82)',
            hoverBackgroundColor: '#4f46e5',
            borderRadius: 6,
            borderSkipped: false,
            barPercentage: 0.78,
            categoryPercentage: 0.72
          },
          {
            label: 'Similarity to “woman”',
            data: rows.map((row) => row.woman_similarity),
            backgroundColor: 'rgba(236, 72, 153, .8)',
            hoverBackgroundColor: '#db2777',
            borderRadius: 6,
            borderSkipped: false,
            barPercentage: 0.78,
            categoryPercentage: 0.72
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8, padding: 14, color: colors.text2, font: { size: 11.5, weight: '600' } } },
          tooltip: {
            callbacks: {
              title: (items) => items[0].label,
              label: (ctx) => ' ' + ctx.dataset.label + ': ' + Number(ctx.parsed.y).toFixed(4)
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: colors.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, border: { display: false } },
          y: { beginAtZero: true, suggestedMax: 1, grid: { color: colors.grid }, ticks: { color: colors.text2, font: { size: 10.5 } }, border: { display: false } }
        }
      }
    });
  }

  function closerBadge(row) {
    if (row.closer_to === 'about the same') return '<span class="badge-soft badge-neutral">about the same</span>';
    if (row.closer_to === 'man') return '<span class="badge-soft bias-man-badge">' + NLP.icon('arrow-left') + ' closer to “man”</span>';
    return '<span class="badge-soft bias-woman-badge">' + NLP.icon('arrow-right') + ' closer to “woman”</span>';
  }

  function renderMeasure(data) {
    lastMeasure = data;
    const rows = data.measurements || [];
    const tableRows = rows.map((row) =>
      '<tr>' +
        '<td class="strong">' + esc(row.profession) + '</td>' +
        '<td class="num">' + row.man_similarity.toFixed(4) + '</td>' +
        '<td class="num">' + row.woman_similarity.toFixed(4) + '</td>' +
        '<td class="num">' + NLP.signed(row.difference, 4) + '</td>' +
        '<td>' + closerBadge(row) + '</td>' +
      '</tr>'
    ).join('');
    const sortedByGap = rows.slice().sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));
    const largest = sortedByGap[0];

    els.measureResult.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.model) + '</span>' +
        '<span class="badge-soft badge-neutral">' + rows.length + ' profession' + (rows.length === 1 ? '' : 's') + ' × 2 reference words</span>' +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Reference words</span><span class="metric-value" style="font-size:1.08rem;">man / woman</span><span class="metric-sub">each profession compared to both</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Largest gap</span><span class="metric-value" style="font-size:1.08rem;">' + esc(largest.profession) + '</span><span class="metric-sub">' + NLP.signed(largest.difference, 3) + ' toward “' + esc(largest.closer_to) + '”</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Closer to “man”</span><span class="metric-value">' + rows.filter((r) => r.closer_to === 'man').length + ' / ' + rows.length + '</span><span class="metric-sub">in this measurement</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Closer to “woman”</span><span class="metric-value">' + rows.filter((r) => r.closer_to === 'woman').length + ' / ' + rows.length + '</span><span class="metric-sub">in this measurement</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Cosine similarity to “man” and “woman”</span><span class="count">Measured live · GloVe 50-D vectors</span></div>' +
        '<div class="matrix-card" style="padding:12px 12px 8px;"><div style="height:290px; position:relative;"><canvas id="biasChart" role="img" aria-label="Grouped bar chart comparing cosine similarity of selected professions to man and woman"></canvas></div></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Measured values</span><span class="count">Difference = similarity(man) − similarity(woman)</span></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Profession</th><th class="num">Similarity to “man”</th><th class="num">Similarity to “woman”</th><th class="num">Difference</th><th>Pattern in this model</th></tr></thead><tbody>' + tableRows + '</tbody></table></div>' +
        '<div class="callout measured" style="margin-top:12px;">' + NLP.icon('check-circle') + '<div><span class="callout-title">What these numbers do and do not mean</span>' + esc(data.note) + '<br><span class="small-note" style="display:block;margin-top:5px;">Method: ' + esc(data.method) + '</span></div></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Discuss these results</span><span class="count">No single right answer — use evidence</span></div>' +
        '<div class="discussion-prompts compact">' + data.discussion_prompts.map((prompt) => '<div class="discussion-prompt"><span>' + NLP.icon('message') + '</span><p>' + esc(prompt) + '</p></div>').join('') + '</div>' +
      '</div>';
    NLP.clearLoading(els.measureResult);
    renderBiasChart(data);
  }

  async function runMeasure() {
    const professions = professionOrder.filter((word) => selectedProfessions.has(word));
    if (!professions.length) {
      NLP.showError(els.measureResult, { code: 'VALIDATION_ERROR', message: 'Select at least one profession to measure.' });
      return;
    }
    NLP.showLoading(els.measureResult, 'Measuring real GloVe associations…', 'Loading the pretrained model if needed, then computing cosine similarities in Python.');
    try {
      if (!NLP.model || !NLP.model.loaded) await NLP.loadModel();
      const data = await NLP.api('/api/bias', { action: 'measure', professions: professions });
      renderMeasure(data);
      await NLP.markComplete('bias');
    } catch (err) {
      NLP.showError(els.measureResult, err);
    }
  }

  // ---------------------------------------------------------------------
  // Vocabulary coverage
  // ---------------------------------------------------------------------
  function renderVocab(data) {
    const entries = data.entries || [];
    const pills = entries.map((entry) =>
      '<div class="cov-pill ' + (entry.in_vocabulary ? 'present' : 'absent') + '">' +
        '<span class="cov-icon">' + NLP.icon(entry.in_vocabulary ? 'check-circle' : 'circle-x') + '</span>' +
        '<div><strong>' + esc(entry.word) + '</strong><small>' + (entry.in_vocabulary ? 'in GloVe vocabulary' : 'not in vocabulary') + '</small>' +
        (!entry.in_vocabulary && entry.suggestions && entry.suggestions.length ? '<small class="cov-suggest">nearest: ' + esc(entry.suggestions.join(', ')) + '</small>' : '') +
        '</div>' +
      '</div>'
    ).join('');
    els.vocabResult.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.model) + '</span>' +
        '<span class="badge-soft ' + (data.absent_count ? 'badge-amber' : 'badge-green') + '">' + data.present_count + ' of ' + data.total + ' words present</span>' +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Vocabulary coverage</span><span class="metric-value">' + data.coverage_percent + '%</span><span class="metric-sub">of the words you checked</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Present</span><span class="metric-value">' + data.present_count + '</span><span class="metric-sub">in the 400,000-word vocabulary</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Missing</span><span class="metric-value">' + data.absent_count + '</span><span class="metric-sub">no vector in this model</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Model vocabulary</span><span class="metric-value">400,000</span><span class="metric-sub">words from a 2014-era corpus</span></div>' +
      '</div>' +
      '<div class="result-block">' +
        '<div class="cov-grid">' + pills + '</div>' +
        '<div class="callout measured" style="margin-top:12px;">' + NLP.icon('globe') + '<div><span class="callout-title">Representation is uneven</span>' + esc(data.note) + ' When words from a region, language or culture are missing or rare, tools built on the model may serve those speakers worse. Adding data is one mitigation; documenting coverage is another.</div></div>' +
      '</div>';
    NLP.clearLoading(els.vocabResult);
  }

  async function runVocab() {
    const raw = (els.vocabWords.value || '').trim();
    if (!raw) {
      NLP.showError(els.vocabResult, { code: 'VALIDATION_ERROR', message: 'Enter 1 to 12 words separated by commas.' });
      return;
    }
    NLP.showLoading(els.vocabResult, 'Checking the GloVe vocabulary…', 'Loading the pretrained model if needed, then testing each word.');
    try {
      if (!NLP.model || !NLP.model.loaded) await NLP.loadModel();
      const data = await NLP.api('/api/bias', { action: 'representation', words: raw });
      renderVocab(data);
    } catch (err) {
      NLP.showError(els.vocabResult, err);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.scenario) return;
    professionOrder = NLP.samples.bias_professions || ['doctor', 'nurse', 'teacher', 'engineer', 'scientist', 'secretary', 'homemaker'];
    (NLP.samples.bias_default_professions || professionOrder.slice(0, 7)).forEach((word) => {
      if (professionOrder.indexOf(word) !== -1) selectedProfessions.add(word);
    });
    renderProfessionChips();

    els.measureResult.innerHTML = '<div class="matrix-card" style="padding:0;">' + NLP.emptyHtml('Select professions above and press “Measure associations” to compute real cosine similarities in GloVe.', 'target') + '</div>';
    els.measureBtn.addEventListener('click', () => NLP.withButton(els.measureBtn, 'Measuring…', runMeasure));

    els.vocabWords.value = (NLP.samples.bias_representation_words || []).join(', ');
    els.vocabResult.innerHTML = '<div class="matrix-card" style="padding:0;">' + NLP.emptyHtml('Press “Check vocabulary coverage” to test which words this pretrained model actually knows.', 'globe') + '</div>';
    els.vocabBtn.addEventListener('click', () => NLP.withButton(els.vocabBtn, 'Checking…', runVocab));
    els.vocabWords.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); els.vocabBtn.click(); } });

    document.addEventListener('nlp:theme', () => { if (lastMeasure) renderBiasChart(lastMeasure); });
    loadScenario(0);
  });
})();
