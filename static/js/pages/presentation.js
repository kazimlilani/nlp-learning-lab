/* Presentation Mode — projector-ready slide deck for Week 11 */
(function () {
  'use strict';

  const root = document.documentElement;
  const app = document.getElementById('presentationApp');
  let icons = {};
  try { icons = JSON.parse(document.getElementById('pres-icons').textContent); } catch (err) { icons = {}; }

  let slides = [];
  let current = 0;
  let showNotes = false;
  let overviewOpen = false;
  let answerRevealed = false;

  function icon(name, cls) {
    const path = icons[name] || icons.circle || '';
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }
  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ---------------------------------------------------------------------
  // Visual renderers
  // ---------------------------------------------------------------------
  function visualFrame(title, inner, caption) {
    return '<div class="pv-title">' + esc(title || '') + '</div>' + inner + (caption ? '<div class="pv-caption">' + esc(caption) + '</div>' : '');
  }

  function heatCell(value, max, rgb) {
    const n = Number(value) || 0;
    if (!n) return '<td class="pv-heat zero">0</td>';
    const ratio = clamp(n / max, 0, 1);
    const alpha = 0.16 + ratio * 0.74;
    return '<td class="pv-heat" style="background: rgba(' + rgb + ', ' + alpha.toFixed(2) + '); color:' + (ratio > 0.55 ? '#fff' : 'inherit') + ';">' + n + '</td>';
  }

  function renderVisual(v) {
    if (!v) return '';
    if (v.kind === 'vectors') {
      const body = v.rows.map((row) =>
        '<tr><th>' + esc(row.label) + '</th>' + row.values.map((value) => '<td><span class="pv-vec-cell ' + (value ? 'one' : 'zero') + '">' + value + '</span></td>').join('') + '</tr>'
      ).join('');
      const head = '<tr><th></th>' + v.columns.map((col) => '<th>' + esc(col) + '</th>').join('') + '</tr>';
      return visualFrame(v.title, '<table class="pv-vec-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>', v.caption);
    }
    if (v.kind === 'matrix' || v.kind === 'glove') {
      const rgb = v.kind === 'glove' ? '13, 148, 136' : '79, 70, 229';
      let max = 0;
      v.rows.forEach((r) => r.values.forEach((x) => { if (x > max) max = x; }));
      max = max || 1;
      const head = '<tr><th></th>' + v.columns.map((col) => '<th>' + esc(col) + '</th>').join('') + '</tr>';
      const body = v.rows.map((row) => '<tr><th>' + esc(row.label) + '</th>' + row.values.map((value) => heatCell(value, max, rgb)).join('') + '</tr>').join('');
      return visualFrame(v.title, '<div class="pv-matrix-scroll"><table class="pv-matrix"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>', v.caption);
    }
    if (v.kind === 'contexts') {
      const groups = v.groups.map((g) =>
        '<div class="pv-context-group"><span class="pv-context-center tone-' + esc(g.tone || 'sky') + '">' + esc(g.center) + '</span>' +
        '<div class="pv-context-chips">' + g.chips.map((chip) => '<span class="pv-chip">' + esc(chip) + '</span>').join('') + '</div></div>'
      ).join('');
      return visualFrame(v.title, groups, v.caption);
    }
    if (v.kind === 'embedding2d') {
      const W = 440, H = 310, xMin = 0.4, xMax = 3.9, yMin = 1.2, yMax = 5.2;
      const px = (x) => 44 + ((x - xMin) / (xMax - xMin)) * (W - 70);
      const py = (y) => H - 42 - ((y - yMin) / (yMax - yMin)) * (H - 76);
      const pts = {};
      v.points.forEach((p) => { pts[p.word] = p; });
      let svg = '<svg class="pv-embed-svg" viewBox="0 0 ' + W + ' ' + H + '">';
      svg += '<line class="pv-emb-axis" x1="38" y1="' + (H - 42) + '" x2="' + (W - 15) + '" y2="' + (H - 42) + '"/><line class="pv-emb-axis" x1="44" y1="' + (H - 36) + '" x2="44" y2="16"/>';
      v.points.forEach((p) => {
        svg += '<line class="pv-emb-origin" x1="44" y1="' + (H - 42) + '" x2="' + px(p.x).toFixed(1) + '" y2="' + py(p.y).toFixed(1) + '"/>';
      });
      if (pts.king && pts.queen) {
        svg += '<line class="pv-emb-arrow" x1="' + (px(pts.king.x) + 4).toFixed(1) + '" y1="' + (py(pts.king.y) - 19).toFixed(1) + '" x2="' + (px(pts.queen.x) - 4).toFixed(1) + '" y2="' + (py(pts.queen.y) - 19).toFixed(1) + '" marker-end="url(#pvArrow)"/>';
      }
      if (pts.man && pts.woman) {
        svg += '<line class="pv-emb-arrow" x1="' + (px(pts.man.x) + 4).toFixed(1) + '" y1="' + (py(pts.man.y) - 19).toFixed(1) + '" x2="' + (px(pts.woman.x) - 4).toFixed(1) + '" y2="' + (py(pts.woman.y) - 19).toFixed(1) + '" marker-end="url(#pvArrow)"/>';
      }
      svg += '<defs><marker id="pvArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b"/></marker></defs>';
      v.points.forEach((p) => {
        svg += '<circle class="pv-emb-point" cx="' + px(p.x).toFixed(1) + '" cy="' + py(p.y).toFixed(1) + '" r="6"/>' +
          '<text class="pv-emb-label" x="' + (px(p.x) + 11).toFixed(1) + '" y="' + (py(p.y) - 4).toFixed(1) + '">' + esc(p.word) + '</text>' +
          '<text class="pv-emb-coord" x="' + (px(p.x) + 11).toFixed(1) + '" y="' + (py(p.y) + 11).toFixed(1) + '">(' + p.x + ', ' + p.y + ')</text>';
      });
      svg += '</svg>';
      return visualFrame(v.title, svg + (v.arrow ? '<div class="pv-emb-arrow-label">' + esc(v.arrow.label) + '</div>' : ''), v.caption);
    }
    if (v.kind === 'flow') {
      const steps = v.steps.map((step, i) =>
        '<div class="pv-flow-step tone-' + esc(step.tone || 'indigo') + '">' +
          '<span class="pv-flow-label">' + esc(step.label) + '</span>' +
          '<div class="pv-flow-items">' + step.items.map((item) => '<span class="pv-flow-node">' + esc(item) + '</span>').join('') + '</div>' +
        '</div>' + (i < v.steps.length - 1 ? '<span class="pv-flow-arrow">→</span>' : '')
      ).join('');
      return visualFrame(v.title, '<div class="pv-flow">' + steps + '</div>', v.caption);
    }
    if (v.kind === 'equation') {
      const lines = v.lines.map((line) => '<div>' + esc(line) + '</div>').join('');
      const chips = (v.chips || []).map((chip) => '<span class="pv-eq-chip">' + esc(chip) + '</span>').join('');
      return visualFrame(v.title, '<div class="pv-equation">' + lines + '</div><div class="pv-eq-chips">' + chips + '</div>', v.caption);
    }
    if (v.kind === 'compare') {
      const panel = (p) =>
        '<div class="pv-compare-panel tone-' + esc(p.tone || 'amber') + '"><strong>' + esc(p.title) + '</strong><ul>' + p.items.map((item) => '<li>' + icon('check') + '<span>' + esc(item) + '</span></li>').join('') + '</ul></div>';
      return '<div class="pv-compare-grid">' + panel(v.left) + panel(v.right) + '</div>';
    }
    if (v.kind === 'wordnet') {
      const chain = v.chain.map((node, i) => '<span class="pv-chain-node' + (i === 0 ? ' start' : '') + '">' + esc(node) + '</span>' + (i < v.chain.length - 1 ? '<span class="pv-chain-arrow">→</span>' : '')).join('');
      return visualFrame(v.title,
        '<div class="pv-wn-row"><span class="pv-wn-label">Synonyms</span><div class="pv-wn-chips">' + v.synonyms.map((w) => '<span class="pv-chip tone-teal">' + esc(w) + '</span>').join('') + '</div></div>' +
        '<div class="pv-wn-row"><span class="pv-wn-label">Hypernym chain</span><div class="pv-chain">' + chain + '</div></div>' +
        '<div class="pv-wn-row"><span class="pv-wn-label">Hyponyms</span><div class="pv-wn-chips">' + v.hyponyms.map((w) => '<span class="pv-chip">' + esc(w) + '</span>').join('') + '</div></div>' +
        '<div class="pv-wn-row"><span class="pv-wn-label">Antonyms</span><span class="pv-wn-antonym">' + esc(v.antonyms) + '</span></div>', '');
    }
    if (v.kind === 'formula') {
      const panel = (p) => '<div class="pv-formula-side"><strong>' + esc(p.title) + '</strong><ul>' + p.items.map((item) => '<li>' + icon('arrow-right') + '<span>' + esc(item) + '</span></li>').join('') + '</ul></div>';
      return visualFrame(v.title, '<div class="pv-formula">' + esc(v.formula) + '</div><div class="pv-compare-grid">' + panel(v.left) + panel(v.right) + '</div>', v.caption);
    }
    return '';
  }

  // ---------------------------------------------------------------------
  // Slide renderers
  // ---------------------------------------------------------------------
  function slideHtml(slide) {
    if (slide.type === 'cover') {
      return '<section class="slide slide-cover">' +
        '<div class="slide-cover-grid" aria-hidden="true"></div>' +
        '<div class="cover-orbs" aria-hidden="true"><span></span><span></span><span></span></div>' +
        '<div class="cover-copy">' +
          '<span class="cover-eyebrow">' + icon('sparkles') + esc(slide.eyebrow) + '</span>' +
          '<h1>' + esc(slide.title) + '</h1>' +
          '<p class="cover-sub">' + esc(slide.subtitle) + '</p>' +
          '<p class="cover-tagline">' + esc(slide.tagline) + '</p>' +
          '<div class="cover-chips">' + slide.chips.map((chip) => '<span>' + esc(chip) + '</span>').join('') + '</div>' +
        '</div>' +
        '<div class="cover-constellation" aria-hidden="true">' +
          '<span class="cc-node n1">one-hot</span><span class="cc-node n2">context</span><span class="cc-node n3">GloVe</span><span class="cc-node n4">bias</span><span class="cc-node n5">cosine</span><span class="cc-node n6">WordNet</span>' +
          '<div class="cc-center"><small>Week 11</small><strong>meaning</strong></div>' +
          '<svg viewBox="0 0 420 380" fill="none"><line x1="210" y1="190" x2="70" y2="72"/><line x1="210" y1="190" x2="340" y2="58"/><line x1="210" y1="190" x2="58" y2="280"/><line x1="210" y1="190" x2="340" y2="288"/><line x1="210" y1="190" x2="378" y2="186"/><line x1="210" y1="190" x2="180" y2="342"/></svg>' +
        '</div>' +
      '</section>';
    }
    if (slide.type === 'roadmap') {
      const phases = slide.phases.map((phase) =>
        '<div class="roadmap-phase tone-' + esc(phase.tone) + '"><span class="rp-dot"></span><h3>' + esc(phase.title) + '</h3><div class="rp-modules">' + phase.modules.map((m) => '<span>' + esc(m) + '</span>').join('') + '</div></div>'
      ).join('');
      return '<section class="slide slide-content slide-roadmap">' +
        slideHead(slide) +
        '<div class="roadmap-phases">' + phases + '</div>' +
        (slide.callout ? '<div class="slide-callout">' + icon('bulb') + '<span>' + esc(slide.callout) + '</span></div>' : '') +
      '</section>';
    }
    if (slide.type === 'concept') {
      const hasVisual = !!slide.visual;
      const bullets = (slide.bullets || []).map((b) => '<li>' + icon('check-circle') + '<span>' + esc(b) + '</span></li>').join('');
      return '<section class="slide slide-content slide-concept">' +
        slideHead(slide) +
        '<div class="slide-concept-grid' + (hasVisual ? '' : ' no-visual') + '">' +
          '<ul class="slide-bullets">' + bullets + '</ul>' +
          (hasVisual ? '<div class="slide-visual-card">' + renderVisual(slide.visual) + '</div>' : '') +
        '</div>' +
        (slide.callout ? '<div class="slide-callout">' + icon('bulb') + '<span>' + esc(slide.callout) + '</span></div>' : '') +
      '</section>';
    }
    if (slide.type === 'question') {
      return '<section class="slide slide-question">' +
        '<div class="sq-inner">' +
          '<span class="slide-eyebrow">' + icon('quiz') + esc(slide.eyebrow) + '</span>' +
          '<h1>' + esc(slide.title) + '</h1>' +
          (slide.subtitle ? '<p class="sq-sub">' + esc(slide.subtitle) + '</p>' : '') +
          (slide.bullet_hint ? '<div class="sq-hint">' + icon('bulb') + '<span>' + esc(slide.bullet_hint) + '</span></div>' : '') +
          '<div class="sq-actions"><button type="button" class="pres-btn pres-btn-primary" id="presRevealBtn">' + icon('eye') + '<span>' + (answerRevealed ? 'Hide expected answer' : 'Reveal expected answer') + '</span></button></div>' +
          '<div class="sq-answer" id="presAnswer"' + (answerRevealed ? '' : ' hidden') + '>' +
            '<span class="sq-answer-label">' + icon('check-circle') + 'Expected answer &amp; discussion note</span>' +
            '<p>' + esc(slide.answer) + '</p>' +
          '</div>' +
        '</div>' +
      '</section>';
    }
    if (slide.type === 'closing') {
      const take = (slide.takeaways || []).map((t, i) => '<div class="close-takeaway"><span>' + String(i + 1).padStart(2, '0') + '</span><p>' + esc(t) + '</p></div>').join('');
      return '<section class="slide slide-content slide-closing">' +
        '<span class="slide-eyebrow">' + icon('flag') + esc(slide.eyebrow) + '</span>' +
        '<h1>' + esc(slide.title) + '</h1>' +
        '<p class="slide-subtitle">' + esc(slide.subtitle) + '</p>' +
        '<div class="close-takeaway-grid">' + take + '</div>' +
        '<div class="close-exit"><span class="kicker">Exit ticket</span><p>' + esc(slide.exit_ticket) + '</p></div>' +
        '<div class="close-actions"><a class="pres-btn pres-btn-primary" href="/lab">' + icon('flask') + ' Open Practical Lab</a><a class="pres-btn" href="/quiz">' + icon('quiz') + ' Take the quiz</a><a class="pres-btn pres-btn-ghost" href="/teacher">' + icon('graduation') + ' Back to Teacher Mode</a></div>' +
      '</section>';
    }
    return '';
  }

  function slideHead(slide) {
    return '<header class="slide-head">' +
      '<span class="slide-eyebrow">' + esc(slide.eyebrow) + '</span>' +
      '<h1>' + esc(slide.title) + '</h1>' +
      (slide.subtitle ? '<p class="slide-subtitle">' + esc(slide.subtitle) + '</p>' : '') +
    '</header>';
  }

  // ---------------------------------------------------------------------
  // App shell
  // ---------------------------------------------------------------------
  function notesHtml(slide) {
    return '<aside class="pres-notes" id="presNotes" aria-label="Speaker notes">' +
      '<div class="pn-head">' + icon('message') + '<strong>Speaker notes</strong><span>Slide ' + (current + 1) + ' · press N to hide</span></div>' +
      '<p>' + esc(slide.notes || 'No speaker notes for this slide.') + '</p>' +
    '</aside>';
  }

  function overviewHtml() {
    const cards = slides.map((slide, index) =>
      '<button type="button" class="pres-ov-card' + (index === current ? ' active' : '') + '" data-pres-idx="' + index + '">' +
        '<span class="ov-num">' + String(index + 1).padStart(2, '0') + '</span>' +
        '<span class="ov-tag">' + esc(slide.eyebrow || slide.type) + '</span>' +
        '<strong>' + esc(slide.title) + '</strong>' +
      '</button>'
    ).join('');
    return '<div class="pres-overview" id="presOverview" role="dialog" aria-modal="true" aria-label="Slide overview">' +
      '<div class="pres-overview-panel">' +
        '<div class="po-head"><div><span class="kicker">Presentation overview</span><h2>All ' + slides.length + ' slides</h2></div><button type="button" class="pres-icon-btn" id="presOverviewClose" aria-label="Close overview">' + icon('close') + '</button></div>' +
        '<div class="pres-overview-grid">' + cards + '</div>' +
      '</div>' +
    '</div>';
  }

  function topbarHtml() {
    const slide = slides[current];
    const isFull = !!document.fullscreenElement;
    const nextTheme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    return '<header class="pres-topbar">' +
      '<div class="pres-brand"><span class="pres-brand-mark">' + icon('presentation') + '</span><div><strong>NLP Learning Lab</strong><span>Week 11 · Words Have Meaning</span></div></div>' +
      '<div class="pres-progress-wrap" aria-hidden="true"><div class="pres-progress"><div class="pres-progress-bar" style="width:' + (((current + 1) / slides.length) * 100).toFixed(1) + '%;"></div></div><span>' + esc(slide.eyebrow || '') + '</span></div>' +
      '<div class="pres-controls">' +
        '<a class="pres-icon-btn" href="/static/slides/NLP_Learning_Lab_Week11_Slides.pdf" target="_blank" rel="noopener" title="Download PDF slides" aria-label="Download PDF slides">' + icon('download') + '</a>' +
'<button type="button" class="pres-icon-btn" id="presNotesBtn" aria-pressed="' + (showNotes ? 'true' : 'false') + '" title="Toggle speaker notes (N)" aria-label="Toggle speaker notes">' + icon('message') + '</button>' +
        '<button type="button" class="pres-icon-btn" id="presOverviewBtn" title="Slide overview (O)" aria-label="Open slide overview">' + icon('grid-3') + '</button>' +
        '<button type="button" class="pres-icon-btn" id="presThemeBtn" title="Switch to ' + nextTheme + ' theme" aria-label="Switch light or dark theme">' + icon(nextTheme === 'dark' ? 'moon' : 'sun') + '</button>' +
        '<button type="button" class="pres-icon-btn" id="presFullBtn" title="Fullscreen (F)" aria-label="Toggle fullscreen">' + icon(isFull ? 'minimize' : 'maximize') + '</button>' +
        '<a class="pres-exit" href="/teacher" title="Exit presentation">' + icon('close') + '<span>Exit</span></a>' +
      '</div>' +
    '</header>';
  }

  function footerHtml() {
    const slide = slides[current];
    return '<footer class="pres-footer">' +
      '<button type="button" class="pres-btn" id="presPrevBtn"' + (current === 0 ? ' disabled' : '') + '>' + icon('arrow-left') + ' Previous</button>' +
      '<div class="pres-counter"><span class="pc-module">' + esc(slide.module_id && slide.module_id !== 'overview' ? 'Module · ' + slide.module_id : (slide.type === 'cover' ? 'Welcome' : slide.type === 'closing' ? 'Synthesis' : 'Week 11')) + '</span><strong>' + String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0') + '</strong></div>' +
      '<div class="pres-shortcuts" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> navigate <kbd>N</kbd> notes <kbd>O</kbd> overview <kbd>F</kbd> fullscreen</div>' +
      '<button type="button" class="pres-btn pres-btn-primary" id="presNextBtn"' + (current === slides.length - 1 ? ' disabled' : '') + '>Next ' + icon('arrow-right') + '</button>' +
    '</footer>';
  }

  function render() {
    if (!slides.length) return;
    const slide = slides[current];
    app.innerHTML = topbarHtml() +
      '<main class="pres-stage" id="presStage" tabindex="-1">' + slideHtml(slide) + '</main>' +
      footerHtml() +
      (showNotes ? notesHtml(slide) : '') +
      (overviewOpen ? overviewHtml() : '');
    bind();
    const stage = document.getElementById('presStage');
    if (stage) stage.scrollTop = 0;
  }

  function bind() {
    const on = (id, event, handler) => { const el = document.getElementById(id); if (el) el.addEventListener(event, handler); };
    on('presPrevBtn', 'click', () => goTo(current - 1));
    on('presNextBtn', 'click', () => goTo(current + 1));
    on('presNotesBtn', 'click', toggleNotes);
    on('presOverviewBtn', 'click', toggleOverview);
    on('presThemeBtn', 'click', toggleTheme);
    on('presFullBtn', 'click', toggleFullscreen);
    on('presRevealBtn', 'click', () => { answerRevealed = !answerRevealed; render(); });
    on('presOverviewClose', 'click', toggleOverview);
    const overview = document.getElementById('presOverview');
    if (overview) {
      overview.addEventListener('click', (event) => { if (event.target === overview) toggleOverview(); });
      Array.prototype.forEach.call(overview.querySelectorAll('[data-pres-idx]'), (card) => {
        card.addEventListener('click', () => { overviewOpen = false; goTo(Number(card.getAttribute('data-pres-idx'))); });
      });
    }
  }

  function goTo(index) {
    if (index < 0 || index >= slides.length) return;
    if (index === current && !overviewOpen) { answerRevealed = false; render(); return; }
    current = index;
    answerRevealed = false;
    history.replaceState(null, '', '?slide=' + (current + 1));
    render();
    const stage = document.getElementById('presStage');
    if (stage) stage.focus({ preventScroll: true });
  }

  function toggleNotes() { showNotes = !showNotes; render(); }
  function toggleOverview() {
    overviewOpen = !overviewOpen;
    render();
    if (overviewOpen) { const btn = document.getElementById('presOverviewClose'); if (btn) btn.focus(); }
  }
  function toggleTheme() {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('nlp-lab-theme', next); } catch (err) { /* ignore */ }
    render();
  }
  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) await root.requestFullscreen();
      else await document.exitFullscreen();
    } catch (err) { /* fullscreen may be blocked by the browser */ }
    render();
  }

  document.addEventListener('keydown', (event) => {
    if (!slides.length) return;
    const tag = (event.target && event.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    const onButton = tag === 'BUTTON' || tag === 'A';
    if (key === 'Escape' && overviewOpen) { event.preventDefault(); toggleOverview(); return; }
    if (overviewOpen) return;
    if (key === 'ArrowRight' || key === 'PageDown' || (key === ' ' && !onButton)) { event.preventDefault(); goTo(current + 1); }
    else if (key === 'ArrowLeft' || key === 'PageUp') { event.preventDefault(); goTo(current - 1); }
    else if (key === 'Home') { event.preventDefault(); goTo(0); }
    else if (key === 'End') { event.preventDefault(); goTo(slides.length - 1); }
    else if (key === 'n' || key === 'N') { event.preventDefault(); toggleNotes(); }
    else if (key === 'o' || key === 'O') { event.preventDefault(); toggleOverview(); }
    else if (key === 'f' || key === 'F') { event.preventDefault(); toggleFullscreen(); }
  });

  document.addEventListener('fullscreenchange', () => {
    const btn = document.getElementById('presFullBtn');
    if (btn) btn.innerHTML = icon(document.fullscreenElement ? 'minimize' : 'maximize');
  });

  // ---------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------
  async function boot() {
    try {
      const response = await fetch('/api/presentation', { headers: { 'Accept': 'application/json' } });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error((body.error && body.error.message) || 'Could not load the slide deck.');
      slides = body.data.slides || [];
      if (!slides.length) throw new Error('The presentation has no slides yet.');
      const params = new URLSearchParams(window.location.search);
      const requestedModule = params.get('module');
      const requestedSlide = parseInt(params.get('slide'), 10);
      let start = 0;
      if (requestedModule) {
        const found = slides.findIndex((s) => s.module_id === requestedModule);
        if (found !== -1) start = found;
      } else if (!isNaN(requestedSlide) && requestedSlide >= 1 && requestedSlide <= slides.length) {
        start = requestedSlide - 1;
      }
      current = start;
      render();
    } catch (err) {
      app.innerHTML = '<div class="pres-loading"><div class="error-box" style="max-width:560px; text-align:left;">' + icon('alert') + '<div><strong>Presentation could not load</strong>' + esc(err.message || 'Check that the Flask server is running.') + '<div class="error-actions"><a class="pres-btn pres-btn-primary" href="/presentation">Retry</a><a class="pres-btn" href="/teacher">Teacher Mode</a></div></div></div></div>';
    }
  }

  boot();
})();
