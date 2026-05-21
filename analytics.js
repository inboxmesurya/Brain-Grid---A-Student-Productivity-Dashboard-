/* ============================================================
   Brain Grid — Analytics.js v4
   Chart.js rendering — cream & green theme
   ============================================================ */

const Analytics = {
  chartInstance: null,

  renderWeeklyChart(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const data = BrainGrid.getWeeklyAnalytics();

    if (this.chartInstance) {
      this.chartInstance.destroy();
    }

    const ctx = canvas.getContext('2d');

    const greenGrad = ctx.createLinearGradient(0, 0, 0, 220);
    greenGrad.addColorStop(0, 'rgba(31, 122, 90, 0.55)');
    greenGrad.addColorStop(1, 'rgba(31, 122, 90, 0.05)');

    const greenLine = ctx.createLinearGradient(0, 0, 0, 220);
    greenLine.addColorStop(0, 'rgba(47, 150, 100, 0.35)');
    greenLine.addColorStop(1, 'rgba(47, 150, 100, 0.02)');

    this.chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: data.map(d => d.day),
        datasets: [
          {
            label: 'Study Minutes',
            data: data.map(d => d.study_minutes),
            backgroundColor: greenGrad,
            borderColor: 'rgba(31, 122, 90, 0.4)',
            borderWidth: 1,
            borderRadius: 5,
            borderSkipped: false,
            barPercentage: 0.5,
            order: 2,
          },
          {
            label: 'Tasks Done',
            data: data.map(d => d.tasks_completed),
            type: 'line',
            borderColor: 'rgba(47, 150, 100, 0.7)',
            backgroundColor: greenLine,
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#1f7a5a',
            pointBorderColor: '#f8f5f0',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            order: 1,
            yAxisID: 'y1',
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          intersect: false,
          mode: 'index',
        },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              color: 'rgba(160, 185, 170, 0.8)',
              font: { family: "'DM Sans', sans-serif", size: 11 },
              boxWidth: 10,
              boxHeight: 10,
              borderRadius: 3,
              useBorderRadius: true,
              padding: 14,
            }
          },
          tooltip: {
            backgroundColor: 'rgba(10, 28, 20, 0.95)',
            borderColor: 'rgba(31, 61, 43, 0.12)',
            borderWidth: 1,
            titleColor: '#e6f4ea',
            bodyColor: '#a7c4b8',
            titleFont: { family: "'Space Grotesk', sans-serif", weight: 600 },
            bodyFont: { family: "'DM Sans', sans-serif" },
            padding: 10,
            cornerRadius: 8,
            displayColors: true,
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: 'rgba(160, 185, 170, 0.8)',
              font: { family: "'DM Sans', sans-serif", size: 11 },
            },
            border: { display: false },
          },
          y: {
            position: 'left',
            grid: {
              color: 'rgba(31, 122, 90, 0.07)',
              drawBorder: false,
            },
            ticks: {
              color: 'rgba(160, 185, 170, 0.8)',
              font: { family: "'DM Sans', sans-serif", size: 11 },
              callback: v => v + ' min',
            },
            border: { display: false },
            beginAtZero: true,
          },
          y1: {
            position: 'right',
            grid: { display: false },
            ticks: {
              color: 'rgba(160, 185, 170, 0.8)',
              font: { family: "'DM Sans', sans-serif", size: 11 },
              stepSize: 1,
            },
            border: { display: false },
            beginAtZero: true,
          }
        }
      }
    });
  },

  renderFocusRing(scoreData, maxScore = 100) {
    const fillEl = document.getElementById('focusRingFill');
    const valueEl = document.getElementById('focusScoreNumber');
    if (!fillEl || !valueEl) return;

    const radius = 62;
    const circumference = 2 * Math.PI * radius;
    const pct = Math.min(scoreData.total / maxScore, 1);
    const offset = circumference * (1 - pct);

    fillEl.style.strokeDasharray = circumference;
    fillEl.style.stroke = 'url(#focusGrad)';
    fillEl.style.strokeDashoffset = circumference;

    requestAnimationFrame(() => {
      setTimeout(() => {
        fillEl.style.strokeDashoffset = offset;
      }, 300);
    });

    this._animateNumber(valueEl, 0, scoreData.total, 1200);

    const breakdownEl = document.getElementById('focusBreakdown');
    if (breakdownEl) {
      breakdownEl.innerHTML = `
        <div class="focus-breakdown-item">
          <span>Tasks</span><span>+${scoreData.breakdown.tasks}</span>
        </div>
        <div class="focus-breakdown-item">
          <span>Pomodoros</span><span>+${scoreData.breakdown.pomodoro}</span>
        </div>
        <div class="focus-breakdown-item">
          <span>Streak</span><span>+${scoreData.breakdown.streak}</span>
        </div>
      `;
    }
  },

  _animateNumber(el, from, to, duration) {
    const start = performance.now();
    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(from + (to - from) * eased);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
};
