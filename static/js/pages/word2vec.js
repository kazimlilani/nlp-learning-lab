/* Module 5 — Word2Vec: architecture diagrams + tiny Gensim training demo */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let currentModelId = null;
  let currentMode = 'cbow';
  let currentStep = 'all';
  const els = {};

  const DIAGRAMS = {
    cbow: {
      name: 'CBOW',
      full: 'Continuous Bag of Words',
      sentence: 'The cat is drinking milk.',
      inputs: { label: 'Input layer', sub: '4 context words', nodes: ['The', 'cat', 'is', 'drinking'], kind: 'context' },
      projection: { label: 'Projection layer', sub: 'Context vectors are combined into one dense vector', node: 'hidden projection' },
      outputs: { label: 'Output layer', sub: '1 target word to predict', nodes: ['milk'], kind: 'target' },
      flow1: 'combine + project',
      flow2: 'predict target',
      caption: 'CBOW — many context words go in, one target word comes out. The target “milk” is the word the model learns to predict from “The, cat, is, drinking”.'
    },
    skipgram: {
      name: 'Skip-Gram',
      full: 'Skip-Gram',
      sentence: 'Target word: Doctor',
      inputs: { label: 'Input layer', sub: '1 target word', nodes: ['Doctor'], kind: 'target' },
      projection: { label: 'Projection layer', sub: 'The target word’s dense vector is learned', node: 'learned vector' },
      outputs: { label: 'Output layer', sub: 'Surrounding context words to predict', nodes: ['Hospital', 'Patients', 'Medicine', 'Treatment'], kind: 'context' },
      flow1: 'look up vector',
      flow2: 'predict each context word',
      caption: 'Skip-Gram — one target word goes in, many context words come out. With target “Doctor”, the model learns to predict words such as Hospital, Patients, Medicine and Treatment.'
    }
  };

  function grab() {
    els.diagram = document.getElementById('w2vDiagram');
    els.caption = document.getElementById('w2vDiagramCaption');
    els.corpus = document.getElementById('w2vCorpus');
    els.arch = document.getElementById('w2vArch');
    els.dims = document.getElementById('w2vDims');
    els.window = document.getElementById('w2vWindow');
    els.epochs = document.getElementById('w2vEpochs');
    els.focus = document.getElementById('w2vFocus');
    els.train = document.getElementById('w2vTrainBtn');
    els.reset = document.getElementById('w2vResetBtn');
    els.result = document.getElementById('w2vTrainResult');
    els.modeCbow = document.getElementById('w2vModeCbow');
    els.modeSkip = document.getElementById('w2vModeSkip');
  }

  // ---------------------------------------------------------------------
  // Architecture diagram
  // ---------------------------------------------------------------------
  function stageHtml(stage, data, cls) {
    const isInputs = cls === 'inputs';
    const isOutputs = cls === 'outputs';
    const nodes = (data.nodes || []).map((word) => '<span class="w2v-node ' + data.kind + '">' + esc(word) + '</span>').join('');
    const content = isInputs || isOutputs
      ? '<div class="w2v-nodes">' + nodes + '</div>'
      : '<div class="w2v-hidden-node"><span>hidden layer</span><strong>' + esc(data.node) + '</strong></div>';
    return '<div class="w2v-stage ' + cls + '" data-stage="' + cls + '">' +
      '<span class="w2v-stage-label">' + esc(data.label) + '</span>' +
      '<div class="w2v-stage-sub">' + esc(data.sub) + '</div>' +
      content + '</div>';
  }

  function flowHtml(label) {
    return '<div class="w2v-flow" aria-hidden="true"><span class="w2v-flow-label">' + esc(label) + '</span><span class="w2v-flow-track"><span class="w2v-flow-dot"></span></span><span class="w2v-flow-arrow">→</span></div>';
  }

  function renderDiagram(mode, step) {
    currentMode = mode;
    currentStep = step || 'all';
    const data = DIAGRAMS[mode];
    els.diagram.innerHTML =
      '<div class="w2v-diagram" data-mode="' + mode + '" data-step="' + currentStep + '">' +
        stageHtml(data, data.inputs, 'inputs') +
        flowHtml(data.flow1) +
        stageHtml(data, data.projection, 'projection') +
        flowHtml(data.flow2) +
        stageHtml(data, data.outputs, 'outputs') +
      '</div>';
    els.caption.innerHTML = '<strong>' + esc(data.sentence) + '</strong> · ' + esc(data.caption);
    els.modeCbow.classList.toggle('active', mode === 'cbow');
    els.modeSkip.classList.toggle('active', mode === 'skipgram');
    NLP.$$('[data-w2v-step]').forEach((btn) => btn.classList.toggle('active', btn.getAttribute('data-w2v-step') === currentStep));
  }

  // ---------------------------------------------------------------------
  // Explore trained vectors
  // ---------------------------------------------------------------------
  function exploreHtml(focus) {
    const preview = focus.vector_preview.map((value, index) =>
      '<div class="dim-cell ' + (value >= 0 ? 'pos' : 'neg') + '"><span class="dim-index">d' + (index + 1) + '</span><span class="dim-value">' + (value >= 0 ? '+' : '−') + Math.abs(value).toFixed(4) + '</span></div>'
    ).join('');
    const neighbors = focus.neighbors || [];
    let compareHtml = '';
    if (focus.compare) {
      compareHtml = '<div class="callout info" style="margin-top:12px;">' + NLP.icon('compare') + '<div><span class="callout-title">Similarity between <em>' + esc(focus.compare.word_a) + '</em> and <em>' + esc(focus.compare.word_b) + '</em></span>Cosine similarity in this trained model = <strong>' + focus.compare.cosine_similarity.toFixed(4) + '</strong>.</div></div>';
    }
    return '' +
      '<div class="w2v-focus-head">' +
        '<div><span class="kicker">Trained vector for</span><h3>' + esc(focus.word) + '</h3></div>' +
        '<span class="badge-soft badge-neutral">' + focus.dimensions + ' dimensions</span>' +
      '</div>' +
      '<div class="metric-grid" style="margin-bottom:12px;">' +
        '<div class="metric-tile"><span class="metric-label">Vector norm</span><span class="metric-value">' + focus.norm.toFixed(3) + '</span><span class="metric-sub">length in ' + focus.dimensions + '-D space</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Closest word</span><span class="metric-value" style="font-size:1.02rem;">' + (neighbors[0] ? esc(neighbors[0].word) : '—') + '</span><span class="metric-sub">' + (neighbors[0] ? neighbors[0].similarity.toFixed(3) + ' cosine similarity' : 'no neighbours') + '</span></div>' +
      '</div>' +
      '<div class="result-block-title" style="margin-bottom:7px;"><span>First ' + focus.preview_dimensions + ' of ' + focus.dimensions + ' learned values</span><span class="count">Tiny-corpus vectors are noisy</span></div>' +
      '<div class="dim-grid">' + preview + '</div>' +
      '<div class="result-block-title" style="margin:14px 0 8px;"><span>Most similar words in this trained model</span><span class="count">' + (focus.architecture_label || '') + '</span></div>' +
      (neighbors.length ? NLP.rankBars(neighbors.map((n) => ({ word: n.word, score: n.similarity })), { digits: 3, showRank: true }) : NLP.emptyHtml('The vocabulary is too small to compute neighbours.', 'cpu')) +
      compareHtml;
  }

  function renderTraining(data) {
    currentModelId = data.model_id;
    const settings = data.settings || {};
    const tokenized = data.tokenized_sentences || [];
    const vocabChips = (data.top_vocabulary || []).map((item) => '<span class="chip-static">' + esc(item.word) + ' <b>×' + item.count + '</b></span>').join('');
    const sentenceItems = tokenized.map((tokens) => '<li><span class="mono">' + esc(tokens.join(' ')) + '</span></li>').join('');

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-amber"><span class="tag-dot"></span>Trained from scratch in this request</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.architecture_label) + '</span>' +
        '<span class="badge-soft badge-neutral">' + data.vector_size + ' dimensions</span>' +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Architecture</span><span class="metric-value" style="font-size:1.08rem;">' + esc(data.architecture_label) + '</span><span class="metric-sub">' + esc(data.full_name) + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Training sentences</span><span class="metric-value">' + data.sentence_count + '</span><span class="metric-sub">lines used after tokenizing</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Vocabulary</span><span class="metric-value">' + data.vocab_size + '</span><span class="metric-sub">' + data.total_tokens + ' total tokens</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Vector dimensions</span><span class="metric-value">' + data.vector_size + '</span><span class="metric-sub">trained in ' + data.training_seconds + 's · ' + data.epochs + ' epochs</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Training corpus, vocabulary &amp; dimensions</span><span class="count">Gensim · min_count = 1 · seed = 42</span></div>' +
        '<div class="split-60-40">' +
          '<div>' +
            '<div class="result-block-title" style="margin-bottom:7px;"><span>Top vocabulary words</span><span class="count">' + data.vocab_size + ' unique words</span></div>' +
            '<div class="vocab-chip-cloud">' + vocabChips + '</div>' +
            (data.vocab_size > data.top_vocabulary.length ? '<div class="small-note" style="margin-top:7px;">Showing the 24 most frequent words of ' + data.vocab_size + '.</div>' : '') +
            '<details class="tokenized-details"><summary>Show processed training sentences (' + tokenized.length + ')</summary><ol class="tokenized-list">' + sentenceItems + '</ol></details>' +
            '<div class="inline-alert" style="margin-top:10px;">' + NLP.icon('info') + '<div><strong>Vector dimensions:</strong> each word is represented by ' + data.vector_size + ' learned numbers. The settings used were ' + esc(data.architecture_label) + ', window ' + data.window + ', ' + data.epochs + ' epochs' + (data.loss !== null ? ', training loss ' + data.loss : '') + '.</div></div>' +
          '</div>' +
          '<div class="w2v-explore-card">' +
            '<div class="result-block-title" style="margin-bottom:8px;"><span>Explore another word</span><span class="count">uses the model trained just now</span></div>' +
            '<div class="field-group" style="margin-bottom:9px;"><label class="form-label" for="w2vExploreWord">Word in vocabulary</label><input type="text" class="form-control" id="w2vExploreWord" autocomplete="off" spellcheck="false" maxlength="40" value="' + esc(data.focus.word) + '"></div>' +
            '<div class="field-group" style="margin-bottom:10px;"><label class="form-label" for="w2vCompareWord">Compare with <span class="optional">optional second word</span></label><input type="text" class="form-control" id="w2vCompareWord" autocomplete="off" spellcheck="false" maxlength="40" placeholder="e.g. nurse"></div>' +
            '<button type="button" class="btn btn-soft btn-sm" id="w2vExploreBtn">' + NLP.icon('search') + ' Find similar words</button>' +
            '<div id="w2vExploreResult" class="result-shell" style="margin-top:12px;" aria-live="polite"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="callout illustrative" style="margin-top:14px;">' + NLP.icon('alert') + '<div><span class="callout-title">Tiny classroom model — read scores with care</span>' + esc(data.training_note) + '</div></div>';

    const exploreBox = document.getElementById('w2vExploreResult');
    exploreBox.innerHTML = exploreHtml(data.focus);
    const exploreBtn = document.getElementById('w2vExploreBtn');
    const exploreWord = document.getElementById('w2vExploreWord');
    if (exploreBtn) exploreBtn.addEventListener('click', () => NLP.withButton(exploreBtn, 'Looking up…', exploreWordInModel));
    if (exploreWord) exploreWord.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); exploreBtn.click(); } });
    NLP.clearLoading(els.result);
  }

  async function exploreWordInModel() {
    const box = document.getElementById('w2vExploreResult');
    const wordInput = document.getElementById('w2vExploreWord');
    const compareInput = document.getElementById('w2vCompareWord');
    if (!box || !wordInput) return;
    const word = (wordInput.value || '').trim().toLowerCase();
    if (!word) {
      NLP.showError(box, { code: 'VALIDATION_ERROR', message: 'Enter a word from the trained vocabulary.' });
      return;
    }
    if (!currentModelId) {
      NLP.showError(box, { code: 'MODEL_NOT_FOUND', message: 'Train the corpus again before exploring words.' });
      return;
    }
    box.innerHTML = NLP.loadingHtml('Looking up the trained vector…', '', true);
    try {
      const payload = { action: 'explore', model_id: currentModelId, word: word };
      const compare = compareInput ? compareInput.value.trim().toLowerCase() : '';
      if (compare) payload.compare_word = compare;
      const data = await NLP.api('/api/word2vec', payload);
      box.innerHTML = exploreHtml(data.focus);
    } catch (err) {
      NLP.showError(box, err, {
        onSuggestion: (suggestion) => { wordInput.value = suggestion; exploreWordInModel(); }
      });
    }
  }

  // ---------------------------------------------------------------------
  // Training
  // ---------------------------------------------------------------------
  function defaultCorpus() {
    return (NLP.samples.word2vec_corpus || []).join('\n');
  }

  async function trainModel() {
    const raw = (els.corpus.value || '').trim();
    if (!raw) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter at least 3 lines of training text (one sentence per line).' });
      return;
    }
    NLP.showLoading(els.result, 'Training Word2Vec with Gensim…', 'Building vocabulary and learning ' + els.dims.value + '-dimensional vectors from your corpus.');
    try {
      const data = await NLP.api('/api/word2vec', {
        action: 'train',
        corpus: raw,
        architecture: els.arch.value,
        vector_size: Number(els.dims.value),
        window: Number(els.window.value),
        epochs: Number(els.epochs.value),
        focus_word: (els.focus.value || '').trim()
      });
      renderTraining(data);
      await NLP.markComplete('word2vec');
    } catch (err) {
      NLP.showError(els.result, err, {
        onSuggestion: (suggestion) => { els.focus.value = suggestion; }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.diagram) return;
    els.corpus.value = defaultCorpus();
    renderDiagram('cbow', 'all');

    NLP.$$('[data-w2v-mode]').forEach((btn) => btn.addEventListener('click', () => renderDiagram(btn.getAttribute('data-w2v-mode'), currentStep)));
    NLP.$$('[data-w2v-step]').forEach((btn) => btn.addEventListener('click', () => {
      currentStep = btn.getAttribute('data-w2v-step');
      renderDiagram(currentMode, currentStep);
    }));

    els.train.addEventListener('click', () => NLP.withButton(els.train, 'Training…', trainModel));
    els.reset.addEventListener('click', () => {
      els.corpus.value = defaultCorpus();
      els.arch.value = 'skipgram';
      els.dims.value = '40';
      els.window.value = '3';
      els.epochs.value = '150';
      els.focus.value = 'doctor';
      currentModelId = null;
      els.train.click();
    });
    trainModel();
  });
})();
