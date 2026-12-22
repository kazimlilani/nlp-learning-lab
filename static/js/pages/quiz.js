/* Interactive Week 11 quiz: one question at a time, immediate feedback, review */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

  let meta = { quiz_size: 20, bank_size: 32, topic_count: 14, topics: [] };
  let app = null;

  const state = {
    phase: 'intro',
    attemptId: null,
    total: 0,
    question: null,
    selected: null,
    answered: false,
    busy: false,
    correctCount: 0,
    answeredCount: 0,
    nextQuestion: null,
    isLast: false,
    results: null,
    reviewFilter: 'all'
  };

  function updateBestPill(best) {
    const pill = document.getElementById('quizBestPill');
    const text = document.getElementById('quizBestPillText');
    if (!pill || !text) return;
    if (best) {
      pill.classList.add('is-done');
      pill.classList.remove('is-active');
      text.textContent = 'Session best: ' + best.score + ' / ' + best.total + ' (' + best.percentage + '%)';
    } else {
      pill.classList.remove('is-done');
      text.textContent = 'No attempt yet';
    }
  }

  function renderIntro() {
    state.phase = 'intro';
    state.results = null;
    const best = NLP.progress && NLP.progress.quiz_best;
    app.innerHTML = '' +
      '<section class="nlp-card quiz-intro">' +
        '<div class="quiz-intro-glow" aria-hidden="true"></div>' +
        '<div class="quiz-intro-top">' +
          '<span class="icon-tile lg">' + NLP.icon('trophy') + '</span>' +
          '<div><span class="kicker">Week 11 · Words Have Meaning</span><h2>Ready to test your understanding?</h2>' +
          '<p>You will answer one question at a time. After you submit each answer you will immediately see whether it was right and read an explanation — no guessing your way through blindly.</p></div>' +
        '</div>' +
        '<div class="metric-grid quiz-intro-stats">' +
          '<div class="metric-tile accent"><span class="metric-label">Questions</span><span class="metric-value">' + meta.quiz_size + '</span><span class="metric-sub">per attempt</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Question bank</span><span class="metric-value">' + meta.bank_size + '</span><span class="metric-sub">randomly drawn</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Topics</span><span class="metric-value">' + meta.topic_count + '</span><span class="metric-sub">all covered every time</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Pass mark</span><span class="metric-value">60%</span><span class="metric-sub">12 of 20 correct</span></div>' +
        '</div>' +
        '<div class="quiz-intro-best">' + (best ? NLP.icon('award') + '<span>Your best this session: <strong>' + best.score + ' / ' + best.total + ' (' + best.percentage + '%)</strong> · ' + esc(best.grade || '') + '</span>' : NLP.icon('info') + '<span>No attempt yet in this session. Your best score will appear on the dashboard.</span>') + '</div>' +
        '<div class="quiz-intro-actions">' +
          '<button type="button" class="btn btn-primary btn-lg" id="quizStartBtn">' + NLP.icon('play') + ' Start quiz</button>' +
          '<span class="small-note">Questions and order are randomised on every attempt.</span>' +
        '</div>' +
      '</section>';
    const startBtn = document.getElementById('quizStartBtn');
    startBtn.addEventListener('click', () => NLP.withButton(startBtn, 'Drawing questions…', startQuiz));
  }

  async function startQuiz() {
    state.busy = true;
    NLP.showLoading(app, 'Drawing your randomised quiz…', 'Selecting questions so every Week 11 topic is covered.', true);
    try {
      const data = await NLP.api('/api/quiz', { action: 'start' });
      state.attemptId = data.attempt_id;
      state.total = data.total;
      state.correctCount = 0;
      state.answeredCount = 0;
      state.results = null;
      state.nextQuestion = null;
      state.isLast = false;
      state.busy = false;
      renderQuestion(data.question);
    } catch (err) {
      state.busy = false;
      NLP.showError(app, err);
      const retry = document.createElement('div');
      retry.style.marginTop = '10px';
      retry.innerHTML = '<button type="button" class="btn btn-soft btn-sm" id="quizRetryStart">' + NLP.icon('refresh') + ' Try starting again</button>';
      app.appendChild(retry);
      const btn = document.getElementById('quizRetryStart');
      if (btn) btn.addEventListener('click', startQuiz);
    }
  }

  function renderQuestion(question) {
    state.phase = 'question';
    state.question = question;
    state.selected = null;
    state.answered = false;
    state.busy = false;
    state.nextQuestion = null;
    state.isLast = false;

    const progress = Math.max(0, Math.round(((question.number - 1) / state.total) * 100));
    const options = question.options.map((option, index) =>
      '<button type="button" class="quiz-option" data-option-index="' + index + '" role="radio" aria-checked="false">' +
        '<span class="qo-letter">' + LETTERS[index] + '</span>' +
        '<span class="qo-text">' + esc(option) + '</span>' +
        '<span class="qo-mark" aria-hidden="true"></span>' +
      '</button>'
    ).join('');

    app.innerHTML = '' +
      '<section class="nlp-card quiz-card" aria-labelledby="quizQuestionTitle">' +
        '<div class="quiz-topline">' +
          '<span class="quiz-counter">Question <strong>' + question.number + '</strong> of ' + state.total + '</span>' +
          '<span class="badge-soft badge-neutral">' + esc(question.topic_label) + '</span>' +
          '<span class="badge-soft badge-neutral">' + esc(question.type_label) + '</span>' +
          '<span class="quiz-live-score">Correct so far: <strong id="quizLiveScore">' + state.correctCount + '</strong></span>' +
        '</div>' +
        '<div class="bar-track quiz-progress-track"><div class="bar-fill" id="quizProgressBar" style="width:' + progress + '%"></div></div>' +
        '<div class="quiz-question-head">' +
          '<span class="kicker">Question ' + question.number + ' · ' + esc(question.topic_label) + '</span>' +
          '<h2 id="quizQuestionTitle">' + esc(question.prompt) + '</h2>' +
        '</div>' +
        '<div class="quiz-options" role="radiogroup" aria-labelledby="quizQuestionTitle">' + options + '</div>' +
        '<div id="quizFeedback" aria-live="polite"></div>' +
        '<div class="quiz-actions">' +
          '<span class="small-note" id="quizActionHint">Choose one answer, then press “Submit answer”.</span>' +
          '<span class="spacer" style="flex:1 1 auto;"></span>' +
          '<button type="button" class="btn btn-primary" id="quizSubmitBtn" disabled>' + NLP.icon('check') + ' Submit answer</button>' +
          '<button type="button" class="btn btn-primary" id="quizNextBtn" style="display:none;"></button>' +
        '</div>' +
      '</section>';

    NLP.$$('.quiz-option', app).forEach((btn) => btn.addEventListener('click', () => selectOption(Number(btn.getAttribute('data-option-index')))));
    document.getElementById('quizSubmitBtn').addEventListener('click', submitAnswer);
    document.getElementById('quizNextBtn').addEventListener('click', goNext);
  }

  function selectOption(index) {
    if (state.busy || state.answered) return;
    state.selected = index;
    NLP.$$('.quiz-option', app).forEach((btn) => {
      const isSelected = Number(btn.getAttribute('data-option-index')) === index;
      btn.classList.toggle('selected', isSelected);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });
    const submit = document.getElementById('quizSubmitBtn');
    if (submit) submit.disabled = false;
    const hint = document.getElementById('quizActionHint');
    if (hint) hint.textContent = 'Answer selected. Press “Submit answer” when you are ready.';
  }

  function markOptions(correctIndex, selectedIndex) {
    NLP.$$('.quiz-option', app).forEach((btn) => {
      const idx = Number(btn.getAttribute('data-option-index'));
      btn.disabled = true;
      btn.classList.remove('selected');
      const mark = btn.querySelector('.qo-mark');
      if (idx === correctIndex) {
        btn.classList.add('is-correct');
        mark.innerHTML = NLP.icon('check');
      } else if (idx === selectedIndex) {
        btn.classList.add('is-wrong');
        mark.innerHTML = NLP.icon('close');
      }
    });
  }

  async function submitAnswer() {
    if (state.selected === null || state.busy || state.answered || !state.question) return;
    state.busy = true;
    const submitBtn = document.getElementById('quizSubmitBtn');
    const nextBtn = document.getElementById('quizNextBtn');
    const hint = document.getElementById('quizActionHint');
    const feedback = document.getElementById('quizFeedback');
    NLP.setButtonLoading(submitBtn, true, 'Checking…');
    NLP.$$('.quiz-option', app).forEach((btn) => { btn.disabled = true; });
    if (hint) hint.textContent = 'Checking your answer…';
    try {
      const data = await NLP.api('/api/quiz', {
        action: 'answer',
        attempt_id: state.attemptId,
        question_id: state.question.id,
        selected: state.selected
      });
      state.busy = false;
      state.answered = true;
      state.correctCount = data.running_correct;
      state.answeredCount = data.answered_count;
      state.nextQuestion = data.next_question;
      state.isLast = data.is_last;
      markOptions(data.correct_index, data.selected);

      const live = document.getElementById('quizLiveScore');
      if (live) live.textContent = String(state.correctCount);
      const bar = document.getElementById('quizProgressBar');
      if (bar) bar.style.width = Math.round((state.answeredCount / state.total) * 100) + '%';

      NLP.setButtonLoading(submitBtn, false);
      submitBtn.style.display = 'none';

      feedback.innerHTML = '<div class="quiz-feedback ' + (data.correct ? 'correct' : 'incorrect') + '">' +
        '<div class="qf-head">' + NLP.icon(data.correct ? 'check-circle' : 'circle-x') +
          '<strong>' + (data.correct ? 'Correct!' : 'Not quite — the correct answer is “' + esc(data.correct_answer) + '”.') + '</strong>' +
        '</div>' +
        (!data.correct ? '<div class="qf-your-answer">Your answer: <span>' + esc(data.selected_answer) + '</span></div>' : '') +
        '<div class="qf-explanation"><span class="kicker">Why this is the answer</span><p>' + esc(data.explanation) + '</p></div>' +
      '</div>';

      nextBtn.style.display = 'inline-flex';
      nextBtn.innerHTML = data.is_last ? 'See my results ' + NLP.icon('trophy') : 'Next question ' + NLP.icon('arrow-right');
      if (hint) hint.textContent = data.is_last ? 'That was the last question. See your results when ready.' : 'Read the explanation, then continue when ready.';
      nextBtn.focus();
    } catch (err) {
      state.busy = false;
      NLP.setButtonLoading(submitBtn, false);
      NLP.$$('.quiz-option', app).forEach((btn) => { btn.disabled = false; });
      if (hint) hint.textContent = 'Something went wrong. Your selection is still here — try again.';
      NLP.showError(feedback, err);
      if (['ATTEMPT_NOT_FOUND', 'ATTEMPT_COMPLETE', 'QUESTION_MISMATCH'].indexOf(err.code) !== -1) {
        feedback.insertAdjacentHTML('beforeend', '<div style="margin-top:10px;"><button type="button" class="btn btn-soft btn-sm" id="quizRecoverBtn">' + NLP.icon('refresh') + ' Start a new quiz</button></div>');
        const recover = document.getElementById('quizRecoverBtn');
        if (recover) recover.addEventListener('click', startQuiz);
      }
    }
  }

  function goNext() {
    if (!state.answered) return;
    if (state.nextQuestion) {
      renderQuestion(state.nextQuestion);
      const first = document.querySelector('.quiz-option');
      if (first) first.focus();
    } else {
      submitQuiz();
    }
  }

  async function submitQuiz() {
    state.busy = true;
    NLP.showLoading(app, 'Calculating your score…', 'Scoring your answers and building a personalised review.');
    try {
      const data = await NLP.api('/api/quiz', { action: 'submit', attempt_id: state.attemptId });
      state.busy = false;
      state.phase = 'results';
      state.results = data;
      state.reviewFilter = 'all';
      renderResults(data);
      updateBestPill(data.best);
      NLP.loadProgress();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      state.busy = false;
      NLP.showError(app, err);
      const actions = document.createElement('div');
      actions.style.marginTop = '12px';
      actions.innerHTML = '<button type="button" class="btn btn-primary" id="quizSubmitRetry">' + NLP.icon('refresh') + ' Try submitting again</button>';
      app.appendChild(actions);
      const retry = document.getElementById('quizSubmitRetry');
      if (retry) retry.addEventListener('click', submitQuiz);
    }
  }

  function renderTopicBreakdown(items) {
    return items.map((item) => {
      const pct = item.total ? (item.correct / item.total) * 100 : 0;
      const perfect = item.correct === item.total;
      return '<div class="hbar-item">' +
        '<div class="hbar-top"><strong class="hbar-word">' + (perfect ? NLP.icon('check-circle') + ' ' : '') + esc(item.label) + '</strong>' +
        '<span class="hbar-score">' + item.correct + ' / ' + item.total + '</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;' + (perfect ? ' background:linear-gradient(90deg,#16a34a,#4ade80);' : '') + '"></div></div>' +
      '</div>';
    }).join('');
  }

  function reviewItemHtml(item, originalIndex) {
    const selectedLetter = LETTERS[item.selected] || '?';
    const correctLetter = LETTERS[item.correct_index] || '?';
    return '<article class="review-item ' + (item.is_correct ? 'correct' : 'incorrect') + '">' +
      '<div class="ri-head">' +
        '<span class="ri-status">' + NLP.icon(item.is_correct ? 'check-circle' : 'circle-x') + '</span>' +
        '<span class="ri-num">Question ' + (originalIndex + 1) + '</span>' +
        '<span class="badge-soft badge-neutral">' + esc(item.topic_label) + '</span>' +
        '<span class="badge-soft badge-neutral">' + esc(item.type_label) + '</span>' +
      '</div>' +
      '<h4 class="ri-prompt">' + esc(item.prompt) + '</h4>' +
      '<div class="ri-answers">' +
        '<div class="ri-answer-row"><span class="ri-label">Your answer</span><div class="ri-opt ' + (item.is_correct ? 'is-right' : 'is-wrong') + '"><span class="ri-letter">' + selectedLetter + '</span><span>' + esc(item.selected_answer) + '</span></div></div>' +
        (!item.is_correct ? '<div class="ri-answer-row"><span class="ri-label">Correct answer</span><div class="ri-opt is-right"><span class="ri-letter">' + correctLetter + '</span><span>' + esc(item.correct_answer) + '</span></div></div>' : '') +
      '</div>' +
      '<div class="ri-explanation"><span class="kicker">Why</span><p>' + esc(item.explanation) + '</p></div>' +
    '</article>';
  }

  function renderReview(data) {
    const list = document.getElementById('quizReviewList');
    if (!list) return;
    const filter = state.reviewFilter;
    const items = data.review.map((item, idx) => ({ item: item, idx: idx })).filter((entry) => filter === 'all' || !entry.item.is_correct);
    if (!items.length) {
      list.innerHTML = NLP.emptyHtml('You answered every question correctly — nothing to review here. Try a fresh attempt for a new set of questions!', 'award');
      return;
    }
    list.innerHTML = items.map((entry) => reviewItemHtml(entry.item, entry.idx)).join('');
  }

  function renderResults(data) {
    const pct = Number(data.percentage) || 0;
    const gradeClass = data.passed ? 'passed' : 'not-passed';
    app.innerHTML = '' +
      '<section class="nlp-card quiz-result-hero">' +
        '<div class="qr-ring ' + gradeClass + '" style="--score-pct:' + NLP.clamp(pct, 0, 100) + ';" role="img" aria-label="Score ' + pct + '%">' +
          '<div class="qr-ring-inner"><strong>' + pct + '%</strong><span>' + data.score + ' / ' + data.total + '</span></div>' +
        '</div>' +
        '<div class="qr-copy">' +
          '<span class="kicker">Quiz complete</span>' +
          '<h2>' + esc(data.grade) + '</h2>' +
          '<p>' + esc(data.message) + '</p>' +
          '<div class="result-summary" style="margin-top:10px;">' +
            '<span class="badge-soft ' + (data.passed ? 'badge-green' : 'badge-amber') + '">' + NLP.icon(data.passed ? 'check-circle' : 'info') + (data.passed ? 'Passed · 60% or above' : 'Below the 60% pass mark') + '</span>' +
            '<span class="badge-soft badge-neutral">' + data.correct_count + ' correct · ' + data.incorrect_count + ' incorrect</span>' +
            (data.is_new_best ? '<span class="badge-soft badge-amber">' + NLP.icon('award') + 'New session best!</span>' : '<span class="badge-soft badge-neutral">Session best: ' + data.best.score + ' / ' + data.best.total + ' (' + data.best.percentage + '%)</span>') +
            '<span class="badge-soft badge-neutral">Attempt ' + data.attempts + ' this session</span>' +
          '</div>' +
          '<div class="qr-actions">' +
            '<button type="button" class="btn btn-primary" id="quizRestartBtn">' + NLP.icon('refresh') + ' Try again — new random questions</button>' +
            '<a class="btn btn-outline-soft" href="/lab">' + NLP.icon('flask') + ' Open Practical Lab</a>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<section class="nlp-card quiz-breakdown">' +
        '<div class="section-head" style="margin-bottom:10px;"><div><span class="kicker">By topic</span><h3 style="font-size:1.05rem;">Where you are strong — and what to revisit</h3></div></div>' +
        '<div class="hbar-list">' + renderTopicBreakdown(data.topic_breakdown) + '</div>' +
      '</section>' +
      '<section class="nlp-card quiz-review">' +
        '<div class="section-head" style="margin-bottom:12px;">' +
          '<div><span class="kicker">Answer review</span><h3 style="font-size:1.08rem;">Every question, your answer, and why</h3></div>' +
          '<div class="btn-group-soft" role="group" aria-label="Filter review">' +
            '<button type="button" class="btn active" data-review-filter="all">All ' + data.total + '</button>' +
            '<button type="button" class="btn" data-review-filter="incorrect">Incorrect only ' + data.incorrect_count + '</button>' +
          '</div>' +
        '</div>' +
        '<div id="quizReviewList" class="review-list"></div>' +
      '</section>';

    document.getElementById('quizRestartBtn').addEventListener('click', () => NLP.withButton(document.getElementById('quizRestartBtn'), 'Drawing questions…', startQuiz));
    NLP.$$('[data-review-filter]', app).forEach((btn) => btn.addEventListener('click', () => {
      state.reviewFilter = btn.getAttribute('data-review-filter');
      NLP.$$('[data-review-filter]', app).forEach((b) => b.classList.toggle('active', b === btn));
      renderReview(data);
    }));
    renderReview(data);
  }

  document.addEventListener('DOMContentLoaded', () => {
    app = document.getElementById('quizApp');
    if (!app) return;
    const metaEl = document.getElementById('quiz-meta');
    if (metaEl) { try { meta = JSON.parse(metaEl.textContent); } catch (err) { /* keep defaults */ } }
    const best = NLP.progress && NLP.progress.quiz_best;
    updateBestPill(best);
    document.addEventListener('nlp:progress', (event) => {
      if (state.phase === 'intro') {
        const p = event.detail || {};
        updateBestPill(p.quiz_best || null);
      }
    });
    renderIntro();

    document.addEventListener('keydown', (event) => {
      if (state.phase !== 'question') return;
      const tag = (event.target && event.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key >= '1' && event.key <= '9') {
        const idx = Number(event.key) - 1;
        if (state.question && idx < state.question.options.length && !state.answered && !state.busy) { event.preventDefault(); selectOption(idx); }
      } else if (event.key === 'Enter') {
        const nextBtn = document.getElementById('quizNextBtn');
        if (nextBtn && nextBtn.style.display !== 'none') { event.preventDefault(); goNext(); }
        else {
          const submitBtn = document.getElementById('quizSubmitBtn');
          if (submitBtn && !submitBtn.disabled && submitBtn.style.display !== 'none') { event.preventDefault(); submitAnswer(); }
        }
      }
    });
  });
})();
