/* ============================================================
   Brain Grid — Timer.js v5
   Pomodoro engine · Volume control · Robust state restore
   ============================================================ */

class PomodoroTimer {
  constructor(options = {}) {
    this.focusTime = (options.focusTime || 25) * 60;
    this.breakTime = (options.breakTime || 5) * 60;
    this.onTick = options.onTick || (() => {});
    this.onStateChange = options.onStateChange || (() => {});
    this.onSessionComplete = options.onSessionComplete || (() => {});

    this.remaining = this.focusTime;
    this.total = this.focusTime;
    this.mode = 'focus';
    this.running = false;
    this.intervalId = null;
    this.sessionsCompleted = BrainGrid.getTodaySessions().length;

    // Volume (0–1), persisted
    this.volume = this._loadVolume();

    // Restore state (but do NOT auto-start — caller decides)
    this._restoreState();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._saveState();
    this.onStateChange({ running: true, mode: this.mode });

    this.intervalId = setInterval(() => {
      this.remaining -= 1;
      if (this.remaining <= 0) {
        this._completePhase();
      } else {
        this.onTick(this._getStatus());
        this._saveState();
      }
    }, 1000);
  }

  pause() {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.intervalId);
    this.intervalId = null;
    this._saveState();
    this.onStateChange({ running: false, mode: this.mode });
  }

  reset() {
    this.pause();
    this.mode = 'focus';
    this.remaining = this.focusTime;
    this.total = this.focusTime;
    this._saveState();
    this.onTick(this._getStatus());
    this.onStateChange({ running: false, mode: this.mode });
  }

  toggle() {
    this.running ? this.pause() : this.start();
  }

  skip() {
    // Public method to skip the current phase
    if (this.running) this.pause();
    this._completePhase();
  }

  setVolume(value) {
    // value: 0–100
    this.volume = Math.max(0, Math.min(100, value)) / 100;
    this._saveVolume();
  }

  getVolume() {
    return Math.round(this.volume * 100);
  }

  _loadVolume() {
    try {
      const stored = localStorage.getItem('bg_timer_volume');
      if (stored !== null) return parseFloat(stored);
    } catch(e) {}
    return 0.5; // default 50%
  }

  _saveVolume() {
    try { localStorage.setItem('bg_timer_volume', this.volume); } catch(e) {}
  }

  _completePhase() {
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.running = false;

    if (this.mode === 'focus') {
      this.sessionsCompleted += 1;
      BrainGrid.recordSession('focus', this.focusTime / 60);
      BrainGrid.updateStreak();
      this.onSessionComplete({ type: 'focus', sessions: this.sessionsCompleted });

      this.mode = 'break';
      this.remaining = this.breakTime;
      this.total = this.breakTime;

      this._playSound();
      this.onStateChange({ running: false, mode: this.mode });
      this.onTick(this._getStatus());
      this._saveState();

      // Auto-start break after short delay
      setTimeout(() => this.start(), 1500);
    } else {
      this.onSessionComplete({ type: 'break', sessions: this.sessionsCompleted });
      this.mode = 'focus';
      this.remaining = this.focusTime;
      this.total = this.focusTime;
      this._playSound();
      this.onStateChange({ running: false, mode: this.mode });
      this.onTick(this._getStatus());
      this._saveState();
      // Break finished — user manually starts next focus session
    }
  }

  _getStatus() {
    const mins = Math.floor(this.remaining / 60);
    const secs = this.remaining % 60;
    return {
      display: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      remaining: this.remaining,
      total: this.total,
      progress: this.total > 0 ? Math.max(0, 1 - (this.remaining / this.total)) : 0,
      mode: this.mode,
      running: this.running,
      sessions: this.sessionsCompleted,
    };
  }

  getStatus() {
    return this._getStatus();
  }

  _saveState() {
    try {
      BrainGrid.store.set(BrainGrid.KEYS.TIMER_STATE, {
        remaining: this.remaining,
        total: this.total,
        mode: this.mode,
        running: this.running,
        sessions: this.sessionsCompleted,
        savedAt: Date.now(),
      });
    } catch(e) {}
  }

  _restoreState() {
    try {
      const state = BrainGrid.store.get(BrainGrid.KEYS.TIMER_STATE);
      if (!state) return;

      // Discard stale state (> 30 minutes old)
      const elapsed = (Date.now() - state.savedAt) / 1000;
      if (elapsed > 1800) {
        BrainGrid.store.remove(BrainGrid.KEYS.TIMER_STATE);
        return;
      }

      this.mode = state.mode || 'focus';
      this.total = state.total || this.focusTime;
      this.sessionsCompleted = state.sessions || 0;

      if (state.running) {
        // Subtract elapsed time
        const adjusted = Math.max(0, state.remaining - Math.floor(elapsed));
        this.remaining = adjusted;
        // Mark as previously running so caller can decide to resume
        this._wasRunning = true;
      } else {
        this.remaining = state.remaining || this.total;
        this._wasRunning = false;
      }
    } catch(e) {
      // Ignore corrupt state
    }
  }

  _playSound() {
    if (this.volume <= 0) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const vol = this.volume;

      const beep = (freq, startTime, duration) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = 'sine';
        gain.gain.setValueAtTime(vol * 0.2, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      beep(660, ctx.currentTime, 0.7);
      beep(880, ctx.currentTime + 0.32, 0.55);
    } catch(e) {}
  }

  destroy() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}
