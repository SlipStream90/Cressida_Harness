# Phase log

One line per completed slice and per met exit criterion, with the date. Required by `PLAN.md` §7.

| Date | Phase | Item | Note |
|---|---|---|---|
| 2026-11-29 | — | Harness docs | `CLAUDE.md`, `PLAN.md` checklists, `docs/WORKFLOW.md`, Stop hook in place. Repo initialised on `main`. |
| 2026-11-29 | v0.1 | Week 1 item 1 — monorepo | pnpm workspace (`contracts`, `server`, `web`) with TS project references + uv workspace (`harness_py`, `voiced`, `routerd`, `hwreport`); specs moved into `docs/`. `verify.ps1` green: typecheck, vitest, ruff, mypy --strict, pytest. Lint/contracts/quality scripts still to come (item 2). Toolchain: Node 24.22.1, pnpm 12.3.4, TypeScript 7.0.2, vitest 5.1.2, uv 0.7.19, Python 3.15.1, mypy 2.4.1, ruff 0.17.6, pytest 9.2.0. |
