/* Dashboard: progress cards, session doughnut, learning journey states, reset */
(function () {
  'use strict';
  const NLP = window.NLP;
  let sessionChart = null;

  const centerTextPlugin = {
    id: 'nlpCenterText',
    afterDraw(chart) {
      const info = chart.$nlpCenter;
      if (!info) return;
      const { ctx, chartArea } = chart;
      const x = (chartArea.left + chartArea.right) / 2;
      const y = (chartArea.top + chartArea.bottom) / 2;
      const colors = NLP.themeColors();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colors.text;
      ctx.font = "700 26px Sora, 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(info.done + '/' + info.total, x, y - 5);
      ctx.fillStyle = colors.text3;
      ctx.font = "600 10px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText('MODULES', x, y + 17);
      ctx.restore();
    }
  };

  function renderSessionChart(progress) {
    const canvas = document.getElementById('sessionChart');
    if (!canvas || !window.Chart) return;
    const done = Number(progress.completed_count || 0);
    const total = Number(progress.total_modules || 10);
    const colors = NLP.themeColors();
    if (sessionChart) {
      sessionChart.data.datasets[0].data = [done, Math.max(0, total - done)];
      sessionChart.data.datasets[0].backgroundColor = [colors.green, colors.surface3];
      sessionChart.$nlpCenter = { done, total };
      sessionChart.update();
      return;
    }
    sessionChart = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: ['Completed modules', 'Remaining modules'],
        datasets: [{
          data: [done, Math.max(0, total - done)],
          backgroundColor: [colors.green, colors.surface3],
          borderWidth: 0,
          hoverOffset: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '78%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ' ' + ctx.label + ': ' + ctx.parsed
            }
          }
        }
      },
      plugins: [centerTextPlugin]
    });
    sessionChart.$nlpCenter = { done, total };
  }

  function renderDashboard(progress) {
    const p = progress || NLP.progress || {};
    const totalModules = Number(p.total_modules || 10);
    const completed = Number(p.completed_count || 0);
    const modulePct = Number(p.module_percent || 0);
    const labTotal = Number(p.total_lab_tasks || 8);
    const labCount = Number(p.lab_count || 0);
    const labPct = Number(p.lab_percent || 0);
    const quiz = p.quiz_best || null;

    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    const setWidth = (id, pct) => { const el = document.getElementById(id); if (el) el.style.width = NLP.clamp(pct, 0, 100) + '%'; };

    setText('statCompletedValue', completed + ' / ' + totalModules);
    setWidth('statCompletedBar', modulePct);
    setText('statCompletedSub', completed === 0
      ? 'Finish a module demo to mark it complete.'
      : modulePct + '% of the learning journey complete.');

    setText('statLabValue', labCount + ' / ' + labTotal);
    setWidth('statLabBar', labPct);
    setText('statLabSub', labCount === 0
      ? 'Complete tasks in the Practical Lab.'
      : (labCount >= labTotal ? 'All practical exercises complete — well done!' : labPct + '% of practical exercises complete.'));

    if (quiz) {
      setText('statQuizValue', quiz.score + ' / ' + quiz.total);
      setWidth('statQuizBar', Number(quiz.percentage || 0));
      const sub = document.getElementById('statQuizSub');
      if (sub) sub.innerHTML = '<strong>' + quiz.percentage + '%</strong> · ' + NLP.escapeHtml(quiz.grade || '') + ' · best of ' + Number(p.quiz_attempts || 0) + ' attempt' + (Number(p.quiz_attempts) === 1 ? '' : 's') + '.';
    } else {
      setText('statQuizValue', 'Not yet');
      setWidth('statQuizBar', 0);
      const sub = document.getElementById('statQuizSub');
      if (sub) sub.innerHTML = 'No quiz attempts this session. <a href="/quiz">Take the quiz</a>.';
    }

    setText('legendModules', completed + ' / ' + totalModules);
    setText('legendLab', labCount + ' / ' + labTotal);
    setText('legendQuiz', quiz ? quiz.score + '/' + quiz.total + ' (' + quiz.percentage + '%)' : '—');
    setText('legendOverall', (Number(p.overall_percent) || 0) + '%');

    setText('journeyProgressText', completed + ' / ' + totalModules + ' complete');
    setWidth('journeyProgressBar', modulePct);

    const completedIds = p.completed_modules || [];
    const firstIncomplete = (p.modules || []).find((m) => completedIds.indexOf(m.id) === -1) || null;

    NLP.$$('.journey-card').forEach((card) => {
      const id = card.getAttribute('data-journey-module');
      const done = completedIds.indexOf(id) !== -1;
      const isNext = !done && firstIncomplete && firstIncomplete.id === id;
      card.classList.toggle('is-complete', done);
      card.classList.toggle('is-next', !!isNext);
      const status = card.querySelector('.jc-status');
      if (status) {
        if (done) status.innerHTML = NLP.icon('check-circle') + '<span class="jc-status-text">Completed</span>';
        else if (isNext) status.innerHTML = NLP.icon('arrow-right') + '<span class="jc-status-text">Up next</span>';
        else status.innerHTML = NLP.icon('circle') + '<span class="jc-status-text">Not started</span>';
      }
    });

    const startBtn = document.getElementById('heroStartBtn');
    const startLabel = document.getElementById('heroStartLabel');
    if (startBtn && startLabel) {
      if (firstIncomplete) {
        startBtn.setAttribute('href', firstIncomplete.route);
        startLabel.textContent = completed === 0 ? 'Start with Module 01' : 'Continue: ' + firstIncomplete.title;
      } else {
        startBtn.setAttribute('href', '/one-hot');
        startLabel.textContent = 'Review the journey';
      }
    }

    renderSessionChart(p);
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderDashboard(NLP.progress || {});

    document.addEventListener('nlp:progress', (event) => renderDashboard(event.detail));
    document.addEventListener('nlp:theme', () => renderSessionChart(NLP.progress || {}));

    const resetBtn = document.getElementById('resetProgressBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        const ok = await NLP.confirm({
          title: 'Reset this session?',
          message: 'This clears completed modules, practical lab tasks and your quiz best score for this browser session. It cannot be undone.',
          confirmLabel: 'Reset session',
          danger: true
        });
        if (!ok) return;
        try {
          await NLP.resetProgress();
          NLP.toast('Session progress has been reset.', { title: 'Fresh start', type: 'success' });
        } catch (err) {
          NLP.toast(err.message || 'Could not reset progress.', { title: 'Reset failed', type: 'error' });
        }
      });
    }
  });
})();
