/* Module 6 — GloVe: co-occurrence matrix demo + pretrained similarity */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let currentData = null;
  let highlightWord = null;
  const els = {};

  function grab() {
    els.sentences = document.getElementById('gloveSentences');
    els.window = document.getElementById('gloveWindow');
    els.stop = document.getElementById('gloveStopwords');
    els.run = document.getElementById('gloveRunBtn');
    els.reset = document.getElementById('gloveResetBtn');
    els.result = document.getElementById('gloveResult');
    els.preWords = document.getElementById('glovePretrainedWords');
    els.preBtn = document.getElementById('glovePretrainedBtn');
    els.preResult = document.getElementById('glovePretrainedResult');
  }

  // ---------------------------------------------------------------------
  // Co-occurrence matrix
  // ---------------------------------------------------------------------
  function renderMatrixResult(data) {
    currentData = data;
    const vocab = data.vocab;
    if (!highlightWord || vocab.indexOf(highlightWord) === -1) {
      highlightWord = vocab.indexOf('apple') !== -1 ? 'apple' : vocab[0];
    }
    const highlightIndex = vocab.indexOf(highlightWord);
    const matrixRows = vocab.map((word, i) => ({ label: word, values: data.matrix[i] }));
    const maxCell = Math.max.apply(null, data.matrix.flat().concat([1]));
    const chips = vocab.map((word) =>
      '<button type="button" class="chip-btn' + (word === highlightWord ? ' active' : '') + '" data-glove-word="' + esc(word) + '">' + esc(word) + '</button>'
    ).join('');

    const row = data.matrix[highlightIndex] || [];
    const related = vocab.map((word, i) => ({ word: word, count: row[i] })).filter((item) => item.word !== highlightWord && item.count > 0)
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
    const relatedTotal = related.reduce((sum, item) => sum + item.count, 0);
    const highlightHtml = related.length
      ? '<div class="glove-related-head"><strong>“' + esc(highlightWord) + '” co-occurs directly with:</strong><span class="badge-soft badge-neutral">' + relatedTotal + ' neighbour link' + (relatedTotal === 1 ? '' : 's') + ' · ' + related.length + ' word' + (related.length === 1 ? '' : 's') + '</span></div>' +
        NLP.rankBars(related.map((item) => ({ word: item.word, score: item.count, valueText: item.count + ' ×' })), { digits: 0, max: related[0].count })
      : '<div class="inline-alert">' + NLP.icon('info') + '<div><strong>' + esc(highlightWord) + '</strong> has no direct co-occurrence links in this matrix. Try a larger window, fewer stop words, or more sentences.</div></div>';

    const pairRows = data.top_pairs.map((pair) =>
      '<tr><td class="strong">' + esc(pair.a) + ' <span class="muted">↔</span> ' + esc(pair.b) + '</td><td class="num"><strong>' + pair.count + '</strong></td><td class="num">' + (pair.count * 2) + '</td></tr>'
    ).join('');

    const similarCards = data.similar_rows.length ? data.similar_rows.map((item, index) =>
      '<div class="similar-card' + (index === 0 ? ' top' : '') + '">' +
        '<div class="sc-top"><strong>' + esc(item.a) + ' <span class="muted" style="font-weight:400;">↔</span> ' + esc(item.b) + '</strong><span class="badge-soft">' + item.similarity.toFixed(3) + '</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + NLP.clamp(item.similarity * 100, 0, 100) + '%"></div></div>' +
        '<div class="sc-line"><span class="small-note">Shared contexts:</span> ' +
          (item.shared_contexts.length ? item.shared_contexts.map((ctx) => '<span class="chip-static">' + esc(ctx.word) + ' <b>' + ctx.a_count + ' &amp; ' + ctx.b_count + '</b></span>').join(' ') : '<span class="small-note">none</span>') +
        '</div>' +
        '<div class="small-note">Direct co-occurrence between them: <strong>' + item.direct_cooccurrence + '</strong></div>' +
      '</div>'
    ).join('') : NLP.emptyHtml('No two words share a context word in this matrix yet.', 'grid');

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft"><span class="tag-dot"></span>Computed in Python</span>' +
        '<span class="badge-soft badge-amber">Raw count matrix — not trained GloVe</span>' +
        '<span class="badge-soft badge-neutral">Window = ' + data.window + '</span>' +
        (data.ignore_stopwords ? '<span class="badge-soft badge-neutral">Stop words removed</span>' : '') +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Vocabulary</span><span class="metric-value">' + data.vocabulary_size + '</span><span class="metric-sub">unique words = matrix size</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Words counted</span><span class="metric-value">' + data.total_words + '</span><span class="metric-sub">across ' + data.sentences.length + ' sentence' + (data.sentences.length === 1 ? '' : 's') + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Co-occurrence links</span><span class="metric-value">' + data.total_cooccurrences + '</span><span class="metric-sub">ordered neighbour counts</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Matrix density</span><span class="metric-value">' + data.density_percent + '%</span><span class="metric-sub">' + data.nonzero_cells + ' of ' + data.total_cells + ' cells non-zero</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Word × word co-occurrence matrix</span><span class="count">Click a word below to highlight it</span></div>' +
        '<div class="glove-highlight-bar"><span class="small-note">Highlight related words for:</span><div class="chip-row" id="gloveHighlightChips">' + chips + '</div></div>' +
        '<div class="matrix-card">' + NLP.heatmap({ columns: vocab, rows: matrixRows, rgb: '13, 148, 136', highlight: highlightIndex, highlightAxis: 'both', compact: vocab.length > 10 }) +
          '<div class="matrix-foot"><span class="small-note">Row = word whose window we looked from · Column = neighbour word · Diagonal is always 0.</span><div class="heat-legend"><span>0</span><span class="heat-scale" style="background:linear-gradient(90deg,var(--surface-3),rgba(13,148,136,.92));"></span><span>' + maxCell + '</span></div></div>' +
        '</div>' +
        '<div class="glove-related-box" id="gloveHighlightInfo">' + highlightHtml + '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Similar co-occurrence rows</span><span class="count">Cosine similarity between rows of the matrix</span></div>' +
        '<div class="similar-grid">' + similarCards + '</div>' +
        '<div class="callout info" style="margin-top:12px;">' + NLP.icon('bulb') + '<div><span class="callout-title">Why this is the GloVe intuition</span>When two words have similar rows, they appear around the same kinds of words. GloVe turns such global statistics into dense vectors — so words with similar rows end up close in vector space. <strong>Apple and mango never appear in the same sentence above, yet they share every context.</strong></div></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Frequent co-occurring pairs</span><span class="count">Symmetric counts · ' + data.top_pairs.length + ' of ' + data.nonzero_cells / 2 + ' unique pair' + (data.nonzero_cells / 2 === 1 ? '' : 's') + '</span></div>' +
        '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Pair</th><th class="num">Window links (one direction)</th><th class="num">Total ordered counts</th></tr></thead><tbody>' + (pairRows || '<tr><td colspan="3" class="muted">No co-occurring pairs yet.</td></tr>') + '</tbody></table></div>' +
      '</div>' +

      '<div class="callout illustrative" style="margin-top:14px;">' + NLP.icon('alert') + '<div><span class="callout-title">Remember: this is a count matrix, not a trained GloVe model</span>' + esc(data.note) + '</div></div>';

    NLP.$$('[data-glove-word]', els.result).forEach((chip) => {
      chip.addEventListener('click', () => {
        highlightWord = chip.getAttribute('data-glove-word');
        renderMatrixResult(currentData);
      });
    });
    NLP.clearLoading(els.result);
  }

  async function runCooccurrence() {
    const raw = (els.sentences.value || '').trim();
    if (!raw) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter at least one sentence to build a co-occurrence matrix.' });
      return;
    }
    NLP.showLoading(els.result, 'Counting co-occurrences with Python…', 'Tokenizing sentences and counting neighbours within a window of ' + els.window.value + '.');
    try {
      const data = await NLP.api('/api/glove', {
        action: 'cooccurrence',
        sentences: raw,
        window: Number(els.window.value),
        ignore_stopwords: !!els.stop.checked
      });
      currentData = data;
      highlightWord = null;
      renderMatrixResult(data);
      await NLP.markComplete('glove');
    } catch (err) {
      NLP.showError(els.result, err);
    }
  }

  // ---------------------------------------------------------------------
  // Pretrained GloVe comparison
  // ---------------------------------------------------------------------
  function renderPretrained(data) {
    const words = data.words;
    const matrixRows = words.map((word, i) => ({ label: word, values: data.matrix[i] }));
    const pairs = data.pairs || [];
    const pairHtml = pairs.map((pair) =>
      '<div class="hbar-item">' +
        '<div class="hbar-top"><strong class="hbar-word">' + esc(pair.a) + ' <span class="muted" style="font-weight:400;">↔</span> ' + esc(pair.b) + '</strong><span class="hbar-score">' + pair.similarity.toFixed(3) + '</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + NLP.clamp(Math.max(0, pair.similarity) * 100, 0, 100) + '%"></div></div>' +
      '</div>'
    ).join('');

    els.preResult.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.model) + '</span>' +
        '<span class="badge-soft badge-neutral">' + data.dimensions + ' dimensions</span>' +
      '</div>' +
      '<div class="split-60-40">' +
        '<div>' +
          '<div class="result-block-title" style="margin-bottom:8px;"><span>Cosine similarity matrix</span><span class="count">1.000 on the diagonal = same vector</span></div>' +
          '<div class="matrix-card">' + NLP.heatmap({ columns: words, rows: matrixRows, rgb: '13, 148, 136', highlightAxis: 'both', compact: words.length > 6 }) +
            '<div class="matrix-foot"><span class="small-note">Real cosine similarities between ' + data.dimensions + '-dimensional GloVe vectors.</span><div class="heat-legend"><span>0</span><span class="heat-scale" style="background:linear-gradient(90deg,var(--surface-3),rgba(13,148,136,.92));"></span><span>1</span></div></div>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<div class="result-block-title" style="margin-bottom:8px;"><span>Pairs ranked by similarity</span><span class="count">' + pairs.length + ' pair' + (pairs.length === 1 ? '' : 's') + '</span></div>' +
          '<div class="hbar-list">' + pairHtml + '</div>' +
          '<div class="callout measured" style="margin-top:12px;">' + NLP.icon('check-circle') + '<div><span class="callout-title">Actual pretrained model result</span>' + esc(data.note) + '<br><span class="small-note" style="display:block;margin-top:5px;">Trained on ' + esc(data.corpus) + ' · ' + Number(data.vocab_size).toLocaleString() + ' words. These scores reflect that large corpus, not the four sentences in the count-matrix lab.</span></div></div>' +
        '</div>' +
      '</div>';
    NLP.clearLoading(els.preResult);
  }

  async function runPretrained() {
    const raw = (els.preWords.value || '').trim();
    if (!raw) {
      NLP.showError(els.preResult, { code: 'VALIDATION_ERROR', message: 'Enter 2 to 8 words separated by commas, for example: apple, mango, drink, juice.' });
      return;
    }
    NLP.showLoading(els.preResult, 'Comparing real GloVe vectors…', 'Loading the pretrained model if needed, then computing cosine similarities in Python.');
    try {
      if (!NLP.model || !NLP.model.loaded) {
        await NLP.loadModel();
      }
      const data = await NLP.api('/api/glove', { action: 'pretrained', words: raw });
      renderPretrained(data);
    } catch (err) {
      NLP.showError(els.preResult, err, {
        onSuggestion: (suggestion) => {
          const missing = (err.details && err.details.missing) || [];
          const first = missing.length ? missing[0] : null;
          const firstMissing = typeof first === 'string' ? first : (first && first.word) || null;
          let words = raw.split(',').map((w) => w.trim()).filter(Boolean);
          if (firstMissing) {
            let replaced = false;
            words = words.map((w) => { if (!replaced && w.toLowerCase() === firstMissing) { replaced = true; return suggestion; } return w; });
          } else { words = [suggestion]; }
          els.preWords.value = words.join(', ');
          runPretrained();
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.sentences) return;
    els.sentences.value = (NLP.samples.glove || []).join('\n');
    els.preWords.value = (NLP.samples.glove_words || ['apple', 'mango', 'drink', 'juice']).join(', ');
    els.run.addEventListener('click', () => NLP.withButton(els.run, 'Counting…', runCooccurrence));
    els.window.addEventListener('change', () => runCooccurrence());
    els.stop.addEventListener('change', () => runCooccurrence());
    els.reset.addEventListener('click', () => {
      els.sentences.value = (NLP.samples.glove || []).join('\n');
      els.window.value = '2';
      els.stop.checked = false;
      els.run.click();
    });
    els.preBtn.addEventListener('click', () => NLP.withButton(els.preBtn, 'Comparing…', runPretrained));
    els.preResult.innerHTML = '<div class="matrix-card" style="padding:0; margin-top:14px;">' + NLP.emptyHtml('Press “Compare with GloVe” to measure real pretrained similarities for your words.', 'globe') + '</div>';
    runCooccurrence();
  });
})();
