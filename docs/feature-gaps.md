# Feature gaps: typical student management portal vs. this app

## Common features not in the app

Grouped roughly by how often they show up in student portals. Items marked "fits CSE 3100" map directly to how the course runs (team projects, checkpoints, lab exam and viva).

### Identity and access

- Student accounts - students can sign in with google SSO. After they sign in, add option to enter their roll number. Should support specific domains only. Need to add another role called "students" beside admin and restrict specific routes only for them.
  - students must submit roll number after they are signed in. Today anyone can submit attendances.
  - Student can view their own attendances, marks and submissions

### Academic structure

- Semesters and courses as first-class records (Fall/Spring, year), so data from past semesters is archived instead of mixed in. Sections are currently a fixed list.
- Course enrollment per semester (one student, one section, one term).
- Multiple courses or instructors on one instance.

### Attendance

- Instructors should be able to override the attendance for a single student in a session or past sessions
- In the dashboard, show Low-attendance alerts of students, threshold =  70%.

### Assessments and grading

- ability to edit the question of an active exam
- More question types: multiple correct answers, short text, code snippets
- Option to shuffle Questions per student
- Item analysis: per-question correct rate to find bad questions.


### Project checkpoint marks

- Record marks for each project checkpoint (Soft Checkpoint 1, Checkpoint 1, Checkpoint 2, Checkpoint 3, Final Evaluation) per student.
- Each checkpoint has a rubric made of any number of items. Each item has a name and max marks, for example:
  - Feature Completion (2)
  - Feedback (2)
  - Integration (1)
  - Code Explanation (2)
  - Ownership (2)
  - Problem Solving (1)
- Instructor can add, rename, reorder, or remove rubric items per checkpoint. The checkpoint total is the sum of the item max marks.
- Instructor can create new checkpoints, since the checkpoint list changes between semesters.
- Marks entry is a grid: students as rows, rubric items as columns, with a computed total column.
- Optional comment per student per checkpoint for constructive feedback.
- Editing a rubric after marks are entered should not silently drop existing marks. Removing an item with marks should warn first.

### Assignments

- Assignment creation with due dates, late policy, and submission by link (GitHub repo, PR URL, deployed URL) or file.
- Team formation  and team-level grading with optional individual adjustment.


### Course content

- Lab material per week: slides, links, curriculum view by phase and lab.
- Resource library (setup guides for Laravel, Docker, Nginx, CI/CD).
- Class calendar with lab schedule, deadlines, and exam dates.

### Reporting

- Section-level analytics: average scores, attendance trends over the semester, at-risk students.
- Export of the full gradebook in a format the university result system accepts (CSV or Excel).


### Nice to have

- Integration with GitHub API to pull PR and commit activity per team.

## Additional issue categories

Suggested to bring the issue count close to the number of contributors (around 140). Most items below are independent of each other and repeat per route group or per page, so they split cleanly into one issue each. Mapping to the curriculum is noted where it applies.

### Tests

- Missing test cases per route group: auth, students, sessions, attendance, exams, dashboard (one issue each).
- Frontend component tests for each page.

### Security (Lab 7)

- XSS, CSRF, and SQL injection review per route group, with a short findings note and fixes.
- Input validation gaps per route group.
- Audit log of grade and attendance edits (who changed what, when).

### Caching and performance (Lab 6)

- HTTP cache headers for static frontend assets.
- Server-side caching of dashboard queries.
- Apache Bench report before and after a caching change.

### DevOps (Lab 4, Lab 5)

- Dockerfile and docker-compose for local development.
- GitHub Actions workflow for lint and tests on pull requests.
- Sample Nginx reverse proxy config.
- Structured request logging.

### Message queues (Lab 7)

- Email notifications sent through a job queue: exam published, deadline reminder, low-attendance warning (one issue each).

### Scale for 140+ students

- Pagination, search, and filters on student, session, and submission lists (one issue each).
- Bulk CSV import validation with a per-row error report.

### UX and accessibility

- Mobile layout for attendance marking.
- Empty and loading states per page.
- Accessibility fixes per page: form labels, keyboard navigation, color contrast.

### Documentation

- OpenAPI spec per route group.
- Local setup guide.
- Contributor guide: branch naming, PR template, definition of done.

### Seed data

- Realistic fake data generator for 140 students across multiple semesters. No real student data in seeds or fixtures.
