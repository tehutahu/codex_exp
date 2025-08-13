# Repository Guidelines

## Project Structure & Module Organization
- Root is intentionally minimal. Use this layout when adding code:
  - `src/` production code by domain (`src/<module>/`)
  - `tests/` mirrors `src/` (`tests/<module>/test_*.ext`)
  - `scripts/` repeatable CLI tasks (setup, data, maintenance)
  - `docs/` user and architecture notes
  - `.github/` workflows, issue/PR templates
  - `assets/` static files (images, samples)

## Build, Test, and Development Commands
- Prefer Make as a thin wrapper; add a `Makefile` with:
  - `make setup`: install toolchains and dependencies
  - `make test`: run unit tests with coverage
  - `make lint`: run linters/formatters
  - `make run`: start the app locally (if applicable)
- If using language-native tools, mirror targets:
  - Node: `npm ci`, `npm test`, `npm run lint`, `npm start`
  - Python: `pip install -r requirements.txt`, `pytest -q`, `ruff check`, `python -m <entry>`

## Coding Style & Naming Conventions
- Indentation: 2 spaces (JS/TS), 4 spaces (Python). No tabs.
- Files: `snake_case.ext` for libraries, `kebab-case` for scripts/CLI; Classes `PascalCase`, functions/vars `snake_case` or `camelCase` per language norms.
- Formatting/Linting (add configs at repo root):
  - JS/TS: Prettier + ESLint (`.prettierrc`, `.eslintrc`)
  - Python: Ruff + Black (`ruff.toml`, `pyproject.toml`)

## Testing Guidelines
- Place tests in `tests/` mirroring module paths.
- Name tests `test_<unit>.ext`; one behavior per test, arrange/act/assert.
- Aim for ≥80% line coverage; measure via `make test` (configure `coverage.py` or Jest).

## Commit & Pull Request Guidelines
- Commits: use Conventional Commits (e.g., `feat(ui): add theme toggle`).
- Keep commits small, scoped, and descriptive; reference issues `#123`.
- PRs: include purpose, approach, screenshots/logs for UX or CLI changes, and checklist of risks/rollbacks. Link issues and request reviewers.

## Security & Configuration Tips
- Do not commit secrets. Use `.env` with `.gitignore`; provide `.env.example`.
- Pin dependencies and run `make audit` if added (e.g., `npm audit` or `pip-audit`).
- Review CI results in `.github/workflows/*` once added; PRs must pass lint, test, and audit.
