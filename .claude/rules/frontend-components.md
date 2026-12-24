---
paths:
  - "frontend/**/*.jsx"
  - "frontend/**/*.tsx"
---

# Reusable frontend components

When editing or adding .jsx or .tsx files in the frontend:

- Before creating a new component, check the list below and `frontend/src/components/`. Reuse an existing component if it covers the need. Extend it with a prop if it almost does.
- Create a new component only when nothing existing fits and the UI will be used in more than one place, or is clearly meant to be shared.
- When you add, rename, or remove a component in `frontend/src/components/`, update the list below in the same change.

## Component list

| Component | File | Purpose |
| --- | --- | --- |
| Nav | `frontend/src/components/Nav.tsx` | Top navigation bar with theme toggle and logout |
| SessionStats | `frontend/src/components/SessionStats.tsx` | Live timer plus present/absent counts for an active session. Props: `startedAt`, `expiresAt`, `present`, `total`. Also exports `parseUtc` and `fmtDuration` |
| Select | `frontend/src/components/Select.tsx` | Custom dropdown replacing native `<select>`. Props: `value`, `onChange`, `options` (`[{ value, label }]`), `label` (accessible name of the trigger button), optional `disabled` |
| ExamQuestionEditor | `frontend/src/components/ExamQuestionEditor.tsx` | Shared create/edit question fields with structure locking after an exam opens |
