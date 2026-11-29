# Cressida Harness: Architecture

| | |
|---|---|
| **Status** | Draft v0.1 |
| **Date** | 2026-11-28 |
| **Related** | `PRD.md`, `PLAN.md` |

---

## 1. Principles

1. **Durability before breadth.** Every side effect is recorded before it happens, and recovery is designed in from day one.
2. **Logging before learning.** The RL episode log starts at v0.1. The learned policy runs only when evidence supports it.
3. **Review before autonomy.** Autonomy is promoted slowly with evidence and demoted instantly.
4. **The harness owns the boundaries.** The harness controls worktrees, processes, permissions, budgets and checks. Agents never decide those.
5. **Never touch credentials.** The harness spawns the user's own logged-in CLIs. It never reads, stores or proxies their tokens.
6. **Honest capabilities.** An adapter declares only what its provider truly supports. It never auto-answers approvals to fake a mode.
7. **One event language.** Every provider's output is normalised into one canonical event type. The UI, voice, router and audit log all consume the same events.
8. **Windows is the primary platform,** not a port.

## 2. System context

```
                 ┌──────────────────────── Your Windows PC ────────────────────────┐
  Phone (PWA) ──►│ Tailscale Serve (HTTPS) ──► harnessd (localhost:7700)           │
   ntfy push ◄───│                              │                                   │
                 │  Browser/PWA UI ◄──WS──────► ├─ Orchestrator / Supervisor        │
  Headset/pedal ►│  Voice worker   ◄──WS──────► ├─ Provider adapters ──► claude CLI │
                 │                              │                      ──► codex    │
                 │                              │                      ──► opencode │
                 │                              │                      ──► ACP agent│
                 │                              │                      ──► cressida │
                 │                              ├─ Worktrees / git checkpoints      │
                 │                              ├─ Gate (build/test/lint/hw)        │
                 │                              ├─ Router worker (rl.db)            │
                 │                              └─ app.db / rl.db / audit.log       │
                 │  Boards via USB/serial ◄──── Hardware lane                       │
                 └─────────────────────────────────────────────────────────────────┘
   Cloud: model APIs (via CLIs only) · optional cloud STT/TTS · ntfy server
```

## 3. Stack decisions (ADRs)

