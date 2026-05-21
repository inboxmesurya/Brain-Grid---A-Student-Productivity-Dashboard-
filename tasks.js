/* ============================================================
   Brain Grid — Tasks.js v3
   Enhanced with completion animations, progress text,
   pending stat, and richer interactions
   ============================================================ */

let currentFilter = 'all';

document.addEventListener('DOMContentLoaded', () => {
  // Add task form
  const form = document.getElementById('addTaskForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('taskTitle').value.trim();
      const deadline = document.getElementById('taskDeadline').value;
      const priority = document.getElementById('taskPriority').value;

      if (!title) {
        BrainGrid.toast('Please enter a task title');
        return;
      }

      BrainGrid.addTask(title, deadline, priority);
      BrainGrid.toast('✅ Task added successfully!');
      form.reset();

      document.getElementById('taskDeadline').value = new Date().toISOString().slice(0, 10);
      renderTasks();
      updateTaskStats();
    });
  }

  // Set default deadline
  const deadlineInput = document.getElementById('taskDeadline');
  if (deadlineInput) {
    deadlineInput.value = new Date().toISOString().slice(0, 10);
  }

  // Filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderTasks();
    });
  });

  renderTasks();
  updateTaskStats();
});

function renderTasks() {
  const container = document.getElementById('taskList');
  if (!container) return;

  let tasks = BrainGrid.getTasks();

  const today = new Date().toISOString().slice(0, 10);
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);

  switch (currentFilter) {
    case 'today':
      tasks = tasks.filter(t => t.deadline === today);
      break;
    case 'upcoming':
      tasks = tasks.filter(t => !t.completed && t.deadline && new Date(t.deadline) > todayDate);
      break;
    case 'completed':
      tasks = tasks.filter(t => t.completed);
      break;
    case 'overdue':
      tasks = tasks.filter(t => !t.completed && BrainGrid.isOverdue(t.deadline));
      break;
    default:
      tasks.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return 0;
      });
  }

  updateFilterCounts();

  if (tasks.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">📭</div>
        <p>No tasks found for this filter</p>
      </div>`;
    return;
  }

  container.innerHTML = tasks.map((task, i) => `
    <div class="task-item ${task.completed ? 'completed' : ''} priority-${task.priority}"
         id="task-${task.id}"
         style="animation-delay: ${i * 0.06}s">
      <div class="task-checkbox ${task.completed ? 'checked' : ''}"
           onclick="toggleTask('${task.id}')">
        ${task.completed ? '✓' : ''}
      </div>
      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          <span class="badge-priority badge-${task.priority}">${task.priority}</span>
          ${task.deadline ? `
            <span class="${BrainGrid.isOverdue(task.deadline) && !task.completed ? 'overdue' : ''}">
              <span class="deadline-icon">📅</span>
              ${BrainGrid.formatDate(task.deadline)}
              ${BrainGrid.isOverdue(task.deadline) && !task.completed ? ' (overdue)' : ''}
            </span>
          ` : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="task-action-btn" onclick="deleteTask('${task.id}')" title="Delete" id="delete-${task.id}">
          🗑
        </button>
      </div>
    </div>
  `).join('');
}

function toggleTask(id) {
  const task = BrainGrid.toggleTask(id);

  // Trigger completion flash
  if (task && task.completed) {
    const el = document.getElementById(`task-${id}`);
    if (el) {
      el.classList.add('just-completed');
      setTimeout(() => el.classList.remove('just-completed'), 600);
    }
    BrainGrid.toast('🎉 Task completed! Great work!');
  }

  renderTasks();
  updateTaskStats();
}

function deleteTask(id) {
  BrainGrid.deleteTask(id);
  BrainGrid.toast('🗑 Task deleted');
  renderTasks();
  updateTaskStats();
}

function updateTaskStats() {
  const tasks = BrainGrid.getTasks();
  const total = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pending = tasks.filter(t => !t.completed).length;
  const overdue = tasks.filter(t => !t.completed && BrainGrid.isOverdue(t.deadline)).length;

  setTextContent('statTotal', total);
  setTextContent('statCompleted', completed);
  setTextContent('statPending', pending);
  setTextContent('statOverdue', overdue);

  const bar = document.getElementById('completionBar');
  const pctEl = document.getElementById('completionPct');
  const subtextEl = document.getElementById('completionSubtext');

  if (bar) {
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    bar.style.width = pct + '%';

    if (pctEl) pctEl.textContent = pct + '%';

    if (subtextEl) {
      if (total === 0) {
        subtextEl.textContent = 'No tasks yet — add your first task above!';
      } else if (pct === 100) {
        subtextEl.textContent = '🎉 All tasks completed! Amazing work!';
      } else if (pct >= 75) {
        subtextEl.textContent = `Almost there! ${pending} task${pending > 1 ? 's' : ''} remaining.`;
      } else if (pct >= 50) {
        subtextEl.textContent = `Good progress! ${completed} of ${total} tasks done.`;
      } else {
        subtextEl.textContent = `${completed} of ${total} tasks completed. Keep going!`;
      }
    }
  }
}

function updateFilterCounts() {
  const tasks = BrainGrid.getTasks();
  const today = new Date().toISOString().slice(0, 10);
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);

  const counts = {
    all: tasks.length,
    today: tasks.filter(t => t.deadline === today).length,
    upcoming: tasks.filter(t => !t.completed && t.deadline && new Date(t.deadline) > todayDate).length,
    completed: tasks.filter(t => t.completed).length,
    overdue: tasks.filter(t => !t.completed && BrainGrid.isOverdue(t.deadline)).length,
  };

  Object.entries(counts).forEach(([key, count]) => {
    const el = document.getElementById(`count-${key}`);
    if (el) el.textContent = count;
  });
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
