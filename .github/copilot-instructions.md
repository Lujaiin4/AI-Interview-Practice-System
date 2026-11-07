# Project instructions

## Approval before implementation

- Inspect the relevant code and explain the problem first.
- Present a proposed solution, the files that need changes, and exactly what will change. Wait for explicit user approval before modifying, creating, or deleting project code files.
- Do not change API endpoints, database structure, authentication, unrelated frontend components, or existing application behavior without explicit approval. Do not modify backend files unless explicitly requested.

## Simple and readable code

- Prefer the simplest correct solution. Reuse existing project structure and patterns; avoid unnecessary abstractions, components, dependencies, and unrelated refactoring.
- Use clear, descriptive names and focused functions. Explain important or non-obvious logic with concise comments; avoid unnecessary comments and complicated one-line expressions.
- Make changes understandable for a graduation project presentation. Explain what the code does and why it is needed in simple language.
- Never modify environment files or expose secrets, API keys, or database credentials.

## Validation and delivery

- After implementation, run relevant tests and the production build. For frontend and design changes, run `npm run build` in `frontend` and fix errors caused by the task.
- Review `git status` and `git diff`. Explain every modified file, summarize the changes and important decisions, and report test results.
- Treat implementation, committing, pushing, and deployment as separate stages. Ask for explicit approval before moving to each next stage; do not commit, push, or deploy without it.
- If approved to commit, stage only files related to the completed task and use a clear, descriptive commit message. Never include environment files, secrets, credentials, or unrelated changes.
- If approved to push, push to GitHub `main` without force-pushing, overwriting remote history, or deleting existing files. If a safe push is not possible, stop and explain the blocker.
- GitHub is connected to Vercel, so a push can trigger an automatic production deployment. Explain this before pushing, confirm whether the push succeeded, and after success tell the user Vercel should automatically start a new production deployment.
