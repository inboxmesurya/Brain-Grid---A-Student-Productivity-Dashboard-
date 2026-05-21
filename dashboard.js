/* ============================================================
   Brain Grid — Dashboard.js v5
   Insights · Time Leakage · Report Download · Icon Controls
   ============================================================ */

const QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "It's not about having time. It's about making time.", author: "Unknown" },
  { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
  { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "The way to get started is to quit talking and begin doing.", author: "Walt Disney" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Discipline is the bridge between goals and accomplishment.", author: "Jim Rohn" },
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
  { text: "Your future is created by what you do today, not tomorrow.", author: "Robert Kiyosaki" },
];

document.addEventListener('DOMContentLoaded', () => {
  // Re-initialize Lucide icons if needed (in case they fired before DOM was ready)
  if (window.lucide) lucide.createIcons();

  // Greeting
  const greetEl = document.getElementById('greeting');
  if (greetEl) {
    const hour = new Date().getHours();
    let greet = 'Good evening';
    if (hour < 12) greet = 'Good morning';
    else if (hour < 17) greet = 'Good afternoon';
    greetEl.textContent = greet;
  }

  renderMotivationQuote();
  renderInsights();
  updateStats(true);
  updateTodaySummary();

  // Pomodoro mini widget — instantiate AFTER DOMContentLoaded to ensure elements exist
  const timer = new PomodoroTimer({
    onTick: (status) => updatePomodoroMini(status),
    onStateChange: (state) => updatePomoControls(state),
    onSessionComplete: (info) => {
      updateStats();
      updateTodaySummary();
      renderRecentActivity();
      updateTimeLeakage();
      renderInsights();
      updateStudyGoal();
      updateFocusSummary();
      BrainGrid.toast(
        info.type === 'focus'
          ? `Focus session #${info.sessions} complete! Time for a break.`
          : 'Break over! Ready for another focus session?'
      );
    },
  });

  updatePomodoroMini(timer.getStatus());
  updatePomoControls({ running: timer.getStatus().running, mode: timer.getStatus().mode });

  const pomoStartBtn = document.getElementById('pomoStart');
  const pomoResetBtn = document.getElementById('pomoReset');
  if (pomoStartBtn) pomoStartBtn.addEventListener('click', () => timer.toggle());
  if (pomoResetBtn) pomoResetBtn.addEventListener('click', () => timer.reset());

  renderTodayTasks();
  Analytics.renderWeeklyChart('weeklyChart');
  renderWeekTracker();

  const score = BrainGrid.getFocusScore();
  Analytics.renderFocusRing(score);

  renderRecentActivity();
  renderSuggestions();
  updateTimeLeakage();
  initStudyGoal();
  updateFocusSummary();

  // Report download button
  document.getElementById('downloadReportBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    downloadReport();
  });

  // Re-run lucide after dynamic content is injected
  setTimeout(() => { if (window.lucide) lucide.createIcons(); }, 50);
});

