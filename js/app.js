/* =====================================================================
   StudySync - app.js
   All of the website's behavior: saving data, showing pages, forms,
   the calendar, and progress statistics.

   AP CSP QUICK GUIDE (for the presentation)
   -----------------------------------------
   LIST / COLLECTION ...... Section 3: the `assignments` list (also
                            `studySessions`, `calendarEvents`, `subjects`).
   PROCEDURE WITH A ....... Section 5: filterAssignments(subjectFilter,
   PARAMETER                statusFilter). It uses sequencing, selection
                            (if / else) and iteration (a for loop).
   WHERE IT IS CALLED ..... renderTasks(), renderDashboard() and
                            renderProgress() call it with different
                            arguments to get different results.
   ===================================================================== */

(function () {
  'use strict';

  /* ===================================================================
     1. CONSTANTS
     =================================================================== */

  // Keys used to save each list in the browser's localStorage
  const STORAGE_KEYS = {
    assignments: 'studysync.assignments',
    sessions: 'studysync.sessions',
    events: 'studysync.events',
    subjects: 'studysync.subjects'
  };

  const DEFAULT_SUBJECTS = ['Math', 'English', 'Science', 'History', 'Computer Science'];
  const PRIORITIES = ['Low', 'Medium', 'High'];
  const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };
  const SUBJECT_COLORS = ['#397BB5', '#2E8B8B', '#7457B0', '#C2762B', '#3F8F4E', '#B5456B', '#5A6E8C', '#1F5F99', '#8C6D2C', '#4C7FA8', '#7A4E8A', '#3B8C7A'];
  const MAX_SUBJECTS = 12;
  const VIEWS = ['dashboard', 'tasks', 'planner', 'calendar', 'progress', 'about'];
  const VIEW_TITLES = { dashboard: 'Dashboard', tasks: 'My Tasks', planner: 'Study Planner', calendar: 'Calendar', progress: 'Progress', about: 'About' };


  /* ===================================================================
     2. SAVING AND LOADING (localStorage)
     Data is stored as JSON text so it stays after the page is refreshed.
     =================================================================== */

  let storageWorks = true;

  function loadList(key, fallbackList) {
    try {
      const savedText = localStorage.getItem(key);
      if (savedText === null) {
        return fallbackList;
      }
      const savedList = JSON.parse(savedText);
      return Array.isArray(savedList) ? savedList : fallbackList;
    } catch (error) {
      storageWorks = false;
      return fallbackList;
    }
  }

  function saveList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch (error) {
      storageWorks = false;
    }
  }


  /* ===================================================================
     3. AP CSP: LISTS (COLLECTIONS)
     -------------------------------------------------------------------
     `assignments` is the main LIST of this program. Each element is an
     object that describes one assignment:
        { id, title, subject, description, dueDate, priority, completed }

     The list manages complexity: instead of a separate variable for
     every assignment, the program stores any number of assignments in
     one list and uses loops to count, filter, sort and display them.
     Without the list, the program could not handle a changing number
     of assignments.

     Other collections used the same way:
       studySessions  - { id, title, subject, date, start, end }
       calendarEvents - { id, type: 'exam' | 'event', title, subject, date, notes }
       subjects       - list of subject names (strings)
     =================================================================== */

  let assignments = loadList(STORAGE_KEYS.assignments, []);
  let studySessions = loadList(STORAGE_KEYS.sessions, []);
  let calendarEvents = loadList(STORAGE_KEYS.events, []);
  let subjects = loadList(STORAGE_KEYS.subjects, DEFAULT_SUBJECTS.slice());

  function saveAllData() {
    saveList(STORAGE_KEYS.assignments, assignments);
    saveList(STORAGE_KEYS.sessions, studySessions);
    saveList(STORAGE_KEYS.events, calendarEvents);
    saveList(STORAGE_KEYS.subjects, subjects);
  }

  // Page state that does not need to be saved
  const uiState = {
    subjectFilter: 'all',
    statusFilter: 'all',
    showPastSessions: false,
    calendarMonth: startOfMonth(new Date()),
    selectedDate: todayKey()
  };


  /* ===================================================================
     4. SMALL HELPERS (dates, text, ids)
     Dates are stored as "YYYY-MM-DD" text in the student's local time.
     =================================================================== */

  function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // Escapes text typed by the student before it is placed in the page
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad(number) {
    return String(number).padStart(2, '0');
  }

  function toDateKey(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function todayKey() {
    return toDateKey(new Date());
  }

  function parseDateKey(dateKey) {
    const parts = dateKey.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function isValidDateKey(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const date = parseDateKey(value);
    return toDateKey(date) === value;
  }

  function addDays(dateKey, days) {
    const date = parseDateKey(dateKey);
    date.setDate(date.getDate() + days);
    return toDateKey(date);
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  // Number of days from today until the date (negative = in the past)
  function daysUntil(dateKey) {
    const msPerDay = 24 * 60 * 60 * 1000;
    return Math.round((parseDateKey(dateKey) - parseDateKey(todayKey())) / msPerDay);
  }

  function formatDate(dateKey, options) {
    return parseDateKey(dateKey).toLocaleDateString('en-US', options || { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function timeToMinutes(timeText) {
    const parts = timeText.split(':').map(Number);
    return parts[0] * 60 + parts[1];
  }

  function formatTime(timeText) {
    const parts = timeText.split(':').map(Number);
    const suffix = parts[0] >= 12 ? 'PM' : 'AM';
    const hour = parts[0] % 12 === 0 ? 12 : parts[0] % 12;
    return hour + ':' + pad(parts[1]) + ' ' + suffix;
  }

  function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) return rest + ' min';
    if (rest === 0) return hours + ' hr';
    return hours + ' hr ' + rest + ' min';
  }

  function relativeDayName(dateKey) {
    const diff = daysUntil(dateKey);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    return formatDate(dateKey, { weekday: 'long', month: 'long', day: 'numeric' });
  }

  // Text like "Due tomorrow" or "Overdue by 2 days" for an assignment
  function dueLabel(assignment) {
    const diff = daysUntil(assignment.dueDate);
    if (assignment.completed) return { text: 'Due ' + formatDate(assignment.dueDate), cls: '' };
    if (diff < -1) return { text: 'Overdue by ' + Math.abs(diff) + ' days', cls: 'overdue' };
    if (diff === -1) return { text: 'Overdue by 1 day', cls: 'overdue' };
    if (diff === 0) return { text: 'Due today', cls: 'soon' };
    if (diff === 1) return { text: 'Due tomorrow', cls: 'soon' };
    if (diff <= 7) return { text: 'Due in ' + diff + ' days', cls: '' };
    return { text: 'Due ' + formatDate(assignment.dueDate), cls: '' };
  }

  function subjectColor(subjectName) {
    const index = subjects.indexOf(subjectName);
    return index === -1 ? '#8A97AB' : SUBJECT_COLORS[index % SUBJECT_COLORS.length];
  }

  function subjectTag(subjectName) {
    if (!subjectName) return '';
    return '<span class="subject-tag"><i style="background:' + subjectColor(subjectName) + '"></i>' + escapeHtml(subjectName) + '</span>';
  }

  function icon(name) {
    return '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }

  function emptyState(iconName, title, text, buttonHtml) {
    return '<div class="empty">' + icon(iconName) +
      '<strong>' + title + '</strong>' +
      (text ? '<p>' + text + '</p>' : '') +
      (buttonHtml || '') + '</div>';
  }

  function findById(list, id) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  // Sort order: pending before completed, then earliest due date, then highest priority
  function compareAssignments(a, b) {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.dueDate !== b.dueDate) {
      // Completed work shows the most recent first; pending shows the soonest first
      return a.completed ? (a.dueDate < b.dueDate ? 1 : -1) : (a.dueDate < b.dueDate ? -1 : 1);
    }
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  }

  function compareSessions(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
  }


  /* ===================================================================
     5. AP CSP: STUDENT-DEVELOPED PROCEDURE WITH PARAMETERS
     -------------------------------------------------------------------
     filterAssignments(subjectFilter, statusFilter)

     Parameters:
       subjectFilter - a subject name such as "Math", or "all"
       statusFilter  - "all", "pending" or "completed"
     Returns:
       a NEW list holding only the assignments that match both filters,
       sorted so the most urgent work comes first.

     Algorithm:
       SEQUENCING - the steps run in order: create an empty result list,
                    check every assignment, sort the result, return it.
       ITERATION  - a for loop visits each assignment in the list.
       SELECTION  - if / else statements decide whether each
                    assignment matches the chosen subject and status.

     Because the behavior changes with the arguments, the same procedure
     is reused for the task list, the dashboard counts and the
     progress-by-subject chart.
     =================================================================== */

  function filterAssignments(subjectFilter, statusFilter) {
    // Step 1 (sequencing): start with an empty list for the results
    const matchingAssignments = [];

    // Step 2 (iteration): look at every assignment in the list
    for (let i = 0; i < assignments.length; i++) {
      const assignment = assignments[i];

      // Selection: does the subject match?
      let subjectMatches;
      if (subjectFilter === 'all') {
        subjectMatches = true;
      } else {
        subjectMatches = assignment.subject === subjectFilter;
      }

      // Selection: does the completion status match?
      let statusMatches;
      if (statusFilter === 'completed') {
        statusMatches = assignment.completed === true;
      } else if (statusFilter === 'pending') {
        statusMatches = assignment.completed === false;
      } else {
        statusMatches = true;
      }

      // Selection: only keep assignments that match both filters
      if (subjectMatches && statusMatches) {
        matchingAssignments.push(assignment);
      }
    }

    // Step 3 (sequencing): sort the results, then return them
    matchingAssignments.sort(compareAssignments);
    return matchingAssignments;
  }

  /* A second procedure with a parameter: it changes one assignment's
     completion status. It loops through the list (iteration), finds the
     matching id (selection), flips the status, then saves (sequencing). */
  function toggleAssignmentCompletion(assignmentId) {
    for (let i = 0; i < assignments.length; i++) {
      if (assignments[i].id === assignmentId) {
        assignments[i].completed = !assignments[i].completed;
        saveAllData();
        return assignments[i];
      }
    }
    return null;
  }

  // Calculates progress numbers from the real data the student entered
  function calculateProgress(subjectFilter) {
    const total = filterAssignments(subjectFilter, 'all').length;
    const completed = filterAssignments(subjectFilter, 'completed').length;
    const pending = total - completed;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total: total, completed: completed, pending: pending, percent: percent };
  }


  /* ===================================================================
     6. PAGE NAVIGATION
     Each page has an address like #tasks, so refreshing keeps you there.
     =================================================================== */

  function currentView() {
    const name = location.hash.replace('#', '');
    return VIEWS.indexOf(name) !== -1 ? name : 'dashboard';
  }

  function showCurrentView() {
    const viewName = currentView();

    document.querySelectorAll('.view').forEach(function (section) {
      section.hidden = section.dataset.view !== viewName;
    });
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      if (link.dataset.nav === viewName) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    document.title = VIEW_TITLES[viewName] + ' - StudySync by Ahmed Alnajjar';
    window.scrollTo(0, 0);
  }


  /* ===================================================================
     7. DASHBOARD
     =================================================================== */

  function getUpcomingItems(daysAhead) {
    const items = [];

    for (let i = 0; i < assignments.length; i++) {
      const assignment = assignments[i];
      if (!assignment.completed && daysUntil(assignment.dueDate) <= daysAhead) {
        items.push({ kind: 'assignment', date: assignment.dueDate, title: assignment.title, subject: assignment.subject, source: assignment });
      }
    }
    for (let i = 0; i < calendarEvents.length; i++) {
      const event = calendarEvents[i];
      const diff = daysUntil(event.date);
      if (diff >= 0 && diff <= daysAhead) {
        items.push({ kind: event.type, date: event.date, title: event.title, subject: event.subject, source: event });
      }
    }

    items.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return a.kind === 'exam' ? -1 : 1;
    });
    return items;
  }

  function dateBadge(dateKey, extraClass) {
    const date = parseDateKey(dateKey);
    return '<div class="date-badge ' + (extraClass || '') + '"><small>' +
      date.toLocaleDateString('en-US', { month: 'short' }) + '</small><strong>' + date.getDate() + '</strong></div>';
  }

  function renderDashboard() {
    const now = new Date();
    const hour = now.getHours();
    let greeting = 'Good evening';
    if (hour < 12) greeting = 'Good morning';
    else if (hour < 18) greeting = 'Good afternoon';

    const progress = calculateProgress('all');
    const todaysSessions = studySessions.filter(function (s) { return s.date === todayKey(); }).sort(compareSessions);
    const dueToday = filterAssignments('all', 'pending').filter(function (a) { return a.dueDate === todayKey(); }).length;

    document.getElementById('todayLabel').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    document.getElementById('welcomeTitle').textContent = greeting + ', welcome back';

    let summary = 'You have no assignments yet. Add one to get started.';
    if (progress.total > 0) {
      summary = 'You have ' + progress.pending + ' pending ' + (progress.pending === 1 ? 'assignment' : 'assignments') +
        (dueToday > 0 ? ', ' + dueToday + ' due today' : '') +
        ', and ' + todaysSessions.length + ' study ' + (todaysSessions.length === 1 ? 'session' : 'sessions') + ' planned for today.';
    }
    document.getElementById('welcomeText').textContent = summary;

    const nothingYet = assignments.length === 0 && studySessions.length === 0 && calendarEvents.length === 0;
    document.getElementById('gettingStarted').hidden = !nothingYet;

    document.getElementById('dashTotal').textContent = progress.total;
    document.getElementById('dashCompleted').textContent = progress.completed;
    document.getElementById('dashPending').textContent = progress.pending;
    document.getElementById('dashPercent').textContent = progress.percent + '%';
    document.getElementById('dashBar').style.width = progress.percent + '%';

    // Upcoming deadlines (overdue work, plus the next 14 days)
    const upcoming = getUpcomingItems(14).slice(0, 6);
    const upcomingList = document.getElementById('dashUpcoming');
    if (upcoming.length === 0) {
      upcomingList.innerHTML = '<li>' + emptyState('calendar', 'No upcoming deadlines', 'Nothing is due in the next two weeks.') + '</li>';
    } else {
      upcomingList.innerHTML = upcoming.map(function (item) {
        const diff = daysUntil(item.date);
        let badgeClass = item.kind === 'exam' ? 'exam' : '';
        if (item.kind === 'assignment' && diff < 0) badgeClass = 'overdue';
        let when = relativeDayName(item.date);
        if (item.kind === 'assignment') {
          const label = dueLabel(item.source);
          when = '<span class="due ' + label.cls + '">' + label.text + '</span>';
        }
        const kindLabel = item.kind === 'exam' ? '<span class="badge badge-exam">Exam</span>' :
          item.kind === 'event' ? '<span class="badge badge-event">Event</span>' :
          '<span class="badge badge-assignment">Assignment</span>';
        return '<li class="list-row">' + dateBadge(item.date, badgeClass) +
          '<div class="list-main"><p class="list-title">' + escapeHtml(item.title) + '</p>' +
          '<div class="list-meta">' + kindLabel + subjectTag(item.subject) + when + '</div></div></li>';
      }).join('');
    }

    // Today's study sessions
    const sessionList = document.getElementById('dashSessions');
    if (todaysSessions.length === 0) {
      sessionList.innerHTML = '<li>' + emptyState('clock', 'No study sessions today',
        'Block out time to review or work ahead.',
        '<button type="button" class="btn btn-secondary btn-sm" data-action="add-session">Plan a session</button>') + '</li>';
    } else {
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      sessionList.innerHTML = todaysSessions.map(function (session) {
        const isNow = nowMinutes >= timeToMinutes(session.start) && nowMinutes < timeToMinutes(session.end);
        const isDone = nowMinutes >= timeToMinutes(session.end);
        return '<li class="list-row"><div class="time-badge">' + formatTime(session.start) + '</div>' +
          '<div class="list-main"><p class="list-title">' + escapeHtml(session.title) + '</p>' +
          '<div class="list-meta">' + subjectTag(session.subject) +
          '<span>' + formatDuration(timeToMinutes(session.end) - timeToMinutes(session.start)) + '</span>' +
          (isNow ? '<span class="badge badge-now">In progress</span>' : '') +
          (isDone ? '<span class="badge badge-done">Done</span>' : '') +
          '</div></div></li>';
      }).join('');
    }
  }


  /* ===================================================================
     8. MY TASKS
     =================================================================== */

  function renderTaskCard(assignment) {
    const label = dueLabel(assignment);
    const status = assignment.completed ?
      '<span class="badge badge-done">' + icon('check') + 'Completed</span>' :
      '<span class="badge badge-pending">Pending</span>';

    return '<li class="task-card priority-' + assignment.priority.toLowerCase() + (assignment.completed ? ' is-done' : '') + '">' +
      '<button type="button" class="check" data-action="toggle-task" data-id="' + assignment.id + '" ' +
        'aria-label="' + (assignment.completed ? 'Mark as pending: ' : 'Mark as completed: ') + escapeHtml(assignment.title) + '">' + icon('check') + '</button>' +
      '<div class="task-body">' +
        '<div class="task-top"><h3 class="task-title">' + escapeHtml(assignment.title) + '</h3>' + status + '</div>' +
        (assignment.description ? '<p class="task-desc">' + escapeHtml(assignment.description) + '</p>' : '') +
        '<div class="task-meta">' + subjectTag(assignment.subject) +
          '<span class="due ' + label.cls + '">' + icon('calendar') + label.text + '</span>' +
          '<span class="badge badge-' + assignment.priority.toLowerCase() + '">' + assignment.priority + ' priority</span>' +
        '</div>' +
      '</div>' +
      '<div class="task-actions">' +
        '<button type="button" class="icon-btn" data-action="edit-task" data-id="' + assignment.id + '" aria-label="Edit ' + escapeHtml(assignment.title) + '">' + icon('edit') + '</button>' +
        '<button type="button" class="icon-btn danger" data-action="delete-task" data-id="' + assignment.id + '" aria-label="Delete ' + escapeHtml(assignment.title) + '">' + icon('trash') + '</button>' +
      '</div></li>';
  }

  function renderTasks() {
    // If the selected subject was deleted, go back to "All subjects"
    if (uiState.subjectFilter !== 'all' && subjects.indexOf(uiState.subjectFilter) === -1) {
      uiState.subjectFilter = 'all';
    }

    // The parameterized procedure is called with the filters the student chose
    const visibleAssignments = filterAssignments(uiState.subjectFilter, uiState.statusFilter);

    document.getElementById('countAll').textContent = filterAssignments(uiState.subjectFilter, 'all').length;
    document.getElementById('countPending').textContent = filterAssignments(uiState.subjectFilter, 'pending').length;
    document.getElementById('countCompleted').textContent = filterAssignments(uiState.subjectFilter, 'completed').length;

    document.querySelectorAll('[data-action="status-filter"]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.status === uiState.statusFilter));
    });
    document.getElementById('subjectFilter').value = uiState.subjectFilter;

    const taskList = document.getElementById('taskList');

    if (assignments.length === 0) {
      taskList.innerHTML = '<li class="empty-card">' + emptyState('inbox', 'No assignments yet',
        'Add your homework, projects and readings here so you never miss a due date.',
        '<button type="button" class="btn btn-primary" data-action="add-task">' + icon('plus') + 'Add your first assignment</button>') + '</li>';
      return;
    }

    if (visibleAssignments.length === 0) {
      let message = 'No assignments match these filters.';
      if (uiState.statusFilter === 'completed') message = 'You have not completed any assignments here yet.';
      if (uiState.statusFilter === 'pending') message = 'Nothing pending here. Nice work.';
      taskList.innerHTML = '<li class="empty-card">' + emptyState('tasks', message, '',
        '<button type="button" class="btn btn-secondary" data-action="clear-filters">Show all assignments</button>') + '</li>';
      return;
    }

    taskList.innerHTML = visibleAssignments.map(renderTaskCard).join('');
  }


  /* ===================================================================
     9. STUDY PLANNER
     =================================================================== */

  function renderSessionCard(session) {
    const minutes = timeToMinutes(session.end) - timeToMinutes(session.start);
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const isToday = session.date === todayKey();
    const isNow = isToday && nowMinutes >= timeToMinutes(session.start) && nowMinutes < timeToMinutes(session.end);
    const isPast = daysUntil(session.date) < 0 || (isToday && nowMinutes >= timeToMinutes(session.end));

    return '<div class="session-card' + (isNow ? ' is-now' : '') + (isPast ? ' is-past' : '') + '">' +
      '<div class="session-time"><strong>' + formatTime(session.start) + ' - ' + formatTime(session.end) + '</strong>' +
        '<span>' + formatDuration(minutes) + '</span></div>' +
      '<div class="list-main"><p class="list-title">' + escapeHtml(session.title) + '</p>' +
        '<div class="list-meta">' + subjectTag(session.subject) +
        (isNow ? '<span class="badge badge-now">In progress</span>' : '') + '</div></div>' +
      '<div class="list-actions">' +
        '<button type="button" class="icon-btn" data-action="edit-session" data-id="' + session.id + '" aria-label="Edit ' + escapeHtml(session.title) + '">' + icon('edit') + '</button>' +
        '<button type="button" class="icon-btn danger" data-action="delete-session" data-id="' + session.id + '" aria-label="Delete ' + escapeHtml(session.title) + '">' + icon('trash') + '</button>' +
      '</div></div>';
  }

  function groupSessionsByDate(sessionList) {
    const groups = [];
    for (let i = 0; i < sessionList.length; i++) {
      const session = sessionList[i];
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.date === session.date) {
        lastGroup.sessions.push(session);
      } else {
        groups.push({ date: session.date, sessions: [session] });
      }
    }
    return groups;
  }

  function renderSessionGroups(sessionList) {
    return groupSessionsByDate(sessionList).map(function (group) {
      const diff = daysUntil(group.date);
      const heading = diff === 0 || diff === 1 || diff === -1 ?
        '<b>' + relativeDayName(group.date) + '</b> · ' + formatDate(group.date, { weekday: 'long', month: 'long', day: 'numeric' }) :
        '<b>' + formatDate(group.date, { weekday: 'long', month: 'long', day: 'numeric' }) + '</b>';
      return '<div class="session-group"><h2>' + heading + '</h2>' + group.sessions.map(renderSessionCard).join('') + '</div>';
    }).join('');
  }

  function renderPlanner() {
    const today = todayKey();
    const sorted = studySessions.slice().sort(compareSessions);
    const upcoming = sorted.filter(function (s) { return s.date >= today; });
    const past = sorted.filter(function (s) { return s.date < today; }).reverse();

    // Summary numbers for the next 7 days
    let minutesThisWeek = 0;
    let sessionsThisWeek = 0;
    for (let i = 0; i < upcoming.length; i++) {
      if (daysUntil(upcoming[i].date) < 7) {
        sessionsThisWeek++;
        minutesThisWeek += timeToMinutes(upcoming[i].end) - timeToMinutes(upcoming[i].start);
      }
    }
    const todayCount = upcoming.filter(function (s) { return s.date === today; }).length;
    const hours = Math.round((minutesThisWeek / 60) * 10) / 10;

    document.getElementById('plannerSummary').innerHTML =
      '<div class="stat card"><p class="stat-label">Today</p><p class="stat-value">' + todayCount + '</p></div>' +
      '<div class="stat card"><p class="stat-label">Next 7 days</p><p class="stat-value">' + sessionsThisWeek + '</p></div>' +
      '<div class="stat card"><p class="stat-label">Hours planned</p><p class="stat-value">' + hours + '</p></div>';

    const container = document.getElementById('sessionGroups');
    const toggleButton = document.getElementById('togglePast');

    if (studySessions.length === 0) {
      container.innerHTML = '<div class="empty-card">' + emptyState('clock', 'No study sessions planned',
        'Create a session with a subject, date and time to build your study schedule.',
        '<button type="button" class="btn btn-primary" data-action="add-session">' + icon('plus') + 'Plan your first session</button>') + '</div>';
      toggleButton.hidden = true;
      return;
    }

    let html = '';
    if (upcoming.length === 0) {
      html = '<div class="empty-card">' + emptyState('clock', 'No upcoming sessions', 'All of your sessions are in the past.',
        '<button type="button" class="btn btn-primary" data-action="add-session">' + icon('plus') + 'Plan a session</button>') + '</div>';
    } else {
      html = renderSessionGroups(upcoming);
    }
    if (uiState.showPastSessions && past.length > 0) {
      html += '<h2 class="card-title" style="margin-top:12px">Past sessions</h2>' + renderSessionGroups(past);
    }
    container.innerHTML = html;

    toggleButton.hidden = past.length === 0;
    toggleButton.textContent = uiState.showPastSessions ? 'Hide past sessions' : 'Show past sessions (' + past.length + ')';
  }


  /* ===================================================================
     10. CALENDAR
     =================================================================== */

  // Collects everything that happens on one date
  function getItemsOnDate(dateKey) {
    const items = [];
    for (let i = 0; i < calendarEvents.length; i++) {
      if (calendarEvents[i].date === dateKey) {
        items.push({ kind: calendarEvents[i].type, title: calendarEvents[i].title, source: calendarEvents[i] });
      }
    }
    for (let i = 0; i < assignments.length; i++) {
      if (assignments[i].dueDate === dateKey) {
        items.push({ kind: 'assignment', title: assignments[i].title, source: assignments[i] });
      }
    }
    // Exams first, then events, then assignments
    const order = { exam: 0, event: 1, assignment: 2 };
    items.sort(function (a, b) { return order[a.kind] - order[b.kind]; });
    return items;
  }

  function renderCalendar() {
    const month = uiState.calendarMonth;
    document.getElementById('calMonthLabel').textContent = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    // Start on the Sunday before (or on) the 1st, and fill whole weeks
    const firstCell = new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay());
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const totalCells = Math.ceil((month.getDay() + daysInMonth) / 7) * 7;
    const today = todayKey();

    let html = '';
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate() + i);
      const key = toDateKey(cellDate);
      const items = getItemsOnDate(key);
      const classes = ['cal-day'];
      if (cellDate.getMonth() !== month.getMonth()) classes.push('other-month');
      if (key === today) classes.push('is-today');
      if (key === uiState.selectedDate) classes.push('is-selected');

      const chips = items.slice(0, 3).map(function (item) {
        const done = item.kind === 'assignment' && item.source.completed ? ' done' : '';
        return '<span class="chip chip-' + item.kind + done + '"><span class="chip-text">' + escapeHtml(item.title) + '</span></span>';
      }).join('');
      const more = items.length > 3 ? '<span class="chip-more">+' + (items.length - 3) + ' more</span>' : '';
      const dots = items.length ? '<span class="chip-dots">' + items.slice(0, 4).map(function (item) {
        return '<i class="dot dot-' + item.kind + '"></i>';
      }).join('') + '</span>' : '';

      const label = cellDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) +
        (items.length ? ', ' + items.length + (items.length === 1 ? ' item' : ' items') : '');

      html += '<button type="button" class="' + classes.join(' ') + '" data-action="select-day" data-date="' + key + '" aria-label="' + label + '">' +
        '<span class="cal-num">' + cellDate.getDate() + '</span>' + chips + more + dots + '</button>';
    }
    document.getElementById('calGrid').innerHTML = html;

    renderDayPanel();
    renderUpcomingEvents();
  }

  function renderDayPanel() {
    const dateKey = uiState.selectedDate;
    document.getElementById('dayPanelTitle').textContent = relativeDayName(dateKey) === 'Today' ?
      'Today, ' + formatDate(dateKey, { month: 'long', day: 'numeric' }) :
      formatDate(dateKey, { weekday: 'long', month: 'long', day: 'numeric' });

    const items = getItemsOnDate(dateKey);
    const list = document.getElementById('dayPanelList');
    if (items.length === 0) {
      list.innerHTML = '<li class="empty-small">Nothing scheduled. Use + to add an exam or event on this day.</li>';
      return;
    }

    list.innerHTML = items.map(function (item) {
      const source = item.source;
      let badge;
      let actions;
      if (item.kind === 'assignment') {
        badge = source.completed ? '<span class="badge badge-done">Completed</span>' : '<span class="badge badge-assignment">Assignment due</span>';
        actions = '<button type="button" class="icon-btn" data-action="edit-task" data-id="' + source.id + '" aria-label="Edit ' + escapeHtml(source.title) + '">' + icon('edit') + '</button>';
      } else {
        badge = item.kind === 'exam' ? '<span class="badge badge-exam">Exam</span>' : '<span class="badge badge-event">Event</span>';
        actions = '<button type="button" class="icon-btn" data-action="edit-event" data-id="' + source.id + '" aria-label="Edit ' + escapeHtml(source.title) + '">' + icon('edit') + '</button>' +
          '<button type="button" class="icon-btn danger" data-action="delete-event" data-id="' + source.id + '" aria-label="Delete ' + escapeHtml(source.title) + '">' + icon('trash') + '</button>';
      }
      const notes = source.notes ? '<p class="task-desc">' + escapeHtml(source.notes) + '</p>' : '';
      return '<li class="list-row"><div class="list-main"><p class="list-title">' + escapeHtml(item.title) + '</p>' +
        '<div class="list-meta">' + badge + subjectTag(source.subject) + '</div>' + notes + '</div>' +
        '<div class="list-actions">' + actions + '</div></li>';
    }).join('');
  }

  function renderUpcomingEvents() {
    const today = todayKey();
    const upcoming = calendarEvents
      .filter(function (e) { return e.date >= today; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; })
      .slice(0, 6);

    const list = document.getElementById('upcomingEvents');
    if (upcoming.length === 0) {
      list.innerHTML = '<li class="empty-small">No upcoming exams or events.</li>';
      return;
    }
    list.innerHTML = upcoming.map(function (event) {
      const diff = daysUntil(event.date);
      const when = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : 'In ' + diff + ' days';
      return '<li class="list-row">' + dateBadge(event.date, event.type === 'exam' ? 'exam' : '') +
        '<div class="list-main"><p class="list-title">' + escapeHtml(event.title) + '</p>' +
        '<div class="list-meta"><span class="badge badge-' + event.type + '">' + (event.type === 'exam' ? 'Exam' : 'Event') + '</span>' +
        subjectTag(event.subject) + '<span>' + when + '</span></div></div></li>';
    }).join('');
  }


  /* ===================================================================
     11. PROGRESS
     =================================================================== */

  function renderDonut(progress) {
    const radius = 60;
    const circumference = 2 * Math.PI * radius;
    const filled = (progress.percent / 100) * circumference;
    return '<svg class="donut" viewBox="0 0 160 160" role="img" aria-label="' + progress.percent + ' percent of assignments completed">' +
      '<circle cx="80" cy="80" r="' + radius + '" fill="none" stroke="#DCEBFA" stroke-width="18"/>' +
      (progress.completed > 0 ?
        '<circle cx="80" cy="80" r="' + radius + '" fill="none" stroke="#397BB5" stroke-width="18" stroke-linecap="' + (progress.percent === 100 ? 'butt' : 'round') + '" ' +
        'stroke-dasharray="' + filled.toFixed(2) + ' ' + circumference.toFixed(2) + '" transform="rotate(-90 80 80)"/>' : '') +
      '<text x="80" y="82" text-anchor="middle" class="donut-center">' + progress.percent + '%</text>' +
      '<text x="80" y="102" text-anchor="middle" class="donut-sub">completed</text></svg>';
  }

  function renderProgress() {
    const progress = calculateProgress('all');

    document.getElementById('progTotal').textContent = progress.total;
    document.getElementById('progCompleted').textContent = progress.completed;
    document.getElementById('progPending').textContent = progress.pending;
    document.getElementById('progPercent').textContent = progress.percent + '%';

    const donutWrap = document.getElementById('donutWrap');
    const barsBox = document.getElementById('subjectBars');

    if (progress.total === 0) {
      donutWrap.innerHTML = emptyState('chart', 'No data yet', 'Your completion chart appears after you add assignments.');
      barsBox.innerHTML = emptyState('chart', 'No subjects to compare yet', 'Add assignments to see your progress in each subject.',
        '<button type="button" class="btn btn-primary btn-sm" data-action="add-task">Add an assignment</button>');
      return;
    }

    const overdue = filterAssignments('all', 'pending').filter(function (a) { return daysUntil(a.dueDate) < 0; }).length;
    donutWrap.innerHTML = renderDonut(progress) +
      '<div class="donut-legend">' +
        '<span><i class="swatch" style="background:#397BB5"></i>Completed<b>' + progress.completed + '</b></span>' +
        '<span><i class="swatch" style="background:#DCEBFA"></i>Pending<b>' + progress.pending + '</b></span>' +
        '<span><i class="swatch" style="background:#C0392B"></i>Overdue<b>' + overdue + '</b></span>' +
      '</div>';

    // Progress by subject: the procedure is called once per subject in the list
    let barsHtml = '';
    for (let i = 0; i < subjects.length; i++) {
      const subjectProgress = calculateProgress(subjects[i]);
      if (subjectProgress.total > 0) {
        barsHtml += '<div class="subject-bar">' +
          '<div class="subject-bar-head"><b>' + escapeHtml(subjects[i]) + '</b>' +
          '<span>' + subjectProgress.completed + ' of ' + subjectProgress.total + ' done · ' + subjectProgress.percent + '%</span></div>' +
          '<div class="stack-bar" role="img" aria-label="' + escapeHtml(subjects[i]) + ': ' + subjectProgress.percent + ' percent complete">' +
          '<span class="done" style="width:' + subjectProgress.percent + '%"></span></div></div>';
      }
    }
    barsBox.innerHTML = barsHtml +
      '<div class="chart-legend"><span><i class="swatch" style="background:#397BB5"></i>Completed</span>' +
      '<span><i class="swatch" style="background:#DCEBFA"></i>Pending</span></div>';
  }


  /* ===================================================================
     12. SUBJECTS
     =================================================================== */

  function populateSubjectSelects() {
    const options = subjects.map(function (name) {
      return '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>';
    }).join('');

    document.getElementById('subjectFilter').innerHTML = '<option value="all">All subjects</option>' + options;
    document.getElementById('taskSubject').innerHTML = '<option value="">Select a subject</option>' + options;
    document.getElementById('sessionSubject').innerHTML = '<option value="">Select a subject</option>' + options;
    document.getElementById('eventSubject').innerHTML = '<option value="">No subject</option>' + options;
  }

  function countSubjectUses(subjectName) {
    let count = 0;
    for (let i = 0; i < assignments.length; i++) if (assignments[i].subject === subjectName) count++;
    for (let i = 0; i < studySessions.length; i++) if (studySessions[i].subject === subjectName) count++;
    for (let i = 0; i < calendarEvents.length; i++) if (calendarEvents[i].subject === subjectName) count++;
    return count;
  }

  function renderSubjectList() {
    const list = document.getElementById('subjectList');
    if (subjects.length === 0) {
      list.innerHTML = '<li class="empty-small">No subjects yet. Add one above.</li>';
      return;
    }
    list.innerHTML = subjects.map(function (name) {
      const uses = countSubjectUses(name);
      return '<li><span class="subject-tag"><i style="background:' + subjectColor(name) + '"></i></span>' +
        '<span class="name">' + escapeHtml(name) + '</span>' +
        '<span class="count">' + (uses === 0 ? 'Not used' : uses + (uses === 1 ? ' item' : ' items')) + '</span>' +
        '<button type="button" class="icon-btn danger" data-action="delete-subject" data-name="' + escapeHtml(name) + '" aria-label="Delete ' + escapeHtml(name) + '">' + icon('trash') + '</button></li>';
    }).join('');
  }


  /* ===================================================================
     13. RENDER EVERYTHING
     Called after every change so the dashboard, tasks, calendar and
     progress pages always show the latest data.
     =================================================================== */

  function renderAll() {
    populateSubjectSelects();
    renderDashboard();
    renderTasks();
    renderPlanner();
    renderCalendar();
    renderProgress();
    renderSubjectList();
    document.getElementById('storageNotice').hidden = storageWorks;
  }


  /* ===================================================================
     14. MESSAGES AND DIALOGS
     =================================================================== */

  function showToast(message, type) {
    const kind = type || 'success';
    const toast = document.createElement('div');
    toast.className = 'toast ' + kind;
    toast.innerHTML = icon(kind === 'error' ? 'alert' : 'check');
    const text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);
    const container = document.getElementById('toasts');
    container.appendChild(toast);
    // Show at most three messages at a time
    while (container.children.length > 3) container.firstElementChild.remove();
    setTimeout(function () { toast.remove(); }, 3200);
  }

  function openDialog(id) {
    const dialog = document.getElementById(id);
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function closeDialog(dialog) {
    if (dialog && dialog.open) dialog.close();
  }

  function clearErrors(form) {
    form.querySelectorAll('.field-error').forEach(function (el) { el.textContent = ''; });
    form.querySelectorAll('.has-error').forEach(function (el) { el.classList.remove('has-error'); });
  }

  function showErrors(form, errors) {
    clearErrors(form);
    let firstField = null;
    Object.keys(errors).forEach(function (name) {
      const errorEl = form.querySelector('[data-error-for="' + name + '"]');
      if (errorEl) {
        errorEl.textContent = errors[name];
        errorEl.closest('.field').classList.add('has-error');
      }
      if (!firstField) firstField = form.elements[name];
    });
    if (firstField && typeof firstField.focus === 'function') firstField.focus();
    else if (firstField && firstField[0]) firstField[0].focus();
  }

  let pendingConfirmAction = null;

  function askToConfirm(title, message, buttonText, onConfirm) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmOk').textContent = buttonText || 'Delete';
    pendingConfirmAction = onConfirm;
    openDialog('confirmDialog');
  }


  /* ===================================================================
     15. ASSIGNMENT FORM (add / edit / validate)
     =================================================================== */

  const taskForm = document.getElementById('taskForm');

  function openTaskForm(assignment, presetDate) {
    taskForm.reset();
    clearErrors(taskForm);
    if (subjects.length === 0) {
      showToast('Add a subject first, then create your assignment.', 'error');
      openSubjects();
      return;
    }
    document.getElementById('taskDialogTitle').textContent = assignment ? 'Edit assignment' : 'New assignment';
    taskForm.elements.id.value = assignment ? assignment.id : '';
    taskForm.elements.title.value = assignment ? assignment.title : '';
    taskForm.elements.subject.value = assignment ? assignment.subject : (uiState.subjectFilter !== 'all' ? uiState.subjectFilter : '');
    taskForm.elements.dueDate.value = assignment ? assignment.dueDate : (presetDate || '');
    taskForm.elements.description.value = assignment ? assignment.description : '';
    taskForm.elements.priority.value = assignment ? assignment.priority : 'Medium';
    openDialog('taskDialog');
    taskForm.elements.title.focus();
  }

  function validateTask(values) {
    const errors = {};
    if (values.title === '') errors.title = 'Please enter a title.';
    else if (values.title.length > 100) errors.title = 'Keep the title under 100 characters.';
    if (subjects.indexOf(values.subject) === -1) errors.subject = 'Please choose a subject.';
    if (values.dueDate === '') errors.dueDate = 'Please choose a due date.';
    else if (!isValidDateKey(values.dueDate)) errors.dueDate = 'Please enter a valid date.';
    if (PRIORITIES.indexOf(values.priority) === -1) errors.priority = 'Please choose a priority.';
    if (values.description.length > 500) errors.description = 'Keep the description under 500 characters.';
    return errors;
  }

  taskForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const values = {
      id: taskForm.elements.id.value,
      title: taskForm.elements.title.value.trim(),
      subject: taskForm.elements.subject.value,
      dueDate: taskForm.elements.dueDate.value,
      priority: taskForm.elements.priority.value,
      description: taskForm.elements.description.value.trim()
    };

    const errors = validateTask(values);
    if (Object.keys(errors).length > 0) {
      showErrors(taskForm, errors);
      showToast('Please fix the highlighted fields.', 'error');
      return;
    }

    if (values.id) {
      const existing = findById(assignments, values.id);
      if (!existing) {
        showToast('That assignment no longer exists.', 'error');
        closeDialog(document.getElementById('taskDialog'));
        return;
      }
      existing.title = values.title;
      existing.subject = values.subject;
      existing.dueDate = values.dueDate;
      existing.priority = values.priority;
      existing.description = values.description;
      showToast('Assignment updated.');
    } else {
      // Add the new assignment to the LIST
      assignments.push({
        id: createId(),
        title: values.title,
        subject: values.subject,
        description: values.description,
        dueDate: values.dueDate,
        priority: values.priority,
        completed: false,
        createdAt: new Date().toISOString()
      });
      showToast('Assignment added.');
    }

    saveAllData();
    renderAll();
    closeDialog(document.getElementById('taskDialog'));
  });


  /* ===================================================================
     16. STUDY SESSION FORM
     =================================================================== */

  const sessionForm = document.getElementById('sessionForm');

  function openSessionForm(session) {
    sessionForm.reset();
    clearErrors(sessionForm);
    if (subjects.length === 0) {
      showToast('Add a subject first, then plan your session.', 'error');
      openSubjects();
      return;
    }
    document.getElementById('sessionDialogTitle').textContent = session ? 'Edit study session' : 'New study session';
    sessionForm.elements.id.value = session ? session.id : '';
    sessionForm.elements.title.value = session ? session.title : '';
    sessionForm.elements.subject.value = session ? session.subject : '';
    sessionForm.elements.date.value = session ? session.date : todayKey();
    sessionForm.elements.start.value = session ? session.start : '';
    sessionForm.elements.end.value = session ? session.end : '';
    openDialog('sessionDialog');
    sessionForm.elements.title.focus();
  }

  function validateSession(values) {
    const errors = {};
    if (values.title === '') errors.title = 'Please enter a session title.';
    if (subjects.indexOf(values.subject) === -1) errors.subject = 'Please choose a subject.';
    if (values.date === '') errors.date = 'Please choose a date.';
    else if (!isValidDateKey(values.date)) errors.date = 'Please enter a valid date.';
    if (values.start === '') errors.start = 'Please choose a start time.';
    if (values.end === '') errors.end = 'Please choose an end time.';

    if (!errors.start && !errors.end) {
      const startMin = timeToMinutes(values.start);
      const endMin = timeToMinutes(values.end);
      if (endMin <= startMin) {
        errors.end = 'End time must be after the start time.';
      } else if (!errors.date) {
        // Check that the new session does not overlap another one that day
        for (let i = 0; i < studySessions.length; i++) {
          const other = studySessions[i];
          if (other.id !== values.id && other.date === values.date &&
              startMin < timeToMinutes(other.end) && endMin > timeToMinutes(other.start)) {
            errors.start = 'This overlaps "' + other.title + '" (' + formatTime(other.start) + ' - ' + formatTime(other.end) + ').';
            break;
          }
        }
      }
    }
    return errors;
  }

  sessionForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const values = {
      id: sessionForm.elements.id.value,
      title: sessionForm.elements.title.value.trim(),
      subject: sessionForm.elements.subject.value,
      date: sessionForm.elements.date.value,
      start: sessionForm.elements.start.value,
      end: sessionForm.elements.end.value
    };

    const errors = validateSession(values);
    if (Object.keys(errors).length > 0) {
      showErrors(sessionForm, errors);
      showToast('Please fix the highlighted fields.', 'error');
      return;
    }

    if (values.id) {
      const existing = findById(studySessions, values.id);
      if (existing) {
        existing.title = values.title;
        existing.subject = values.subject;
        existing.date = values.date;
        existing.start = values.start;
        existing.end = values.end;
      }
      showToast('Study session updated.');
    } else {
      studySessions.push({
        id: createId(),
        title: values.title,
        subject: values.subject,
        date: values.date,
        start: values.start,
        end: values.end
      });
      showToast('Study session added.');
    }

    saveAllData();
    renderAll();
    closeDialog(document.getElementById('sessionDialog'));
  });


  /* ===================================================================
     17. EXAM / EVENT FORM
     =================================================================== */

  const eventForm = document.getElementById('eventForm');

  function updateEventFormLabels() {
    const isExam = eventForm.elements.type.value === 'exam';
    document.getElementById('eventSubjectHint').textContent = isExam ? 'Required for exams' : 'Optional for events';
    document.getElementById('eventTitle').placeholder = isExam ? 'e.g. Unit 4 test' : 'e.g. Science fair, parent conference';
  }

  function openEventForm(calendarEvent, presetType, presetDate) {
    eventForm.reset();
    clearErrors(eventForm);
    const type = calendarEvent ? calendarEvent.type : (presetType || 'exam');
    document.getElementById('eventDialogTitle').textContent =
      (calendarEvent ? 'Edit ' : 'New ') + (type === 'exam' ? 'exam' : 'academic event');
    eventForm.elements.id.value = calendarEvent ? calendarEvent.id : '';
    eventForm.elements.type.value = type;
    eventForm.elements.title.value = calendarEvent ? calendarEvent.title : '';
    eventForm.elements.subject.value = calendarEvent ? (calendarEvent.subject || '') : '';
    eventForm.elements.date.value = calendarEvent ? calendarEvent.date : (presetDate || '');
    eventForm.elements.notes.value = calendarEvent ? (calendarEvent.notes || '') : '';
    updateEventFormLabels();
    openDialog('eventDialog');
    eventForm.elements.title.focus();
  }

  eventForm.addEventListener('change', function (event) {
    if (event.target.name === 'type') updateEventFormLabels();
  });

  eventForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const values = {
      id: eventForm.elements.id.value,
      type: eventForm.elements.type.value === 'event' ? 'event' : 'exam',
      title: eventForm.elements.title.value.trim(),
      subject: eventForm.elements.subject.value,
      date: eventForm.elements.date.value,
      notes: eventForm.elements.notes.value.trim()
    };

    const errors = {};
    if (values.title === '') errors.title = 'Please enter a title.';
    if (values.type === 'exam' && subjects.indexOf(values.subject) === -1) errors.subject = 'Please choose the subject for this exam.';
    if (values.subject !== '' && subjects.indexOf(values.subject) === -1) errors.subject = 'Please choose a valid subject.';
    if (values.date === '') errors.date = 'Please choose a date.';
    else if (!isValidDateKey(values.date)) errors.date = 'Please enter a valid date.';

    if (Object.keys(errors).length > 0) {
      showErrors(eventForm, errors);
      showToast('Please fix the highlighted fields.', 'error');
      return;
    }

    const label = values.type === 'exam' ? 'Exam' : 'Event';
    if (values.id) {
      const existing = findById(calendarEvents, values.id);
      if (existing) {
        existing.type = values.type;
        existing.title = values.title;
        existing.subject = values.subject;
        existing.date = values.date;
        existing.notes = values.notes;
      }
      showToast(label + ' updated.');
    } else {
      calendarEvents.push({
        id: createId(),
        type: values.type,
        title: values.title,
        subject: values.subject,
        date: values.date,
        notes: values.notes
      });
      showToast(label + ' added to your calendar.');
    }

    // Jump the calendar to the saved date so the student can see it
    uiState.selectedDate = values.date;
    uiState.calendarMonth = startOfMonth(parseDateKey(values.date));

    saveAllData();
    renderAll();
    closeDialog(document.getElementById('eventDialog'));
  });


  /* ===================================================================
     18. SUBJECT FORM
     =================================================================== */

  const subjectForm = document.getElementById('subjectForm');

  function openSubjects() {
    subjectForm.reset();
    clearErrors(subjectForm);
    renderSubjectList();
    openDialog('subjectsDialog');
  }

  subjectForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const name = subjectForm.elements.name.value.trim().replace(/\s+/g, ' ');
    const errors = {};

    let duplicate = false;
    for (let i = 0; i < subjects.length; i++) {
      if (subjects[i].toLowerCase() === name.toLowerCase()) duplicate = true;
    }

    if (name === '') errors.name = 'Please enter a subject name.';
    else if (name.length > 30) errors.name = 'Keep subject names under 30 characters.';
    else if (duplicate) errors.name = '"' + name + '" is already in your subjects.';
    else if (subjects.length >= MAX_SUBJECTS) errors.name = 'You can have up to ' + MAX_SUBJECTS + ' subjects.';

    if (Object.keys(errors).length > 0) {
      showErrors(subjectForm, errors);
      return;
    }

    subjects.push(name);
    saveAllData();
    renderAll();
    subjectForm.reset();
    clearErrors(subjectForm);
    showToast(name + ' added to your subjects.');
  });


  /* ===================================================================
     19. SAMPLE DATA AND RESET
     =================================================================== */

  function loadSampleData() {
    const t = todayKey();
    subjects = DEFAULT_SUBJECTS.slice();

    function sampleTask(title, subject, description, dayOffset, priority, completed) {
      return { id: createId(), title: title, subject: subject, description: description, dueDate: addDays(t, dayOffset), priority: priority, completed: completed, createdAt: new Date().toISOString() };
    }
    function sampleSession(title, subject, dayOffset, start, end) {
      return { id: createId(), title: title, subject: subject, date: addDays(t, dayOffset), start: start, end: end };
    }
    function sampleEvent(type, title, subject, dayOffset, notes) {
      return { id: createId(), type: type, title: title, subject: subject, date: addDays(t, dayOffset), notes: notes };
    }

    assignments = [
      sampleTask('Chapter 6 problem set', 'Math', 'Exercises 1-24. Show all work.', 1, 'High', false),
      sampleTask('Persuasive essay first draft', 'English', '800-1000 words on a topic from the class list.', 3, 'Medium', false),
      sampleTask('Lab report: reaction rates', 'Science', 'Include the data table and a graph.', -1, 'High', false),
      sampleTask('Read pages 210-245', 'History', 'Take notes on the causes of the war.', 5, 'Low', false),
      sampleTask('Performance task outline', 'Computer Science', 'Plan the list and the procedure for the app.', 8, 'High', false),
      sampleTask('Vocabulary quiz review', 'English', '', -2, 'Low', true),
      sampleTask('Unit 3 worksheet', 'Math', '', -3, 'Medium', true),
      sampleTask('Cell structure notes', 'Science', '', -4, 'Medium', true),
      sampleTask('Primary source analysis', 'History', 'Two-page response.', -6, 'Medium', true)
    ];
    studySessions = [
      sampleSession('Review derivatives', 'Math', 0, '16:00', '17:00'),
      sampleSession('Outline essay arguments', 'English', 0, '19:00', '19:45'),
      sampleSession('Lab report write-up', 'Science', 1, '15:30', '16:30'),
      sampleSession('History reading', 'History', 2, '17:00', '18:00'),
      sampleSession('Practice coding problems', 'Computer Science', -1, '18:00', '19:00')
    ];
    calendarEvents = [
      sampleEvent('exam', 'Unit 4 test', 'Math', 6, 'Covers derivatives and limits.'),
      sampleEvent('event', 'Science fair sign-up deadline', 'Science', 4, ''),
      sampleEvent('exam', 'Biology quiz', 'Science', 10, ''),
      sampleEvent('exam', 'Unit 5 exam', 'History', 13, 'Bring a pencil.')
    ];

    uiState.subjectFilter = 'all';
    uiState.statusFilter = 'all';
    uiState.selectedDate = t;
    uiState.calendarMonth = startOfMonth(new Date());
    saveAllData();
    renderAll();
    showToast('Sample data loaded.');
  }

  function clearAllData() {
    assignments = [];
    studySessions = [];
    calendarEvents = [];
    subjects = DEFAULT_SUBJECTS.slice();
    uiState.subjectFilter = 'all';
    uiState.statusFilter = 'all';
    saveAllData();
    renderAll();
    showToast('All data cleared.');
  }


  /* ===================================================================
     20. BUTTON CLICKS (one listener handles every data-action button)
     =================================================================== */

  function removeById(list, id) {
    return list.filter(function (item) { return item.id !== id; });
  }

  document.addEventListener('click', function (event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const id = target.dataset.id;

    switch (action) {
      case 'add-task':
        openTaskForm(null);
        break;

      case 'edit-task': {
        const assignment = findById(assignments, id);
        if (assignment) openTaskForm(assignment);
        break;
      }

      case 'toggle-task': {
        const updated = toggleAssignmentCompletion(id);
        if (updated) {
          renderAll();
          showToast(updated.completed ? 'Marked "' + updated.title + '" as completed.' : 'Moved "' + updated.title + '" back to pending.');
        }
        break;
      }

      case 'delete-task': {
        const assignment = findById(assignments, id);
        if (!assignment) break;
        askToConfirm('Delete assignment?', '"' + assignment.title + '" will be permanently removed.', 'Delete', function () {
          assignments = removeById(assignments, id);
          saveAllData();
          renderAll();
          showToast('Assignment deleted.');
        });
        break;
      }

      case 'status-filter':
        uiState.statusFilter = target.dataset.status;
        renderTasks();
        break;

      case 'clear-filters':
        uiState.subjectFilter = 'all';
        uiState.statusFilter = 'all';
        renderTasks();
        break;

      case 'add-session':
        openSessionForm(null);
        break;

      case 'edit-session': {
        const session = findById(studySessions, id);
        if (session) openSessionForm(session);
        break;
      }

      case 'delete-session': {
        const session = findById(studySessions, id);
        if (!session) break;
        askToConfirm('Delete study session?', '"' + session.title + '" on ' + formatDate(session.date) + ' will be removed.', 'Delete', function () {
          studySessions = removeById(studySessions, id);
          saveAllData();
          renderAll();
          showToast('Study session deleted.');
        });
        break;
      }

      case 'toggle-past':
        uiState.showPastSessions = !uiState.showPastSessions;
        renderPlanner();
        break;

      case 'add-event':
        openEventForm(null, target.dataset.type, currentView() === 'calendar' ? uiState.selectedDate : '');
        break;

      case 'add-event-on-day':
        openEventForm(null, 'exam', uiState.selectedDate);
        break;

      case 'edit-event': {
        const calendarEvent = findById(calendarEvents, id);
        if (calendarEvent) openEventForm(calendarEvent);
        break;
      }

      case 'delete-event': {
        const calendarEvent = findById(calendarEvents, id);
        if (!calendarEvent) break;
        askToConfirm('Delete ' + (calendarEvent.type === 'exam' ? 'exam' : 'event') + '?', '"' + calendarEvent.title + '" will be removed from your calendar.', 'Delete', function () {
          calendarEvents = removeById(calendarEvents, id);
          saveAllData();
          renderAll();
          showToast((calendarEvent.type === 'exam' ? 'Exam' : 'Event') + ' deleted.');
        });
        break;
      }

      case 'select-day':
        uiState.selectedDate = target.dataset.date;
        // Clicking a day from another month moves the calendar to that month
        uiState.calendarMonth = startOfMonth(parseDateKey(target.dataset.date));
        renderCalendar();
        break;

      case 'cal-prev':
        uiState.calendarMonth = new Date(uiState.calendarMonth.getFullYear(), uiState.calendarMonth.getMonth() - 1, 1);
        renderCalendar();
        break;

      case 'cal-next':
        uiState.calendarMonth = new Date(uiState.calendarMonth.getFullYear(), uiState.calendarMonth.getMonth() + 1, 1);
        renderCalendar();
        break;

      case 'cal-today':
        uiState.calendarMonth = startOfMonth(new Date());
        uiState.selectedDate = todayKey();
        renderCalendar();
        break;

      case 'manage-subjects':
        openSubjects();
        break;

      case 'delete-subject': {
        const name = target.dataset.name;
        const uses = countSubjectUses(name);
        if (uses > 0) {
          showToast(name + ' is used by ' + uses + (uses === 1 ? ' item' : ' items') + '. Change or delete those first.', 'error');
          break;
        }
        subjects = subjects.filter(function (s) { return s !== name; });
        saveAllData();
        renderAll();
        showToast(name + ' removed from your subjects.');
        break;
      }

      case 'load-sample': {
        const hasData = assignments.length > 0 || studySessions.length > 0 || calendarEvents.length > 0;
        if (hasData) {
          askToConfirm('Replace your data?', 'Loading sample data will replace all of your current assignments, sessions and events.', 'Replace', loadSampleData);
        } else {
          loadSampleData();
        }
        break;
      }

      case 'clear-data':
        askToConfirm('Clear all data?', 'This removes every assignment, study session and calendar event saved in this browser. This cannot be undone.', 'Clear data', clearAllData);
        break;

      case 'close-dialog':
        closeDialog(target.closest('dialog'));
        break;
    }
  });

  // Confirm dialog "Delete" button
  document.getElementById('confirmOk').addEventListener('click', function () {
    const action = pendingConfirmAction;
    pendingConfirmAction = null;
    closeDialog(document.getElementById('confirmDialog'));
    if (action) action();
  });

  // Clicking the dark area outside a dialog closes it
  document.querySelectorAll('dialog').forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) closeDialog(dialog);
    });
  });

  // Subject filter on My Tasks
  document.getElementById('subjectFilter').addEventListener('change', function (event) {
    uiState.subjectFilter = event.target.value;
    renderTasks();
  });

  // Page navigation
  window.addEventListener('hashchange', showCurrentView);

  // Refresh time-based labels (like "In progress") every minute
  setInterval(function () {
    renderDashboard();
    if (currentView() === 'planner') renderPlanner();
  }, 60000);


  /* ===================================================================
     21. START THE APP
     =================================================================== */
  saveAllData();      // saves default subjects on the very first visit
  renderAll();
  showCurrentView();
})();
