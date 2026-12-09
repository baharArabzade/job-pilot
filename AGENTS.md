# job-pilot

Personal job-search assistant with two equal goals: automate my job applications, and learn backend, LLM integration, and AWS deployment as a frontend-focused engineer. When there's a choice, prefer explaining the "why" so I learn, not just doing it for me.

## Agent skills

### Issue tracker

Issues, including the Wayfinder map and its tickets, live in this repo's GitHub Issues (`baharArabzade/job-pilot`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Prototypes

Prototype inside the real React app (`apps/web`), on its own throwaway branch (`prototype/<name>`), never as a separate HTML file. Reuse the real shared components, design tokens and API so the prototype looks and behaves like what exists today. Put the prototype code in its own clearly named folder or route (for example `features/<area>/prototype-*`), use in-memory state unless the question is about the database, and never merge it to `main`. When the question is settled, build the validated decision for real, and leave a pointer to the prototype branch on the issue.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.
