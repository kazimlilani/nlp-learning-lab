/* Practical Lab — bring your own corpus and run all Week 11 tools */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  const state = {
    samples: [],
    activeLabel: 'Pakistan campus life',
    appliedText: '',
    appliedSentences: [],
    ctxTargetsLoaded: false,
    lastSim: null
  };
  const els = {};

  function $(id) { return document.getElementById(id); }
  function emptyCard(message, icon) { return '<div class="matrix-card" style="padding:0; margin-top:12px;">' + NLP.emptyHtml(message, icon) + '</div>'; }
  function splitSentences(text) { return String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean); }

  function grab() {
    els.corpus = $('labCorpus');
    els.sampleChips = $('labSampleChips');
    els.applyBtn = $('labApplyBtn');
    els.corpusStatus = $('labCorpusStatus');
    els.checklist = $('labChecklist');
    els.checklistProgress = $('labChecklistProgress');
    els.checklistBar = $('labChecklistBar');
    els.modelCard = document.querySelector('.lab-model-card');
    els.modelDot = $('labModelDot');
    els.modelText = $('labModelText');
    els.modelLoadBtn = $('labModelLoadBtn');
    els.embBanner = $('labEmbBanner');
    els.embBannerText = $('labEmbBannerText');
    els.embLoadBtn = $('labEmbLoadBtn');
    els.bowBtn = $('labBowBtn');
    els.bowResult = $('labBowResult');
    els.ctxTarget = $('labCtxTarget');
    els.ctxWindow = $('labCtxWindow');
    els.ctxBtn = $('labCtxBtn');
    els.ctxResult = $('labCtxResult');
    els.coWindow = $('labCoWindow');
    els.coStop = $('labCoStop');
    els.coBtn = $('labCoBtn');
    els.coResult = $('labCoResult');
    els.embWord = $('labEmbWord');
    els.embBtn = $('labEmbBtn');
    els.embResult = $('labEmbResult');
    els.simWord = $('labSimWord');
    els.simTop = $('labSimTop');
    els.simBtn = $('labSimBtn');
    els.simResult = $('labSimResult');
    els.anaPos1 = $('labAnaPos1');
    els.anaPos2 = $('labAnaPos2');
    els.anaNeg = $('labAnaNeg');
    els.anaBtn = $('labAnaBtn');
    els.anaResult = $('labAnaResult');
    els.cmpA = $('labCmpA');
    els.cmpB = $('labCmpB');
    els.cmpBtn = $('labCmpBtn');
    els.cmpResult = $('labCmpResult');
  }

  // ---------------------------------------------------------------------
  // Corpus + checklist
  // ---------------------------------------------------------------------
  function updateCorpusStatus(errorMessage) {
    const current = (els.corpus.value || '').trim();
    const sentences = splitSentences(current);
    if (errorMessage) {
      els.corpusStatus.innerHTML = '<div class="error-box" style="padding:10px 12px; font-size:.8rem;">' + NLP.icon('alert') + '<div>' + esc(errorMessage) + '</div></div>';
      return;
    }
    let html = '';
    if (!state.appliedText) {
      html = '<span class="badge-soft badge-amber">No corpus applied yet</span>';
    } else if (current !== state.appliedText) {
      html = '<span class="badge-soft badge-amber">Edits not applied yet</span> <span class="small-note">Active: ' + esc(state.activeLabel) + ' (' + state.appliedSentences.length + ' lines). Press “Use this text in the lab”.</span>';
    } else {
      html = '<span class="badge-soft badge-green">' + NLP.icon('check') + 'Active corpus</span> <span class="small-note">' + esc(state.activeLabel) + ' · ' + state.appliedSentences.length + ' sentence' + (state.appliedSentences.length === 1 ? '' : 's') + ' · ' + sentences.reduce((sum, s) => sum + s.split(/\s+/).filter(Boolean).length, 0) + ' words</span>';
    }
    els.corpusStatus.innerHTML = html;
  }

  function setPlaceholders() {
    state.lastSim = null;
    els.bowResult.innerHTML = emptyCard('Press “Generate Count Vectors” to run scikit-learn CountVectorizer on your active corpus.', 'rows');
    els.ctxResult.innerHTML = emptyCard('Choose a target word and press “Explore contexts” to see the company it keeps.', 'network');
    els.coResult.innerHTML = emptyCard('Press “Build co-occurrence matrix” to count which words appear within the chosen window.', 'grid');
    els.embResult.innerHTML = emptyCard('Inspect a word to see its real 50-dimensional GloVe vector and nearest neighbours.', 'layers');
    els.simResult.innerHTML = emptyCard('Press “Find similar words” to rank the nearest GloVe neighbours by cosine similarity.', 'target');
    els.anaResult.innerHTML = emptyCard('Press “Calculate analogy” to add two GloVe vectors, subtract one, and rank the five closest words.', 'calculator');
    els.cmpResult.innerHTML = emptyCard('Press “Compare words” to compute cosine similarity with the formula worked out step by step.', 'compare');
  }

  function resetContextTargets() {
    state.ctxTargetsLoaded = false;
    els.ctxTarget.innerHTML = '<option value="">Loading words…</option>';
  }

  function applyCorpus(markTask) {
    const raw = (els.corpus.value || '').trim();
    const sentences = splitSentences(raw);
    if (!raw || !sentences.length) {
      updateCorpusStatus('Enter at least one sentence before applying this corpus.');
      NLP.toast('Add at least one sentence, one per line.', { title: 'Empty corpus', type: 'warn' });
      return false;
    }
    if (sentences.length > 12) {
      updateCorpusStatus('Too many lines (' + sentences.length + '). This lab accepts at most 12 lines so every tool can run on your corpus.');
      NLP.toast('This lab accepts at most 12 lines. Remove some lines and apply again.', { title: 'Too many lines', type: 'warn' });
      return false;
    }
    const tooLong = sentences.find((s) => s.length > 500);
    if (tooLong) {
      updateCorpusStatus('One sentence is longer than 500 characters. Shorten it and try again.');
      NLP.toast('Keep each sentence under 500 characters.', { title: 'Sentence too long', type: 'warn' });
      return false;
    }
    state.appliedText = raw;
    state.appliedSentences = sentences;
    const match = state.samples.find((sample) => sample.text.trim() === raw);
    state.activeLabel = match ? match.label : 'Your custom corpus';
    updateCorpusStatus();
    setPlaceholders();
    resetContextTargets();
    const activeTab = document.querySelector('.lab-tab.active');
    if (activeTab && activeTab.getAttribute('data-lab-tab') === 'contexts') refreshContextTargets();
    if (markTask) {
      NLP.markLabTask('corpus');
      NLP.toast('Corpus applied (' + sentences.length + ' sentences). Pick any tool to explore it.', { title: 'Lab corpus updated', type: 'success', duration: 2800 });
    }
    return true;
  }

  function renderChecklist(progress) {
    const p = progress || NLP.progress || {};
    const completed = p.lab_tasks_completed || [];
    let count = 0;
    NLP.$$('#labChecklist li[data-lab-task]').forEach((item) => {
      const id = item.getAttribute('data-lab-task');
      const done = completed.indexOf(id) !== -1;
      if (done) count += 1;
      item.classList.toggle('done', done);
      const ic = item.querySelector('.lc-icon');
      if (ic) ic.innerHTML = NLP.icon(done ? 'check-circle' : 'circle');
    });
    const total = NLP.$$('#labChecklist li[data-lab-task]').length || 8;
    if (els.checklistProgress) els.checklistProgress.textContent = count + ' / ' + total;
    if (els.checklistBar) els.checklistBar.style.width = Math.round((count / total) * 100) + '%';
  }

  // ---------------------------------------------------------------------
  // Model helpers
  // ---------------------------------------------------------------------
  function updateLabModel() {
    const model = NLP.model || {};
    const stateName = model.state || (model.loaded ? 'loaded' : model.loading ? 'loading' : model.error && model.state === 'error' ? 'error' : 'not_loaded');
    if (els.modelCard) els.modelCard.setAttribute('data-state', stateName);
    if (stateName === 'loaded') {
      if (els.modelText) els.modelText.textContent = 'Ready: ' + Number(model.vocab_size || 400000).toLocaleString() + ' words × ' + (model.vector_size || 50) + ' dimensions, cached in Python memory.';
      if (els.modelLoadBtn) els.modelLoadBtn.style.display = 'none';
      if (els.embLoadBtn) els.embLoadBtn.style.display = 'none';
      if (els.embBanner) { els.embBanner.className = 'inline-alert measured'; els.embBanner.innerHTML = NLP.icon('check-circle') + '<div><strong>Pretrained GloVe is loaded.</strong> You can inspect vectors, find similar words, calculate analogies and compare words immediately.</div>'; }
    } else if (stateName === 'loading') {
      if (els.modelText) els.modelText.textContent = 'Loading pretrained GloVe… the first load can take up to a minute.';
      [els.modelLoadBtn, els.embLoadBtn].forEach((btn) => {
        if (!btn) return;
        btn.style.display = 'inline-flex'; btn.disabled = true;
        btn.dataset.busyLabel = '1';
        btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Loading GloVe…</span>';
      });
      if (els.embBanner) { els.embBanner.className = 'inline-alert'; els.embBanner.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><div>Loading pretrained GloVe… This happens once; Python then reuses the model for every tool.</div>'; }
    } else if (stateName === 'error') {
      if (els.modelText) els.modelText.textContent = 'GloVe could not be loaded. Check your connection or run download_assets.py, then try again.';
      [els.modelLoadBtn, els.embLoadBtn].forEach((btn) => {
        if (!btn) return;
        btn.style.display = 'inline-flex'; btn.disabled = false;
        btn.innerHTML = NLP.icon('refresh') + ' Try loading GloVe again';
      });
      if (els.embBanner) { els.embBanner.className = 'inline-alert'; els.embBanner.innerHTML = NLP.icon('alert') + '<div>Pretrained GloVe is unavailable right now. The first run needs the model cached or an internet connection. Run <code>python download_assets.py</code> in the project folder, then retry.</div>'; }
    } else {
      if (els.modelText) els.modelText.textContent = 'Not loaded yet. Embedding tools load it once when you use them.';
      [els.modelLoadBtn, els.embLoadBtn].forEach((btn) => {
        if (!btn) return;
        btn.style.display = 'inline-flex'; btn.disabled = false;
        btn.innerHTML = NLP.icon('download') + ' Load GloVe model';
      });
      if (els.embBanner) { els.embBanner.className = 'inline-alert measured'; els.embBanner.innerHTML = NLP.icon('layers') + '<div>Pretrained model not loaded yet. Loading it here also completes the “Load pretrained embeddings” checklist task.</div>'; }
    }
  }

  async function loadModelAndMark(resultTarget) {
    try {
      await NLP.loadModel();
      updateLabModel();
      await NLP.markLabTask('embeddings');
      if (resultTarget) resultTarget.innerHTML = '<div class="callout success" style="margin-top:12px;">' + NLP.icon('check-circle') + '<div><span class="callout-title">GloVe is ready</span>Now inspect a word above to see its 50-dimensional vector and nearest neighbours.</div></div>';
      return true;
    } catch (err) {
      updateLabModel();
      if (resultTarget) NLP.showError(resultTarget, err); else NLP.toast(err.message || 'Could not load GloVe.', { title: 'Model unavailable', type: 'error' });
      return false;
    }
  }

  async function ensureModelLoaded(container) {
    if (NLP.model && NLP.model.loaded) return;
    NLP.showLoading(container, 'Loading pretrained GloVe…', 'The first load can take up to a minute. Python caches the model for every later tool.');
    await NLP.loadModel();
    updateLabModel();
    await NLP.markLabTask('embeddings');
  }

  async function handleModelButton(button, resultTarget) {
    if ((button && button.disabled) || (button && button.dataset.nlpBusy === '1')) return;
    if (NLP.model && NLP.model.loaded) { updateLabModel(); return; }
    if (!button) { await loadModelAndMark(resultTarget); return; }
    if (button.dataset.originalHtml) return;
    button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Loading GloVe…</span>';
    try { await loadModelAndMark(resultTarget); }
    finally {
      button.disabled = false;
      if (!(NLP.model && NLP.model.loaded)) button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
      updateLabModel();
    }
  }

  // ---------------------------------------------------------------------
  // Tool 1: Count Vectors
  // ---------------------------------------------------------------------
  async function runBow() {
    if (!state.appliedText) { NLP.toast('Apply a corpus first.', { type: 'warn' }); return; }
    NLP.showLoading(els.bowResult, 'Counting words with CountVectorizer…', 'Running scikit-learn on your active corpus.');
    try {
      const data = await NLP.api('/api/bag-of-words', { sentences: state.appliedSentences });
      const terms = data.vocabulary_terms;
      const top = data.most_frequent.slice(0, 10);
      const rows = data.matrix.map((row, index) => ({ label: 'S' + (index + 1), values: row }));
      const vectors = data.vectors.map((v) =>
        '<tr><td><span class="bow-s-id">S' + (v.sentence_index + 1) + '</span></td><td>' + esc(v.sentence) + '</td><td class="num">' + v.total_words + '</td><td class="num">' + v.unique_terms + ' / ' + data.vocabulary_size + '</td><td><code>' + esc(v.sparse_notation) + '</code></td></tr>'
      ).join('');
      els.bowResult.innerHTML = '' +
        '<div class="result-summary"><span class="badge-soft"><span class="tag-dot"></span>Python · CountVectorizer</span><span class="badge-soft badge-neutral">' + esc(state.activeLabel) + '</span><span class="badge-soft badge-amber">' + data.sparsity_percent + '% sparse</span></div>' +
        '<div class="metric-grid">' +
          '<div class="metric-tile accent"><span class="metric-label">Sentences</span><span class="metric-value">' + data.document_count + '</span><span class="metric-sub">documents / rows</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Vocabulary</span><span class="metric-value">' + data.vocabulary_size + '</span><span class="metric-sub">unique terms</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Total word tokens</span><span class="metric-value">' + data.total_tokens + '</span><span class="metric-sub">' + data.average_words_per_sentence + ' per sentence</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Zero cells</span><span class="metric-value">' + data.sparsity_percent + '%</span><span class="metric-sub">' + data.zero_cells + ' of ' + data.total_cells + '</span></div>' +
        '</div>' +
        '<div class="result-block"><div class="result-block-title"><span>Document-term matrix &amp; word frequencies</span><span class="count">Darker cell = higher count</span></div>' +
          '<div class="split-60-40"><div class="matrix-card">' + NLP.heatmap({ columns: terms, rows: rows, rgb: '234, 88, 12', highlightAxis: 'both', compact: data.vocabulary_size > 10 }) +
          '<div class="matrix-foot"><span class="small-note">Rows: S1–S' + data.document_count + '. Columns: ' + data.vocabulary_size + ' vocabulary terms.</span><div class="heat-legend"><span>0</span><span class="heat-scale" style="background:linear-gradient(90deg,var(--surface-3),rgba(234,88,12,.9));"></span><span>' + Math.max.apply(null, data.matrix.flat().concat([1])) + '</span></div></div></div>' +
          '<div><div class="result-block-title" style="margin-bottom:8px;"><span>Top word frequencies</span><span class="count">' + (data.most_frequent.length > 10 ? 'top 10 of ' + data.most_frequent.length : 'all terms') + '</span></div>' +
          NLP.rankBars(top.map((item) => ({ word: item.term, score: item.count, valueText: item.count + ' ×' })), { digits: 0, max: top[0].count }) +
          '<div class="small-note" style="margin-top:9px;">' + esc(data.explanation) + '</div></div></div></div>' +
        '<div class="result-block"><div class="result-block-title"><span>Vector representation of each sentence</span><span class="count">Sparse notation lists only non-zero counts</span></div>' +
          '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>#</th><th>Sentence</th><th class="num">Words</th><th class="num">Non-zero</th><th>Sparse vector</th></tr></thead><tbody>' + vectors + '</tbody></table></div></div>';
      NLP.clearLoading(els.bowResult);
      await NLP.markLabTask('count_vectors');
    } catch (err) {
      NLP.showError(els.bowResult, err);
    }
  }

  // ---------------------------------------------------------------------
  // Tool 2: Word Contexts
  // ---------------------------------------------------------------------
  async function refreshContextTargets() {
    if (!state.appliedText) return;
    if (!state.ctxTargetsLoaded) els.ctxTarget.innerHTML = '<option value="">Loading words…</option>';
    try {
      const data = await NLP.api('/api/distributional', { sentences: state.appliedSentences });
      const available = data.available_targets || [];
      const previous = els.ctxTarget.value;
      const preferredList = ['doctor', 'teacher', 'student', 'university', 'hospital', 'mango', 'apple', 'bank', 'cricket'];
      const preferred = previous && available.indexOf(previous) !== -1 ? previous : (preferredList.find((w) => available.indexOf(w) !== -1) || available[0]);
      els.ctxTarget.innerHTML = available.map((w) => '<option value="' + esc(w) + '"' + (w === preferred ? ' selected' : '') + '>' + esc(w) + '</option>').join('');
      state.ctxTargetsLoaded = true;
    } catch (err) {
      els.ctxTarget.innerHTML = '<option value="">No content words</option>';
      state.ctxTargetsLoaded = false;
      if (!err || err.code !== 'VALIDATION_ERROR') { /* keep silent until a tool runs */ }
    }
  }

  async function runContexts() {
    if (!state.appliedText) { NLP.toast('Apply a corpus first.', { type: 'warn' }); return; }
    if (!state.ctxTargetsLoaded) await refreshContextTargets();
    const target = els.ctxTarget.value;
    if (!target) { NLP.showError(els.ctxResult, { code: 'VALIDATION_ERROR', message: 'No content words were found in your corpus for context analysis. Add sentences with nouns, verbs or adjectives.' }); return; }
    NLP.showLoading(els.ctxResult, 'Reading the company “' + target + '” keeps…', 'Computing context profiles in Python.');
    try {
      const data = await NLP.api('/api/distributional', { sentences: state.appliedSentences, target: target, window: Number(els.ctxWindow.value) });
      const topFreq = data.context_frequencies[0];
      const freqBars = NLP.rankBars(data.context_frequencies.slice(0, 8).map((f) => ({ word: f.word, score: f.count, valueText: f.count + ' × · ' + f.share_percent + '%' })), { digits: 0, max: topFreq.count });
      const similar = data.similar_words.length
        ? NLP.rankBars(data.similar_words.map((s) => ({ word: s.word, score: s.similarity, valueText: s.similarity.toFixed(3) + (s.shared_contexts.length ? ' · shares ' + s.shared_contexts.map((c) => c.word).join(', ') : '') })), { digits: 3, showRank: true })
        : NLP.emptyHtml('No other word shares a context word with “' + target + '” at this window.', 'network');
      const occRows = data.occurrences.map((occ, i) =>
        '<tr><td class="mono muted">' + (i + 1) + '</td><td><span class="bow-s-id">S' + occ.sentence_index + '</span> ' + esc(occ.sentence) + '</td><td>' + (occ.left.length ? occ.left.map((w) => '<span class="ctx-chip">' + esc(w) + '</span>').join(' ') : '<span class="muted">—</span>') + '</td><td>' + (occ.context_words.length ? occ.context_words.map((w) => '<span class="ctx-chip all">' + esc(w) + '</span>').join(' ') : '<span class="muted">none</span>') + '</td><td>' + (occ.right.length ? occ.right.map((w) => '<span class="ctx-chip">' + esc(w) + '</span>').join(' ') : '<span class="muted">—</span>') + '</td></tr>'
      ).join('');
      els.ctxResult.innerHTML = '' +
        '<div class="result-summary"><span class="badge-soft"><span class="tag-dot"></span>Python context profiles</span><span class="badge-soft badge-neutral">Target: ' + esc(data.target) + '</span><span class="badge-soft badge-neutral">Window ' + data.window + '</span></div>' +
        '<div class="metric-grid">' +
          '<div class="metric-tile accent"><span class="metric-label">Occurrences</span><span class="metric-value">' + data.occurrence_count + '</span><span class="metric-sub">of “' + esc(data.target) + '”</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Unique contexts</span><span class="metric-value">' + data.unique_context_words + '</span><span class="metric-sub">different neighbour words</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Context links</span><span class="metric-value">' + data.total_context_occurrences + '</span><span class="metric-sub">total surrounding words</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Top context</span><span class="metric-value" style="font-size:1.1rem;">' + esc(topFreq.word) + ' ×' + topFreq.count + '</span><span class="metric-sub">' + topFreq.share_percent + '% of links</span></div>' +
        '</div>' +
        '<div class="result-block"><div class="result-block-title"><span>Contexts around “' + esc(data.target) + '”</span><span class="count">Frequency table &amp; similar profiles</span></div>' +
          '<div class="split-60-40"><div><div class="result-block-title" style="margin-bottom:7px;"><span>Context frequency</span></div>' + (freqBars || NLP.emptyHtml('No context words found.', 'network')) +
          '<div class="result-block-title" style="margin:13px 0 7px;"><span>Words with similar context profiles</span><span class="count">cosine of context counts</span></div>' + similar + '</div>' +
          '<div class="matrix-card" style="padding:0;"><div class="small-note" style="padding:11px 13px; border-bottom:1px solid var(--border);"><strong>How to read this:</strong> we remove common stop words, take up to ' + data.window + ' content words on each side of “' + esc(data.target) + '”, and count the neighbours. Similar context profiles suggest related meaning.</div>' +
          '<div style="padding:11px 13px;"><div class="result-block-title" style="margin-bottom:7px;"><span>Occurrences</span></div><div class="table-wrap"><table class="data-table compact"><thead><tr><th>#</th><th>Sentence</th><th>Left</th><th>All contexts</th><th>Right</th></tr></thead><tbody>' + occRows + '</tbody></table></div></div></div></div></div>';
      NLP.clearLoading(els.ctxResult);
      await NLP.markLabTask('contexts');
    } catch (err) {
      refreshContextTargets();
      NLP.showError(els.ctxResult, err);
    }
  }

  // ---------------------------------------------------------------------
  // Tool 3: Co-occurrence
  // ---------------------------------------------------------------------
  async function runCooccurrence() {
    if (!state.appliedText) { NLP.toast('Apply a corpus first.', { type: 'warn' }); return; }
    NLP.showLoading(els.coResult, 'Counting co-occurrences in Python…', 'Building a symmetric word × word matrix for your corpus.');
    try {
      const data = await NLP.api('/api/glove', { action: 'cooccurrence', sentences: state.appliedSentences, window: Number(els.coWindow.value), ignore_stopwords: !!els.coStop.checked });
      const vocab = data.vocab;
      const rows = vocab.map((word, i) => ({ label: word, values: data.matrix[i] }));
      const maxCell = Math.max.apply(null, data.matrix.flat().concat([1]));
      const pairBars = NLP.rankBars(data.top_pairs.slice(0, 8).map((p) => ({ word: p.a + ' ↔ ' + p.b, score: p.count, valueText: p.count + ' ×' })), { digits: 0, max: data.top_pairs.length ? data.top_pairs[0].count : 1 });
      const simRows = data.similar_rows.slice(0, 4).map((item, idx) =>
        '<div class="similar-card' + (idx === 0 ? ' top' : '') + '"><div class="sc-top"><strong>' + esc(item.a) + ' ↔ ' + esc(item.b) + '</strong><span class="badge-soft">' + item.similarity.toFixed(3) + '</span></div><div class="bar-track"><div class="bar-fill" style="width:' + NLP.clamp(item.similarity * 100, 0, 100) + '%"></div></div><div class="sc-line"><span class="small-note">Shared contexts:</span> ' + (item.shared_contexts.length ? item.shared_contexts.map((c) => '<span class="chip-static">' + esc(c.word) + '</span>').join(' ') : '<span class="small-note">none</span>') + '</div><div class="small-note">Direct co-occurrence: ' + item.direct_cooccurrence + '</div></div>'
      ).join('');
      els.coResult.innerHTML = '' +
        '<div class="result-summary"><span class="badge-soft"><span class="tag-dot"></span>Python co-occurrence matrix</span><span class="badge-soft badge-amber">Raw counts — not trained GloVe</span><span class="badge-soft badge-neutral">Window ' + data.window + '</span>' + (data.ignore_stopwords ? '<span class="badge-soft badge-neutral">Stop words removed</span>' : '') + '</div>' +
        '<div class="metric-grid">' +
          '<div class="metric-tile accent"><span class="metric-label">Vocabulary</span><span class="metric-value">' + data.vocabulary_size + '</span><span class="metric-sub">matrix size</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Words counted</span><span class="metric-value">' + data.total_words + '</span><span class="metric-sub">across ' + data.sentences.length + ' sentence' + (data.sentences.length === 1 ? '' : 's') + '</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Co-occurrence links</span><span class="metric-value">' + data.total_cooccurrences + '</span><span class="metric-sub">ordered neighbour counts</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Density</span><span class="metric-value">' + data.density_percent + '%</span><span class="metric-sub">' + data.nonzero_cells + ' non-zero cells</span></div>' +
        '</div>' +
        '<div class="result-block"><div class="result-block-title"><span>Co-occurrence matrix</span><span class="count">Diagonal = 0 · counts are symmetric</span></div>' +
          '<div class="split-60-40"><div class="matrix-card">' + NLP.heatmap({ columns: vocab, rows: rows, rgb: '13, 148, 136', highlightAxis: 'both', compact: vocab.length > 10 }) +
          '<div class="matrix-foot"><span class="small-note">Rows and columns follow the vocabulary of your corpus.</span><div class="heat-legend"><span>0</span><span class="heat-scale" style="background:linear-gradient(90deg,var(--surface-3),rgba(13,148,136,.92));"></span><span>' + maxCell + '</span></div></div></div>' +
          '<div><div class="result-block-title" style="margin-bottom:8px;"><span>Most frequent co-occurring pairs</span><span class="count">' + (data.top_pairs.length > 8 ? 'top 8 of ' + data.top_pairs.length : data.top_pairs.length + ' pair' + (data.top_pairs.length === 1 ? '' : 's')) + '</span></div>' + (pairBars || NLP.emptyHtml('No co-occurring pairs found. Try a larger window.', 'grid')) +
          '<div class="small-note" style="margin-top:9px;">' + esc(data.explanation) + '</div></div></div></div>' +
        '<div class="result-block"><div class="result-block-title"><span>Words with similar co-occurrence rows</span><span class="count">Cosine similarity between matrix rows</span></div>' +
          (simRows ? '<div class="similar-grid">' + simRows + '</div>' : NLP.emptyHtml('No two words share a context word yet.', 'grid')) +
          '<div class="callout illustrative" style="margin-top:11px;">' + NLP.icon('alert') + '<div><span class="callout-title">Count matrix ≠ trained GloVe</span>' + esc(data.note) + '</div></div></div>';
      NLP.clearLoading(els.coResult);
      await NLP.markLabTask('cooccurrence');
    } catch (err) {
      NLP.showError(els.coResult, err);
    }
  }

  // ---------------------------------------------------------------------
  // Tool 4: Embeddings
  // ---------------------------------------------------------------------
  function renderLabEmb(data) {
    const preview = data.preview.map((value, index) =>
      '<div class="dim-cell ' + (value >= 0 ? 'pos' : 'neg') + '"><span class="dim-index">d' + (index + 1) + '</span><span class="dim-value">' + (value >= 0 ? '+' : '−') + Math.abs(value).toFixed(4) + '</span></div>'
    ).join('');
    els.embResult.innerHTML = '' +
      '<div class="result-summary"><span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span><span class="badge-soft badge-neutral">' + esc(data.model) + '</span></div>' +
      '<div class="emb-word-hero"><div><span class="kicker">Pretrained vector</span><h3>' + esc(data.word) + '</h3><p>' + data.dimensions + ' learned dimensions · L2 norm ' + data.norm.toFixed(3) + '</p></div>' +
        '<div class="metric-grid" style="grid-template-columns:repeat(2,minmax(0,1fr)); flex:1 1 240px;">' +
          '<div class="metric-tile"><span class="metric-label">Dimensions</span><span class="metric-value">' + data.dimensions + '</span><span class="metric-sub">no fixed labels</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Closest word</span><span class="metric-value" style="font-size:1rem;">' + esc(data.neighbors[0].word) + '</span><span class="metric-sub">' + data.neighbors[0].similarity.toFixed(3) + ' cosine</span></div>' +
        '</div></div>' +
      '<div class="result-block"><div class="result-block-title"><span>First 10 of ' + data.dimensions + ' values</span><span class="count">rounded to 4 decimals</span></div><div class="dim-grid">' + preview + '</div></div>' +
      '<div class="result-block"><div class="result-block-title"><span>Nearest neighbours of “' + esc(data.word) + '”</span><span class="count">real GloVe similarity</span></div>' +
      NLP.rankBars(data.neighbors.map((n) => ({ word: n.word, score: n.similarity })), { digits: 3, showRank: true }) +
      '<div class="callout measured" style="margin-top:11px;">' + NLP.icon('check-circle') + '<div>' + esc(data.note) + '</div></div></div>';
    NLP.clearLoading(els.embResult);
  }

  async function runEmbeddingLookup() {
    const word = (els.embWord.value || '').trim().toLowerCase();
    if (!word) { NLP.showError(els.embResult, { code: 'VALIDATION_ERROR', message: 'Enter a word to inspect, for example: student.' }); return; }
    try {
      await ensureModelLoaded(els.embResult);
      NLP.showLoading(els.embResult, 'Reading the GloVe vector for “' + word + '”…', 'Fetching 50 real dimensions and nearest neighbours in Python.');
      const data = await NLP.api('/api/embeddings', { action: 'lookup', word: word });
      renderLabEmb(data);
      await NLP.markLabTask('embeddings');
    } catch (err) {
      NLP.showError(els.embResult, err, { onSuggestion: (sug) => { els.embWord.value = sug; runEmbeddingLookup(); } });
    }
  }

  // ---------------------------------------------------------------------
  // Tool 5: Similar words
  // ---------------------------------------------------------------------
  function renderLabSimChart(data) {
    const canvas = $('labSimChart');
    const box = $('labSimChartBox');
    if (!canvas) return;
    const rows = data.neighbors;
    if (box) box.style.height = Math.max(210, rows.length * 29 + 46) + 'px';
    const colors = NLP.themeColors();
    NLP.makeChart(canvas, {
      type: 'bar',
      data: { labels: rows.map((r) => '#' + r.rank + ' ' + r.word), datasets: [{ label: 'Cosine similarity', data: rows.map((r) => r.similarity), backgroundColor: rows.map((_, i) => i === 0 ? 'rgba(245,158,11,.9)' : 'rgba(8,145,178,.78)'), borderRadius: 6, borderSkipped: false, barPercentage: 0.74 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => ' cosine similarity = ' + Number(ctx.parsed.x).toFixed(4) } } },
        scales: { x: { suggestedMin: 0, suggestedMax: 1, grid: { color: colors.grid }, ticks: { color: colors.text2, font: { size: 10 } }, border: { display: false } }, y: { grid: { display: false }, ticks: { color: colors.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, border: { display: false } } }
      }
    });
  }

  function renderLabSim(data) {
    state.lastSim = data;
    const top = data.top_match;
    els.simResult.innerHTML = '' +
      '<div class="result-summary"><span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span><span class="badge-soft badge-neutral">Top ' + data.top_n + ' neighbours</span><span class="badge-soft badge-neutral">Query: ' + esc(data.word) + '</span></div>' +
      '<div class="sim-top-banner"><div><span class="kicker">Query word</span><h3>' + esc(data.word) + '</h3><p>‖v‖ = ' + data.vector_norm.toFixed(3) + ' · ' + data.dimensions + ' dimensions</p></div><div class="sim-top-match"><span class="metric-label">Closest word</span><strong>' + esc(top.word) + '</strong><span class="sim-top-score">' + top.similarity.toFixed(4) + ' <small>cosine</small></span></div></div>' +
      '<div class="split-60-40"><div id="labSimChartBox" class="matrix-card" style="padding:11px 11px 7px; min-height:210px;"><canvas id="labSimChart" role="img" aria-label="Bar chart of similar words for ' + esc(data.word) + '"></canvas></div>' +
      '<div><div class="table-wrap"><table class="data-table compact"><thead><tr><th>Rank</th><th>Word</th><th class="num">Cosine</th></tr></thead><tbody>' +
      data.neighbors.map((r) => '<tr' + (r.rank === 1 ? ' class="top-row"' : '') + '><td class="mono">#' + r.rank + '</td><td class="strong">' + esc(r.word) + '</td><td class="num">' + r.similarity.toFixed(4) + '</td></tr>').join('') +
      '</tbody></table></div><div class="small-note" style="margin-top:8px;">' + esc(data.ranking_note) + '</div></div></div>';
    NLP.clearLoading(els.simResult);
    renderLabSimChart(data);
  }

  async function runLabSimilar() {
    const word = (els.simWord.value || '').trim().toLowerCase();
    if (!word) { NLP.showError(els.simResult, { code: 'VALIDATION_ERROR', message: 'Enter a word to find similar words, for example: doctor.' }); return; }
    try {
      await ensureModelLoaded(els.simResult);
      NLP.showLoading(els.simResult, 'Finding nearest words for “' + word + '”…', 'Ranking 400,000 GloVe vectors by cosine similarity in Python.');
      const data = await NLP.api('/api/similarity', { action: 'neighbors', word: word, top_n: Number(els.simTop.value) });
      renderLabSim(data);
      await NLP.markLabTask('similar_words');
    } catch (err) {
      NLP.showError(els.simResult, err, { onSuggestion: (sug) => { els.simWord.value = sug; runLabSimilar(); } });
    }
  }

  // ---------------------------------------------------------------------
  // Tool 6: Analogies
  // ---------------------------------------------------------------------
  async function runLabAnalogy() {
    const payload = { positive1: (els.anaPos1.value || '').trim(), positive2: (els.anaPos2.value || '').trim(), negative: (els.anaNeg.value || '').trim() };
    if (!payload.positive1 || !payload.positive2 || !payload.negative) { NLP.showError(els.anaResult, { code: 'VALIDATION_ERROR', message: 'Enter two positive words and one negative word.' }); return; }
    try {
      await ensureModelLoaded(els.anaResult);
      NLP.showLoading(els.anaResult, 'Adding and subtracting real vectors…', 'Computing the combined vector and ranking the five nearest words.');
      const data = await NLP.api('/api/analogy', payload);
      const top = data.results[0];
      els.anaResult.innerHTML = '' +
        '<div class="result-summary"><span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span><span class="badge-soft badge-neutral">' + esc(data.model) + '</span></div>' +
        '<div class="analogy-equation-card"><div class="ae-row"><span class="ae-chip pos">' + esc(data.positive1) + '</span><span class="ae-op">+</span><span class="ae-chip pos">' + esc(data.positive2) + '</span><span class="ae-op">−</span><span class="ae-chip neg">' + esc(data.negative) + '</span><span class="ae-arrow">≈</span><span class="ae-chip result">' + esc(top.word) + '</span></div><div class="ae-sub">Closest word to the combined vector: <strong>' + esc(top.word) + '</strong> (cosine similarity ' + top.similarity.toFixed(4) + ').</div></div>' +
        '<div class="metric-grid"><div class="metric-tile accent"><span class="metric-label">Closest word</span><span class="metric-value" style="font-size:1.2rem;">' + esc(top.word) + '</span><span class="metric-sub">rank #1</span></div><div class="metric-tile"><span class="metric-label">Top similarity</span><span class="metric-value">' + top.similarity.toFixed(4) + '</span><span class="metric-sub">combined vector ↔ ' + esc(top.word) + '</span></div><div class="metric-tile"><span class="metric-label">Lead over 2nd</span><span class="metric-value">' + (data.gap_to_runner_up !== null ? NLP.signed(data.gap_to_runner_up, 4) : '—') + '</span><span class="metric-sub">' + (data.results[1] ? 'runner-up: ' + esc(data.results[1].word) : '—') + '</span></div></div>' +
        '<div class="result-block"><div class="result-block-title"><span>Nearest five results</span><span class="count">Input words excluded: ' + esc(data.excluded_inputs.join(', ')) + '</span></div>' +
        '<div class="split-60-40"><div>' + NLP.rankBars(data.results.map((r) => ({ word: r.word, score: r.similarity })), { digits: 3, showRank: true }) + '</div><div class="callout measured">' + NLP.icon('check-circle') + '<div><span class="callout-title">Read critically</span>' + esc(data.note) + '</div></div></div></div>';
      NLP.clearLoading(els.anaResult);
      await NLP.markLabTask('analogies');
    } catch (err) {
      NLP.showError(els.anaResult, err, {
        onSuggestion: (sug) => {
          const missing = (err.details && err.details.missing) || [];
          let field = null;
          for (const item of missing) if ((item.suggestions || []).indexOf(sug) !== -1) { field = item.field; break; }
          if (field === 'positive1') els.anaPos1.value = sug; else if (field === 'positive2') els.anaPos2.value = sug; else if (field === 'negative') els.anaNeg.value = sug;
          runLabAnalogy();
        }
      });
    }
  }

  // ---------------------------------------------------------------------
  // Tool 7: Compare words
  // ---------------------------------------------------------------------
  async function runLabCompare() {
    const wordA = (els.cmpA.value || '').trim().toLowerCase();
    const wordB = (els.cmpB.value || '').trim().toLowerCase();
    if (!wordA || !wordB) { NLP.showError(els.cmpResult, { code: 'VALIDATION_ERROR', message: 'Enter both words to compare.' }); return; }
    if (wordA === wordB) { NLP.showError(els.cmpResult, { code: 'VALIDATION_ERROR', message: 'Enter two different words to compare.' }); return; }
    try {
      await ensureModelLoaded(els.cmpResult);
      NLP.showLoading(els.cmpResult, 'Computing cosine similarity with NumPy…', 'Working through (A · B) / (‖A‖ × ‖B‖) on real GloVe vectors.');
      const c = await NLP.api('/api/similarity', { action: 'compare', word_a: wordA, word_b: wordB });
      els.cmpResult.innerHTML = '' +
        '<div class="result-summary"><span class="badge-soft badge-teal"><span class="tag-dot"></span>Measured from pretrained GloVe</span><span class="badge-soft badge-neutral">' + esc(c.model) + '</span><span class="badge-soft badge-neutral">' + c.dimensions + ' dimensions</span></div>' +
        '<div class="compare-card"><div class="compare-pair-head"><span class="cp-word">' + esc(c.word_a) + '</span><span class="cp-arrow">↔</span><span class="cp-word">' + esc(c.word_b) + '</span><span class="cp-score ' + (c.cosine_similarity >= 0 ? 'pos' : 'neg') + '">cos = ' + c.cosine_similarity.toFixed(4) + '</span></div>' +
        '<div class="compare-steps"><div class="compare-step"><span class="cs-num">1</span><div><span class="cs-label">Dot product A · B</span><strong>' + c.dot_product.toFixed(4) + '</strong><small>Multiply matching dimensions and add them.</small></div></div>' +
        '<div class="compare-step"><span class="cs-num">2</span><div><span class="cs-label">Lengths ‖A‖ and ‖B‖</span><strong>' + c.norm_a.toFixed(4) + ' , ' + c.norm_b.toFixed(4) + '</strong><small>Square root of the sum of squared entries.</small></div></div>' +
        '<div class="compare-step"><span class="cs-num">3</span><div><span class="cs-label">Multiply the lengths</span><strong>' + c.denominator.toFixed(4) + '</strong><small>‖A‖ × ‖B‖ removes the effect of vector size.</small></div></div>' +
        '<div class="compare-step highlight"><span class="cs-num">4</span><div><span class="cs-label">Divide dot product by lengths</span><strong>' + c.dot_product.toFixed(4) + ' ÷ ' + c.denominator.toFixed(4) + ' = ' + c.cosine_similarity.toFixed(4) + '</strong><small>' + esc(c.interpretation) + '</small></div></div></div>' +
        '<div class="math-formula">cos(A, B) = (A · B) / (‖A‖ × ‖B‖) = ' + c.dot_product.toFixed(4) + ' / (' + c.norm_a.toFixed(4) + ' × ' + c.norm_b.toFixed(4) + ') = <strong>' + c.cosine_similarity.toFixed(4) + '</strong></div>' +
        '<div class="callout measured" style="margin-top:11px;">' + NLP.icon('check-circle') + '<div>' + esc(c.explanation) + ' Gensim similarity: ' + c.gensim_similarity.toFixed(4) + (c.math_agreement ? ' — matches NumPy. ✓' : '.') + '<br><span class="small-note" style="display:block;margin-top:5px;">First ' + c.preview_dimensions + ' dimensions of ' + esc(c.word_a) + ': [' + c.vector_a_preview.join(', ') + '] · ' + esc(c.word_b) + ': [' + c.vector_b_preview.join(', ') + ']</span></div></div></div>';
      NLP.clearLoading(els.cmpResult);
      await NLP.markLabTask('compare_similarity');
    } catch (err) {
      NLP.showError(els.cmpResult, err, {
        onSuggestion: (sug) => {
          if (err.details && err.details.field === 'word_b') els.cmpB.value = sug; else els.cmpA.value = sug;
          runLabCompare();
        }
      });
    }
  }

  // ---------------------------------------------------------------------
  // Tabs
  // ---------------------------------------------------------------------
  function activateTab(name) {
    NLP.$$('[data-lab-tab]').forEach((tab) => {
      const active = tab.getAttribute('data-lab-tab') === name;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.setAttribute('tabindex', active ? '0' : '-1');
    });
    NLP.$$('[data-lab-panel]').forEach((panel) => {
      panel.hidden = panel.getAttribute('data-lab-panel') !== name;
    });
    if (name === 'contexts' && !state.ctxTargetsLoaded) refreshContextTargets();
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.corpus) return;
    state.samples = NLP.samples.lab_corpora || [];
    if (!state.samples.length) state.samples = [{ id: 'default', label: 'Sample corpus', text: 'The student studies at the university.\nThe teacher teaches the student.' }];
    els.corpus.value = state.samples[0].text;
    els.sampleChips.innerHTML = state.samples.map((sample) => '<button type="button" class="chip-btn" data-lab-sample="' + esc(sample.id) + '">' + NLP.icon('flask') + esc(sample.label) + '</button>').join('');
    NLP.$$('[data-lab-sample]', els.sampleChips).forEach((chip) => chip.addEventListener('click', () => {
      const sample = state.samples.find((s) => s.id === chip.getAttribute('data-lab-sample'));
      if (!sample) return;
      els.corpus.value = sample.text;
      applyCorpus(true);
    }));

    els.corpus.addEventListener('input', () => updateCorpusStatus());
    els.applyBtn.addEventListener('click', () => applyCorpus(true));

    // Tabs and keyboard navigation
    NLP.$$('[data-lab-tab]').forEach((tab, index, all) => {
      tab.addEventListener('click', () => activateTab(tab.getAttribute('data-lab-tab')));
      tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const dir = event.key === 'ArrowRight' ? 1 : -1;
        const next = all[(index + dir + all.length) % all.length];
        next.focus();
        activateTab(next.getAttribute('data-lab-tab'));
      });
    });

    // Tool buttons
    els.bowBtn.addEventListener('click', () => NLP.withButton(els.bowBtn, 'Counting…', runBow));
    els.ctxBtn.addEventListener('click', () => NLP.withButton(els.ctxBtn, 'Exploring…', runContexts));
    els.coBtn.addEventListener('click', () => NLP.withButton(els.coBtn, 'Counting…', runCooccurrence));
    els.embLoadBtn.addEventListener('click', () => handleModelButton(els.embLoadBtn, els.embResult));
    els.modelLoadBtn.addEventListener('click', () => handleModelButton(els.modelLoadBtn, null));
    els.embBtn.addEventListener('click', () => NLP.withButton(els.embBtn, 'Inspecting…', runEmbeddingLookup));
    els.simBtn.addEventListener('click', () => NLP.withButton(els.simBtn, 'Searching…', runLabSimilar));
    els.anaBtn.addEventListener('click', () => NLP.withButton(els.anaBtn, 'Calculating…', runLabAnalogy));
    els.cmpBtn.addEventListener('click', () => NLP.withButton(els.cmpBtn, 'Comparing…', runLabCompare));

    [els.embWord, els.simWord, els.cmpA, els.cmpB].forEach((input) => input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (input === els.embWord) els.embBtn.click();
      else if (input === els.simWord) els.simBtn.click();
      else els.cmpBtn.click();
    }));
    [els.anaPos1, els.anaPos2, els.anaNeg].forEach((input) => input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); els.anaBtn.click(); } }));

    document.addEventListener('nlp:progress', (event) => renderChecklist(event.detail));
    document.addEventListener('nlp:model-status', updateLabModel);
    document.addEventListener('nlp:theme', () => { if (state.lastSim && $('labSimChart')) renderLabSimChart(state.lastSim); });

    renderChecklist(NLP.progress || {});
    updateLabModel();
    state.appliedText = els.corpus.value.trim();
    state.appliedSentences = splitSentences(state.appliedText);
    state.activeLabel = state.samples[0].label;
    updateCorpusStatus();
    resetContextTargets();
    setPlaceholders();
  });
})();
