/* ==========================================================================
   NLP Learning Lab — shared front-end helpers
   Theme, navigation, API wrapper, loading/error states, session progress,
   model status, toasts, modals and small rendering utilities.
   ========================================================================== */
(function () {
  'use strict';

  const NLP = (window.NLP = window.NLP || {});
  const doc = document;

  // ---------------------------------------------------------------------
  // Tiny DOM helpers & embedded JSON
  // ---------------------------------------------------------------------
  const $ = (selector, root) => (root || doc).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || doc).querySelectorAll(selector));
  NLP.$ = $;
  NLP.$$ = $$;

  function readJSON(id, fallback) {
    const el = doc.getElementById(id);
    if (!el) return fallback;
    try { return JSON.parse(el.textContent); } catch (err) { return fallback; }
  }

  NLP.icons = readJSON('nlp-icons', {});
  NLP.samples = readJSON('nlp-samples', {});
  NLP.progress = readJSON('nlp-progress', null);
  NLP.model = readJSON('nlp-model', null);

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  NLP.escapeHtml = escapeHtml;

  NLP.icon = function (name, cls) {
    const path = NLP.icons[name] || NLP.icons.circle || '';
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  };

  NLP.fmt = function (value, digits) {
    const d = digits === undefined ? 3 : digits;
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return n.toFixed(d);
  };
  NLP.trimNum = function (value, digits) {
    const d = digits === undefined ? 4 : digits;
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return String(parseFloat(n.toFixed(d)));
  };
  NLP.signed = function (value, digits) {
    const d = digits === undefined ? 3 : digits;
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(d);
  };
  NLP.pct = function (value, digits) {
    const d = digits === undefined ? 1 : digits;
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return n.toFixed(d) + '%';
  };
  NLP.clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  NLP.debounce = function (fn, wait) {
    let timer = null;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(ctx, args), wait);
    };
  };

  // ---------------------------------------------------------------------
  // Theme
  // ---------------------------------------------------------------------
  const themeMeta = () => {
    const styles = getComputedStyle(doc.documentElement);
    const pick = (name) => styles.getPropertyValue(name).trim();
    return {
      text: pick('--text') || '#111827',
      text2: pick('--text-2') || '#475467',
      text3: pick('--text-3') || '#78849d',
      border: pick('--border') || '#e3e8f2',
      surface: pick('--surface') || '#ffffff',
      surface2: pick('--surface-2') || '#f8f9fd',
      surface3: pick('--surface-3') || '#eef2f9',
      primary: pick('--primary') || '#4f46e5',
      grid: 'rgba(148, 163, 184, .16)',
      green: '#22c55e',
      amber: '#f59e0b',
      rose: '#f43f5e',
      teal: '#14b8a6',
      violet: '#8b5cf6',
      sky: '#0ea5e9'
    };
  };
  NLP.themeColors = themeMeta;

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    doc.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('nlp-lab-theme', next); } catch (err) { /* ignore */ }
    if (window.Chart) {
      Chart.defaults.color = themeMeta().text2;
      Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
    }
    doc.dispatchEvent(new CustomEvent('nlp:theme', { detail: { theme: next } }));
  }
  NLP.setTheme = applyTheme;
  NLP.toggleTheme = function () {
    applyTheme(doc.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  };

  // ---------------------------------------------------------------------
  // Sidebar
  // ---------------------------------------------------------------------
  function openSidebar() {
    const sidebar = $('#sidebar'), backdrop = $('#sidebarBackdrop'), btn = $('#menuToggle');
    if (!sidebar) return;
    sidebar.classList.add('open');
    if (backdrop) backdrop.hidden = false;
    doc.body.classList.add('sidebar-open');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }
  function closeSidebar() {
    const sidebar = $('#sidebar'), backdrop = $('#sidebarBackdrop'), btn = $('#menuToggle');
    if (!sidebar) return;
    sidebar.classList.remove('open');
    if (backdrop) backdrop.hidden = true;
    doc.body.classList.remove('sidebar-open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  NLP.closeSidebar = closeSidebar;

  // ---------------------------------------------------------------------
  // Toasts
  // ---------------------------------------------------------------------
  NLP.toast = function (message, options) {
    const opts = Object.assign({ title: '', type: 'info', duration: 3800 }, options || {});
    const stack = $('#toastStack');
    if (!stack) return;
    const iconName = opts.type === 'success' ? 'check-circle' : opts.type === 'error' ? 'alert' : opts.type === 'warn' ? 'alert' : 'info';
    const el = doc.createElement('div');
    el.className = 'nlp-toast ' + (opts.type || 'info');
    el.setAttribute('role', 'status');
    el.innerHTML = NLP.icon(iconName) + '<div>' + (opts.title ? '<strong>' + escapeHtml(opts.title) + '</strong>' : '') + '<span>' + escapeHtml(message) + '</span></div>';
    stack.appendChild(el);
    const remove = () => {
      if (!el.parentNode) return;
      el.classList.add('leaving');
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 230);
    };
    el.addEventListener('click', remove);
    setTimeout(remove, Math.max(1500, opts.duration || 3800));
  };

  // ---------------------------------------------------------------------
  // Modal confirm
  // ---------------------------------------------------------------------
  NLP.confirm = function (options) {
    const opts = Object.assign({ title: 'Are you sure?', message: '', confirmLabel: 'Confirm', cancelLabel: 'Cancel', danger: false }, options || {});
    return new Promise((resolve) => {
      const backdrop = doc.createElement('div');
      backdrop.className = 'nlp-modal-backdrop';
      backdrop.innerHTML = '<div class="nlp-modal" role="dialog" aria-modal="true" aria-labelledby="nlpModalTitle">' +
        '<h3 id="nlpModalTitle">' + escapeHtml(opts.title) + '</h3>' +
        '<p>' + escapeHtml(opts.message) + '</p>' +
        '<div class="nlp-modal-actions">' +
        '<button type="button" class="btn btn-sm btn-outline-soft" data-modal-cancel>' + escapeHtml(opts.cancelLabel) + '</button>' +
        '<button type="button" class="btn btn-sm ' + (opts.danger ? 'btn-danger-soft' : 'btn-primary') + '" data-modal-confirm>' + escapeHtml(opts.confirmLabel) + '</button>' +
        '</div></div>';
      const previousFocus = doc.activeElement;
      const close = (result) => {
        doc.removeEventListener('keydown', onKey);
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
        resolve(result);
      };
      const onKey = (event) => {
        if (event.key === 'Escape') { event.preventDefault(); close(false); }
        if (event.key === 'Tab') {
          const focusables = $$('button', backdrop);
          if (!focusables.length) return;
          const first = focusables[0], last = focusables[focusables.length - 1];
          if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      };
      doc.addEventListener('keydown', onKey);
      backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(false); });
      $('[data-modal-cancel]', backdrop).addEventListener('click', () => close(false));
      $('[data-modal-confirm]', backdrop).addEventListener('click', () => close(true));
      doc.body.appendChild(backdrop);
      $('[data-modal-confirm]', backdrop).focus();
    });
  };

  // ---------------------------------------------------------------------
  // API wrapper
  // ---------------------------------------------------------------------
  function NLPError(message, code, status, details) {
    this.name = 'NLPError';
    this.message = message;
    this.code = code || 'REQUEST_FAILED';
    this.status = status || 0;
    this.details = details || {};
  }
  NLPError.prototype = Object.create(Error.prototype);
  NLPError.prototype.constructor = NLPError;
  NLP.NLPError = NLPError;

  NLP.api = async function (url, payload, options) {
    const opts = options || {};
    const fetchOpts = { method: payload === undefined ? 'GET' : 'POST', headers: { 'Accept': 'application/json' } };
    if (payload !== undefined) {
      fetchOpts.headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(payload);
    }
    if (opts.signal) fetchOpts.signal = opts.signal;
    let response;
    try {
      response = await fetch(url, fetchOpts);
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      throw new NLPError('Could not reach the Flask server. Make sure the app is still running, then try again.', 'NETWORK_ERROR', 0);
    }
    let body = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.indexOf('application/json') !== -1) {
      try { body = await response.json(); } catch (err) { body = null; }
    }
    if (!response.ok || (body && body.success === false)) {
      const apiErr = (body && body.error) || {};
      throw new NLPError(
        apiErr.message || ('The request failed (HTTP ' + response.status + ').'),
        apiErr.code || 'REQUEST_FAILED',
        response.status,
        apiErr.details || {}
      );
    }
    if (!body) throw new NLPError('The server returned an unexpected response.', 'BAD_RESPONSE', response.status);
    return Object.prototype.hasOwnProperty.call(body, 'data') ? body.data : body;
  };

  NLP.post = (url, payload, options) => NLP.api(url, payload || {}, options);
  NLP.get = (url, options) => NLP.api(url, undefined, options);

  // ---------------------------------------------------------------------
  // Loading & error rendering
  // ---------------------------------------------------------------------
  NLP.loadingHtml = function (title, text, small) {
    return '<div class="loading-box' + (small ? ' sm' : '') + '" role="status">' +
      '<div class="loading-spinner" aria-hidden="true"></div>' +
      '<strong>' + escapeHtml(title || 'Running Python…') + '</strong>' +
      (text ? '<span>' + escapeHtml(text) + '</span>' : '') + '</div>';
  };
  NLP.showLoading = function (target, title, text, small) {
    const el = typeof target === 'string' ? $(target) : target;
    if (el) { el.innerHTML = NLP.loadingHtml(title, text, small); el.setAttribute('aria-busy', 'true'); }
  };
  NLP.clearLoading = function (target) {
    const el = typeof target === 'string' ? $(target) : target;
    if (el) el.removeAttribute('aria-busy');
  };
  NLP.emptyHtml = function (message, iconName) {
    return '<div class="empty-state">' + NLP.icon(iconName || 'info') + '<div>' + escapeHtml(message) + '</div></div>';
  };

  NLP.setButtonLoading = function (button, isLoading, loadingText) {
    if (!button) return;
    if (isLoading) {
      if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>' + escapeHtml(loadingText || button.dataset.loadingText || 'Working…') + '</span>';
    } else {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
        delete button.dataset.originalHtml;
      }
    }
  };

  // Guard against accidental double-clicks while a button's async action runs.
  NLP.withButton = async function (button, loadingText, task) {
    if (button && button.dataset.nlpBusy === '1') return undefined;
    if (button) button.dataset.nlpBusy = '1';
    NLP.setButtonLoading(button, true, loadingText);
    try {
      return await task();
    } finally {
      if (button) {
        delete button.dataset.nlpBusy;
        NLP.setButtonLoading(button, false);
      }
    }
  };

  NLP.suggestionList = function (error) {
    const details = (error && error.details) || {};
    let suggestions = details.suggestions;
    if (Array.isArray(suggestions)) return suggestions.filter((item) => typeof item === 'string');
    if (suggestions && typeof suggestions === 'object') {
      return [].concat.apply([], Object.values(suggestions).filter(Array.isArray));
    }
    // Some endpoints (analogy, bias measurement) wrap suggestions inside each missing word entry.
    if (Array.isArray(details.missing) && details.missing.length) {
      const collected = [];
      details.missing.forEach((item) => {
        if (item && Array.isArray(item.suggestions)) collected.push.apply(collected, item.suggestions);
      });
      if (collected.length) return collected;
    }
    return [];
  };

  NLP.errorHtml = function (error) {
    const err = error || {};
    const suggestions = NLP.suggestionList(err).slice(0, 6);
    let extra = '';
    if (err.code === 'MODEL_UNAVAILABLE') {
      extra = '<div class="small-note" style="margin-top:6px;">Tip: run <code>python download_assets.py</code> in the project folder, or check your internet connection for the first download.</div>';
    }
    const chips = suggestions.length
      ? '<div class="error-actions"><span class="small-note">Try:</span>' + suggestions.map((word) => '<button type="button" class="suggestion-chip" data-suggestion="' + escapeHtml(word) + '">' + escapeHtml(word) + '</button>').join('') + '</div>'
      : '';
    return '<div class="error-box" role="alert">' + NLP.icon('alert') + '<div><strong>' + escapeHtml(err.code === 'WORD_NOT_FOUND' ? 'Word not found in vocabulary' : err.code === 'MODEL_UNAVAILABLE' ? 'Model unavailable' : 'Could not complete that') + '</strong>' +
      escapeHtml(err.message || 'Something went wrong.') + extra + chips + '</div></div>';
  };

  NLP.showError = function (target, error, options) {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    const opts = options || {};
    el.innerHTML = NLP.errorHtml(error);
    el.removeAttribute('aria-busy');
    if (typeof opts.onSuggestion === 'function') {
      $$('[data-suggestion]', el).forEach((chip) => {
        chip.addEventListener('click', () => opts.onSuggestion(chip.getAttribute('data-suggestion')));
      });
    }
  };

  // ---------------------------------------------------------------------
  // Session progress
  // ---------------------------------------------------------------------
  const PROGRESS_DEFAULTS = {
    completed_modules: [], completed_count: 0, total_modules: 10, module_percent: 0,
    lab_tasks_completed: [], lab_count: 0, total_lab_tasks: 8, lab_percent: 0,
    quiz_best: null, quiz_attempts: 0, quiz_percent: 0, overall_percent: 0
  };

  function normalizeProgress(progress) {
    const p = Object.assign({}, PROGRESS_DEFAULTS, progress || {});
    p.completed_modules = Array.isArray(p.completed_modules) ? p.completed_modules : [];
    p.lab_tasks_completed = Array.isArray(p.lab_tasks_completed) ? p.lab_tasks_completed : [];
    return p;
  }

  NLP.applyProgress = function (progress) {
    const p = normalizeProgress(progress);
    NLP.progress = p;
    const total = p.total_modules || 10;

    const sidebarText = $('#sidebarProgressText');
    const sidebarBar = $('#sidebarProgressBar');
    const sidebarWrap = $('#sidebarProgressWrap');
    if (sidebarText) sidebarText.textContent = p.completed_count + ' / ' + total;
    if (sidebarBar) sidebarBar.style.width = NLP.clamp(p.module_percent || 0, 0, 100) + '%';
    if (sidebarWrap) sidebarWrap.setAttribute('aria-valuenow', String(p.completed_count));

    $$('[data-sidebar-module]').forEach((link) => {
      const id = link.getAttribute('data-sidebar-module');
      const done = p.completed_modules.indexOf(id) !== -1;
      link.classList.toggle('complete', done);
      if (done) link.setAttribute('aria-label', (link.textContent || '').trim() + ' — completed'); else link.removeAttribute('aria-label');
    });
    const labBadge = $('#navLabBadge');
    if (labBadge) labBadge.textContent = p.lab_count + '/' + (p.total_lab_tasks || 8);

    $$('[data-complete-for]').forEach((pill) => {
      const id = pill.getAttribute('data-complete-for');
      const done = p.completed_modules.indexOf(id) !== -1;
      pill.classList.toggle('is-done', done);
      pill.classList.toggle('is-active', !done);
      pill.innerHTML = NLP.icon(done ? 'check-circle' : 'circle') + '<span>' + (done ? 'Completed' : 'Not completed yet') + '</span>';
    });
    doc.dispatchEvent(new CustomEvent('nlp:progress', { detail: p }));
  };

  NLP.loadProgress = async function () {
    try {
      const p = await NLP.api('/api/progress');
      NLP.applyProgress(p);
      return p;
    } catch (err) {
      if (!NLP.progress) NLP.applyProgress(PROGRESS_DEFAULTS);
      return NLP.progress;
    }
  };

  NLP.markComplete = async function (moduleId, options) {
    const opts = options || {};
    if (NLP.progress && NLP.progress.completed_modules && NLP.progress.completed_modules.indexOf(moduleId) !== -1) {
      return NLP.progress;
    }
    try {
      const p = await NLP.api('/api/progress', { action: 'complete_module', module: moduleId });
      const newly = !!p.newly_completed;
      NLP.applyProgress(p);
      if (newly && !opts.silent) {
        NLP.toast('Nice work — this module is marked complete for this session.', { title: 'Module complete', type: 'success', duration: 4200 });
      }
      return p;
    } catch (err) {
      if (!opts.silent) NLP.toast(err.message || 'Could not save progress.', { title: 'Progress not saved', type: 'warn' });
      return NLP.progress;
    }
  };

  NLP.markLabTask = async function (taskId, options) {
    const opts = options || {};
    if (NLP.progress && NLP.progress.lab_tasks_completed && NLP.progress.lab_tasks_completed.indexOf(taskId) !== -1) {
      return NLP.progress;
    }
    try {
      const p = await NLP.api('/api/progress', { action: 'lab_task', task: taskId });
      const newly = !!p.newly_completed;
      NLP.applyProgress(p);
      if (newly && !opts.silent) {
        NLP.toast('Lab task completed — keep exploring or check your checklist.', { title: 'Lab progress', type: 'success', duration: 3400 });
      }
      return p;
    } catch (err) {
      if (!opts.silent) NLP.toast(err.message || 'Could not save lab progress.', { title: 'Progress not saved', type: 'warn' });
      return NLP.progress;
    }
  };

  NLP.resetProgress = async function () {
    const p = await NLP.api('/api/progress', { action: 'reset' });
    NLP.applyProgress(p);
    return p;
  };

  // ---------------------------------------------------------------------
  // Pretrained model status
  // ---------------------------------------------------------------------
  let modelPollTimer = null;

  NLP.updateModelStatus = function (status) {
    if (!status) return;
    NLP.model = Object.assign({}, NLP.model || {}, status);
    const state = status.state || (status.loaded ? 'loaded' : status.loading ? 'loading' : 'not_loaded');
    const pill = $('#modelPill');
    if (pill) {
      pill.setAttribute('data-state', state);
      const label = $('.model-pill-text', pill);
      if (label) {
        label.textContent = state === 'loaded' ? 'GloVe ready' : state === 'loading' ? 'GloVe loading…' : state === 'error' ? 'GloVe unavailable' : 'GloVe on demand';
      }
      pill.title = state === 'loaded'
        ? 'Pretrained GloVe model is loaded and cached in memory (' + (status.vocab_size || 400000).toLocaleString() + ' words, ' + (status.vector_size || 50) + ' dimensions).'
        : state === 'loading' ? 'The pretrained GloVe model is loading in the background.'
        : state === 'error' ? 'The pretrained GloVe model could not be loaded. Open a module for details.'
        : 'The pretrained GloVe model loads on first use.';
    }
    doc.dispatchEvent(new CustomEvent('nlp:model-status', { detail: NLP.model }));
  };

  NLP.refreshModelStatus = async function () {
    try {
      const status = await NLP.api('/api/model/status');
      NLP.updateModelStatus(status);
      clearTimeout(modelPollTimer);
      if (status.loading) {
        modelPollTimer = setTimeout(NLP.refreshModelStatus, 3000);
      }
      return status;
    } catch (err) {
      return NLP.model;
    }
  };

  NLP.loadModel = async function () {
    clearTimeout(modelPollTimer);
    NLP.updateModelStatus(Object.assign({}, NLP.model || {}, { state: 'loading', loading: true }));
    try {
      const status = await NLP.api('/api/model/load', {});
      NLP.updateModelStatus(status);
      NLP.toast(status.message || 'Pretrained GloVe model loaded.', { title: 'Embeddings ready', type: 'success' });
      return status;
    } catch (err) {
      try { await NLP.refreshModelStatus(); } catch (ignored) { /* ignore */ }
      throw err;
    }
  };

  // ---------------------------------------------------------------------
  // Charts & rendering helpers
  // ---------------------------------------------------------------------
  NLP.charts = {};

  NLP.makeChart = function (canvas, config) {
    if (!window.Chart) return null;
    const el = typeof canvas === 'string' ? $('#' + canvas) : canvas;
    if (!el) return null;
    const key = el.id || (el.dataset.chartKey || 'chart-' + Math.random().toString(36).slice(2));
    if (NLP.charts[key]) { try { NLP.charts[key].destroy(); } catch (err) { /* ignore */ } }
    const theme = themeMeta();
    Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
    Chart.defaults.color = theme.text2;
    const instance = new Chart(el, config);
    NLP.charts[key] = instance;
    return instance;
  };

  NLP.heatStyle = function (value, max, rgb, zeroIsNeutral) {
    if (!value || !max) return '';
    const ratio = NLP.clamp(Number(value) / Number(max), 0, 1);
    const alpha = 0.12 + ratio * 0.78;
    const color = ratio > 0.56 ? '#ffffff' : 'inherit';
    return 'background-color: rgba(' + rgb + ', ' + alpha.toFixed(3) + '); color: ' + color + ';';
  };

  /**
   * Build a coloured matrix table.
   * options: { columns, rows:[{label, values}], rgb, compact, highlight, highlightAxis, showValues }
   */
  NLP.heatmap = function (options) {
    const opts = Object.assign({ rgb: '79, 70, 229', compact: false, highlight: null, highlightAxis: 'both', showValues: true }, options || {});
    const columns = opts.columns || [];
    const rows = opts.rows || [];
    let max = 0;
    rows.forEach((row) => (row.values || []).forEach((value) => { if (Number(value) > max) max = Number(value); }));
    max = opts.max || max || 1;

    const head = '<thead><tr><th class="row-head"></th>' + columns.map((col, colIndex) =>
      '<th class="col-head' + (opts.highlight === colIndex && opts.highlightAxis !== 'row' ? ' hl' : '') + '">' + escapeHtml(col) + '</th>'
    ).join('') + '</tr></thead>';

    const body = '<tbody>' + rows.map((row, rowIndex) => {
      const cells = (row.values || []).map((value, colIndex) => {
        const numeric = Number(value);
        const isHighlighted = opts.highlight !== null && opts.highlight !== undefined && (
          (opts.highlightAxis === 'both' && (rowIndex === opts.highlight || colIndex === opts.highlight)) ||
          (opts.highlightAxis === 'col' && colIndex === opts.highlight) ||
          (opts.highlightAxis === 'row' && rowIndex === opts.highlight)
        );
        const style = NLP.heatStyle(numeric, max, opts.rgb);
        return '<td class="matrix-cell' + (numeric ? ' nonzero' : '') + (isHighlighted ? ' hl' : '') + '"' + (style ? ' style="' + style + '"' : '') + ' data-row="' + rowIndex + '" data-col="' + colIndex + '" title="' + escapeHtml(row.label) + ' × ' + escapeHtml(columns[colIndex] || '') + ': ' + numeric + '">' + (opts.showValues ? numeric : '') + '</td>';
      }).join('');
      const rowHighlighted = opts.highlight !== null && opts.highlight !== undefined && opts.highlightAxis !== 'col' && rowIndex === opts.highlight;
      return '<tr><th class="row-head' + (rowHighlighted ? ' hl' : '') + '">' + escapeHtml(row.label) + '</th>' + cells + '</tr>';
    }).join('') + '</tbody>';

    return '<div class="matrix-scroll"><table class="matrix-table' + (opts.compact ? ' compact' : '') + '">' + head + body + '</table></div>';
  };

  NLP.normalizeBar = function (value, max) {
    const m = max || 1;
    return NLP.clamp((Number(value) || 0) / m, 0, 1) * 100;
  };

  /**
   * Ranked word / neighbour bars.
   * items: [{word, score, detail?}], options: {accent, digits, showRank, max}
   */
  NLP.rankBars = function (items, options) {
    const opts = Object.assign({ digits: 3, showRank: false, max: null }, options || {});
    const list = items || [];
    if (!list.length) return '';
    const scores = list.map((item) => Number(item.score)).filter(Number.isFinite);
    const max = opts.max || Math.max.apply(null, scores.concat([0.0001]));
    return '<div class="hbar-list">' + list.map((item, index) => {
      const raw = Number(item.score);
      const width = NLP.normalizeBar(Math.max(0, raw), max);
      const valueText = (item.valueText !== undefined) ? item.valueText : (raw >= 0 ? raw.toFixed(opts.digits) : '−' + Math.abs(raw).toFixed(opts.digits));
      const rank = opts.showRank ? '<span class="rank-num">' + (index + 1) + '</span>' : '';
      return '<div class="hbar-item">' +
        '<div class="hbar-top">' + rank + '<strong class="hbar-word">' + escapeHtml(item.word) + '</strong>' +
        (item.detail ? '<span class="hbar-detail">' + escapeHtml(item.detail) + '</span>' : '') +
        '<span class="hbar-score">' + escapeHtml(valueText) + '</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width: ' + width.toFixed(1) + '%"></div></div>' +
        '</div>';
    }).join('') + '</div>';
  };

  NLP.copyText = async function (text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = doc.createElement('textarea');
        area.value = text; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0';
        doc.body.appendChild(area); area.select(); doc.execCommand('copy'); doc.body.removeChild(area);
      }
      NLP.toast('Copied to clipboard.', { type: 'success', duration: 1800 });
    } catch (err) {
      NLP.toast('Could not copy automatically. Select the text and press Ctrl+C.', { type: 'warn' });
    }
  };

  // ---------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------
  function init() {
    if (window.Chart) {
      Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
      Chart.defaults.font.size = 12;
      Chart.defaults.color = themeMeta().text2;
    }

    const themeToggle = $('#themeToggle');
    if (themeToggle) themeToggle.addEventListener('click', NLP.toggleTheme);

    const menuBtn = $('#menuToggle');
    const closeBtn = $('#sidebarClose');
    const backdrop = $('#sidebarBackdrop');
    if (menuBtn) menuBtn.addEventListener('click', openSidebar);
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    if (backdrop) backdrop.addEventListener('click', closeSidebar);
    $$('.sidebar a').forEach((link) => link.addEventListener('click', () => { if (window.innerWidth < 1200) closeSidebar(); }));
    doc.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSidebar(); });
    window.addEventListener('resize', () => { if (window.innerWidth >= 1200) closeSidebar(); });

    NLP.applyProgress(NLP.progress || PROGRESS_DEFAULTS);
    NLP.loadProgress();
    if (NLP.model) NLP.updateModelStatus(NLP.model);
    NLP.refreshModelStatus();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