// ── Insights Strip ──
function renderInsights() {
  const container = document.getElementById('insightsStrip');
  if (!container) return;

  const insights = [];
  const todayStr = new Date().toISOString().slice(0, 10);
  const analytics = BrainGrid.store.get(BrainGrid.KEYS.ANALYTICS, {});
  const todayData = analytics[todayStr] || { tasks_completed: 0, pomodoro_completed: 0, study_minutes: 0 };
  const weekly = BrainGrid.getWeeklyAnalytics();
  const sessions = BrainGrid.getSessions();
  const streak = BrainGrid.getStreak();
  const distractions = BrainGrid.getDistractions();
  const tasks = BrainGrid.getTasks();
  const todayTasks = tasks.filter(t => t.deadline === todayStr);
  const completedToday = todayTasks.filter(t => t.completed).length;
  const taskPct = todayTasks.length > 0 ? Math.round((completedToday / todayTasks.length) * 100) : null;

  // Insight 1: Study trend vs yesterday (percentage)
  const lastTwo = weekly.slice(-2);
  if (lastTwo.length === 2 && (lastTwo[0].study_minutes > 0 || lastTwo[1].study_minutes > 0)) {
    const prev = lastTwo[0].study_minutes;
    const curr = lastTwo[1].study_minutes;
    if (prev === 0) {
      insights.push({ icon: 'bar-chart-2', label: 'Study Trend', text: 'First study data recorded today — great start!' });
    } else {
      const pct = Math.round(((curr - prev) / prev) * 100);
      if (pct > 0) {
        insights.push({ icon: 'trending-up', label: 'Study Trend', text: 'Study time up ' + pct + '% compared to yesterday.' });
      } else if (pct < -10) {
        insights.push({ icon: 'trending-down', label: 'Study Trend', text: 'Study time down ' + Math.abs(pct) + '% vs yesterday — try one more session!' });
      } else if (todayData.study_minutes > 0) {
        insights.push({ icon: 'minus-circle', label: 'Consistent', text: 'Steady pace — ' + todayData.study_minutes + ' min studied so far today.' });
      }
    }
  }

  // Insight 2: Task progress
  if (todayTasks.length === 0) {
    insights.push({ icon: 'circle', label: 'Tasks', text: 'No tasks due today. Add tasks to track your progress.' });
  } else if (taskPct === 100) {
    insights.push({ icon: 'check-circle', label: 'Tasks Complete', text: 'All ' + todayTasks.length + ' tasks for today done!' });
  } else if (taskPct > 0) {
    insights.push({ icon: 'circle-dot', label: 'Task Progress', text: taskPct + '% done — ' + completedToday + ' of ' + todayTasks.length + ' tasks completed today.' });
  } else {
    insights.push({ icon: 'circle', label: 'Tasks Pending', text: todayTasks.length + ' task' + (todayTasks.length > 1 ? 's' : '') + ' due today, none completed yet.' });
  }

  // Insight 3: Streak or peak hour
  if (streak.count > 1) {
    insights.push({ icon: 'flame', label: 'Streak', text: streak.count + '-day study streak active — keep it going!' });
  } else if (sessions.length > 4) {
    const hourCounts = {};
    sessions.forEach(function(s) { const h = new Date(s.timestamp).getHours(); hourCounts[h] = (hourCounts[h] || 0) + 1; });
    const best = Object.entries(hourCounts).sort(function(a, b) { return b[1] - a[1]; })[0];
    if (best) {
      const h = parseInt(best[0]);
      const disp = h > 12 ? h - 12 : h === 0 ? 12 : h;
      const period = h >= 12 ? 'PM' : 'AM';
      insights.push({ icon: 'trending-up', label: 'Peak Hour', text: 'You focus best around ' + disp + ':00 ' + period + ' — schedule key work then.' });
    }
  } else {
    insights.push({ icon: 'sunrise', label: 'Build a Streak', text: 'Complete a session today to start your streak.' });
  }

  // Insight 4: Distractions or session count
  if (distractions > 2) {
    insights.push({ icon: 'alert-triangle', label: 'Distractions', text: distractions + ' distractions recorded (~' + (distractions * 5) + ' min lost). Stay locked in!' });
  } else if (todayData.pomodoro_completed > 0) {
    insights.push({ icon: 'timer', label: 'Focus Time', text: todayData.pomodoro_completed + ' Pomodoro' + (todayData.pomodoro_completed > 1 ? 's' : '') + ' completed — ' + todayData.study_minutes + ' min of focused work today.' });
  }

  container.innerHTML = insights.map(function(item) {
    return '<div class="insight-card">' +
      '<div class="insight-card-icon">' +
        '<i data-lucide="' + item.icon + '" width="15" height="15" stroke-width="2"></i>' +
      '</div>' +
      '<div class="insight-card-text">' +
        '<strong>' + item.label + '</strong>' +
        item.text +
      '</div>' +
    '</div>';
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// ── Motivation Quote ──
function renderMotivationQuote() {
  const quoteEl = document.getElementById('motivationQuote');
  const authorEl = document.getElementById('motivationAuthor');
  if (!quoteEl || !authorEl) return;

  const dayIndex = new Date().getDate() % QUOTES.length;
  const quote = QUOTES[dayIndex];
  quoteEl.textContent = quote.text;
  authorEl.textContent = `— ${quote.author}`;
}

// ── Stats ──
function updateStats(animate = false) {
  const tasks = BrainGrid.getTasks();
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTasks = tasks.filter(t => t.deadline === todayStr);
  const completedToday = todayTasks.filter(t => t.completed).length;
  const sessions = BrainGrid.getTodaySessions();
  const streak = BrainGrid.getStreak();
  const score = BrainGrid.getFocusScore();

  if (animate) {
    animateStatValue('statTasks', `${completedToday}/${todayTasks.length}`);
    animateStatValue('statSessions', sessions.length);
    animateStatValue('statStreak', `${streak.count}d`);
    animateStatValue('statScore', score.total);
  } else {
    setTextContent('statTasks', `${completedToday}/${todayTasks.length}`);
    setTextContent('statSessions', sessions.length);
    setTextContent('statStreak', `${streak.count}d`);
    setTextContent('statScore', score.total);
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().slice(0, 10);
  const analytics = BrainGrid.store.get(BrainGrid.KEYS.ANALYTICS, {});
  const yData = analytics[yStr] || { tasks_completed: 0, pomodoro_completed: 0 };
  const tData = analytics[todayStr] || { tasks_completed: 0, pomodoro_completed: 0 };

  setTrend('statTasksTrend', completedToday, yData.tasks_completed, 'tasks');
  setTrend('statSessionsTrend', tData.pomodoro_completed, yData.pomodoro_completed, 'sessions');
  setTrend('statStreakTrend', streak.count, 0, 'streak');
  setTrend('statScoreTrend', score.total, 0, 'score');
}

function setTrend(id, current, previous, type) {
  const el = document.getElementById(id);
  if (!el) return;

  if (type === 'streak') {
    el.textContent = current > 0 ? `${current} day${current > 1 ? 's' : ''} active` : 'Start your streak!';
    el.className = 'stat-trend ' + (current > 0 ? 'up' : 'neutral');
    return;
  }
  if (type === 'score') {
    el.textContent = current >= 50 ? 'Great progress!' : current > 0 ? 'Keep going!' : 'Start to earn points';
    el.className = 'stat-trend ' + (current >= 50 ? 'up' : 'neutral');
    return;
  }

  if (previous === 0 && current === 0) {
    el.textContent = 'No activity yet';
    el.className = 'stat-trend neutral';
  } else if (previous === 0) {
    el.textContent = 'New activity today';
    el.className = 'stat-trend up';
  } else {
    const pct = Math.round(((current - previous) / previous) * 100);
    if (pct > 0) {
      el.textContent = '+' + pct + '% vs yesterday';
      el.className = 'stat-trend up';
    } else if (pct < 0) {
      el.textContent = pct + '% vs yesterday';
      el.className = 'stat-trend down';
    } else {
      el.textContent = 'Same as yesterday';
      el.className = 'stat-trend neutral';
    }
  }
}

function animateStatValue(id, finalValue) {
  const el = document.getElementById(id);
  if (!el) return;

  el.classList.add('counting');
  el.textContent = typeof finalValue === 'number' ? '0' : finalValue;

  if (typeof finalValue === 'number' && finalValue > 0) {
    const duration = 800;
    const start = performance.now();
    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(finalValue * eased);
      if (progress < 1) requestAnimationFrame(step);
      else el.classList.remove('counting');
    };
    requestAnimationFrame(step);
  } else {
    setTimeout(() => {
      el.textContent = finalValue;
      el.classList.remove('counting');
    }, 300);
  }
}

// ── Today Summary Bar ──
function updateTodaySummary() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const analytics = BrainGrid.store.get(BrainGrid.KEYS.ANALYTICS, {});
  const today = analytics[todayStr] || { tasks_completed: 0, pomodoro_completed: 0, study_minutes: 0 };

  const tasks = BrainGrid.getTasks();
  const todayTasks = tasks.filter(t => t.deadline === todayStr);
  const completedToday = todayTasks.filter(t => t.completed).length;
  const pct = todayTasks.length > 0 ? Math.round((completedToday / todayTasks.length) * 100) : 0;

  setTextContent('summaryMinutes', today.study_minutes);
  setTextContent('summaryTasksDone', completedToday);
  setTextContent('summarySessions', today.pomodoro_completed);
  setTextContent('summaryCompletion', pct + '%');
}

// ── Week Activity Tracker ──
function renderWeekTracker() {
  const container = document.getElementById('weekTracker');
  if (!container) return;

  const weekData = BrainGrid.getWeeklyAnalytics();
  const maxMinutes = Math.max(...weekData.map(d => d.study_minutes), 1);
  const todayDay = new Date().getDay();
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  container.innerHTML = weekData.map((d) => {
    const isToday = d.day === dayNames[todayDay];
    const hasActivity = d.study_minutes > 0 || d.tasks_completed > 0;
    const barWidth = (d.study_minutes / maxMinutes * 100).toFixed(0);

    return `
      <div class="week-day ${isToday ? 'today' : ''}" title="${d.date}: ${d.study_minutes}min, ${d.tasks_completed} tasks">
        <div class="week-day-name">${d.day}</div>
        <div class="week-day-dot ${hasActivity ? 'active' : 'inactive'}">
          ${hasActivity ? d.tasks_completed : '·'}
        </div>
        <div class="week-day-minutes">${d.study_minutes}m</div>
        <div class="week-day-bar">
          <div class="week-day-bar-fill" style="width: ${barWidth}%"></div>
        </div>
      </div>
    `;
  }).join('');
}

// ── Pomodoro Mini Widget ──
function updatePomodoroMini(status) {
  setTextContent('pomoTimeDisplay', status.display);

  const ring = document.getElementById('pomoRingFill');
  if (ring) {
    const radius = 47;
    const circumference = 2 * Math.PI * radius;
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = circumference * (1 - status.progress);
    ring.classList.toggle('on-break', status.mode === 'break');
  }

  setTextContent('pomoStatus', status.mode === 'focus' ? 'Focus Time' : 'Break Time');
  setTextContent('pomoSessionLabel', `Session #${status.sessions + 1}`);
}

function updatePomoControls(state) {
  const btn = document.getElementById('pomoStart');
  const iconEl = document.getElementById('pomoStartIcon');
  const labelEl = document.getElementById('pomoStartLabel');
  if (!btn) return;

  if (state.running) {
    if (iconEl) iconEl.setAttribute('data-lucide', 'pause');
    if (labelEl) labelEl.textContent = 'Pause';
    btn.className = 'btn-glow btn-ghost btn-sm';
  } else {
    if (iconEl) iconEl.setAttribute('data-lucide', 'play');
    if (labelEl) labelEl.textContent = 'Start';
    btn.className = 'btn-glow btn-blue btn-sm';
  }
  // Re-render the changed icon
  if (window.lucide && iconEl) lucide.createIcons({ nodes: [iconEl] });
}

// ── Today's Tasks ──
function renderTodayTasks() {
  const container = document.getElementById('todayTasksList');
  if (!container) return;

  const tasks = BrainGrid.getTasks();
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTasks = tasks.filter(t => t.deadline === todayStr).slice(0, 5);

  const allToday = tasks.filter(t => t.deadline === todayStr);
  const completedCount = allToday.filter(t => t.completed).length;
  const pct = allToday.length > 0 ? Math.round((completedCount / allToday.length) * 100) : 0;

  const barWrap = document.getElementById('taskCompletionWrap');
  const bar = document.getElementById('taskCompletionBar');
  const barText = document.getElementById('taskCompletionText');

  if (barWrap && bar && barText && allToday.length > 0) {
    barWrap.style.display = 'block';
    barText.textContent = `${pct}% complete · ${completedCount}/${allToday.length} tasks`;
    setTimeout(() => { bar.style.width = pct + '%'; }, 200);
  }

  if (todayTasks.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">📋</div>
        <p>No tasks scheduled for today</p>
      </div>`;
    return;
  }

  container.innerHTML = todayTasks.map(task => `
    <div class="task-preview-item" data-id="${task.id}">
      <div class="task-check ${task.completed ? 'done' : ''}"
           onclick="dashToggleTask('${task.id}')"></div>
      <div class="task-preview-info">
        <div class="task-preview-title ${task.completed ? 'done' : ''}">${escapeHtml(task.title)}</div>
        <div class="task-preview-deadline">
          <span class="badge-priority badge-${task.priority}">${task.priority}</span>
        </div>
      </div>
    </div>
  `).join('');
}

function dashToggleTask(id) {
  BrainGrid.toggleTask(id);
  renderTodayTasks();
  updateStats();
  updateTodaySummary();
  updateTimeLeakage();
  renderInsights();
  const score = BrainGrid.getFocusScore();
  Analytics.renderFocusRing(score);
  renderRecentActivity();
}

// ── Recent Activity Feed ──
function renderRecentActivity() {
  const container = document.getElementById('recentActivityList');
  if (!container) return;

  const activities = [];

  BrainGrid.getTasks().filter(t => t.completed && t.completedAt).forEach(t => {
    activities.push({
      type: 'task',
      text: `Completed: ${t.title}`,
      time: new Date(t.completedAt),
    });
  });

  BrainGrid.getSessions().forEach(s => {
    activities.push({
      type: 'pomodoro',
      text: `${s.type === 'focus' ? 'Focus' : 'Break'} session · ${s.duration}min`,
      time: new Date(s.timestamp),
    });
  });

  activities.sort((a, b) => b.time - a.time);
  const recent = activities.slice(0, 3);

  if (recent.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding:1.25rem;">
        <div class="icon" style="font-size:1.4rem;">🕐</div>
        <p>No activity yet today</p>
      </div>`;
    return;
  }

  container.innerHTML = recent.map(a => `
    <div class="activity-item">
      <div class="activity-dot ${a.type}"></div>
      <div>
        <div class="activity-text">${escapeHtml(a.text)}</div>
        <div class="activity-time">${formatTimeAgo(a.time)}</div>
      </div>
    </div>
  `).join('');
}

// ── Time Leakage Detector ──
function updateTimeLeakage() {
  const el = document.getElementById('timeLostValue');
  const detailEl = document.getElementById('timeLostDetail');
  if (!el) return;

  const distractions = BrainGrid.getDistractions();
  const sessions = BrainGrid.getTodaySessions();
  const lostMins = distractions * 5;
  const focusMins = sessions.filter(s => s.type === 'focus').reduce((sum, s) => sum + (s.duration || 25), 0);

  el.textContent = lostMins + ' min';
  if (detailEl) {
    detailEl.textContent = distractions > 0
      ? `${distractions} distraction${distractions > 1 ? 's' : ''} × 5 min · ${focusMins} min focused`
      : `No distractions · ${focusMins} min focused`;
  }
}

// ── Report Download ──
function downloadReport() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const analytics = BrainGrid.store.get(BrainGrid.KEYS.ANALYTICS, {});
  const todayData = analytics[todayStr] || {};
  const score = BrainGrid.getFocusScore();
  const streak = BrainGrid.getStreak();
  const distractions = BrainGrid.getDistractions();
  const sessions = BrainGrid.getTodaySessions();
  const lostMins = distractions * 5;
  const tasks = BrainGrid.getTasks();

  const report = {
    generated_at: new Date().toISOString(),
    date: todayStr,
    summary: {
      focus_score: score.total,
      study_minutes: todayData.study_minutes || 0,
      sessions_completed: sessions.length,
      tasks_completed: todayData.tasks_completed || 0,
      streak_days: streak.count,
      distractions: distractions,
      estimated_time_lost_min: lostMins,
    },
    score_breakdown: score.breakdown,
    tasks: tasks.map(t => ({
      title: t.title,
      priority: t.priority,
      deadline: t.deadline,
      completed: t.completed,
      completedAt: t.completedAt,
    })),
    sessions: BrainGrid.getSessions().slice(-20),
    weekly_analytics: BrainGrid.getWeeklyAnalytics(),
  };

  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `braingrid-report-${todayStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  BrainGrid.toast('Report downloaded successfully!');
}

// ── Time Ago ──
function formatTimeAgo(date) {
  const now = new Date();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay === 1) return 'Yesterday';
  return `${diffDay}d ago`;
}

function renderSuggestions() {
  const container = document.getElementById('suggestionsList');
  if (!container) return;
  const suggestions = BrainGrid.getSuggestions();
  // Use Lucide icons instead of emojis
  const iconMap = {
    '⚠️': 'alert-triangle',
    '💡': 'lightbulb',
    '🔴': 'alert-circle',
    '🔥': 'flame',
    '🌅': 'sunrise',
    '✨': 'sparkles',
  };

  container.innerHTML = suggestions.map(s => {
    const lucideIcon = iconMap[s.icon] || 'info';
    return `
      <div class="suggestion-item">
        <div class="suggestion-icon">
          <i data-lucide="${lucideIcon}" width="14" height="14" stroke-width="2"></i>
        </div>
        <div class="suggestion-text">${s.text}</div>
      </div>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

function setTextContent(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ── Daily Study Goal ──────────────────────────────────────────────────────────
const GOAL_KEY = 'bg_daily_goal';

function getStudyGoal() {
  try { return parseInt(localStorage.getItem(GOAL_KEY)) || 120; } catch(e) { return 120; }
}
function saveStudyGoal(val) {
  try { localStorage.setItem(GOAL_KEY, val); } catch(e) {}
}

function updateStudyGoal() {
  const goal = getStudyGoal();
  const todayStr = new Date().toISOString().slice(0, 10);
  const analytics = BrainGrid.store.get(BrainGrid.KEYS.ANALYTICS, {});
  const studied = (analytics[todayStr] || {}).study_minutes || 0;
  const remaining = Math.max(0, goal - studied);
  const pct = Math.min(100, Math.round((studied / goal) * 100));
  const sessionsNeeded = remaining > 0 ? Math.ceil(remaining / 25) : 0;
  const circumference = 2 * Math.PI * 40;

  const badge = document.getElementById('goalBadgeText');
  if (badge) badge.textContent = 'Goal: ' + goal + ' min';

  const inp = document.getElementById('goalInput');
  if (inp) inp.value = goal;

  const ring = document.getElementById('goalRingFill');
  if (ring) {
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = circumference * (1 - pct / 100);
    ring.classList.toggle('goal-ring-done', pct >= 100);
  }

  const pctEl = document.getElementById('goalRingPct');
  const labelEl = document.getElementById('goalRingLabel');
  if (pctEl) pctEl.textContent = pct + '%';
  if (labelEl) labelEl.textContent = pct >= 100 ? 'done ✓' : 'done';

  function setVal(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }
  setVal('goalStudiedVal', studied + ' min');
  setVal('goalRemainingVal', remaining > 0 ? remaining + ' min' : '✓ Done!');
  setVal('goalSessionsVal', sessionsNeeded > 0 ? sessionsNeeded + (sessionsNeeded === 1 ? ' session' : ' sessions') : '✓ Goal met!');

  const msg = document.getElementById('goalMessage');
  if (msg) {
    if (pct >= 100) {
      msg.textContent = '🎉 Daily goal achieved!';
      msg.className = 'goal-message goal-msg-success';
    } else if (pct >= 75) {
      msg.textContent = 'Almost there — just ' + remaining + ' min left!';
      msg.className = 'goal-message goal-msg-progress';
    } else if (pct >= 40) {
      msg.textContent = 'Good progress! Keep the momentum going.';
      msg.className = 'goal-message goal-msg-progress';
    } else if (studied > 0) {
      msg.textContent = 'Started well — ' + sessionsNeeded + ' more session' + (sessionsNeeded > 1 ? 's' : '') + ' to hit your goal.';
      msg.className = 'goal-message goal-msg-neutral';
    } else {
      msg.textContent = 'Start a Pomodoro session to work towards your ' + goal + ' min goal.';
      msg.className = 'goal-message goal-msg-neutral';
    }
  }
}

function initStudyGoal() {
  updateStudyGoal();
  const editBtn   = document.getElementById('editGoalBtn');
  const saveBtn   = document.getElementById('saveGoalBtn');
  const cancelBtn = document.getElementById('cancelGoalBtn');
  const editWrap  = document.getElementById('editGoalWrap');

  if (editBtn) editBtn.addEventListener('click', function() {
    if (editWrap) editWrap.style.display = 'block';
    editBtn.style.display = 'none';
  });
  if (cancelBtn) cancelBtn.addEventListener('click', function() {
    if (editWrap) editWrap.style.display = 'none';
    if (editBtn) editBtn.style.display = '';
  });
  if (saveBtn) saveBtn.addEventListener('click', function() {
    const inp = document.getElementById('goalInput');
    const val = parseInt(inp ? inp.value : 0);
    if (val >= 15 && val <= 480) {
      saveStudyGoal(val);
      updateStudyGoal();
      if (editWrap) editWrap.style.display = 'none';
      if (editBtn) editBtn.style.display = '';
      BrainGrid.toast('Daily goal updated!');
    } else {
      BrainGrid.toast('Please enter a value between 15 and 480 minutes.');
    }
  });
}

// ── Today's Focus Summary ────────────────────────────────────────────────────
function updateFocusSummary() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const analytics = BrainGrid.store.get(BrainGrid.KEYS.ANALYTICS, {});
  const todayData = analytics[todayStr] || { study_minutes: 0, pomodoro_completed: 0, tasks_completed: 0 };
  const distractions = BrainGrid.getDistractions();
  const score = BrainGrid.getFocusScore();

  function setVal(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }

  setVal('fsSummaryMinutes',     todayData.study_minutes + ' min');
  setVal('fsSummarySessions',    todayData.pomodoro_completed);
  setVal('fsSummaryTasks',       todayData.tasks_completed);
  setVal('fsSummaryDistractions', distractions);
  setVal('fsSummaryScore',       score.total + ' pts');

  var bar = document.getElementById('fsSummaryScoreBar');
  if (bar) {
    var pct = Math.min(100, Math.round((score.total / 100) * 100));
    bar.style.width = pct + '%';
  }
}