| ADR | Decision | Alternatives | Why |
|---|---|---|---|
| ADR-001 | **TypeScript core on Node 22+** (Fastify + `ws`, `zod`, `better-sqlite3`), pnpm monorepo | Python core (Cressida's language) | The TS Agent SDK is the most complete control surface: about 20 hook events Python lacks (SessionStart/End, StopFailure, PermissionDenied, PostModelSwitch, WorktreeCreate/Remove…), AbortSignal on hooks, and a sandbox that fails closed. T3 Code proves this stack for the same product shape. **The cost is a language boundary with Cressida (Python).** It is handled by the Python compatibility layer in §8A: language-neutral contracts and Python sidecars as first-class citizens. |
| ADR-001b | **Python is a first-class sidecar language** | TS-only | Cressida, the router's ML stack, local STT models and the existing openpyxl/UART report tools are Python. The harness must run and talk to Python components natively, not through rewrites (§8A). |
| ADR-001c | **TypeScript 7.x (native compiler) is the pinned major**, `tsc -b` over project references | TypeScript 5.x/6.x classic | 7.0.2 is what the toolchain installs, and the whole strict flag set (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`) builds clean on it. **Consequence:** `typescript-eslint` declares support for `>=4.8.4 <6.1.0`, and its native backend is experimental and wants a 7.1 nightly aliased as `@typescript/native` beside a classic TS 6. So typed linting is not available on 7.0.2 as-is. Decided 2026-11-29: keep TS 7 and settle the lint route in the v0.1 CI item — untyped ESLint rules first, typed rules when the parser supports stable TS 7. Type safety does not depend on ESLint here: `tsc --strict` plus zod at every boundary already covers it. **Measured 2026-11-29:** `typescript-eslint` 8.74 throws at load on TS 7.0 (not a warning), and `dependency-cruiser` 18.9 supports `<7.0.0 || >=7.1.0` — so 7.0 is a transition gap that TS 7.1 closes. dependency-cruiser is fixed by parsing with swc instead of the TS API. **Third finding, 2026-11-29:** TypeScript 7.0 does not auto-discover `@types/node` from a package's own `node_modules/@types` under pnpm's isolated layout, so any package using Node builtins needs an explicit `"types": ["node"]` in its tsconfig; bare package imports resolve normally, so this affects global type packages only. **Resolved 2026-11-29** using the side-by-side route from the TypeScript 7.0 announcement: the compiler is installed as `@typescript/native: npm:typescript@^7.0.2` (which provides `tsc`) and the classic API as `typescript: npm:@typescript/typescript6@^6.0.2` (which provides `tsc6`, never run here). `typescript-eslint` imports `typescript` through its peer dependency and so loads the 6.0 API, while `tsc -b` stays native 7.0.2. Linting stays untyped; typed rules wait for TS 7.1, which `@typescript-eslint/typescript-estree` already declares an optional `@typescript/native` peer on. A pnpm `overrides` entry using the `:peer` selector was tried first and does not work: it rewrites the declared peer range but not which package is resolved, so the override stays permanently unmet. |
| ADR-002 | **Web UI** (React + Vite + TypeScript) served by harnessd; installable PWA | Electron, Tauri | One codebase for desktop and phone. Electron/Tauri can wrap it later without rewriting. A small tray process (e.g. `systray2` or a minimal Electron tray) handles start/stop and status. |
| ADR-003 | **SQLite (WAL)**: `app.db` operational + `rl.db` append-only + `audit.log` JSONL | Postgres, single DB | Local-first and zero-ops. A separate `rl.db` is never truncated or migrated destructively, which protects months of learning data. |
| ADR-004 | **Transactional outbox**: decide → commit (state + outbox row) → effect worker executes | Direct side effects | Crash-safe. On restart, outbox rows are retried or retired. Pattern taken from T3 Code (MIT). |
| ADR-005 | **Harness-owned worktrees** (`git worktree add/remove`) | `claude -w` | `-p` runs do not clean up their worktrees. One lifecycle manager is needed across all providers. |
| ADR-006 | **Hidden-ref checkpoints** (`refs/harness/checkpoints/<task>/<turn>`) via temporary `GIT_INDEX_FILE` + `write-tree` + `commit-tree` | Stash, real commits | Does not pollute branches or the index. Rewind is cheap. |
| ADR-007 | **Native adapters for Claude, Codex, Cressida; ACP for the long tail** | ACP for everything | Native protocols expose cost, quota and usage fields the router needs. ACP covers other agents with one adapter. |
| ADR-008 | **Remote access = Tailscale Serve as the route; auth stays in the app** | Cloudflare Tunnel, port forwarding | HTTPS with tailnet certificates and no public exposure. App-level pairing tokens still required. |
| ADR-009 | **Push = self-hosted or ntfy.sh** with `deny-all` ACL and `upstream-base-url` for iOS | Hosted relay, FCM/APNs direct | No vendor relay. Works with the PWA. |
| ADR-010 | **Voice runs as a separate Python sidecar** (`voiced`), cascaded STT → intent → TTS | Node + onnxruntime-node; speech-to-speech realtime API | Local STT models (Parakeet, Moonshine) and VAD are Python/ONNX-native. Cascade is deterministic, logged and cheaper, with regex fast paths and swappable vendors. |
| ADR-011 | **Router runs as a separate Python sidecar** (`routerd`) reading/writing `rl.db` | In-process TS | numpy/scikit/Open Bandit Pipeline live in Python. Isolates CPU spikes. Can be restarted independently. |
| ADR-012 | **JSON Schema is the single source of truth for every cross-language type** | Hand-written TS and Python types | Generates zod/TS types for the harness and Pydantic models for Python sidecars and Cressida, so the two languages can never drift (§8A). |

## 4. Process model

| Process | Role | Started by |
|---|---|---|
| `harnessd` (Node/TS) | API + WebSocket server, orchestrator, supervisor, adapters, gate, effect worker | Windows Task Scheduler at logon (service mode), or tray |
| `voiced` (Python sidecar) | PTT capture, STT, intent parsing, TTS queue, earcons, breakpoint detection | harnessd (child, supervised) |
| `routerd` (Python sidecar) | Featurise, choose arm, update posteriors, offline evaluation | harnessd (child, supervised) |
| Other Python sidecars | Hardware report export (openpyxl), custom gate checks, user plugins | harnessd, on demand |
| Agent processes | `claude` (via TS SDK), `codex app-server`, `opencode serve`, ACP agents, `cressida` (Python) | Supervisor, one per active task |
| Tray | Status icon, open UI, pause all, quit | Logon |

**Windows process rules:**
- Spawn from a worker thread (`worker_threads`); antivirus can block `CreateProcess` for seconds.
- Put every agent in a **Job Object** so killing the job kills the whole tree; use a small native helper (or a prebuilt module) to assign the job. Fall back to `taskkill /T /F /PID`.
- Graceful stop order: interrupt (SDK) or SIGINT/CTRL_BREAK → drain output → close stdin → grace period → kill tree. Never SIGTERM first: it loses the turn's result.
- Retry file and worktree removal for about 10 s, because handles stay held after a kill or an AV scan.
- Rebuild PATH for processes launched from the GUI. Force `core.longpaths=true` for harness git calls.

## 5. Module breakdown (harnessd)

Each module has one job and talks to others through interfaces and events, to keep CBO and God-Module scores low.

```
packages/                    (pnpm workspace, TypeScript)
  contracts/      JSON Schemas (source of truth) + generated zod/TS types + generated Pydantic (§8A)
  server/         harnessd
    api/          Fastify routes, WS hub, auth (pairing tokens, WS tickets)
    domain/       Pure types: Task, Turn, Episode, Arm, Approval, Event; state machines
    orchestrator/ Decider (pure): command + state → events + outbox rows
    effects/      Effect worker: executes outbox rows (spawn, git, gate, notify)
    supervisor/   Process lifecycle, Job Objects, health, restart caps
    providers/
      base.ts     ProviderAdapter interface + Capabilities
      claude/     TS Agent SDK client + `claude -p` stream-json fallback
      codex/      app-server JSON-RPC over stdio
      opencode/   HTTP client
      acp/        Generic ACP client
      cressida/   Goal API + events.jsonl tailer (Python process)
    pybridge/     Python sidecar host: venv discovery, JSON-RPC over stdio, health (§8A)
    workspace/    Worktree manager, per-repo config, ports, files-to-copy, checkpoints
    gate/         Build/test/lint runners, protected-path diff check, size hook
    hardware/     hardware.yaml, board locks, flash, serial capture, verdicts
    policy/       Permission tiers, hook handlers, egress allowlist, audit writer
    budget/       Per-task budgets, quota meter, retry-storm breaker, loop detector
    notify/       Notification router (priority, breakpoints), ntfy client
    store/        app.db access, migrations, snapshots, backups
    rl-log/       rl.db episode writer (append-only), schema versions
  web/            React + Vite PWA
python/                      (uv workspace, Python 3.11+)
  harness_py/     Shared sidecar runtime: JSON-RPC stdio server, generated Pydantic contracts, logging
  voiced/         capture, stt/, intent/, tts/, queue, vocab, breakpoints
  routerd/        features, policies (apprentice, LinTS, CLUCB), pacer, OPE
  hwreport/       openpyxl report export (reuses existing UART report code)
```

## 6. Canonical event model

Every adapter emits `HarnessEvent`. All consumers read only this type.

```ts
// packages/contracts/src/generated/harness-event.ts — GENERATED from
// harness-event.schema.json, and generated as Pydantic for Python from the same
// file. Shown here abridged: the real output carries every description as
// .describe() and is never edited by hand.
export const HarnessEvent = z.object({
  schema_version: z.literal(1),
  id: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/),   // ULID
  ts: z.string().datetime({ offset: true }),
  task_id: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/),
  turn_id: z.union([z.string(), z.null()]),
  source: z.enum(["claude","codex","opencode","acp","cressida","harness","voice","router","hardware"]),
  type: z.enum([/* the EventType table below */]),
  payload: z.record(z.string(), z.unknown()), // type-specific, validated per type
}).strict();
```

On the wire (JSONL, WebSocket, sidecar RPC) field names are **snake_case** so Python consumers read them natively. The generated zod type above is therefore snake_case too, since generation is mechanical: camelCase is a `domain/` concern and the mapping happens at that boundary, not in `contracts/`.

| `EventType` | Payload highlights | Consumers |
|---|---|---|
| `task.created / routed` | arm, propensity, explanation | UI, router, voice |
| `turn.started / completed` | session_id, cli_version, model | UI, audit |
| `message.delta / message` | text (redacted) | UI |
| `tool.requested` | tool, args, tier | policy, UI, voice |
| `approval.requested / resolved` | request_id, expires_at, tier, challenge | UI, phone, voice |
| `tool.result` | ok, summary | UI |
| `diff.updated` | files, +/- lines, checkpoint_ref | UI, review |
| `gate.result` | build/test/lint/size/tamper per check | UI, router |
| `usage` | tokens, cost_usd, model_usage | budget, router |
| `quota` | provider, window, used_pct, resets_at | budget, pacer, UI |
| `rate_limited / retry` | category, retry_after | budget, notify |
| `goal.iteration / goal.state` | Cressida iteration summary, criteria status | UI, voice, router |
| `hardware.*` | board, flash, serial verdict | UI, voice, router |
| `task.settled` | outcome, discard_reason | router, notify |

## 7. Provider adapter interface

```ts
interface Capabilities {
  resume: boolean; interrupt: boolean; steerMidTurn: boolean;
  permissionCallback: boolean; structuredOutput: boolean;
  reportsCost: boolean; reportsQuota: boolean; planMode: boolean;
  models: string[];
}

