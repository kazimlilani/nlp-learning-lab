/* Teacher Mode: instructor overview, per-module teaching notes */
(function () {
  'use strict';
  const NLP = window.NLP;
  const esc = NLP.escapeHtml;

  let renderSeq = 0;
  const cache = {};
  let detail = null;

  function setActiveTab(id) {
    NLP.$$('.teacher-tab').forEach((btn) => btn.classList.toggle('active', btn.getAttribute('data-teacher-id') === id));
  }

  function overviewHtml(data) {
    const o = data.overview;
    const objectives = data.learning_objectives.map((item) => '<li>' + NLP.icon('check-circle') + '<span>' + esc(item) + '</span></li>').join('');
    const lessonRows = o.lesson_plan.map((item) => '<tr><td class="lp-time"><span class="chip-static">' + esc(item.time) + '</span></td><td class="lp-seg"><strong>' + esc(item.segment) + '</strong></td><td>' + esc(item.detail) + '</td></tr>').join('');
    const materials = o.materials.map((item) => '<li>' + esc(item) + '</li>').join('');
    const prerequisites = o.prerequisites.map((item) => '<li>' + esc(item) + '</li>').join('');
    const assessment = o.assessment.map((item) => '<li>' + esc(item) + '</li>').join('');
    const principles = o.teaching_principles.map((item) => '<li>' + esc(item) + '</li>').join('');

    return '' +
      '<section class="nlp-card teacher-hero-card">' +
        '<div class="th-top">' +
          '<div class="th-copy">' +
            '<span class="kicker">Week 11 · Instructor guide</span>' +
            '<h2>' + esc(o.title) + '</h2>' +
            '<p class="th-sub">' + esc(o.subtitle) + '</p>' +
            '<p class="th-big">' + esc(o.big_picture) + '</p>' +
          '</div>' +
          '<div class="th-art" aria-hidden="true"><span class="icon-tile lg">' + NLP.icon('graduation') + '</span></div>' +
        '</div>' +
        '<div class="result-summary">' +
          '<span class="badge-soft"><span class="tag-dot"></span>' + esc(o.duration) + '</span>' +
          '<span class="badge-soft badge-neutral badge-wrap">' + esc(o.audience) + '</span>' +
        '</div>' +
        '<div class="metric-grid" style="margin-top:12px;">' +
          '<div class="metric-tile accent"><span class="metric-label">Teaching modules</span><span class="metric-value">' + data.modules.length + '</span><span class="metric-sub">with full notes</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Learning objectives</span><span class="metric-value">' + data.learning_objectives.length + '</span><span class="metric-sub">for the week</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Projector slides</span><span class="metric-value">' + data.presentation_slide_count + '</span><span class="metric-sub">presentation mode</span></div>' +
          '<div class="metric-tile"><span class="metric-label">Lesson plan</span><span class="metric-value">90<span style="font-size:.8rem;"> min</span></span><span class="metric-sub">' + o.lesson_plan.length + ' timed segments</span></div>' +
        '</div>' +
        '<div class="qr-actions">' +
          '<a class="btn btn-primary" href="/presentation">' + NLP.icon('presentation') + ' Start presentation</a>' +
          '<button type="button" class="btn btn-outline-soft" data-teacher-jump="one-hot">' + NLP.icon('book') + ' Open Module 01 notes</button>' +
          '<a class="btn btn-ghost" href="/">' + NLP.icon('dashboard') + ' Student dashboard</a>' +
        '</div>' +
      '</section>' +

      '<div class="teacher-two-col" style="margin-top:16px;">' +
        '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('target') + '</span><div><h2>Learning objectives</h2><p>What students should be able to do by the end of Week 11.</p></div></div></div><ul class="teacher-objectives">' + objectives + '</ul></section>' +
        '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('users') + '</span><div><h2>Audience &amp; prerequisites</h2><p>Set expectations before the session begins.</p></div></div></div><ul class="teacher-bullets">' + prerequisites + '</ul><div class="tn-divider">Materials</div><ul class="teacher-bullets">' + materials + '</ul></section>' +
      '</div>' +

      '<section class="nlp-card teacher-note-card" style="margin-top:16px;">' +
        '<div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('clock') + '</span><div><h2>Lesson plan · 90 minutes</h2><p>Timings are a guide. The presentation mode follows the same journey.</p></div></div><span class="badge-soft badge-neutral">' + o.lesson_plan.length + ' segments</span></div>' +
        '<div class="table-wrap"><table class="data-table lesson-plan-table"><thead><tr><th>Time</th><th>Segment</th><th>What to do</th></tr></thead><tbody>' + lessonRows + '</tbody></table></div>' +
      '</section>' +

      '<div class="teacher-two-col" style="margin-top:16px;">' +
        '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('quiz') + '</span><div><h2>Assessment</h2><p>Formative checks, summative quiz and applied lab work.</p></div></div></div><ul class="teacher-bullets">' + assessment + '</ul></section>' +
        '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('bulb') + '</span><div><h2>Teaching principles</h2><p>Habits that make this week land.</p></div></div></div><ul class="teacher-bullets">' + principles + '</ul></section>' +
      '</div>';
  }

  function moduleHtml(m) {
    const steps = m.steps.map((step, index) => '<li><span class="ts-num">' + (index + 1) + '</span><div><strong>' + esc(step.title) + '</strong><p>' + esc(step.detail) + '</p></div></li>').join('');
    const questions = m.questions.map((item, index) =>
      '<div class="teacher-qa">' +
        '<div class="tq-question"><span class="tq-num">Q' + (index + 1) + '</span><p>' + esc(item.q) + '</p></div>' +
        '<details class="tq-answer"><summary>' + NLP.icon('eye') + ' Show expected answer</summary><div>' + esc(item.a) + '</div></details>' +
      '</div>'
    ).join('');
    const misconceptions = m.misconceptions.map((item, index) =>
      '<div class="misconception-card">' +
        '<div class="mc-row myth"><span class="mc-label">' + NLP.icon('circle-x') + 'Myth ' + (index + 1) + '</span><p>' + esc(item.myth) + '</p></div>' +
        '<div class="mc-row reality"><span class="mc-label">' + NLP.icon('check-circle') + 'Reality</span><p>' + esc(item.reality) + '</p></div>' +
      '</div>'
    ).join('');
    const discussions = m.discussion.map((item) => '<li>' + NLP.icon('message') + '<span>' + esc(item) + '</span></li>').join('');

    return '' +
      '<section class="nlp-card teacher-module-hero accent-' + m.accent + '">' +
        '<div class="tmh-copy">' +
          '<span class="kicker">Module ' + String(m.number).padStart(2, '0') + ' · ' + esc(m.tag) + '</span>' +
          '<h2>' + esc(m.title) + '</h2>' +
          '<p class="tmh-big">“' + esc(m.big_idea) + '”</p>' +
          '<div class="result-summary">' +
            '<span class="badge-soft"><span class="tag-dot"></span>' + NLP.icon('clock') + ' ' + esc(m.duration) + ' teaching time</span>' +
            '<span class="badge-soft badge-neutral">Module ' + m.number + ' of 10</span>' +
          '</div>' +
        '</div>' +
        '<div class="tmh-actions">' +
          '<a class="btn btn-primary" href="' + esc(m.route) + '">' + NLP.icon('external') + ' Open student module</a>' +
          '<a class="btn btn-outline-soft" href="/presentation?module=' + esc(m.id) + '">' + NLP.icon('presentation') + ' Present this module</a>' +
        '</div>' +
      '</section>' +

      '<div class="teacher-two-col" style="margin-top:16px;">' +
        '<div class="teacher-col">' +
          '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('target') + '</span><div><h2>Learning objective</h2></div></div></div><p class="teacher-lead-p">' + esc(m.objective) + '</p></section>' +
          '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('book') + '</span><div><h2>Simple definition</h2><p>The sentence you can put on the board.</p></div></div></div><div class="definition-box">' + esc(m.definition) + '</div></section>' +
          '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('list') + '</span><div><h2>Step-by-step explanation</h2><p>Walk through these steps in order.</p></div></div></div><ol class="teacher-steps">' + steps + '</ol></section>' +
        '</div>' +
        '<div class="teacher-col">' +
          '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('message') + '</span><div><h2>Classroom example</h2><p>' + esc(m.classroom_example.title) + '</p></div></div></div><p class="teacher-lead-p">' + esc(m.classroom_example.body) + '</p><div class="teacher-board"><span class="tb-label">' + NLP.icon('presentation') + ' Board / projector</span><pre>' + esc(m.classroom_example.board) + '</pre></div></section>' +
          '<div class="callout tip">' + NLP.icon('bulb') + '<div><span class="callout-title">Teaching tip</span>' + esc(m.teaching_tip) + '</div></div>' +
          '<section class="nlp-card teacher-takeaway"><span class="kicker">Key takeaway for students</span><p>' + esc(m.key_takeaway) + '</p></section>' +
        '</div>' +
      '</div>' +

      '<section class="nlp-card teacher-note-card" style="margin-top:16px;">' +
        '<div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('quiz') + '</span><div><h2>Questions to ask students</h2><p>Ask first, let students think, then reveal the expected answer.</p></div></div><span class="badge-soft badge-neutral">' + m.questions.length + ' questions</span></div>' +
        '<div class="teacher-qa-list">' + questions + '</div>' +
      '</section>' +

      '<div class="teacher-two-col" style="margin-top:16px;">' +
        '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('alert') + '</span><div><h2>Common misconceptions</h2><p>Name them explicitly — students will meet them in the quiz.</p></div></div></div><div class="misconception-list">' + misconceptions + '</div></section>' +
        '<div class="teacher-col">' +
          '<section class="nlp-card teacher-note-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('users') + '</span><div><h2>Discussion questions</h2><p>Open-ended prompts for pairs or whole-class talk.</p></div></div></div><ul class="teacher-discussion-list">' + discussions + '</ul></section>' +
          '<section class="nlp-card teacher-note-card bonus-card"><div class="card-head"><div class="card-head-main"><span class="icon-tile sm">' + NLP.icon('sparkles') + '</span><div><h2>Bonus question</h2><p>For fast finishers or extension work.</p></div></div></div><p class="teacher-lead-p"><strong>' + esc(m.bonus.q) + '</strong></p><details class="tq-answer"><summary>' + NLP.icon('eye') + ' Show answer &amp; marking hint</summary><div>' + esc(m.bonus.a) + '</div></details></section>' +
        '</div>' +
      '</div>';
  }

  async function showOverview() {
    const seq = ++renderSeq;
    setActiveTab('overview');
    history.replaceState(null, '', '#overview');
    if (cache.overview) { detail.innerHTML = overviewHtml(cache.overview); return; }
    detail.innerHTML = '<div class="nlp-card"><div class="loading-box"><div class="loading-spinner"></div><strong>Loading the instructor overview…</strong></div></div>';
    try {
      const data = await NLP.api('/api/teacher');
      if (seq !== renderSeq) return;
      cache.overview = data;
      detail.innerHTML = overviewHtml(data);
    } catch (err) {
      if (seq !== renderSeq) return;
      NLP.showError(detail, err);
    }
  }

  async function showModule(id) {
    const seq = ++renderSeq;
    setActiveTab(id);
    history.replaceState(null, '', '#' + id);
    if (cache[id]) { detail.innerHTML = moduleHtml(cache[id]); return; }
    detail.innerHTML = '<div class="nlp-card"><div class="loading-box"><div class="loading-spinner"></div><strong>Loading teaching notes…</strong><span>Fetching objectives, steps, classroom questions and misconceptions.</span></div></div>';
    try {
      const data = await NLP.api('/api/teacher/' + encodeURIComponent(id));
      if (seq !== renderSeq) return;
      cache[id] = data;
      detail.innerHTML = moduleHtml(data);
    } catch (err) {
      if (seq !== renderSeq) return;
      NLP.showError(detail, err);
    }
  }

  function navigate(id) {
    if (!id) return;
    if (id === 'overview') showOverview(); else showModule(id);
    if (window.innerWidth < 1200) {
      const top = document.querySelector('.teacher-layout');
      if (top) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    detail = document.getElementById('teacherDetail');
    if (!detail) return;
    NLP.$$('.teacher-tab').forEach((btn) => btn.addEventListener('click', () => navigate(btn.getAttribute('data-teacher-id'))));
    detail.addEventListener('click', (event) => {
      const jump = event.target.closest ? event.target.closest('[data-teacher-jump]') : null;
      if (jump) navigate(jump.getAttribute('data-teacher-jump'));
    });
    const hash = (location.hash || '').replace('#', '');
    if (hash && document.querySelector('.teacher-tab[data-teacher-id="' + hash.replace(/"/g, '') + '"]')) navigate(hash);
    else showOverview();
  });
})();
