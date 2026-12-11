# Manibook

Project wiki: wiki/README.md — read it first.

- Run `npm test` and `npm run check` before every commit.
- The Claude API key must never enter backups, logs, fixtures or commits.
- Model ids are exactly `claude-opus-5-5` and `claude-haiku-5-5`. Never add `thinking`, `temperature`, `top_p` or `top_k` to the request.
- Pushing to `main` deploys to GitHub Pages.
