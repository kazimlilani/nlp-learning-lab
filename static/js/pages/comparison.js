/* Comparison page: interactive "Which representation fits?" quick practice */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let data = null;
  let index = 0;
  let answered = false;
  let score = 0;
  let box = null;
  let progressEl = null;

  function methodById(id) {
    return (data.methods || []).find((m) => m.id === id) || { id: id, title: id, icon: 'circle', accent: 'indigo' };
  }

  function renderQuestion() {
    const item = data.quick_matches[index];
    answered = false;
    progressEl.textContent = 'Scenario ' + (index + 1) + ' of ' + data.quick_matches.length + ' · Score ' + score;
    const options = data.methods.map((method) =>
      '<button type="button" class="qm-option accent-' + esc(method.accent) + '" data-qm-method="' + esc(method.id) + '">' +
        '<span class="icon-tile sm">' + NLP.icon(method.icon) + '</span>' +
        '<span class="qm-opt-text"><strong>' + esc(method.title) + '</strong><small>' + esc(method.tagline) + '</small></span>' +
        '<span class="qm-mark" aria-hidden="true"></span>' +
      '</button>'
    ).join('');
    box.innerHTML = '' +
      '<div class="qm-scenario"><span class="qm-icon">' + NLP.icon('quote') + '</span><p>' + esc(item.scenario) + '</p></div>' +
      '<div class="qm-options" role="group" aria-label="Choose the best representation">' + options + '</div>' +
      '<div id="qmFeedback" aria-live="polite"></div>' +
      '<div class="qm-actions"><span class="small-note">Best starting point — not the only possible tool.</span><span class="spacer" style="flex:1 1 auto;"></span><button type="button" class="btn btn-primary" id="qmNextBtn" style="display:none;"></button></div>';
    NLP.$$('[data-qm-method]', box).forEach((btn) => btn.addEventListener('click', () => choose(btn.getAttribute('data-qm-method'))));
  }

  function choose(methodId) {
    if (answered) return;
    answered = true;
    const item = data.quick_matches[index];
    const correct = methodId === item.best;
    if (correct) score += 1;
    const buttons = NLP.$$('[data-qm-method]', box);
    buttons.forEach((btn) => {
      btn.disabled = true;
      const id = btn.getAttribute('data-qm-method');
      if (id === item.best) { btn.classList.add('is-correct'); btn.querySelector('.qm-mark').innerHTML = NLP.icon('check'); }
      if (id === methodId && !correct) { btn.classList.add('is-wrong'); btn.querySelector('.qm-mark').innerHTML = NLP.icon('close'); }
    });
    const best = methodById(item.best);
    progressEl.textContent = 'Scenario ' + (index + 1) + ' of ' + data.quick_matches.length + ' · Score ' + score;
    const feedback = document.getElementById('qmFeedback');
    feedback.innerHTML = '<div class="scenario-feedback ' + (correct ? 'correct' : 'incorrect') + '">' +
      '<div class="sf-head">' + NLP.icon(correct ? 'check-circle' : 'circle-x') + '<strong>' + (correct ? 'Correct — ' + esc(best.title) : 'Not quite. Best fit: ' + esc(best.title)) + '</strong></div>' +
      '<p>' + esc(item.why) + '</p></div>';
    const nextBtn = document.getElementById('qmNextBtn');
    nextBtn.style.display = 'inline-flex';
    nextBtn.innerHTML = index < data.quick_matches.length - 1 ? 'Next scenario ' + NLP.icon('arrow-right') : 'Show my score ' + NLP.icon('arrow-right');
    nextBtn.addEventListener('click', () => {
      if (index < data.quick_matches.length - 1) { index += 1; renderQuestion(); } else { renderSummary(); }
    });
    nextBtn.focus();
  }

  function renderSummary() {
    const total = data.quick_matches.length;
    const pct = Math.round((score / total) * 100);
    progressEl.textContent = 'Completed · Score ' + score + ' / ' + total;
    box.innerHTML = '<div class="scenario-summary">' +
      '<span class="icon-tile lg">' + NLP.icon('award') + '</span>' +
      '<span class="kicker">Quick practice complete</span>' +
      '<h3>You matched ' + score + ' of ' + total + ' scenarios (' + pct + '%)</h3>' +
      '<p>' + (score === total ? 'Excellent — you can choose a representation based on the task, data and need for explicit knowledge.' : 'Revisit the comparison table above: match each scenario to what the method is designed to capture.') + '</p>' +
      '<div class="scenario-summary-actions"><button type="button" class="btn btn-outline-soft" id="qmRestart">' + NLP.icon('refresh') + ' Try again</button><a class="btn btn-primary" href="/quiz">' + NLP.icon('quiz') + ' Take the 20-question quiz</a></div>' +
      '</div>';
    document.getElementById('qmRestart').addEventListener('click', () => { index = 0; score = 0; renderQuestion(); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const raw = document.getElementById('comparison-data');
    box = document.getElementById('quickMatch');
    progressEl = document.getElementById('qmProgress');
    if (!raw || !box) return;
    try { data = JSON.parse(raw.textContent); } catch (err) { data = null; }
    if (!data || !data.quick_matches || !data.quick_matches.length) {
      box.innerHTML = NLP.emptyHtml('Quick practice is unavailable right now.', 'info');
      return;
    }
    renderQuestion();
  });
})();
