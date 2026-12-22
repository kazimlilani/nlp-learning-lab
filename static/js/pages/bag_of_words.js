/* Module 2 — Bag of Words / Count Vectors */
(function () {
  'use strict';
  const NLP = window.NLP;

  let currentData = null;
  const els = {};

  function grab() {
    els.sentences = document.getElementById('bowSentences');
    els.run = document.getElementById('bowRunBtn');
    els.reset = document.getElementById('bowResetBtn');
    els.result = document.getElementById('bowResult');
  }

  function renderFreqChart(data) {
    const items = (data.most_frequent || []).slice(0, 14);
    const box = document.getElementById('bowChartBox');
    const canvas = document.getElementById('bowFreqChart');
    if (!canvas || !items.length) return;
    if (box) box.style.height = Math.max(210, items.length * 27 + 46) + 'px';
    const colors = NLP.themeColors();
    const maxCount = Math.max.apply(null, items.map((item) => item.count).concat([1]));
    NLP.makeChart(canvas, {
      type: 'bar',
      data: {
        labels: items.map((item) => item.term),
        datasets: [{
          label: 'Total occurrences',
          data: items.map((item) => item.count),
          backgroundColor: items.map((item) => 'rgba(234, 88, 12, ' + (0.35 + 0.55 * (item.count / maxCount)).toFixed(2) + ')'),
          hoverBackgroundColor: 'rgba(234, 88, 12, .9)',
          borderRadius: 7,
          borderSkipped: false,
          barPercentage: 0.72
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ' ' + ctx.parsed.x + ' occurrence' + (ctx.parsed.x === 1 ? '' : 's') + ' across all sentences'
            }
          }
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0, color: colors.text2 }, grid: { color: colors.grid }, border: { display: false } },
          y: { ticks: { color: colors.text, font: { family: "'JetBrains Mono', monospace", size: 11 } }, grid: { display: false }, border: { display: false } }
        }
      }
    });
  }

  function vectorCells(counts, max) {
    return counts.map((value, index) => {
      const ratio = max ? value / max : 0;
      const style = value > 0 ? 'background-color: rgba(234, 88, 12, ' + (0.18 + ratio * 0.74).toFixed(2) + '); color: ' + (ratio > 0.52 ? '#fff' : 'var(--text)') + '; border-color: rgba(234, 88, 12, .28);' : '';
      return '<span class="vec-cell bow-vec-cell' + (value ? ' has-count' : '') + '" style="' + style + '" title="index ' + index + ' · count ' + value + '">' + value + '</span>';
    }).join('');
  }

  function render(data) {
    currentData = data;
    const terms = data.vocabulary_terms;
    const maxCount = Math.max.apply(null, data.matrix.flat().concat([1]));

    const vocabRows = data.vocabulary.map((item) =>
      '<tr>' +
        '<td><span class="word-chip">' + NLP.escapeHtml(item.term) + '</span></td>' +
        '<td class="num"><strong>' + item.total_count + '</strong><div class="mini-bar"><span style="width:' + Math.max(8, (item.total_count / maxCount) * 100) + '%; background:linear-gradient(90deg,#f97316,#fb923c);"></span></div></td>' +
        '<td class="num">' + item.document_count + ' / ' + data.document_count + '</td>' +
      '</tr>'
    ).join('');

    const sentenceLines = data.sentences.map((sentence, index) =>
      '<div class="bow-sentence-line"><span class="bow-s-id">S' + (index + 1) + '</span><span>' + NLP.escapeHtml(sentence) + '</span></div>'
    ).join('');

    const matrixRows = data.matrix.map((row, index) => ({ label: 'S' + (index + 1), values: row }));
    const matrixHtml = NLP.heatmap({ columns: terms, rows: matrixRows, rgb: '234, 88, 12', highlightAxis: 'both' });

    const vectorCards = data.vectors.map((vector) =>
      '<div class="bow-vector-card">' +
        '<div class="bow-v-head">' +
          '<span class="bow-s-id">S' + (vector.sentence_index + 1) + '</span>' +
          '<p>' + NLP.escapeHtml(vector.sentence) + '</p>' +
          '<span class="badge-soft badge-neutral">' + vector.total_words + ' word' + (vector.total_words === 1 ? '' : 's') + ' · ' + vector.unique_terms + ' unique</span>' +
        '</div>' +
        '<div class="matrix-scroll"><div class="vec-row">' + vectorCells(vector.counts, maxCount) + '</div></div>' +
        '<div class="bow-sparse-row"><span class="small-note">Sparse notation:</span> <code>' + NLP.escapeHtml(vector.sparse_notation) + '</code></div>' +
      '</div>'
    ).join('');

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft"><span class="tag-dot"></span>CountVectorizer output</span>' +
        '<span class="badge-soft badge-neutral">' + data.document_count + ' × ' + data.vocabulary_size + ' matrix</span>' +
        '<span class="badge-soft badge-amber">' + data.sparsity_percent + '% sparse</span>' +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Documents</span><span class="metric-value">' + data.document_count + '</span><span class="metric-sub">sentences / rows</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Vocabulary size</span><span class="metric-value">' + data.vocabulary_size + '</span><span class="metric-sub">unique terms / columns</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Total word tokens</span><span class="metric-value">' + data.total_tokens + '</span><span class="metric-sub">' + data.average_words_per_sentence + ' per sentence</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Zero cells</span><span class="metric-value">' + data.sparsity_percent + '%</span><span class="metric-sub">' + data.zero_cells + ' of ' + data.total_cells + ' cells</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Original sentences, vocabulary &amp; word frequencies</span><span class="count">Vocabulary sorted alphabetically by CountVectorizer</span></div>' +
        '<div class="split-60-40">' +
          '<div>' +
            '<div class="bow-sentence-list">' + sentenceLines + '</div>' +
            '<div class="vocab-chip-cloud" style="margin-top:12px;">' + data.vocabulary.map((item) => '<span class="chip-static">' + NLP.escapeHtml(item.term) + ' <b>×' + item.total_count + '</b></span>').join('') + '</div>' +
          '</div>' +
          '<div class="table-wrap table-scroll-y"><table class="data-table compact"><thead><tr><th>Term</th><th class="num">Total</th><th class="num">In docs</th></tr></thead><tbody>' + vocabRows + '</tbody></table></div>' +
        '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Word frequencies across all sentences</span><span class="count">' + (data.most_frequent.length > 14 ? 'Top 14 of ' + data.most_frequent.length + ' terms shown in chart' : 'All ' + data.most_frequent.length + ' terms') + '</span></div>' +
        '<div class="split-60-40">' +
          '<div id="bowChartBox" class="chart-wrap" style="min-height:210px;"><canvas id="bowFreqChart" role="img" aria-label="Bar chart of word frequencies"></canvas></div>' +
          '<div>' +
            '<div class="callout tip">' + NLP.icon('bulb') + '<div><span class="callout-title">Counts, not meaning</span>' + NLP.escapeHtml(data.explanation) + '</div></div>' +
            '<div class="metric-grid" style="margin-top:10px; grid-template-columns:repeat(2,minmax(0,1fr));">' +
              '<div class="metric-tile"><span class="metric-label">Most frequent</span><span class="metric-value" style="font-size:.98rem;">' + NLP.escapeHtml(data.most_frequent[0].term) + ' ×' + data.most_frequent[0].count + '</span><span class="metric-sub">appears in the most sentences</span></div>' +
              '<div class="metric-tile"><span class="metric-label">Matrix shape</span><span class="metric-value" style="font-size:.98rem;">' + data.matrix_shape.rows + ' × ' + data.matrix_shape.columns + '</span><span class="metric-sub">rows × terms</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Document-term matrix</span><span class="count">Darker cell = higher count in that sentence</span></div>' +
        '<div class="matrix-card">' + matrixHtml +
          '<div class="matrix-foot"><div class="bow-sentence-list compact">' + sentenceLines + '</div>' +
          '<div class="heat-legend"><span>0</span><span class="heat-scale" style="background:linear-gradient(90deg,var(--surface-3),rgba(234,88,12,.9));"></span><span>' + maxCount + '</span></div></div>' +
        '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Vector representation of each sentence</span><span class="count">' + data.vocabulary_size + ' dimensions per sentence</span></div>' +
        '<div class="bow-vector-list">' + vectorCards + '</div>' +
      '</div>';
    NLP.clearLoading(els.result);
    renderFreqChart(data);
  }

  async function runAnalysis() {
    const raw = els.sentences.value.trim();
    if (!raw) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter at least one sentence, one per line.' });
      return;
    }
    currentData = null;
    NLP.showLoading(els.result, 'Counting words with CountVectorizer…', 'Fitting the vocabulary and building the document-term matrix.');
    try {
      const data = await NLP.api('/api/bag-of-words', { sentences: raw });
      render(data);
      await NLP.markComplete('bag-of-words');
    } catch (err) {
      NLP.showError(els.result, err);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.sentences) return;
    els.sentences.value = (NLP.samples.bag_of_words || []).join('\n');
    els.run.addEventListener('click', () => NLP.withButton(els.run, 'Vectorizing…', runAnalysis));
    els.reset.addEventListener('click', () => {
      els.sentences.value = (NLP.samples.bag_of_words || []).join('\n');
      els.run.click();
    });
    document.addEventListener('nlp:theme', () => { if (currentData) renderFreqChart(currentData); });
    runAnalysis();
  });
})();
