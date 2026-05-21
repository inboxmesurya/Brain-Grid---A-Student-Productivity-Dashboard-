/* ============================================================
   Brain Grid — Main.js
   Shared utilities, localStorage helpers, and sample data
   ============================================================ */

const BrainGrid = {
  // ---------- Storage Keys ----------
  KEYS: {
    TASKS: 'bg_tasks',
    SESSIONS: 'bg_sessions',
    STREAK: 'bg_streak',
    DISTRACTIONS: 'bg_distractions',
    ANALYTICS: 'bg_analytics',
    LAST_ACTIVE: 'bg_last_active',
    TIMER_STATE: 'bg_timer_state',
  },

  // ---------- LocalStorage Helpers ----------
  store: {
    get(key, fallback = null) {
      try {
        const val = localStorage.getItem(key);
        return val ? JSON.parse(val) : fallback;
      } catch { return fallback; }
    },

    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); }
      catch (e) { console.warn('Storage full or unavailable:', e); }
    },

    remove(key) {
      localStorage.removeItem(key);
    }
  },

  // ---------- Task Helpers ----------
  getTasks() {
    return this.store.get(this.KEYS.TASKS, []);
  },

  saveTasks(tasks) {
    this.store.set(this.KEYS.TASKS, tasks);
  },

  addTask(title, deadline, priority) {
    const tasks = this.getTasks();
    const task = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title,
      deadline,
      priority, // 'high', 'medium', 'low'
      completed: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    tasks.unshift(task);
    this.saveTasks(tasks);
    return task;
  },

  toggleTask(id) {
    const tasks = this.getTasks();
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      task.completedAt = task.completed ? new Date().toISOString() : null;
      this.saveTasks(tasks);

      // Track completion in analytics
      if (task.completed) {
        this.recordAnalytics('task_completed');
      }
    }
    return task;
  },

  deleteTask(id) {
    let tasks = this.getTasks();
    tasks = tasks.filter(t => t.id !== id);
    this.saveTasks(tasks);
  },

  // ---------- Session / Pomodoro Helpers ----------
  getSessions() {
    return this.store.get(this.KEYS.SESSIONS, []);
  },

  recordSession(type = 'focus', durationMin = 25) {
    const sessions = this.getSessions();
    sessions.push({
      type,
      duration: durationMin,
      timestamp: new Date().toISOString(),
    });
    this.store.set(this.KEYS.SESSIONS, sessions);
    this.recordAnalytics('pomodoro_completed');
  },

  getTodaySessions() {
    const today = new Date().toDateString();
    return this.getSessions().filter(s =>
      new Date(s.timestamp).toDateString() === today
    );
  },

  // ---------- Streak ----------
  getStreak() {
    return this.store.get(this.KEYS.STREAK, { count: 0, lastDate: null });
  },

  updateStreak() {
    const streak = this.getStreak();
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();

    if (streak.lastDate === today) return streak;

    if (streak.lastDate === yesterday) {
      streak.count += 1;
    } else if (streak.lastDate !== today) {
      streak.count = 1;
    }
    streak.lastDate = today;
    this.store.set(this.KEYS.STREAK, streak);
    return streak;
  },

  // ---------- Distractions ----------
  getDistractions() {
    const today = new Date().toDateString();
    const data = this.store.get(this.KEYS.DISTRACTIONS, {});
    return data[today] || 0;
  },

  recordDistraction() {
    const today = new Date().toDateString();
    const data = this.store.get(this.KEYS.DISTRACTIONS, {});
    data[today] = (data[today] || 0) + 1;
    this.store.set(this.KEYS.DISTRACTIONS, data);
    return data[today];
  },

  // ---------- Analytics ----------
  recordAnalytics(eventType) {
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const analytics = this.store.get(this.KEYS.ANALYTICS, {});

    if (!analytics[today]) {
      analytics[today] = {
        tasks_completed: 0,
        pomodoro_completed: 0,
        study_minutes: 0,
      };
    }

    if (eventType === 'task_completed') analytics[today].tasks_completed += 1;
    if (eventType === 'pomodoro_completed') {
      analytics[today].pomodoro_completed += 1;
      analytics[today].study_minutes += 25;
    }

    this.store.set(this.KEYS.ANALYTICS, analytics);
  },

  getWeeklyAnalytics() {
    const analytics = this.store.get(this.KEYS.ANALYTICS, {});
    const result = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayData = analytics[key] || { tasks_completed: 0, pomodoro_completed: 0, study_minutes: 0 };
      result.push({
        day: dayNames[d.getDay()],
        date: key,
        ...dayData,
      });
    }
    return result;
  },

  // ---------- Focus Score ----------
  /**
   * Formula: (tasks_completed * 10) + (pomodoro_sessions * 5) + (streak * 2)
   */
  getFocusScore() {
    const today = new Date().toISOString().slice(0, 10);
    const analytics = this.store.get(this.KEYS.ANALYTICS, {});
    const todayData = analytics[today] || { tasks_completed: 0, pomodoro_completed: 0 };
    const streak = this.getStreak();

    const tasksScore = todayData.tasks_completed * 10;
    const pomoScore = todayData.pomodoro_completed * 5;
    const streakScore = streak.count * 2;

    return {
      total: tasksScore + pomoScore + streakScore,
      breakdown: {
        tasks: tasksScore,
        pomodoro: pomoScore,
        streak: streakScore,
      }
    };
  },

  // ---------- Smart Suggestions ----------
  getSuggestions() {
    const suggestions = [];
    const weekly = this.getWeeklyAnalytics();
    const score = this.getFocusScore();
    const tasks = this.getTasks();
    const overdue = tasks.filter(t => !t.completed && t.deadline && new Date(t.deadline) < new Date());

    // Check for declining productivity
    const lastThree = weekly.slice(-3);
    if (lastThree.length === 3) {
      const trend = lastThree.map(d => d.study_minutes);
      if (trend[2] < trend[0] && trend[2] < trend[1]) {
        suggestions.push({
          icon: '⚠️',
          text: 'Your study time has been declining. Try starting with a short 15-minute session to rebuild momentum.',
        });
      }
    }

    // Best study time analysis
    const sessions = this.getSessions();
    if (sessions.length > 5) {
      const hourCounts = {};
      sessions.forEach(s => {
        const h = new Date(s.timestamp).getHours();
        hourCounts[h] = (hourCounts[h] || 0) + 1;
      });
      const bestHour = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0];
      if (bestHour) {
        const h = parseInt(bestHour[0]);
        const period = h >= 12 ? 'PM' : 'AM';
        const display = h > 12 ? h - 12 : h === 0 ? 12 : h;
        suggestions.push({
          icon: '💡',
          text: `You're most productive around ${display}:00 ${period}. Consider scheduling important tasks during this time.`,
        });
      }
    }

    // Overdue tasks
    if (overdue.length > 0) {
      suggestions.push({
        icon: '🔴',
        text: `You have ${overdue.length} overdue task${overdue.length > 1 ? 's' : ''}. Consider updating deadlines or prioritizing them.`,
      });
    }

    // Encouragement
    if (score.total >= 50) {
      suggestions.push({
        icon: '🔥',
        text: "Outstanding focus today! You're on fire — keep up the great momentum!",
      });
    } else if (score.total === 0 && new Date().getHours() >= 10) {
      suggestions.push({
        icon: '🌅',
        text: "You haven't started yet today. Even one Pomodoro session can make a difference!",
      });
    }

    return suggestions.length > 0 ? suggestions : [{
      icon: '✨',
      text: 'Keep going! Complete tasks and Pomodoro sessions to get personalized insights.',
    }];
  },

  // ---------- Date Helpers ----------
  formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';

    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  },

  isOverdue(dateStr) {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d < today;
  },

  // ---------- Toast Notification ----------
  toast(message) {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = 'toast-msg';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  },

  // ---------- Initialize Sample Data ----------
  initSampleData() {
    // Only seed if no tasks exist
    if (this.getTasks().length > 0) return;

    const today = new Date();
    const fmt = d => d.toISOString().slice(0, 10);

    // Sample tasks
    const sampleTasks = [
      { title: 'Review Chapter 5 — Data Structures', deadline: fmt(today), priority: 'high' },
      { title: 'Complete Math Assignment #3', deadline: fmt(new Date(today.getTime() + 86400000)), priority: 'high' },
      { title: 'Read research paper on Neural Networks', deadline: fmt(new Date(today.getTime() + 86400000 * 2)), priority: 'medium' },
      { title: 'Prepare presentation slides', deadline: fmt(new Date(today.getTime() + 86400000 * 3)), priority: 'medium' },
      { title: 'Update study notes for Biology', deadline: fmt(today), priority: 'low' },
      { title: 'Practice coding problems on LeetCode', deadline: fmt(new Date(today.getTime() + 86400000 * 4)), priority: 'low' },
    ];

    sampleTasks.forEach(t => this.addTask(t.title, t.deadline, t.priority));

    // Sample analytics for the past week
    const analytics = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      analytics[key] = {
        tasks_completed: Math.floor(Math.random() * 5) + 1,
        pomodoro_completed: Math.floor(Math.random() * 6) + 1,
        study_minutes: (Math.floor(Math.random() * 6) + 1) * 25,
      };
    }
    this.store.set(this.KEYS.ANALYTICS, analytics);

    // Sample sessions
    const sessions = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date();
      d.setDate(d.getDate() - Math.floor(Math.random() * 7));
      d.setHours(8 + Math.floor(Math.random() * 12), Math.floor(Math.random() * 60));
      sessions.push({
        type: 'focus',
        duration: 25,
        timestamp: d.toISOString(),
      });
    }
    this.store.set(this.KEYS.SESSIONS, sessions);

    // Streak
    this.store.set(this.KEYS.STREAK, { count: 5, lastDate: today.toDateString() });
  }
};

// Initialize sample data on first load
BrainGrid.initSampleData();
