/* Module 10 — Nearest-neighbour word similarity + illustrative k-NN classifier */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let lastSim = null;
  let lastKnn = null;
  let simBusy = false;
  let knnToken = 0;
  let knnTimer = null;
  let selectedK = 3;
  const els = {};

  function grab() {
    els.word = document.getElementById('simWord');
    els.compare = document.getElementById('simCompare');
    els.topN = document.getElementById('simTopN');
    els.run = document.getElementById('simRunBtn');
    els.reset = document.getElementById('simResetBtn');
    els.plot = document.getElementById('simPlotBtn');
    els.chips = document.getElementById('simChips');
    els.result = document.getElementById('simResult');

    els.knnX = document.getElementById('knnX');
    els.knnY = document.getElementById('knnY');
    els.knnXVal = document.getElementById('knnXVal');
    els.knnYVal = document.getElementById('knnYVal');
    els.knnRun = document.getElementById('knnRunBtn');
    els.knnResult = document.getElementById('knnResult');
  }

  // ---------------------------------------------------------------------
  // Word similarity
  // ---------------------------------------------------------------------
  function renderSimChart(data) {
    const canvas = document.getElementById('simChart');
    const box = document.getElementById('simChartBox');
    if (!canvas) return;
    const rows = data.neighbors || [];
    if (box) box.style.height = Math.max(236, rows.length * 31 + 54) + 'px';
    const colors = NLP.themeColors();
    NLP.makeChart(canvas, {
      type: 'bar',
      data: {
        labels: rows.map((row) => '#' + row.rank + ' ' + row.word),
        datasets: [{
          label: 'Cosine similarity',
          data: rows.map((row) => row.similarity),
          backgroundColor: rows.map((row, index) => index === 0 ? 'rgba(245, 158, 11, .9)' : 'rgba(8, 145, 178, .78)'),
          hoverBackgroundColor: rows.map((row, index) => index === 0 ? '#d97706' : '#0891b2'),
          borderRadius: 6,
          borderSkipped: false,
          barPercentage: 0.74
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450 },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => rows[items[0].dataIndex].word + ' (rank #' + rows[items[0].dataIndex].rank + ')',
              label: (ctx) => ' cosine similarity = ' + Number(ctx.parsed.x).toFixed(4)
            }
          }
        },
        scales: {
          x: { suggestedMin: 0, suggestedMax: 1, grid: { color: colors.grid }, ticks: { color: colors.text2, font: { size: 10.5 } }, border: { display: false } },
          y: { grid: { display: false }, ticks: { color: colors.text, font: { family: "'JetBrains Mono', monospace", size: 11 } }, border: { display: false } }
        }
      }
    });
  }

  function compareHtml(c) {
    return '' +
      '<div class="compare-card">' +
        '<div class="compare-pair-head">' +
          '<span class="cp-word">' + esc(c.word_a) + '</span>' +
          '<span class="cp-arrow">↔</span>' +
          '<span class="cp-word">' + esc(c.word_b) + '</span>' +
          '<span class="cp-score ' + (c.cosine_similarity >= 0 ? 'pos' : 'neg') + '">cos = ' + c.cosine_similarity.toFixed(4) + '</span>' +
        '</div>' +
        '<div class="compare-steps">' +
          '<div class="compare-step"><span class="cs-num">1</span><div><span class="cs-label">Dot product A · B</span><strong>' + c.dot_product.toFixed(4) + '</strong><small>Multiply matching dimensions and add: positive means the vectors align.</small></div></div>' +
          '<div class="compare-step"><span class="cs-num">2</span><div><span class="cs-label">Vector lengths ‖A‖ and ‖B‖</span><strong>' + c.norm_a.toFixed(4) + ' , ' + c.norm_b.toFixed(4) + '</strong><small>Length of each vector: the square root of the sum of squared values.</small></div></div>' +
          '<div class="compare-step"><span class="cs-num">3</span><div><span class="cs-label">Multiply the lengths</span><strong>' + c.denominator.toFixed(4) + '</strong><small>‖A‖ × ‖B‖ = ' + c.norm_a.toFixed(4) + ' × ' + c.norm_b.toFixed(4) + '</small></div></div>' +
          '<div class="compare-step highlight"><span class="cs-num">4</span><div><span class="cs-label">Divide the dot product by the lengths</span><strong>' + c.dot_product.toFixed(4) + ' ÷ ' + c.denominator.toFixed(4) + ' = ' + c.cosine_similarity.toFixed(4) + '</strong><small>' + esc(c.interpretation) + '</small></div></div>' +
        '</div>' +
        '<div class="math-formula">cos(A, B) = (A · B) / (‖A‖ × ‖B‖) = ' + c.dot_product.toFixed(4) + ' / (' + c.norm_a.toFixed(4) + ' × ' + c.norm_b.toFixed(4) + ') = <strong>' + c.cosine_similarity.toFixed(4) + '</strong></div>' +
        '<div class="callout measured" style="margin-top:11px;">' + NLP.icon('check-circle') + '<div><span class="callout-title">Computed with NumPy from real GloVe vectors</span>' + esc(c.explanation) + ' Gensim similarity: ' + c.gensim_similarity.toFixed(4) + ' ' + (c.math_agreement ? '— matches our NumPy formula. ✓' : '— small rounding difference only.') + '<br><span class="small-note" style="display:block;margin-top:5px;">First ' + c.preview_dimensions + ' dimensions of A: [' + c.vector_a_preview.join(', ') + '] · B: [' + c.vector_b_preview.join(', ') + ']</span></div></div>' +
      '</div>';
  }

  function renderSim(data) {
    lastSim = data;
    const rows = data.neighbors || [];
    const top = data.top_match;
    const compareBlock = data.compare
      ? compareHtml(data.compare)
      : '<div class="matrix-card" style="padding:0;">' + NLP.emptyHtml('Enter a second word in “Compare with” to see the cosine similarity formula worked out step by step.', 'compare') + '</div>';

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.model) + '</span>' +
        '<span class="badge-soft badge-neutral">Top ' + data.top_n + '</span>' +
      '</div>' +
      '<div class="sim-top-banner">' +
        '<div><span class="kicker">Query word</span><h3>' + esc(data.word) + '</h3><p>Vector length ‖v‖ = ' + data.vector_norm.toFixed(3) + ' in ' + data.dimensions + ' dimensions.</p></div>' +
        '<div class="sim-top-match"><span class="metric-label">Closest word</span><strong>' + esc(top.word) + '</strong><span class="sim-top-score">' + top.similarity.toFixed(4) + ' <small>cosine similarity</small></span></div>' +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Nearest word</span><span class="metric-value" style="font-size:1.14rem;">' + esc(top.word) + '</span><span class="metric-sub">rank #1 of ' + data.top_n + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Top similarity</span><span class="metric-value">' + top.similarity.toFixed(4) + '</span><span class="metric-sub">closer to 1 = more similar</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Neighbours ranked</span><span class="metric-value">' + rows.length + '</span><span class="metric-sub">top ' + data.top_n + ' shown</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Words searched</span><span class="metric-value" style="font-size:1.06rem;">400,000</span><span class="metric-sub">entire GloVe vocabulary</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Nearest words ranked by cosine similarity</span><span class="count">Higher score = closer direction</span></div>' +
        '<div class="split-60-40">' +
          '<div id="simChartBox" class="matrix-card" style="padding:12px 12px 8px; min-height:236px;"><canvas id="simChart" role="img" aria-label="Bar chart of nearest word similarities for ' + esc(data.word) + '"></canvas></div>' +
          '<div>' +
            '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>#</th><th>Word</th><th class="num">Cosine</th></tr></thead><tbody>' +
              rows.map((row) => '<tr' + (row.rank === 1 ? ' class="top-row"' : '') + '><td class="mono">#' + row.rank + '</td><td class="strong">' + esc(row.word) + '</td><td class="num">' + row.similarity.toFixed(4) + '</td></tr>').join('') +
            '</tbody></table></div>' +
            '<div class="inline-alert measured" style="margin-top:10px;">' + NLP.icon('info') + '<div>' + esc(data.ranking_note) + '</div></div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Compare two words · the cosine formula step by step</span><span class="count">Implemented in Python with NumPy</span></div>' +
        compareBlock +
      '</div>';
    NLP.clearLoading(els.result);
    renderSimChart(data);
  }

  async function runNeighbors() {
    if (simBusy) return;
    const word = (els.word.value || '').trim().toLowerCase();
    const compare = (els.compare.value || '').trim().toLowerCase();
    if (!word) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter a query word, for example: doctor.' });
      return;
    }
    simBusy = true;
    try {
      if (!NLP.model || !NLP.model.loaded) {
        NLP.showLoading(els.result, 'Loading pretrained GloVe…', 'The model loads once and stays cached for later similarity queries.');
        await NLP.loadModel();
      }
      NLP.showLoading(els.result, 'Finding nearest words for “' + word + '”…', 'Computing cosine similarity against 400,000 GloVe vectors in Python.');
      const payload = { action: 'neighbors', word: word, top_n: Number(els.topN.value) };
      if (compare) payload.compare_word = compare;
      const data = await NLP.api('/api/similarity', payload);
      renderSim(data);
      await NLP.markComplete('similarity');
    } catch (err) {
      NLP.showError(els.result, err, {
        onSuggestion: (suggestion) => {
          if (err.details && err.details.field === 'compare_word') els.compare.value = suggestion; else els.word.value = suggestion;
          runNeighbors();
        }
      });
    } finally {
      simBusy = false;
    }
  }

  async function downloadSimPlot() {
    const word = (els.word.value || '').trim().toLowerCase();
    if (!word) { NLP.toast('Enter a query word first.', { title: 'Nothing to plot', type: 'warn' }); return; }
    try {
      await NLP.withButton(els.plot, 'Drawing with Matplotlib…', async () => {
        let response;
        try {
          response = await fetch('/api/similarity/plot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'image/png' },
            body: JSON.stringify({ word: word, top_n: Number(els.topN.value) })
          });
        } catch (err) {
          throw new NLP.NLPError('Could not reach the Flask server to generate the chart.', 'NETWORK_ERROR', 0);
        }
        if (!response.ok) {
          let message = 'Could not generate the chart. Try another word.';
          try { const body = await response.json(); if (body && body.error && body.error.message) message = body.error.message; } catch (err) { /* ignore */ }
          throw new NLP.NLPError(message, 'PLOT_FAILED', response.status);
        }
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'nearest_words_' + word + '.png';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        NLP.toast('The Matplotlib bar chart for “' + word + '” was downloaded.', { title: 'Chart saved', type: 'success' });
      });
    } catch (err) {
      NLP.toast(err.message || 'Could not download the chart.', { title: 'Chart failed', type: 'error' });
    }
  }

  // ---------------------------------------------------------------------
  // k-NN classification playground
  // ---------------------------------------------------------------------
  function renderKnnChart(data) {
    const canvas = document.getElementById('knnChart');
    if (!canvas) return;
    const colors = NLP.themeColors();
    const nearestIds = new Set((data.neighbors || []).map((n) => n.id));
    const makeSet = (label, color) => {
      const points = data.points.filter((p) => p.label === label);
      return {
        label: label + ' (labelled)',
        data: points.map((p) => ({ x: p.x, y: p.y, label: p.label, text: p.text, id: p.id })),
        backgroundColor: color,
        borderColor: points.map((p) => nearestIds.has(p.id) ? '#f59e0b' : '#ffffff'),
        borderWidth: points.map((p) => nearestIds.has(p.id) ? 3 : 1.5),
        pointRadius: points.map((p) => nearestIds.has(p.id) ? 8.5 : 6),
        pointHoverRadius: 10,
        pointStyle: label === 'Sports' ? 'circle' : 'triangle'
      };
    };
    NLP.makeChart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          makeSet('Sports', 'rgba(14, 165, 233, .85)'),
          makeSet('Finance', 'rgba(139, 92, 246, .85)'),
          {
            label: 'Query point',
            data: [{ x: data.query.x, y: data.query.y, label: 'Query', text: 'Your query point (' + data.query.x + ', ' + data.query.y + ')' }],
            backgroundColor: '#f59e0b',
            borderColor: '#ffffff',
            borderWidth: 2,
            pointRadius: 11,
            pointHoverRadius: 13,
            pointStyle: 'rectRot'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 350 },
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 9, padding: 12, color: colors.text2, font: { size: 11.5, weight: '600' } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const raw = ctx.raw;
                if (raw.label === 'Query') return ' ' + raw.text;
                return ' ' + raw.label + ': ' + raw.text + ' (' + raw.x + ', ' + raw.y + ')';
              }
            }
          }
        },
        scales: {
          x: { min: 0, max: 7, title: { display: true, text: data.axes.x, color: colors.text2, font: { size: 11, weight: '600' } }, grid: { color: colors.grid }, ticks: { stepSize: 1, color: colors.text3 }, border: { display: false } },
          y: { min: 0, max: 7, title: { display: true, text: data.axes.y, color: colors.text2, font: { size: 11, weight: '600' } }, grid: { color: colors.grid }, ticks: { stepSize: 1, color: colors.text3 }, border: { display: false } }
        }
      }
    });
  }

  function renderKnn(data) {
    lastKnn = data;
    const total = data.k;
    const sports = data.counts.Sports || 0;
    const finance = data.counts.Finance || 0;
    const predClass = data.tie ? 'tie' : data.prediction.toLowerCase();
    const predText = data.tie ? 'Tie' : data.prediction;
    const neighborRows = data.neighbors.map((n) =>
      '<tr>' +
        '<td class="mono">#' + n.rank + '</td>' +
        '<td><span class="knn-class-badge ' + n.label.toLowerCase() + '">' + esc(n.label) + '</span></td>' +
        '<td>' + esc(n.text) + '</td>' +
        '<td class="num">' + n.distance.toFixed(3) + '</td>' +
      '</tr>'
    ).join('');

    els.knnResult.innerHTML = '' +
      '<div class="knn-result-grid">' +
        '<div class="knn-prediction-card ' + predClass + '">' +
          '<span class="metric-label">Majority-vote prediction · k = ' + data.k + '</span>' +
          '<strong class="knn-prediction">' + esc(predText) + '</strong>' +
          '<span class="knn-pred-sub">Query at (' + data.query.x.toFixed(1) + ', ' + data.query.y.toFixed(1) + ')</span>' +
        '</div>' +
        '<div class="knn-votes-card">' +
          '<div class="knn-vote-row"><span><span class="knn-class-badge sports">Sports</span></span><div class="bar-track"><div class="bar-fill" style="width:' + (total ? (sports / total) * 100 : 0) + '%; background:linear-gradient(90deg,#0284c7,#38bdf8);"></div></div><strong>' + sports + ' / ' + total + '</strong></div>' +
          '<div class="knn-vote-row"><span><span class="knn-class-badge finance">Finance</span></span><div class="bar-track"><div class="bar-fill" style="width:' + (total ? (finance / total) * 100 : 0) + '%; background:linear-gradient(90deg,#7c3aed,#a78bfa);"></div></div><strong>' + finance + ' / ' + total + '</strong></div>' +
          '<p class="small-note" style="margin-top:8px;">' + esc(data.explanation) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="result-block">' +
        '<div class="result-block-title"><span>The ' + data.k + ' nearest labelled example' + (data.k === 1 ? '' : 's') + '</span><span class="count">Distance = Euclidean distance in this 2-D feature space</span></div>' +
        '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Rank</th><th>Class</th><th>Illustrative training example</th><th class="num">Distance to query</th></tr></thead><tbody>' + neighborRows + '</tbody></table></div>' +
        '<div class="inline-alert" style="margin-top:10px;">' + NLP.icon('info') + '<div><strong>Illustrative dataset:</strong> ' + esc(data.note) + '</div></div>' +
      '</div>';
    NLP.clearLoading(els.knnResult);
    renderKnnChart(data);
  }

  async function runKnn(showSpinner) {
    const token = ++knnToken;
    const x = Number(els.knnX.value);
    const y = Number(els.knnY.value);
    if (showSpinner) NLP.showLoading(els.knnResult, 'Classifying the query point…', 'Computing distances and counting votes in Python.');
    try {
      const data = await NLP.api('/api/knn', { x: x, y: y, k: selectedK });
      if (token !== knnToken) return;
      renderKnn(data);
    } catch (err) {
      if (token !== knnToken) return;
      NLP.showError(els.knnResult, err);
    }
  }

  function syncKnnLabels() {
    els.knnXVal.textContent = Number(els.knnX.value).toFixed(2);
    els.knnYVal.textContent = Number(els.knnY.value).toFixed(2);
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.word) return;

    const chips = NLP.samples.similarity_chips || ['doctor', 'mango', 'karachi', 'university', 'cricket', 'bank', 'teacher'];
    els.word.value = NLP.samples.similarity_word || 'doctor';
    els.compare.value = NLP.samples.similarity_compare || 'nurse';
    els.chips.innerHTML = chips.map((word) => '<button type="button" class="chip-btn" data-sim-chip="' + esc(word) + '">' + esc(word) + '</button>').join('');
    NLP.$$('[data-sim-chip]', els.chips).forEach((chip) => chip.addEventListener('click', () => {
      els.word.value = chip.getAttribute('data-sim-chip');
      runNeighbors();
    }));
    els.run.addEventListener('click', () => NLP.withButton(els.run, 'Searching…', runNeighbors));
    els.topN.addEventListener('change', () => runNeighbors());
    [els.word, els.compare].forEach((input) => input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); els.run.click(); } }));
    els.reset.addEventListener('click', () => {
      els.word.value = NLP.samples.similarity_word || 'doctor';
      els.compare.value = NLP.samples.similarity_compare || 'nurse';
      els.topN.value = '5';
      els.run.click();
    });
    els.plot.addEventListener('click', downloadSimPlot);

    // k-NN controls
    const knnDefault = NLP.samples.knn_default || { x: 3, y: 3, k: 3 };
    els.knnX.value = String(knnDefault.x);
    els.knnY.value = String(knnDefault.y);
    selectedK = knnDefault.k || 3;
    syncKnnLabels();
    NLP.$$('[data-knn-k]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.getAttribute('data-knn-k')) === selectedK);
      btn.addEventListener('click', () => {
        selectedK = Number(btn.getAttribute('data-knn-k'));
        NLP.$$('[data-knn-k]').forEach((b) => b.classList.toggle('active', b === btn));
        runKnn(false);
      });
    });
    const onSlide = () => {
      syncKnnLabels();
      clearTimeout(knnTimer);
      knnTimer = setTimeout(() => runKnn(false), 140);
    };
    els.knnX.addEventListener('input', onSlide);
    els.knnY.addEventListener('input', onSlide);
    els.knnRun.addEventListener('click', () => NLP.withButton(els.knnRun, 'Classifying…', () => runKnn(true)));

    document.addEventListener('nlp:theme', () => {
      if (lastSim) renderSimChart(lastSim);
      if (lastKnn) renderKnnChart(lastKnn);
    });

    runNeighbors();
    runKnn(true);
  });
})();
