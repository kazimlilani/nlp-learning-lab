/* Module 9 — WordNet lexical relations (NLTK) */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  const CHIPS = ['car', 'hot', 'run', 'bank', 'doctor', 'mango', 'teacher', 'happy'];
  const els = {};

  function grab() {
    els.word = document.getElementById('wnWord');
    els.pos = document.getElementById('wnPos');
    els.search = document.getElementById('wnSearchBtn');
    els.reset = document.getElementById('wnResetBtn');
    els.chips = document.getElementById('wnChips');
    els.result = document.getElementById('wnResult');
  }

  function posClass(pos) {
    if (pos === 'n') return 'noun';
    if (pos === 'v') return 'verb';
    if (pos === 'a' || pos === 's') return 'adj';
    return 'adv';
  }

  function chipList(words, extraClass, titleFn) {
    if (!words || !words.length) return '<span class="muted small-note">None listed for this synset.</span>';
    return '<div class="tag-row">' + words.map((word) => {
      const title = titleFn ? titleFn(word) : '';
      return '<span class="wn-chip ' + (extraClass || '') + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(word) + '</span>';
    }).join('') + '</div>';
  }

  function synsetHtml(synset, index, data) {
    const examples = (synset.examples || []).length
      ? '<div class="wn-examples"><span class="kicker">Examples</span>' + synset.examples.map((ex) => '<p>“' + esc(ex) + '”</p>').join('') + '</div>'
      : '';
    const synonyms = (synset.synonyms || []).map((word, i) => {
      const primary = String(word).toLowerCase() === String(data.word).toLowerCase();
      return '<span class="wn-chip synonym' + (primary ? ' primary' : '') + '" title="lemma in ' + esc(synset.name) + '">' + esc(word) + '</span>';
    }).join('');

    const hypernyms = (synset.hypernyms || []).length
      ? '<div class="wn-rel-list">' + synset.hypernyms.map((h) => '<div class="wn-rel-item"><span class="wn-chip hypernym">' + esc(h.lemma) + '</span><span class="wn-rel-def">' + esc(h.definition) + '</span></div>').join('') + '</div>'
      : '<span class="muted small-note">No direct hypernyms. This synset may be very general or a root concept.</span>';

    let chainHtml;
    const paths = synset.hypernym_paths || [];
    if (paths.length) {
      chainHtml = paths.map((path, pathIndex) =>
        '<div class="wn-chain-wrap">' + (paths.length > 1 ? '<span class="wn-path-label">Path ' + (pathIndex + 1) + '</span>' : '') +
        '<div class="wn-chain">' + path.map((node, nodeIndex) =>
          '<span class="wn-chain-node' + (nodeIndex === 0 ? ' start' : '') + '" title="' + esc(node.definition) + '">' + esc(node.lemma) + '</span>' +
          (nodeIndex < path.length - 1 ? '<span class="wn-chain-arrow">→</span>' : '')
        ).join('') + '</div></div>'
      ).join('');
    } else {
      chainHtml = '<span class="muted small-note">No hypernym chain is available for this synset.</span>';
    }

    const hyponyms = (synset.hyponyms || []).length
      ? chipList(synset.hyponyms.map((h) => h.lemma), 'hyponym', null) +
        (synset.hyponyms_truncated ? '<div class="small-note" style="margin-top:6px;">Showing first ' + synset.hyponyms.length + ' of ' + synset.hyponym_count + ' hyponyms.</div>' : '')
      : '<span class="muted small-note">No hyponyms listed for this synset.</span>';

    const antonyms = (synset.antonyms || []).length
      ? synset.antonyms.map((a) =>
          '<div class="wn-antonym-row"><span class="wn-chip">' + esc(a.lemma) + '</span><span class="wn-ant-arrow">↔</span><span class="wn-chip antonym">' + esc(a.antonym) + '</span><span class="wn-rel-def">' + esc(a.antonym_definition) + '</span></div>'
        ).join('')
      : '<span class="muted small-note">No antonyms for this synset. Antonyms are most common for adjectives (for example <em>hot</em> ↔ <em>cold</em>) and some verbs.</span>';

    return '<details class="wn-synset" ' + (index === 0 ? 'open' : '') + '>' +
      '<summary>' +
        '<span class="wn-sense-num">' + (index + 1) + '</span>' +
        '<span class="wn-sense-name">' + esc(synset.name) + '</span>' +
        '<span class="wn-pos-badge ' + posClass(synset.pos) + '">' + esc(synset.pos_label) + '</span>' +
        '<span class="wn-def-preview">' + esc(synset.definition) + '</span>' +
        '<span class="wn-chevron">' + NLP.icon('chevron-down') + '</span>' +
      '</summary>' +
      '<div class="wn-body">' +
        '<div class="wn-def-full"><span class="kicker">Definition · ' + esc(synset.name) + '</span><p>' + esc(synset.definition) + '</p>' + examples + '</div>' +
        '<div class="wn-rel-block"><div class="wn-rel-head"><span class="wn-rel-title">' + NLP.icon('check-circle') + 'Synonyms <small>same synset</small></span><span class="badge-soft badge-neutral">' + synset.synonym_count + '</span></div><div class="tag-row">' + synonyms + '</div></div>' +
        '<div class="wn-rel-block"><div class="wn-rel-head"><span class="wn-rel-title">' + NLP.icon('trending-up') + 'Hypernyms <small>broader categories (“is a”)</small></span><span class="badge-soft badge-neutral">' + synset.hypernyms.length + '</span></div>' + hypernyms + '</div>' +
        '<div class="wn-rel-block"><div class="wn-rel-head"><span class="wn-rel-title">' + NLP.icon('layers') + 'Hypernym chain <small>car → motor vehicle → … → vehicle → entity</small></span></div>' + chainHtml + '</div>' +
        '<div class="wn-rel-block"><div class="wn-rel-head"><span class="wn-rel-title">' + NLP.icon('network') + 'Hyponyms <small>narrower kinds (“kind of”)</small></span><span class="badge-soft badge-neutral">' + synset.hyponym_count + '</span></div>' + hyponyms + '</div>' +
        '<div class="wn-rel-block"><div class="wn-rel-head"><span class="wn-rel-title">' + NLP.icon('compare') + 'Antonyms <small>opposites</small></span><span class="badge-soft badge-neutral">' + synset.antonym_count + '</span></div>' + antonyms + '</div>' +
      '</div>' +
    '</details>';
  }

  function render(data) {
    const synsets = data.synsets || [];
    const cards = synsets.map((synset, index) => synsetHtml(synset, index, data)).join('');
    const truncNote = data.truncated
      ? '<div class="inline-alert">' + NLP.icon('info') + '<div><strong>Showing ' + data.returned_synsets + ' of ' + data.total_synsets + ' synsets.</strong> Use the part-of-speech filter to narrow the lookup, or enter a more specific word.</div></div>'
      : '';
    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft badge-teal"><span class="tag-dot"></span>Curated WordNet data · NLTK</span>' +
        '<span class="badge-soft badge-neutral">' + data.total_synsets + ' synset' + (data.total_synsets === 1 ? '' : 's') + '</span>' +
        '<span class="badge-soft badge-neutral">' + esc(data.pos_filter_label) + '</span>' +
      '</div>' +
      '<div class="wn-word-head"><div><span class="kicker">WordNet lookup</span><h3>' + esc(data.word) + '</h3></div><div class="small-note" style="max-width:310px;">Each synset is one numbered word sense. Expand a card to inspect its definitions and relations.</div></div>' +
      truncNote +
      '<div class="wn-synset-list">' + cards + '</div>' +
      '<div class="callout info" style="margin-top:12px;">' + NLP.icon('book') + '<div><span class="callout-title">Human-curated knowledge</span>' + esc(data.note) + '</div></div>';
    NLP.clearLoading(els.result);
  }

  async function search() {
    const word = (els.word.value || '').trim();
    if (!word) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter a word to look up, for example: car.' });
      return;
    }
    NLP.showLoading(els.result, 'Looking up “' + word + '” in WordNet…', 'The first lookup loads the WordNet corpus from NLTK (a few seconds); later lookups are fast.');
    try {
      const data = await NLP.api('/api/wordnet', { word: word, pos: els.pos.value, limit: 12 });
      render(data);
      await NLP.markComplete('wordnet');
    } catch (err) {
      NLP.showError(els.result, err, {
        onSuggestion: (suggestion) => { els.word.value = suggestion; els.pos.value = 'all'; search(); }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.word) return;
    els.chips.innerHTML = CHIPS.map((word) => '<button type="button" class="chip-btn" data-wn-chip="' + esc(word) + '">' + esc(word) + '</button>').join('');
    NLP.$$('[data-wn-chip]', els.chips).forEach((chip) => chip.addEventListener('click', () => {
      els.word.value = chip.getAttribute('data-wn-chip');
      els.pos.value = 'all';
      search();
    }));
    els.pos.addEventListener('change', () => search());
    els.search.addEventListener('click', () => NLP.withButton(els.search, 'Searching…', search));
    els.word.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); els.search.click(); } });
    els.reset.addEventListener('click', () => {
      els.word.value = 'car';
      els.pos.value = 'all';
      els.search.click();
    });
    search();
  });
})();
