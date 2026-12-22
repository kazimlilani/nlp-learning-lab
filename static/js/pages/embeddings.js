/* Module 4 — Word Embeddings: illustrative 2D vectors + real GloVe lookup */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let lastLookup = null;
  let lookupBusy = false;
  let modelError = null;
  let hasAutoLookedUp = false;
  const els = {};

  function grab() {
    els.illus = document.getElementById('embIlustrativeResult');
    els.banner = document.getElementById('embModelBanner');
    els.bannerIcon = document.getElementById('embModelIcon');
    els.bannerTitle = document.getElementById('embModelTitle');
    els.bannerDesc = document.getElementById('embModelDesc');
    els.loadBtn = document.getElementById('embLoadBtn');
    els.modelError = document.getElementById('embModelError');
    els.word = document.getElementById('embWord');
    els.lookupBtn = document.getElementById('embLookupBtn');
    els.chips = document.getElementById('embChips');
    els.result = document.getElementById('embLookupResult');
  }

  // ---------------------------------------------------------------------
  // Illustrative 2D plot (explicitly hand-crafted)
  // ---------------------------------------------------------------------
  function buildEmbeddingSvg(data) {
    const W = 540, H = 356, pad = { left: 56, right: 30, top: 24, bottom: 48 };
    const xMax = 4.1, yMax = 5.2;
    const px = (x) => pad.left + (x / xMax) * (W - pad.left - pad.right);
    const py = (y) => H - pad.bottom - (y / yMax) * (H - pad.top - pad.bottom);
    const byWord = {};
    data.vectors.forEach((v) => { byWord[v.word] = v; });

    let grid = '';
    for (let x = 0; x <= 4; x += 1) {
      grid += '<line class="emb-grid-line" x1="' + px(x) + '" y1="' + py(0) + '" x2="' + px(x) + '" y2="' + py(yMax) + '"/>';
      grid += '<text class="emb-tick" x="' + px(x) + '" y="' + (H - pad.bottom + 18) + '" text-anchor="middle">' + x + '</text>';
    }
    for (let y = 0; y <= 5; y += 1) {
      grid += '<line class="emb-grid-line" x1="' + px(0) + '" y1="' + py(y) + '" x2="' + px(xMax) + '" y2="' + py(y) + '"/>';
      grid += '<text class="emb-tick" x="' + (pad.left - 12) + '" y="' + (py(y) + 4) + '" text-anchor="end">' + y + '</text>';
    }

    const king = byWord.king, queen = byWord.queen, man = byWord.man, woman = byWord.woman;
    const guides = '<line class="emb-guide" x1="' + px(king.x) + '" y1="' + py(king.y) + '" x2="' + px(queen.x) + '" y2="' + py(queen.y) + '"/>' +
      '<line class="emb-guide" x1="' + px(man.x) + '" y1="' + py(man.y) + '" x2="' + px(woman.x) + '" y2="' + py(woman.y) + '"/>' +
      '<line class="emb-rel-arrow" x1="' + px(king.x) + '" y1="' + py(king.y) + '" x2="' + px(king.x) + '" y2="' + py(king.y) + '" marker-end="url(#embArrow)"/>';

    const points = data.vectors.map((v) => {
      const special = ['king', 'queen', 'man', 'woman'].indexOf(v.word) !== -1;
      const cx = px(v.x), cy = py(v.y);
      return '<g class="emb-point' + (special ? ' special' : '') + '">' +
        '<line class="emb-origin-line" x1="' + px(0) + '" y1="' + py(0) + '" x2="' + cx + '" y2="' + cy + '"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (special ? 6 : 4.5) + '"/>' +
        '<text class="emb-point-label" x="' + (cx + 10) + '" y="' + (cy - 7) + '">' + esc(v.word) + '</text>' +
        '<text class="emb-point-coord" x="' + (cx + 10) + '" y="' + (cy + 9) + '">(' + v.x + ', ' + v.y + ')</text>' +
        '</g>';
    }).join('');

    const arrowStartX = px(king.x) + 14, arrowEndX = px(queen.x) - 14, arrowY = py(king.y) - 38;
    const arrows = '<defs><marker id="embArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b"/></marker></defs>' +
      '<line class="emb-rel-arrow" x1="' + arrowStartX + '" y1="' + arrowY + '" x2="' + arrowEndX + '" y2="' + arrowY + '" marker-end="url(#embArrow)"/>' +
      '<line class="emb-rel-arrow" x1="' + (px(man.x) + 14) + '" y1="' + (py(man.y) - 32) + '" x2="' + (px(woman.x) - 14) + '" y2="' + (py(woman.y) - 32) + '" marker-end="url(#embArrow)"/>' +
      '<text class="emb-arrow-label" x="' + ((arrowStartX + arrowEndX) / 2) + '" y="' + (arrowY - 8) + '" text-anchor="middle">same step: − man + woman</text>';

    return '<svg class="emb-plot" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Hand-crafted 2D embedding illustration with man, woman, king, queen, prince and princess">' +
      grid +
      '<line class="emb-axis" x1="' + px(0) + '" y1="' + py(0) + '" x2="' + px(xMax) + '" y2="' + py(0) + '"/>' +
      '<line class="emb-axis" x1="' + px(0) + '" y1="' + py(0) + '" x2="' + px(0) + '" y2="' + py(yMax) + '"/>' +
      '<text class="emb-axis-label" x="' + ((pad.left + W - pad.right) / 2) + '" y="' + (H - 8) + '" text-anchor="middle">Dimension 1 (hand-chosen) →</text>' +
      '<text class="emb-axis-label" transform="translate(15 ' + ((pad.top + H - pad.bottom) / 2) + ') rotate(-90)" text-anchor="middle">Dimension 2 (hand-chosen) →</text>' +
      guides + points + arrows +
      '</svg>';
  }

  function renderIllustrative(data) {
    const byWord = {};
    data.vectors.forEach((v) => { byWord[v.word] = v; });
    const rows = data.vectors.map((v) =>
      '<tr><td class="strong">' + esc(v.word) + '</td><td class="num">' + v.x.toFixed(1) + '</td><td class="num">' + v.y.toFixed(1) + '</td></tr>'
    ).join('');
    els.illus.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-amber"><span class="tag-dot"></span>Hand-crafted educational example</span>' +
        '<span class="badge-soft badge-neutral">6 words · 2 dimensions</span>' +
      '</div>' +
      '<div class="split-60-40">' +
        '<div class="matrix-card" style="padding:8px 10px 4px;">' + buildEmbeddingSvg(data) + '</div>' +
        '<div>' +
          '<div class="result-block-title" style="margin-bottom:8px;"><span>Manual 2D vectors</span><span class="count">chosen by a teacher</span></div>' +
          '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Word</th><th class="num">x</th><th class="num">y</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
          '<div class="formula-box" style="margin-top:11px; padding:14px 15px;">' +
            '<span class="formula-label">Why the geometry works here</span>' +
            '<div class="formula-text" style="font-size:.82rem;">king(1, 4.5) − man(1, 2) + woman(3, 2)<br>= (' + data.relation.computed[0].toFixed(1) + ', ' + data.relation.computed[1].toFixed(1) + ') = queen(' + byWord.queen.x.toFixed(1) + ', ' + byWord.queen.y.toFixed(1) + ')</div>' +
            '<div class="formula-sub">The step from man to woman equals the step from king to queen in these hand-chosen coordinates.</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="callout illustrative" style="margin-top:12px;">' + NLP.icon('eye') + '<div><span class="callout-title">Illustrative only — not trained embeddings</span>' + esc(data.note) + '</div></div>';
  }

  // ---------------------------------------------------------------------
  // Pretrained GloVe lookup
  // ---------------------------------------------------------------------
  function renderVectorChart(data) {
    const canvas = document.getElementById('embVectorChart');
    if (!canvas) return;
    const values = data.vector || [];
    const colors = NLP.themeColors();
    NLP.makeChart(canvas, {
      type: 'bar',
      data: {
        labels: values.map((_, index) => 'd' + (index + 1)),
        datasets: [{
          label: 'Learned value',
          data: values,
          backgroundColor: values.map((v) => v >= 0 ? 'rgba(99, 102, 241, .78)' : 'rgba(225, 29, 72, .72)'),
          hoverBackgroundColor: values.map((v) => v >= 0 ? '#6366f1' : '#e11d48'),
          borderRadius: 2,
          borderSkipped: false,
          barPercentage: 0.86,
          categoryPercentage: 0.92
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450 },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => 'Dimension ' + (items[0].dataIndex + 1) + ' of ' + values.length,
              label: (ctx) => ' value = ' + Number(ctx.parsed.y).toFixed(4)
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: colors.text3, font: { size: 9 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 25 }, border: { display: false } },
          y: { grid: { color: colors.grid }, ticks: { color: colors.text2, font: { size: 10 } }, border: { display: false } }
        }
      }
    });
  }

  function renderLookup(data) {
    lastLookup = data;
    const previewCells = data.preview.map((value, index) =>
      '<div class="dim-cell ' + (value >= 0 ? 'pos' : 'neg') + '">' +
        '<span class="dim-index">d' + (index + 1) + '</span>' +
        '<span class="dim-value">' + (value >= 0 ? '+' : '−') + Math.abs(value).toFixed(4) + '</span>' +
      '</div>'
    ).join('');

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.model) + '</span>' +
        '<span class="badge-soft badge-neutral">' + data.dimensions + ' dimensions</span>' +
      '</div>' +
      '<div class="emb-word-hero">' +
        '<div><span class="kicker">Word vector</span><h3>' + esc(data.word) + '</h3><p>Stored as ' + data.dimensions + ' learned floating-point numbers in Python.</p></div>' +
        '<div class="metric-grid" style="grid-template-columns:repeat(3,minmax(0,1fr)); flex:1 1 300px;">' +
          '<div class="metric-tile"><span class="metric-label">Dimensions</span><span class="metric-value">' + data.dimensions + '</span><span class="metric-sub">not human-labelled</span></div>' +
          '<div class="metric-tile"><span class="metric-label">L2 norm ‖v‖</span><span class="metric-value">' + data.norm.toFixed(3) + '</span><span class="metric-sub">vector length</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Closest word</span><span class="metric-value" style="font-size:1.02rem;">' + esc(data.neighbors[0].word) + '</span><span class="metric-sub">' + data.neighbors[0].similarity.toFixed(3) + ' cosine</span></div>' +
        '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>First 10 of ' + data.dimensions + ' vector values</span><span class="count">Preview · rounded to 4 decimals</span></div>' +
        '<div class="dim-grid">' + previewCells + '</div>' +
        '<div class="small-note" style="margin-top:8px;">Each cell is one learned dimension. Positive values are indigo, negative values are rose. None of these dimensions has a fixed human-readable name.</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Vector visualization · all ' + data.dimensions + ' dimensions</span><span class="count">Bar height = learned value</span></div>' +
        '<div class="matrix-card" style="padding:12px 12px 8px;"><div style="height:236px; position:relative;"><canvas id="embVectorChart" role="img" aria-label="Bar chart of all 50 GloVe vector values for ' + esc(data.word) + '"></canvas></div></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Most similar words to “' + esc(data.word) + '”</span><span class="count">Cosine similarity in the same 50-D space</span></div>' +
        '<div class="split-60-40">' +
          '<div>' + NLP.rankBars(data.neighbors.map((n) => ({ word: n.word, score: n.similarity })), { digits: 3, showRank: true }) + '</div>' +
          '<div class="callout measured">' + NLP.icon('check-circle') + '<div><span class="callout-title">Real pretrained result</span>' + esc(data.note) + '<br><span class="small-note" style="display:block;margin-top:5px;">Model: ' + esc(data.model) + ' · ' + esc(data.corpus) + ' · ' + Number(data.vocab_size).toLocaleString() + ' words.</span></div></div>' +
        '</div>' +
      '</div>';
    NLP.clearLoading(els.result);
    renderVectorChart(data);
  }

  function placeholderResult() {
    els.result.innerHTML = '<div class="matrix-card" style="padding:0;">' + NLP.emptyHtml('Load the pretrained GloVe model above, then inspect a word to see its real 50-dimensional vector and nearest neighbours.', 'layers') + '</div>';
  }

  function updateBanner() {
    if (!els.banner) return;
    const model = NLP.model || {};
    const state = modelError ? 'error' : (model.state || (model.loaded ? 'loaded' : model.loading ? 'loading' : 'not_loaded'));
    els.banner.setAttribute('data-state', state);
    if (state === 'loaded') {
      els.bannerIcon.innerHTML = NLP.icon('check-circle');
      els.bannerTitle.textContent = 'Pretrained GloVe is loaded and ready';
      els.bannerDesc.textContent = (model.vocab_size || 400000).toLocaleString() + ' words × ' + (model.vector_size || 50) + ' dimensions · ' + (model.model || 'glove-wiki-gigaword-50') + ' · cached in memory.';
      els.loadBtn.style.display = 'none';
      els.loadBtn.disabled = true;
    } else if (state === 'loading') {
      els.bannerIcon.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span>';
      els.bannerTitle.textContent = 'Loading pretrained GloVe…';
      els.bannerDesc.textContent = 'Loading glove-wiki-gigaword-50. The first run may take up to a minute; later lookups are immediate.';
      els.loadBtn.style.display = 'inline-flex';
      els.loadBtn.disabled = true;
      els.loadBtn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Loading GloVe…</span>';
    } else if (state === 'error') {
      els.bannerIcon.innerHTML = NLP.icon('alert');
      els.bannerTitle.textContent = 'Pretrained GloVe could not be loaded';
      els.bannerDesc.textContent = 'Check your connection or run download_assets.py, then try again. The illustrative example above still works offline.';
      els.loadBtn.style.display = 'inline-flex';
      els.loadBtn.disabled = false;
      els.loadBtn.innerHTML = NLP.icon('refresh') + ' Try loading again';
    } else {
      els.bannerIcon.innerHTML = NLP.icon('layers');
      els.bannerTitle.textContent = 'Pretrained GloVe is not loaded yet';
      els.bannerDesc.textContent = 'Load the 66 MB model once; Python keeps it cached in memory for the rest of this session.';
      els.loadBtn.style.display = 'inline-flex';
      els.loadBtn.disabled = false;
      els.loadBtn.innerHTML = NLP.icon('download') + ' Load pretrained GloVe';
    }
  }

  async function runLookup(options) {
    const opts = options || {};
    if (lookupBusy) return;
    const word = (els.word.value || '').trim().toLowerCase();
    if (!word) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter a word to inspect, for example: student.' });
      return;
    }
    lookupBusy = true;
    try {
      if (!NLP.model || !NLP.model.loaded) {
        NLP.showLoading(els.result, 'Loading pretrained GloVe…', 'The first load can take up to a minute. Python will reuse this cached model for every later request.');
        try {
          await NLP.loadModel();
          modelError = null;
        } catch (err) {
          modelError = err;
          updateBanner();
          throw err;
        }
      }
      if (!opts.quiet) NLP.showLoading(els.result, 'Reading the GloVe vector for “' + word + '”…', 'Fetching 50 real dimensions and computing nearest neighbours.');
      const data = await NLP.api('/api/embeddings', { action: 'lookup', word: word });
      modelError = null;
      renderLookup(data);
      await NLP.markComplete('embeddings');
    } catch (err) {
      NLP.showError(els.result, err, {
        onSuggestion: (suggestion) => { els.word.value = suggestion; runLookup(); }
      });
    } finally {
      lookupBusy = false;
    }
  }

  async function loadModelAndLookup() {
    if (lookupBusy) return;
    modelError = null;
    els.modelError.innerHTML = '';
    try {
      await NLP.loadModel();
      updateBanner();
      if (!lastLookup) runLookup({ quiet: true });
    } catch (err) {
      modelError = err;
      updateBanner();
      NLP.showError(els.modelError, err);
    }
  }

  async function loadIllustrative() {
    NLP.showLoading(els.illus, 'Loading the illustrative example…', '', true);
    try {
      const data = await NLP.api('/api/embeddings', { action: 'illustrative' });
      renderIllustrative(data);
    } catch (err) {
      NLP.showError(els.illus, err);
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    grab();
    if (!els.illus) return;
    const chips = NLP.samples.embeddings_chips || ['student', 'doctor', 'mango'];
    els.word.value = NLP.samples.embeddings_word || 'student';
    els.chips.innerHTML = chips.map((word) => '<button type="button" class="chip-btn" data-emb-chip="' + esc(word) + '">' + esc(word) + '</button>').join('');
    NLP.$$('[data-emb-chip]', els.chips).forEach((chip) => chip.addEventListener('click', () => {
      els.word.value = chip.getAttribute('data-emb-chip');
      runLookup();
    }));
    els.loadBtn.addEventListener('click', loadModelAndLookup);
    els.lookupBtn.addEventListener('click', () => runLookup());
    els.word.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); runLookup(); } });
    document.addEventListener('nlp:theme', () => { if (lastLookup) renderVectorChart(lastLookup); });
    document.addEventListener('nlp:model-status', () => { updateBanner(); });

    updateBanner();
    placeholderResult();
    await loadIllustrative();

    if (NLP.model && NLP.model.loaded && !hasAutoLookedUp) {
      hasAutoLookedUp = true;
      runLookup({ quiet: true });
    }
  });
})();
