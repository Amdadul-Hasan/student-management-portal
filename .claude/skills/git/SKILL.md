---
name: git
description: Git conventions for this repo. Use whenever committing, writing a commit message, or creating a pull request.
---

# Git

## Commits

- The message is one line. No body.
- Format: `DEV-<issue>: short summary`, where `<issue>` is the GitHub issue number from the branch name (`<type>/DEV-<issue>`), for example `DEV-42: add rate limiter on exam submission`. Enforced by `.githooks/commit-msg`.
- PR titles: `<roll number>: <description>`. Enforced by `.github/workflows/conventions.yml`.
- Do not add a `Co-Authored-By` line or any other trailer.
- Do not add a "Generated with Claude Code" line.
- Commit only when asked.
