/* Module 3 — Distributional Hypothesis */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let currentData = null;
  const els = {};

  function grab() {
    els.sentences = document.getElementById('distSentences');
    els.target = document.getElementById('distTarget');
    els.window = document.getElementById('distWindow');
    els.chips = document.getElementById('distTargetChips');
    els.run = document.getElementById('distRunBtn');
    els.reset = document.getElementById('distResetBtn');
    els.result = document.getElementById('distResult');
  }

  function preferredTarget(available) {
    const suggested = NLP.samples.distributional_suggested_targets || ['doctor', 'nurse', 'teacher'];
    for (const word of suggested) if (available.indexOf(word) !== -1) return word;
    return available[0];
  }

  function fillTargets(available, selected) {
    const list = available || [];
    els.target.innerHTML = list.map((word) =>
      '<option value="' + esc(word) + '"' + (word === selected ? ' selected' : '') + '>' + esc(word) + '</option>'
    ).join('');
    if (selected && list.indexOf(selected) === -1) {
      els.target.insertAdjacentHTML('afterbegin', '<option value="' + esc(selected) + '" selected>' + esc(selected) + ' (not in text)</option>');
    }
    const suggested = (NLP.samples.distributional_suggested_targets || []).filter((word) => list.indexOf(word) !== -1);
    const chipWords = (suggested.length ? suggested : list.slice(0, 4)).slice(0, 5);
    els.chips.innerHTML = chipWords.map((word) =>
      '<button type="button" class="chip-btn' + (word === selected ? ' active' : '') + '" data-target-word="' + esc(word) + '">' + NLP.icon('search') + esc(word) + '</button>'
    ).join('');
    NLP.$$('[data-target-word]', els.chips).forEach((chip) => {
      chip.addEventListener('click', () => analyze(chip.getAttribute('data-target-word')));
    });
  }

  function buildNetwork(data) {
    const items = data.context_frequencies.slice(0, 12);
    if (!items.length) return NLP.emptyHtml('No context words were found around this target. Try a larger window.', 'network');
    const W = 540, H = 326, cx = 270, cy = 160, rx = 190, ry = 105;
    const max = items[0].count;
    const points = items.map((item, index) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(items.length, 1);
      return { word: item.word, count: item.count, share: item.share_percent, x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
    });
    const edges = points.map((p) => {
      const ratio = p.count / max;
      return '<line class="dn-edge" x1="' + cx + '" y1="' + cy + '" x2="' + p.x.toFixed(1) + '" y2="' + p.y.toFixed(1) + '" style="stroke-width:' + (1.4 + 3.2 * ratio).toFixed(1) + '; opacity:' + (0.28 + 0.55 * ratio).toFixed(2) + ';" />';
    }).join('');
    const nodes = points.map((p) => {
      const label = p.word + ' ×' + p.count;
      const width = Math.max(64, label.length * 7.8 + 24);
      const height = 31;
      return '<g class="dn-node">' +
        '<rect x="' + (p.x - width / 2).toFixed(1) + '" y="' + (p.y - height / 2).toFixed(1) + '" width="' + width.toFixed(1) + '" height="' + height + '" rx="14"/>' +
        '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + 4).toFixed(1) + '" text-anchor="middle">' + esc(label) + '</text>' +
        '<title>' + esc(p.word) + ': ' + p.count + ' context link(s), ' + p.share + '% of context words</title>' +
        '</g>';
    }).join('');
    const centerLabel = data.target;
    const cw = Math.max(124, centerLabel.length * 9.2 + 48);
    const center = '<g class="dn-center">' +
      '<rect x="' + (cx - cw / 2).toFixed(1) + '" y="' + (cy - 32) + '" width="' + cw.toFixed(1) + '" height="64" rx="22"/>' +
      '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" class="dn-center-word">' + esc(centerLabel) + '</text>' +
      '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" class="dn-center-sub">target · ' + data.occurrence_count + ' occurrence' + (data.occurrence_count === 1 ? '' : 's') + '</text>' +
      '</g>';
    const note = data.context_frequencies.length > 12 ? 'Showing the 12 most frequent context words out of ' + data.context_frequencies.length + '.' : 'Edge thickness and node labels show how often each context word appeared around the target.';
    return '<div class="radial-network"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Context network for ' + esc(data.target) + '">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="122" class="dn-ring"/><circle cx="' + cx + '" cy="' + cy + '" r="76" class="dn-ring"/>' +
      edges + nodes + center + '</svg>' +
      '<div class="network-note">' + esc(note) + '</div></div>';
  }

  function render(data) {
    currentData = data;
    fillTargets(data.available_targets, data.target);
    const freq = data.context_frequencies || [];
    const topFreq = freq[0] || null;
    const topLimit = 8;
    const bars = NLP.rankBars(
      freq.slice(0, topLimit).map((item) => ({ word: item.word, score: item.count, valueText: item.count + ' × · ' + item.share_percent + '%' })),
      { digits: 0, max: freq.length ? freq[0].count : 1 }
    );

    const occurrenceRows = data.occurrences.map((occ, index) => {
      const chips = (words) => (words.length ? words.map((word) => '<span class="ctx-chip">' + esc(word) + '</span>').join(' ') : '<span class="muted">—</span>');
      return '<tr>' +
        '<td class="mono muted">' + (index + 1) + '</td>' +
        '<td><span class="bow-s-id">S' + occ.sentence_index + '</span> <span class="ctx-sentence">' + esc(occ.sentence) + '</span></td>' +
        '<td>' + chips(occ.left) + '</td>' +
        '<td><span class="ctx-target">' + esc(data.target) + '</span></td>' +
        '<td>' + chips(occ.right) + '</td>' +
        '<td>' + (occ.context_words.length ? occ.context_words.map((word) => '<span class="ctx-chip all">' + esc(word) + '</span>').join(' ') : '<span class="muted">no context</span>') + '</td>' +
      '</tr>';
    }).join('');

    const similarCards = data.similar_words.length ? data.similar_words.map((item, index) =>
      '<div class="similar-card' + (index === 0 ? ' top' : '') + '">' +
        '<div class="sc-top"><strong>' + esc(item.word) + '</strong><span class="badge-soft">' + item.similarity.toFixed(3) + ' · ' + item.similarity_percent + '%</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + NLP.clamp(item.similarity * 100, 0, 100) + '%"></div></div>' +
        '<div class="sc-line"><span class="small-note">Shared contexts:</span> ' +
          (item.shared_contexts.length ? item.shared_contexts.map((shared) => '<span class="chip-static">' + esc(shared.word) + ' <b>' + shared.target_count + ' &amp; ' + shared.other_count + '</b></span>').join(' ') : '<span class="small-note">none in this window</span>') +
        '</div>' +
        '<div class="small-note">Its own context words: ' + item.context_words.map((c) => esc(c.word) + ' ×' + c.count).join(', ') + '</div>' +
      '</div>'
    ).join('') : NLP.emptyHtml('No other word shares a context word with "' + data.target + '" in this window. Try a larger window or more sentences.', 'network');

    els.result.innerHTML = '' +
      '<div class="result-summary">' +
        '<span class="badge-soft"><span class="tag-dot"></span>Computed in Python</span>' +
        '<span class="badge-soft badge-neutral">Target: ' + esc(data.target) + '</span>' +
        '<span class="badge-soft badge-neutral">Window = ' + data.window + ' content word' + (data.window === 1 ? '' : 's') + ' each side</span>' +
        '<span class="badge-soft badge-amber">Stop words removed</span>' +
      '</div>' +
      '<div class="metric-grid">' +
        '<div class="metric-tile accent"><span class="metric-label">Target word</span><span class="metric-value" style="font-size:1.3rem;">' + esc(data.target) + '</span><span class="metric-sub">' + data.occurrence_count + ' occurrence' + (data.occurrence_count === 1 ? '' : 's') + '</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Unique contexts</span><span class="metric-value">' + data.unique_context_words + '</span><span class="metric-sub">different neighbour words</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Context links</span><span class="metric-value">' + data.total_context_occurrences + '</span><span class="metric-sub">counted around the target</span></div>' +
        '<div class="metric-tile"><span class="metric-label">Top context</span><span class="metric-value" style="font-size:1.15rem;">' + (topFreq ? esc(topFreq.word) + ' ×' + topFreq.count : '—') + '</span><span class="metric-sub">' + (topFreq ? topFreq.share_percent + '% of links' : 'no links') + '</span></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Context network</span><span class="count">What company does “' + esc(data.target) + '” keep?</span></div>' +
        '<div class="split-60-40">' +
          '<div class="matrix-card" style="border-radius:var(--radius-md);">' + buildNetwork(data) + '</div>' +
          '<div>' +
            '<div class="result-block-title" style="margin-bottom:8px;"><span>Context frequency</span><span class="count">' + data.total_context_occurrences + ' links</span></div>' +
            (bars || NLP.emptyHtml('No context words found.', 'network')) +
            (freq.length > topLimit ? '<div class="small-note" style="margin-top:8px;">Showing top ' + topLimit + ' of ' + freq.length + ' context words.</div>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Context table · every occurrence</span><span class="count">' + data.occurrence_count + ' occurrence' + (data.occurrence_count === 1 ? '' : 's') + '</span></div>' +
        '<div class="table-wrap"><table class="data-table ctx-table"><thead><tr><th>#</th><th>Sentence</th><th>Left context</th><th>Target</th><th>Right context</th><th>All context words</th></tr></thead><tbody>' + occurrenceRows + '</tbody></table></div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-block-title"><span>Words with similar context profiles</span><span class="count">Cosine similarity of raw context counts</span></div>' +
        '<div class="similar-grid">' + similarCards + '</div>' +
        '<div class="callout info" style="margin-top:12px;">' + NLP.icon('info') + '<div><span class="callout-title">Why this supports the distributional hypothesis</span>' + esc(data.method_note) + '</div></div>' +
      '</div>';
    NLP.clearLoading(els.result);
  }

  async function requestAnalysis(targetWord, allowRetry) {
    const raw = els.sentences.value.trim();
    if (!raw) {
      NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'Enter at least one sentence before analyzing contexts.' });
      return;
    }
    const windowValue = Number(els.window.value || 3);
    const payload = { sentences: raw, window: windowValue };
    if (targetWord) payload.target = targetWord;
    try {
      const data = await NLP.api('/api/distributional', payload);
      if (data.needs_target) {
        const available = data.available_targets || [];
        if (!available.length) {
          NLP.showError(els.result, { code: 'VALIDATION_ERROR', message: 'No content words were found in those sentences.' });
          return;
        }
        const next = preferredTarget(available);
        fillTargets(available, next);
        await requestAnalysis(next, false);
        return;
      }
      render(data);
      await NLP.markComplete('distributional');
    } catch (err) {
      const available = (err.details && err.details.available_targets) || null;
      if (allowRetry && available && available.length) {
        const next = preferredTarget(available);
        fillTargets(available, next);
        if (targetWord && targetWord !== next) {
          NLP.toast('Target switched to "' + next + '" because it is available in your sentences.', { title: 'Target updated', type: 'info', duration: 3200 });
        }
        await requestAnalysis(next, false);
        return;
      }
      NLP.showError(els.result, err);
    }
  }

  async function analyze(targetOverride) {
    let target = targetOverride;
    if (target === undefined && els.target.value) target = els.target.value;
    currentData = null;
    NLP.showLoading(els.result, 'Reading the company words keep…', 'Tokenizing, removing stop words, and building context profiles in Python.');
    await requestAnalysis(target, true);
  }

  document.addEventListener('DOMContentLoaded', () => {
    grab();
    if (!els.sentences) return;
    els.sentences.value = (NLP.samples.distributional || []).join('\n');
    els.target.innerHTML = '<option value="doctor">doctor</option>';
    els.chips.innerHTML = (NLP.samples.distributional_suggested_targets || []).map((word) =>
      '<button type="button" class="chip-btn" data-target-word="' + esc(word) + '">' + NLP.icon('search') + esc(word) + '</button>'
    ).join('');
    NLP.$$('[data-target-word]', els.chips).forEach((chip) => chip.addEventListener('click', () => analyze(chip.getAttribute('data-target-word'))));
    els.run.addEventListener('click', () => NLP.withButton(els.run, 'Analyzing…', () => analyze()));
    els.target.addEventListener('change', () => analyze());
    els.window.addEventListener('change', () => analyze());
    els.reset.addEventListener('click', () => {
      els.sentences.value = (NLP.samples.distributional || []).join('\n');
      els.window.value = '3';
      els.target.innerHTML = '<option value="doctor">doctor</option>';
      els.target.value = 'doctor';
      els.run.click();
    });
    analyze('doctor');
  });
})();