interface ProviderAdapter {
  readonly name: string;
  capabilities(): Promise<Capabilities>;
  startTurn(task: Task, prompt: string, opts: TurnOptions): AsyncIterable<HarnessEvent>;
  steer(taskId: string, text: string): Promise<void>;          // priority "now" where supported
  interrupt(taskId: string): Promise<void>;
  resume(taskId: string, sessionId: string): AsyncIterable<HarnessEvent>;
  answerApproval(requestId: string, decision: Decision): Promise<void>;
  shutdown(taskId: string): Promise<void>;
}
```

An adapter may be implemented **in TS or as a Python sidecar** behind the same interface: `pybridge` exposes a Python adapter as a `ProviderAdapter` (§8A). That is how Python providers (Cressida, or a future Python agent) plug in without a rewrite.

### Claude Code adapter specifics
- **Primary:** TS `@anthropic-ai/claude-agent-sdk` `query()` in streaming-input mode (`interrupt()`, `setModel()`, `setPermissionMode()`, `rewindFiles()`, `canUseTool`, full hook set including SessionStart/End, PermissionDenied, WorktreeCreate/Remove).
- **Fallback:** `claude -p --input-format stream-json --output-format stream-json --verbose --include-partial-messages --session-id <uuid>`.
- **Gate every tool call with a PreToolUse hook** (in-process SDK hook), not `canUseTool` alone, because that callback fires only when a call would otherwise prompt. Block on hook timeout.
- **Sessions:** persist `session_id` per task in `app.db`. On restart, call `resume()`.
- **Billing-lane check:** at `system/init`, verify the auth mode matches the task's expected lane (plan vs key). On mismatch, abort and alert (F-BQ-3).
- **Version:** record `claude --version` and the init `capabilities`. Pin full model IDs (for example `claude-sonnet-5-5`), not aliases.

### Codex adapter
- `codex app-server` over **stdio only**; its WebSocket mode is unauthenticated by default. `thread/start`, `turn/start`, `thread/resume`. Sandbox `workspace-write`.

### Cressida adapter (see §8)
- Treats a Cressida goal as one long task with many turns (iterations).

## 8. Cressida integration contract

This is the boundary between the parallel Cressida refactor and the harness. Both sides build against it.

### 8.1 Commands (harness → Cressida)
| Action | Interface |
|---|---|
| Start goal | `cressida goal start --json <contract.json> --project <dir>` → stdout `{"goal_id": "..."}` (or MCP `set_goal`) |
| Status | `cressida goal status <id> --json` (or MCP `goal_status`) |
| Pause / resume / clear | `cressida goal pause|resume|clear <id>` |
| Resolve escalation | `cressida escalation resolve <id> <escalation_id> --decision approve|reject --note "..."` |

### 8.2 Goal contract (JSON)
```json
{
  "objective": "Migrate dashboard to API v2",
  "criteria": [
    {"id": "c1", "kind": "must", "check": {"type": "command", "run": "pytest -q tests/integration", "expect_exit": 0}},
    {"id": "c2", "kind": "must", "check": {"type": "judge", "rubric": "No v1 endpoints referenced"}},
    {"id": "c3", "kind": "nice", "check": {"type": "command", "run": "npm run lint", "expect_exit": 0}}
  ],
  "constraints": ["Do not change public URL routes"],
  "protected_paths": ["tests/**", ".github/**"],
  "budget": {"usd": 5.0, "wall_clock_min": 120, "max_iterations": 12, "plan_quota_pct": 30},
  "requires_contract_approval": true
}
```

### 8.3 Event stream (Cressida → harness)
- Cressida writes `missions/<goal_id>/events.jsonl` as an append-only file with one JSON object per line:
  `{"ts", "goal_id", "iteration", "type", "task_id"?, "agent"?, "payload"}`
- Types: `goal_state`, `iteration_started`, `task_started`, `task_finished`, `verdict`, `criteria_status`, `escalation`, `budget`, `usage`.
- The harness tails the file (offset persisted in `app.db`), maps each line to `HarnessEvent(source="cressida")`, and never reads Cressida internals.
- **Goal states:** `DRAFT → AWAITING_APPROVAL → ACTIVE ⇄ PAUSED → COMPLETE | BLOCKED | BUDGET_LIMITED | ABANDONED`.

### 8.4 Later (F-RL-9)
Cressida asks the harness router for a provider/model per role via `POST /v1/route` (role, task features), and reports outcomes. This is optional; Cressida falls back to its own `model_tiers.py`.

## 8A. Python compatibility (hard requirement)

The harness core is TypeScript, but **it must work with Cressida-style Python code as a first-class citizen**: Cressida itself, the Python sidecars (voice, router, reports), and any Python agent, provider, gate check or plugin added later. Nothing Python may need rewriting in TS to integrate.

### 8A.1 Rules
1. **Language-neutral contracts only.** Everything that crosses the TS/Python boundary is defined as JSON Schema in `packages/contracts/schemas/`: goal contract, `HarnessEvent`, Cressida events, sidecar RPC messages, router request/response, hardware report payloads.
2. **Generated types on both sides.** `pnpm contracts:gen` generates zod + TS types (`json-schema-to-zod`) and Pydantic v2 models (`datamodel-code-generator`) from the same schemas; `pnpm contracts:check` regenerates into a scratch directory and compares bytes, so CI fails on stale **or hand-edited** output. Python packages import the models from `harness_py.contracts`, which Cressida can depend on too. **Measured 2026-11-29, and the reason the generator is a script rather than two CLI calls:**
   - Neither generator can express an unconstrained object without `Any`: zod gets `z.any()` and Pydantic gets `dict[str, Any]`, whatever the schema says (`true`, `{}` and `{"not": false}` were all tried). The generator substitutes `z.unknown()` and `dict[str, object]`, which is what §6 specifies and what this project's own rules require. Deterministic, so the byte comparison still holds.
   - `datamodel-code-generator` reads every file in the input directory as a schema, so `schemas/` holds nothing else, and it refuses to merge several schemas into one module, so it writes a package whose `__init__.py` the generator fills with re-exports to make the `harness_py.contracts` import path in this rule true.
   - **`mypy` needs `plugins = ["pydantic.mypy"]`.** Without it, mypy sees pydantic's own `BaseModel.__init__(**data: Any)` and `disallow_any_explicit` rejects every model, generated or hand-written — a five-line model fails. The plugin synthesises a precise `__init__` instead, so the strict flag stays on.
   - Generated code is excluded from **ESLint and `ruff check`** but not from `tsc` or `mypy`: style rules have nothing to act on in files no one edits, and the schema descriptions become docstrings far past any line limit (`--wrap-string-literal` does not touch docstrings). `contracts:check` is what guards those files.
3. **snake_case on the wire,** ISO-8601 UTC timestamps, ULIDs for IDs, UTF-8 JSONL for streams. No pickles, no language-specific serialisation.
4. **Transport options, in order of preference:**
   - **JSON-RPC 2.0 over stdio** for sidecars the harness launches (`voiced`, `routerd`, `hwreport`, Python adapters).
   - **CLI + JSONL file tail** for long-running Python engines with their own lifecycle (Cressida goals, §8).
   - **MCP** where a Python tool already exposes an MCP server (Cressida's `mcp_server.py`).
   - **Local HTTP** (`127.0.0.1` only, harness-issued token) for Python code that calls *into* the harness, e.g. `POST /v1/route`, `POST /v1/events`.
5. **Versioned contracts.** Every schema carries `schema_version`. The harness accepts the current and previous major version, so Cressida and the harness can be upgraded independently.

### 8A.2 Python sidecar host (`pybridge`)
- **Interpreter discovery:** a per-component `python` path in config, else the project's `.venv` / `uv` environment, else `py -3.11` on Windows. Cressida runs from its own venv; the harness never installs packages into it.
- **Lifecycle:** launched under the same supervisor (Job Object, graceful stop, restart caps) as agent CLIs. Health via a `ping` RPC every 15 s.
- **Handshake:** on start, the sidecar sends `hello {name, version, schema_versions, capabilities}`; the host refuses incompatible majors with a clear error.
- **Windows specifics:** set `PYTHONUTF8=1` and `PYTHONIOENCODING=utf-8`; unbuffered stdio (`-u`); log to stderr only so stdout stays a clean RPC channel.
- **Python adapter shim:** `harness_py.adapter.ProviderAdapter` mirrors the TS interface method-for-method (`start_turn`, `steer`, `interrupt`, `resume`, `answer_approval`, `shutdown`), streaming `HarnessEvent`s as JSON-RPC notifications. `pybridge` wraps it as a normal TS `ProviderAdapter`.
- **Plugin hooks in Python:** gate checks and hardware verdict/report steps can be Python callables declared in `.harness/config.yaml` / `hardware.yaml` (`python: module:function`), run through the sidecar host.

### 8A.3 Cressida-specific compatibility
- The harness speaks to Cressida only through §8 (CLI/MCP + `events.jsonl`) and the shared contracts; it never imports or patches Cressida internals.
- Cressida's existing conventions are respected: `missions/<id>/` layout, `escalations/*.json` status semantics, Obsidian bridge env vars, `CRESSIDA_PROJECT_DIR`.
- When Cressida runs Claude Code itself (its `claude_cli` provider), the harness still sees cost and usage through Cressida's `usage` events, and the billing-lane assertion applies to Cressida runs too.
- A contract test suite in `python/harness_py/tests/` runs against a real Cressida checkout in CI (pinned commit), so a Cressida change that breaks the contract fails fast on either repo.

## 9. Data model

### 9.1 `app.db` (operational, migrated forward only, snapshotted before migration)
| Table | Key columns |
|---|---|
| `repos` | id, path, name, config_json, default_branch |
| `tasks` | id, repo_id, title, prompt, state, arm_id, worktree_path, branch, base_sha, created_at, settled_at, outcome, discard_reason |
| `turns` | id, task_id, provider, session_id, model, cli_version, started_at, ended_at, cost_usd, tokens_in, tokens_out, status |
| `events` | id, task_id, turn_id, ts, source, type, payload_json (bounded retention) |
| `outbox` | id, kind, payload_json, status, attempts, last_error, created_at |
| `approvals` | request_id, task_id, tier, tool, args_json, challenge, status, expires_at, resolved_by, resolved_via |
| `checkpoints` | task_id, turn_id, ref, created_at |
| `budgets` | task_id, usd_cap, turn_cap, usd_spent, turns_used |
| `quota_samples` | provider, window, used_pct, resets_at, sampled_at |
| `devices` | id, name, token_hash, scopes, created_at, revoked_at |
| `boards` | id, repo_id, port, lock_task_id, lock_at |
| `goals` | goal_id, task_id, events_offset, state, last_iteration |
| `vocab` | term, kind (personal/repo/learned), source, weight |

### 9.2 `rl.db` (append-only, never truncated, `schema_version` on every row)
| Table | Key columns |
|---|---|
| `episodes` | episode_id, task_id, ts, schema_version, policy_id, context_json, arm_json, propensity, risk_tier, explored |
| `outcomes` | episode_id, signal (gate/review/discard/merge/revert/edit_distance/voice/cost/time/tamper), value, delay_s, ts |
| `rewards` | episode_id, reward_fn_version, reward, computed_at (recomputable from outcomes) |
| `arms` | arm_id, provider, model, strategy, autonomy, effort, features_json, active_from, active_to |
| `policies` | policy_id, kind, params_json, created_at, ope_report_json |

**Rule:** outcomes are facts and never change. Rewards are derived and versioned, so a new reward function is recomputed over history.

### 9.3 `audit.log`
Append-only JSONL with one line per tool call, approval, billing event and policy change. Rotated monthly and never deleted automatically.

## 10. Task lifecycle

```
CREATED → ROUTED → PREPARING(worktree, setup script)
        → RUNNING ⇄ AWAITING_APPROVAL
        → GATING → REVIEW_READY → (MERGED | DISCARDED(reason) | REWORK → RUNNING)
        ↘ FAILED(recoverable → ROUTED with new arm | terminal)
        ↘ PAUSED(quota/user) → RUNNING
```

**Recovery rules (on harnessd start):**
1. Sweep orphaned processes (Job Objects) and stale worktree locks.
2. Mark turns `RUNNING` with no live process as `INTERRUPTED`.
3. Resume turns that were interrupted by the crash only: not user-stopped, not awaiting approval. Cap at 2 auto-recoveries per turn.
4. Retry or retire outbox rows.

## 11. Gate

Runs in the worktree after each settled turn. Results go to `gate.result` and to `rl.db` outcomes.

- **Checks:** build, tests, lint/type-check (configured per repo).
- **Tamper check:** any diff touching `protected_paths` (tests, CI, gate config, hook config) fails the gate and records `tamper=1`.
- **Hidden tests (optional):** kept outside the worktree and copied in only at gate time.
- **Execution-trigger files** are flagged as tier-2: `.claude/settings*.json`, `.vscode/tasks.json`, git hooks, `fsmonitor`, virtualenv interpreter paths, Docker socket use.

## 12. Security model

| Layer | Mechanism |
|---|---|
| Isolation | One worktree per task. Claude Code sandbox on (WSL2 needed on Windows for bubblewrap; otherwise the Windows sandbox options). Containers for untrusted repos (later). |
| Permissions | Tier 0 auto (read, edit in own worktree, run tests); Tier 1 notify (new dependency, new domain); Tier 2 confirm with challenge phrase (push, migrations, mass delete, flash, CI/secrets edits); Tier 3 blocked (force-push to main, `~/.ssh`/`~/.aws` reads, `rm -rf` outside worktree). |
| Credentials | Never passed to agents. Git push through a harness-run step with a scoped token. Denied paths for credential stores. |
| Network | Per-repo egress allowlist; empty by default for autonomous runs. |
| Prompt injection | Repo/web content is data. Execution-trigger files gated. Approvals bound to request IDs. TTS can never confirm. |
| Remote | Bind 127.0.0.1. Tailscale Serve plus `Tailscale-User-Login` check plus app pairing token. Short-lived WS tickets keep tokens out of URLs. Revocation is immediate. |
| Audit | Append-only audit log; nightly backup. |

## 13. Voice pipeline (voiced)

```
PTT down ─► capture (16 kHz) ─► [mic muted during TTS]
PTT up ──► STT: local Parakeet/Moonshine (EN) | cloud (Hinglish, v0.9)
        ─► post-correction map (learned misheard→intended)
        ─► intent: regex fast path → else small LLM → {target, action, args, confidence}
        ─► deictic resolution: pending approval > last speaker > focused lane
        ─► harnessd command API
TTS queue ◄─ notify router: P0 approvals/errors > P1 done/failed > P2 progress
          ─► earcon(agent) + earcon(type) + one-sentence summary
          ─► held while: PTT down, full-screen/presentation/locked (SHQueryUserNotificationState), typing
```

Vocabulary layers: personal (names, part numbers such as UC3843, TL431, SG3525), per-repo (branches, files, symbols from open diffs; ≤100 terms pushed mid-stream to cloud STT), and learned corrections.

## 14. Router (routerd)

- **Arm** = provider × model × strategy (direct / test-first / plan-first / Cressida goal) × autonomy tier × effort.
- **Context:** MiniLM task embedding (PCA about 16–25 dimensions), task type, repo/language, repo stats, kNN success rate per arm, preference vector (quality/cost/speed), quota pressure.
- **Policy ladder:**
  1. Fixed policy (v0.1–v0.5, logging only).
  2. Apprentice (imitates the user's choices).
  3. Hierarchical linear Thompson sampling with geometric forgetting, conservative (CLUCB) guard vs baseline, and no exploration on high-risk tasks.
  4. Neural/LLM router only after offline evaluation shows the linear model has plateaued.
- **Quota pacer:** dual prices per window (5-hour, weekly, API credits) that rise as a window fills and fall near reset. They enter the reward as a cost.
- **Offline evaluation:** doubly robust estimates over `rl.db` gate any policy change.
- **Explainability:** the "why this arm" card shows nearest past tasks, expected reward ± uncertainty, the cost ratio and the quota price.

## 15. Hardware lane

```yaml
# hardware.yaml (per repo)
toolchain: arm-none-eabi
build: "make -j BOARD=charger_v3"
size_limits: {flash_kb: 120, ram_kb: 16}
boards:
  - id: charger-bench-1
    port: COM7
    flash: "STM32_Programmer_CLI -c port=SWD -w build/fw.hex -v -rst"
    serial: {port: COM8, baud: 115200, capture_s: 20}
verdict:
  pass: ["SELFTEST OK", "CV_LOOP stable"]
  fail: ["FAULT", "WDT RESET", "OVP TRIP"]
report: {template: "reports/card_test.xlsx", sheet: "Results"}
```

Flow: gate (build + size) → board lock → **tier-2 flash approval** → flash → serial capture → regex verdict (retry on USB drop) → openpyxl report → release lock → outcomes to `rl.db`.

## 16. Directory layout on disk

```
%LOCALAPPDATA%\CressidaHarness\
  app.db  rl.db  audit\  backups\  logs\  voice\models\
<repo>\.harness\config.yaml   (setup/run scripts, ports, files-to-copy, gate, egress)
<repo>\hardware.yaml          (optional)
<repo-parent>\.harness-worktrees\<repo>\<task-id>\
```

## 17. Engineering standards

- **Quality targets (project averages, adjustable per project, both languages):** Cyclomatic Complexity < 3.5, Duplicate Complexity < 4.0, Coupling Between Objects < 3.5, God Module < 3.5, Class Circular Dependency < 3.5. Physical LOC and Build LOC tracked separately. Enforced in CI with real metric tools, not LLM opinion:
  - TS: ESLint `complexity` rule + a CC report, `jscpd` (duplication), `dependency-cruiser` (cycles, coupling), parsing with swc rather than tsc (ADR-001c).
  - Python: `xenon` (average/absolute complexity rank), `jscpd` (duplication), `import-linter` (cycles, layering).
  - **Gated vs reported.** Hard CI failures today: import cycles, the `domain/` and `orchestrator/` purity boundaries, `contracts` standing alone, duplication above 1%, Python average complexity above rank A, and the Python import contracts. The averages that no maintained tool computes per-commit for TS — CBO, God Module, Class Circular Dependency — come from `pnpm quality:report` (dependency-cruiser fan-in/fan-out metrics) and are reviewed at phase boundaries, not auto-failed. They become gates when there is enough real code for an average to mean anything. A gate that cannot be computed is not written as if it were.
- **Typing:** `tsc --strict` everywhere in TS, zod at every boundary; `mypy --strict` on Python sidecars, Pydantic at every boundary. Cross-language types come only from generated contracts (§8A).
- **Testing:**
  - The pure decider is unit-tested.
  - Adapters are contract-tested with recorded replay fixtures, re-run on each CLI update.
  - TS↔Python contract tests: generated types are fresh; sidecar handshake and RPC round-trips; Cressida contract suite against a pinned checkout.
  - Crash-recovery tests kill harnessd mid-turn.
  - The Windows CI runner is required.
- **No silent failures:** every swallowed exception is logged with context, and anything that drops data emits an event.
