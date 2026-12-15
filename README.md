# StudySync by Ahmed Alnajjar

An AP Computer Science Principles project by Ahmed Alnajjar: a student productivity website for organizing assignments, study sessions, exams and progress.
Built with plain HTML, CSS and JavaScript. No account, server or paid service is needed.

## How to run it
1. Unzip the folder.
2. Double-click `index.html` to open it in Chrome, Edge, Firefox or Safari.

Everything you enter is saved in your browser with `localStorage`, so it stays after you refresh.
To try it quickly, click **Load sample data** on the Dashboard or Progress page. **Clear all data** (Progress page) resets it.

## Files
- `index.html` – page structure: sidebar, the six pages (including About), and the pop-up forms
- `css/styles.css` – colors, layout and the phone/tablet layouts
- `js/app.js` – all of the features (saving, forms, calendar, statistics)

## AP CSP requirements (in `js/app.js`)
- **List:** Section 3. `assignments` is the main list. `studySessions`, `calendarEvents` and `subjects` are also lists.
- **Procedure with parameters:** Section 5, `filterAssignments(subjectFilter, statusFilter)`.
  - Sequencing: makes an empty result list, checks every assignment, sorts, returns.
  - Selection: `if / else` checks whether the subject and status match.
  - Iteration: a `for` loop goes through every assignment in the list.
- **Where it is called:** `renderTasks()` (task filters), `renderDashboard()` and `renderProgress()` (through `calculateProgress(subject)`), each with different arguments.
- A second parameterized procedure, `toggleAssignmentCompletion(assignmentId)`, marks an assignment completed or pending.
