# CLAUDE.md — Cressida Harness

Local-first control plane for supervising parallel AI coding agents on Windows.
Specs: `docs/PRD.md` (what), `docs/ARCHITECTURE.md` (how), `docs/PLAN.md` (order of work).

**Read `docs/PLAN.md` before writing code. Build only the current phase.**

## Stack — exact, no substitutions

| Layer | Locked choice |
|---|---|
| Core runtime | Node 22+ (24.22.1 installed), TypeScript 7.x native compiler as `@typescript/native`, `tsc --strict` via `tsc -b`. The `typescript` entry is deliberately an alias for classic TS 6 — it exists only so `typescript-eslint` can load a compiler API (ADR-001c). Do not "fix" it. |
| Monorepo | pnpm 12 workspaces (`packages/*`), uv workspace (`python/*`) |
| Server | Fastify + `ws` |
| Validation | zod (TS) / Pydantic v2 (Python) — generated from JSON Schema only |
| DB | `better-sqlite3`, WAL mode, raw SQL + hand-written forward-only migrations |
| UI | React + Vite + TypeScript, PWA (versions pinned when the web lane lands) |
| Python sidecars | Python 3.11+ (3.15.1 installed), `mypy --strict`, JSON-RPC over stdio |
| Tests | vitest (TS), pytest (Python) |
| Lint | ESLint (TS, untyped rules — see ADR-001c), ruff (Python) |

**Forbidden without an ADR in `docs/ARCHITECTURE.md` §3:** any ORM (Prisma, Drizzle, TypeORM, SQLAlchemy), Postgres or any networked DB, Next.js, Electron/Tauri in the core, Redis or an external queue, Docker for the dev loop, Zustand/Redux/MobX, a CSS-in-JS runtime, LangChain or any agent framework, axios (use `fetch`), moment/dayjs, lodash, Express/Nest, Alembic, FastAPI in sidecars, hand-written cross-language types.

## Directory rules

```
packages/contracts/   JSON Schemas (source of truth) + GENERATED zod/TS + GENERATED Pydantic
packages/server/      harnessd: api/ domain/ orchestrator/ effects/ supervisor/ providers/
                      pybridge/ workspace/ gate/ hardware/ policy/ budget/ notify/ store/ rl-log/
packages/web/         React PWA
python/harness_py/    shared sidecar runtime + generated Pydantic contracts
python/{voiced,routerd,hwreport}/   sidecars
docs/                 phase-log.md, WORKFLOW.md
```

- Cross-language types are **defined once as JSON Schema** in `packages/contracts/` and generated. Never hand-write a type that crosses the TS/Python boundary; never edit a generated file.
- `domain/` is **pure**: types and state machines, no I/O, no imports from `api/`, `store/` or `effects/`.
- `orchestrator/` is a **pure decider**: `(command, state) -> events + outbox rows`. It never spawns a process, touches git or writes to disk.
- All side effects live in `effects/` and run from outbox rows. Nothing else performs a side effect.
- Process spawning only in `supervisor/`. Git only in `workspace/`. SQL only in `store/` and `rl-log/`.
- API routes in `api/` contain no business logic — parse, call a module, return.
- React components contain no business logic and no `fetch` calls; data access goes through hooks in `packages/web/src/api/`.
- `rl.db` is append-only: never `UPDATE`, never `DELETE`, never a destructive migration. Every row carries `schema_version`.
- Credentials are never read, stored or logged. Agent CLIs use the user's own login.

## Working rules (anti-vibecoding)

- **Use the simplest approach that passes the tests.** Direct, boring, explicit code.
- **No premature abstractions.** No interface, factory, generic, base class, plugin system or dependency-injection container until there are **three** real call sites. `ProviderAdapter` (ARCHITECTURE §7) is the one pre-approved interface.
- **No unsolicited files.** Do not create helper, util, barrel (`index.ts` re-exports), config, README, example, demo or script files that were not asked for. `shared/`, `common/`, `utils/`, `helpers/` and `misc/` directories are banned — put code in the module that owns it.
- **No scope creep.** Implement exactly the requested item from `docs/PLAN.md`. Found something else broken or missing? Say so in one line; do not fix it in the same change.
- **No speculative features.** No config flag, option or parameter without a current caller. No "future-proofing".
- **Delete, don't deprecate.** This is pre-1.0 with one user; remove dead code instead of keeping a compatibility path.
- **No new dependency** without asking first, with the reason and what it replaces.
- **No silent failures.** Never swallow an exception. Log with context; anything that loses data emits a `HarnessEvent`.
- **Do not weaken checks to get green.** Never add `any`, `as unknown as`, `@ts-ignore`, `# type: ignore`, `eslint-disable`, `.skip`, `.only`, or loosen a threshold. If a check is genuinely wrong, stop and say so.
- Files stay under ~300 lines; functions under ~50. Quality targets (ARCHITECTURE §17): cyclomatic complexity < 3.5, duplication < 4.0, coupling < 3.5, no import cycles.
- Windows is the primary target: handle paths with spaces, long paths, file locks and process trees. No bash-only assumptions in scripts.

## Testing rules

- **Every `docs/PLAN.md` item ships with tests, and no item is ticked without them.** Write or extend the suite as part of the slice, not afterwards. If an item genuinely has no behaviour to assert, say so in one line in `docs/phase-log.md` and name what the static checks cover instead — do not leave the box ticked on a silent gap. A green `pnpm test` that collected nothing is not a pass.
- **Tests first for the pure core** (`domain/`, `orchestrator/`, gate logic, reward functions): write the tests from the PRD acceptance criteria, run them, confirm they fail, then implement.
- **Assert against behaviour, not against the implementation.** A test that only restates what the code does catches nothing. Prove the check fails on bad input, not just that it passes on good input.
- **Do not modify a test file while making it pass.** If a test looks wrong, stop and ask.
- Adapters are tested against recorded replay fixtures, never a live CLI.
- Crash-recovery tests kill `harnessd` mid-turn.
- `packages/web` is covered by the gate's typecheck and lint, not by unit tests.

## Verification commands — run these before saying work is done

```powershell
pnpm typecheck        # tsc --strict across the workspace
pnpm lint             # ESLint
pnpm test             # vitest
pnpm contracts:check   # regenerate contracts and fail if generated code is stale
pnpm quality          # complexity, duplication and import-cycle gates
uv run mypy python/    # Python strict typing
uv run ruff check python/
uv run pytest          # Python tests
```

`pnpm verify` runs the TS set; `scripts\verify.ps1` runs everything (and is what the Stop hook runs).
It skips checks that do not exist yet and names them in its output — `lint`, `contracts:check` and
`quality` arrive with the v0.1 CI and contracts items. A change is done when the relevant commands
above pass. Do not report completion on "looks right".

## Git

- Commit only when asked. One phase item per commit. Never `--no-verify`.
- Never push, open a PR, merge or force-push without being asked.
- Branch off `main`; never commit directly to `main` once branches exist.

## Workflow

One `docs/PLAN.md` item at a time: scaffold and types first, implement, run the verification commands, tick the box in `docs/PLAN.md`, commit, then `/clear`. Full loop in `docs/WORKFLOW.md`.
