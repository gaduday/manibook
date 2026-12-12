# Manibook

Project wiki: wiki/README.md — read it first.

- Run `npm test` and `npm run check` before every commit.
- Easy one-hand use on an iPhone is the top priority. Follow the Phone UI rules in `wiki/conventions.md`.
- The DeepSeek API key must never enter backups, logs, fixtures or commits.
- The model is `deepseek-flash` (the only DeepSeek model that reads images). Keep `thinking: { type: 'disabled' }` in the request.
- Every UI text goes through `src/i18n/strings.ts` in both English and Vietnamese.
- Repo `gaduday/manibook`, commits authored by gaduday. Never use the `doaptech` account for this project.
- Pushing to `main` deploys to GitHub Pages at `https://gaduday.github.io/manibook/`.
