# job-pilot

Personal job-search assistant with two equal goals: automate my job applications, and learn backend, LLM integration, and AWS deployment as a frontend-focused engineer. When there's a choice, prefer explaining the "why" so I learn, not just doing it for me.

## Agent skills

### Issue tracker

Issues, including the Wayfinder map and its tickets, live in this repo's GitHub Issues (`baharArabzade/job-pilot`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Design system (`apps/web/src/shared`)

Screens are built from `shared/components`, one folder per component (tsx, css, test together). Rules, two of them enforced by `shared/design-system.test.ts`:

- No raw `<button>` outside `shared/components`; use `Button`, `IconButton`, `Chip`, `MenuItem`, `ListRow`.
- Colours, radii, fonts and spacing come from `shared/styles/tokens.css`. Spacing is always a `--space-*` step (`xs` 4px, `sm` 8, `md` 12, `lg` 16, `xl` 24, `2xl` 32); no loose rem/px in a component's CSS.
- Type comes from `--text-*` and `--weight-*` tokens and the `Text` component (variants `display`, `title`, `heading`, `item`, `body`, `label`, `caption`). Pick the variant by the text's role. Names are medium, titles semibold, nothing is bold.
- A component has no outer margin. The parent sets the space between children with `Stack` (vertical) or `Inline` (horizontal). Form fields are `TextField`, `TextAreaField`, `Checkbox`, `FieldGroup` and `FileUpload` (choosing a file, with type and size checks); help and errors are `Hint` and `InlineError`.
- Overlays use `Modal` (`size` sm, md or lg; `bare` for a PDF). `className` on a component is for layout only.

### Prototypes

Prototype inside the real React app (`apps/web`), on its own throwaway branch (`prototype/<name>`), never as a separate HTML file. Reuse the real shared components, design tokens and API so the prototype looks and behaves like what exists today. Put the prototype code in its own clearly named folder or route (for example `features/<area>/prototype-*`), use in-memory state unless the question is about the database, and never merge it to `main`. When the question is settled, build the validated decision for real, and leave a pointer to the prototype branch on the issue.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.
