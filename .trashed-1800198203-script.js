// TaskFlow - Tasks 1 to 6
// Task 1: Add, view, complete and delete tasks.
// Task 2: Edit and update existing tasks.
// Task 3: Set priority and due dates.
// Task 4: Add team members and assign tasks.
// Task 5: Search, filter and sort the task list.
// Task 6: Dashboard statistics and browser localStorage persistence.

const STORAGE_KEY = "taskflow_workspace_v1";
let state = loadState();
let editingTaskId = null;
let toastTimer;

const $ = (id) => document.getElementById(id);
const taskForm = $("taskForm");
const taskTitle = $("taskTitle");
const taskDescription = $("taskDescription");
const taskAssignee = $("taskAssignee");
const taskPriority = $("taskPriority");
const taskDue = $("taskDue");
const taskList = $("taskList");

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tasks) && Array.isArray(saved.members)) return saved;
  } catch (error) {
    console.warn("Could not read saved TaskFlow data:", error);
  }
  return { tasks: [], members: [] };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function makeId() {
  return window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function formatDate(dateString) {
  if (!dateString) return "No due date";
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function renderAssigneeOptions(selected = "") {
  taskAssignee.innerHTML = '<option value="">Unassigned</option>' +
    state.members.map(member => `<option value="${escapeHTML(member.id)}" ${member.id === selected ? "selected" : ""}>${escapeHTML(member.name)}</option>`).join("");
}

function renderTasks() {
  const search = $("searchInput").value.trim().toLowerCase();
  const status = $("statusFilter").value;
  const priority = $("priorityFilter").value;

  const filtered = state.tasks.filter(task => {
    const matchesSearch = `${task.title} ${task.description || ""} ${memberName(task.assigneeId)}`.toLowerCase().includes(search);
    const matchesStatus = status === "all" || (status === "completed" ? task.completed : !task.completed);
    const matchesPriority = priority === "all" || task.priority === priority;
    return matchesSearch && matchesStatus && matchesPriority;
  }).sort((a, b) => {
    if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
    const priorityOrder = { High: 0, Medium: 1, Low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority] || (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
  });

  $("listCount").textContent = filtered.length;
  $("showingText").textContent = `Showing ${filtered.length} of ${state.tasks.length} tasks`;

  if (!filtered.length) {
    taskList.innerHTML = `<div class="empty-state"><span>✦</span><b>${state.tasks.length ? "No matching tasks" : "No tasks yet"}</b><p>${state.tasks.length ? "Try changing your search or filters." : "Add your first task using the form."}</p></div>`;
    return;
  }

  taskList.innerHTML = filtered.map(task => {
    const overdue = !task.completed && task.dueDate && task.dueDate < new Date().toISOString().slice(0, 10);
    return `<article class="task-item ${task.completed ? "is-complete" : ""}">
      <button class="check-btn ${task.completed ? "checked" : ""}" data-action="toggle" data-id="${escapeHTML(task.id)}" aria-label="${task.completed ? "Mark pending" : "Mark complete"}">${task.completed ? "✓" : ""}</button>
      <div class="task-main">
        <div class="task-title-line"><h4>${escapeHTML(task.title)}</h4><span class="priority ${task.priority.toLowerCase()}">${escapeHTML(task.priority)}</span></div>
        ${task.description ? `<p class="task-description">${escapeHTML(task.description)}</p>` : ""}
        <div class="task-meta"><span>♙ ${escapeHTML(memberName(task.assigneeId))}</span><span class="${overdue ? "overdue" : ""}">◷ ${escapeHTML(formatDate(task.dueDate))}${overdue ? " · Overdue" : ""}</span></div>
      </div>
      <div class="task-actions"><button data-action="edit" data-id="${escapeHTML(task.id)}" aria-label="Edit task" title="Edit">✎</button><button data-action="delete" data-id="${escapeHTML(task.id)}" aria-label="Delete task" title="Delete">×</button></div>
    </article>`;
  }).join("");
}

function memberName(id) {
  if (!id) return "Unassigned";
  return state.members.find(member => member.id === id)?.name || "Unassigned";
}

function renderDashboard() {
  const total = state.tasks.length;
  const completed = state.tasks.filter(task => task.completed).length;
  const pending = total - completed;
  $("totalCount").textContent = total;
  $("pendingCount").textContent = pending;
  $("completedCount").textContent = completed;
  $("completionRate").textContent = `${total ? Math.round(completed / total * 100) : 0}%`;
  $("todayLabel").textContent = new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  $("listCount").textContent = total;
}

function renderTeam() {
  $("teamMembers").innerHTML = state.members.length ? state.members.map(member => {
    const assigned = state.tasks.filter(task => task.assigneeId === member.id).length;
    return `<article class="member-card"><div class="member-avatar">${escapeHTML(member.name.trim().charAt(0).toUpperCase())}</div><div class="member-info"><b>${escapeHTML(member.name)}</b><span>${escapeHTML(member.role || "Team member")}</span><small>${assigned} assigned ${assigned === 1 ? "task" : "tasks"}</small></div><button class="member-delete" data-remove-member="${escapeHTML(member.id)}" title="Remove member" aria-label="Remove ${escapeHTML(member.name)}">×</button></article>`;
  }).join("") : '<div class="empty-team">No team members added yet.</div>';
  renderAssigneeOptions(taskAssignee.value);
}

function renderAll() {
  renderDashboard();
  renderTeam();
  renderTasks();
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskTitle.value.trim();
  if (!title) {
    showToast("Please enter a task title.");
    taskTitle.focus();
    return;
  }

  if (editingTaskId) {
    const task = state.tasks.find(item => item.id === editingTaskId);
    if (task) Object.assign(task, {
      title, description: taskDescription.value.trim(),
      assigneeId: taskAssignee.value, priority: taskPriority.value, dueDate: taskDue.value
    });
    showToast("Task updated successfully.");
  } else {
    state.tasks.unshift({
      id: makeId(), title, description: taskDescription.value.trim(),
      assigneeId: taskAssignee.value, priority: taskPriority.value,
      dueDate: taskDue.value, completed: false, createdAt: new Date().toISOString()
    });
    showToast("Task added successfully.");
  }
  saveState();
  resetTaskForm();
  renderAll();
});

function resetTaskForm() {
  editingTaskId = null;
  taskForm.reset();
  taskPriority.value = "Medium";
  $("formHeading").textContent = "Create a task";
  $("saveTaskBtn").innerHTML = "＋ Add task";
  $("cancelEditBtn").classList.add("hidden");
}

$("cancelEditBtn").addEventListener("click", resetTaskForm);

taskList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const task = state.tasks.find(item => item.id === button.dataset.id);
  if (!task) return;

  if (button.dataset.action === "toggle") {
    task.completed = !task.completed;
    showToast(task.completed ? "Task marked as completed." : "Task moved back to pending.");
  } else if (button.dataset.action === "delete") {
    if (!confirm(`Delete "${task.title}"?`)) return;
    state.tasks = state.tasks.filter(item => item.id !== task.id);
    if (editingTaskId === task.id) resetTaskForm();
    showToast("Task deleted.");
  } else if (button.dataset.action === "edit") {
    editingTaskId = task.id;
    taskTitle.value = task.title;
    taskDescription.value = task.description || "";
    renderAssigneeOptions(task.assigneeId);
    taskAssignee.value = task.assigneeId || "";
    taskPriority.value = task.priority || "Medium";
    taskDue.value = task.dueDate || "";
    $("formHeading").textContent = "Update task";
    $("saveTaskBtn").innerHTML = "✓ Save changes";
    $("cancelEditBtn").classList.remove("hidden");
    $("taskTitle").focus();
    $("tasks").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  saveState();
  renderAll();
});

["searchInput", "statusFilter", "priorityFilter"].forEach(id => $(id).addEventListener(id === "searchInput" ? "input" : "change", renderTasks));

$("memberForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("memberName").value.trim();
  const role = $("memberRole").value.trim();
  if (!name) return;
  if (state.members.some(member => member.name.toLowerCase() === name.toLowerCase())) {
    showToast("This team member already exists.");
    return;
  }
  state.members.push({ id: makeId(), name, role });
  saveState();
  $("memberForm").reset();
  renderAll();
  showToast(`${name} added to the team.`);
});

$("teamMembers").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-member]");
  if (!button) return;
  const member = state.members.find(item => item.id === button.dataset.removeMember);
  if (!member) return;
  if (!confirm(`Remove ${member.name} from the team? Their tasks will become unassigned.`)) return;
  state.members = state.members.filter(item => item.id !== member.id);
  state.tasks.forEach(task => { if (task.assigneeId === member.id) task.assigneeId = ""; });
  saveState();
  renderAll();
  showToast("Team member removed.");
});

$("clearCompletedBtn").addEventListener("click", () => {
  const completedCount = state.tasks.filter(task => task.completed).length;
  if (!completedCount) {
    showToast("There are no completed tasks to clear.");
    return;
  }
  if (!confirm(`Remove all ${completedCount} completed tasks?`)) return;
  state.tasks = state.tasks.filter(task => !task.completed);
  saveState();
  renderAll();
  showToast("Completed tasks cleared.");
});

$("todayLabel").textContent = new Date().toLocaleDateString();
renderAll();
