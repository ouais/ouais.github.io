# Personal Website

A minimalist static site for `ouais.github.io` with tabs for **About**, **Thoughts**, and **Etc.**

## Adding a new thought

1. Create a Markdown file in `thoughts/`, e.g. `thoughts/my-new-note.md`.
2. Add an entry at the top of `thoughts/index.json`:

```json
{
  "slug": "my-new-note",
  "title": "My new note",
  "date": "2026-12-07",
  "summary": "One-line description shown in the list."
}
```

## Local preview

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
