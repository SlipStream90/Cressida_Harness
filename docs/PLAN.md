# Cressida Harness: Execution Plan

| | |
|---|---|
| **Status** | Draft v0.1 |
| **Date** | 2026-11-28 |
| **Related** | `PRD.md`, `ARCHITECTURE.md` |

---

## 1. Scope and order

The priority phases are **v0.1–v0.6, v0.7 and v0.9**. v0.8 (learned autonomy and notification timing) and v1.0 hardening are deferred, but the small pieces of them that protect data are pulled forward (see §4).

**Rule of the road:** durability before breadth, logging before learning, review before autonomy. A phase ends only when its exit criteria hold *during real daily use*, not in a demo.

The hardware lane (v0.7) moves up to right after v0.3, because it depends only on worktrees, the gate and approvals. If firmware turns out to be occasional, put it back after v0.6; nothing else changes.

| # | Phase | Weeks (part-time) | Depends on |
|---|---|---|---|
| 1 | v0.1 Durable single agent | 1–2 | — |
| 2 | v0.2 Review loop | 3–4 | v0.1 |
| 3 | v0.3 Multi-provider + Cressida adapter | 5–6 | v0.2, Cressida C1 |
| 4 | v0.7 Hardware lane | 7–8 | v0.2 |
| 5 | v0.4 Phone | 9–10 | v0.2 |
| 6 | v0.5 Voice (English) | 11–12 | v0.4 (approvals API) |
| 7 | v0.6 Router online | 13–15 | ≥100 logged outcomes |
| 8 | v0.9 Hinglish + overnight | 16–17 | v0.5, v0.6 |

**Total:** about 17 weeks part-time.

## 2. Phases

Each phase is a vertical slice. Tick a box only when the code is in and the verification commands in `CLAUDE.md` pass. **A phase's Exit criteria are its definition of done** — do not start the next phase with an unticked exit box.

### v0.1: Durable single agent (weeks 1–2)
**Build**
- [ ] Repo scaffold: pnpm workspace (`packages/contracts`, `packages/server`, `packages/web`) on Node 22+ / TypeScript, plus a `python/` uv workspace for sidecars. CI on Windows + Linux with quality gates for both languages (complexity, duplication, import cycles, `tsc --strict`, `mypy --strict`).
- [ ] `packages/contracts`: first JSON Schemas (`HarnessEvent`, task, approval) with generated zod/TS **and** Pydantic models; CI fails on stale generated code.
- [ ] `harnessd`: Fastify + `ws` hub, Task Scheduler logon task, tray icon.
- [ ] Supervisor: worker-thread spawn, Job Objects, graceful stop order, tree kill, restart caps.
- [ ] `pybridge` skeleton: Python interpreter discovery, JSON-RPC-over-stdio host, `hello` handshake, health pings, with one trivial echo sidecar in `python/harness_py` to prove the TS↔Python path on Windows.
- [ ] Claude adapter: TS Agent SDK `query()` (streaming input, in-process PreToolUse hook, `interrupt()`) + `claude -p` stream-json fallback; session persistence.
- [ ] Worktree manager: create/remove, startup sweep, retrying removal, `core.longpaths`.
- [ ] `app.db` with outbox + effect worker; forward-only migrations.
- [ ] `rl.db` episode logging with a **fixed policy** (always the default arm), plus **nightly backup of both DBs**.
- [ ] Billing-lane assertion at `system/init`. Append-only `audit.log`.
- [ ] UI: one lane with transcript, diff, stop and resume.

**Exit criteria**
- [ ] Used for real work 5 workdays in a row.
- [ ] Kill harnessd mid-turn 10×: every turn resumes or settles cleanly.
- [ ] 0 orphan processes and 0 locked worktrees after 50 runs.
- [ ] Quota drain of the SDK path vs plain CLI measured and noted.
- [ ] A backup restores successfully.

### v0.2: Review loop (weeks 3–4)
**Build**
- [ ] Hidden-ref checkpoints per turn, plus rewind.
- [ ] Diff view (turn/task/branch) with inline comments sent back to the agent.
- [ ] Gate: build/test/lint per repo, protected-path tamper check, execution-trigger file flags.
- [ ] Per-repo `.harness/config.yaml`: setup/run/archive scripts, files-to-copy, port block per worktree.
- [ ] Explicit commit/PR actions only. Review queue ranked blocking > risk > age.
- [ ] Budgets ($ and turns), quota meter (validate the statusline `rate_limits` source), retry-storm breaker, loop detector.
- [ ] Permission tiers 0–3 via hooks. Egress allowlist. Credential path denial.
- [ ] **DB snapshot before every migration/update**, with restore on failure.

**Exit criteria**
- [ ] Every merge for 2 weeks goes through the app.
- [ ] The gate blocks at least one bad branch.
- [ ] No budget overrun goes undetected.
- [ ] A migration failure test restores cleanly.

### v0.3: Multi-provider + Cressida adapter (weeks 5–6)
**Build**
- [ ] Codex adapter (`codex app-server` over stdio), OpenCode adapter (HTTP), strict ACP adapter.
- [ ] Capabilities schema; replay-fixture contract tests per adapter; CLI version pinning/logging.
- [ ] **Cressida adapter** per `ARCHITECTURE.md` §8: `goal start/status/pause/resume`, `events.jsonl` tailer with persisted offset, escalation bridge into the approvals UI.
- [ ] Mission control: 3–5 lanes with call-sign badges, status pills (working/idle/needs-you/stale), cost and test state.
- [ ] Overlap warnings; best-of-N side-by-side view.

**Exit criteria**
- [ ] The same task runs on three providers side by side.
- [ ] One real Cressida goal runs end to end from the harness, including one escalation resolved in the UI.
- [ ] Replay tests pass across a Claude Code update.
- [ ] **Decision point:** if adapters overran by more than 3 weeks, drive T3 Code from outside for non-Claude providers instead.

### v0.7: Hardware lane (weeks 7–8)
**Build**
- [ ] `hardware.yaml` schema + validator.
- [ ] Board locks; flash as tier-2 approval; serial capture (`serialport` in TS, or a Python sidecar step) with retries on USB/power drop; regex verdicts; Python verdict/report hooks via `pybridge`.
- [ ] Firmware size hook; QEMU/native pre-gate where the target allows.
- [ ] openpyxl report export compatible with the existing UART test-report generators.
- [ ] Hardware events into the canonical stream and `rl.db` outcomes.

**Exit criteria**
- [ ] One real firmware change goes from task to flashed, verified board to generated report, with no manual terminal steps except approvals.
- [ ] A board lock correctly blocks a second agent.
- [ ] A simulated USB drop is retried and recovered.

### v0.4: Phone (weeks 9–10)
**Build**
- [ ] Tailscale Serve setup guide + check; harnessd binds to 127.0.0.1 only.
- [ ] Device pairing (QR), scoped tokens, short-lived WS tickets, revocation.
- [ ] PWA install (manifest, service worker), mobile layout for the review queue and approvals.
- [ ] ntfy push (self-hosted or ntfy.sh with ACL and `upstream-base-url` for iOS).
- [ ] Approvals bound to request ID + expiry.

**Exit criteria**
- [ ] Approve and reject from the phone over mobile data.
- [ ] Push arrives within 5 s on Android and iOS.
- [ ] A revoked device is locked out immediately.

### v0.5: Voice, English (weeks 11–12)
**Build**
- [ ] `voiced`: global PTT (hotkey, pedal, mouse button, headset key); mic muted during TTS.
- [ ] Local STT (benchmark Parakeet TDT v3 vs Moonshine on your PC; pick one).
- [ ] Regex fast path + small-LLM intent parser returning structured commands; deictic resolution; call-signs.
- [ ] TTS priority queue, per-agent voices and earcons, one-sentence summaries; breakpoint detection (full-screen/presentation/locked/typing).
- [ ] Three-layer vocabulary + learned correction map.
- [ ] Tier-2 voice confirmation with an on-screen challenge phrase.
- [ ] "Undo that" → rewind; "standup" digest. Phone foreground PTT (P1).

**Exit criteria**
- [ ] One week with ≥80% of commands parsed correctly on the first try (from the log).
- [ ] Median key release → action < 1.5 s.
- [ ] No unrequested speech during full-screen or meetings.

### v0.6: Router online (weeks 13–15)
**Build**
- [ ] `routerd`: features (MiniLM + PCA, task type, repo/language, kNN), arm registry with `active_from/to`.
- [ ] Apprentice policy, then hierarchical LinTS with forgetting; CLUCB guard; risk tiers (no exploration on high risk); "try something new" command.
- [ ] Reward ladder from `rl.db` outcomes; versioned reward function; tamper → 0.
- [ ] Dual-price quota pacer (5-hour, weekly, API credits).
- [ ] Discard-reason capture in the review UI (one tap); random spot-checks of low-risk results.
- [ ] Offline evaluation (doubly robust) as the gate for switching policies.
- [ ] "Why this arm" card + override; router dashboard.
- [ ] Optional: Cressida role routing via `POST /v1/route`.

**Exit criteria**
- [ ] ≥100 labelled outcomes.
- [ ] Doubly robust lower bound of the learned policy ≥ the apprentice baseline.
- [ ] No Tier-0 (high-risk) task ever explored.
- [ ] Quota pacing keeps weekly use within plan.

### v0.9: Hinglish + overnight (weeks 16–17)
**Build**
- [ ] A/B test of cloud STT (Sarvam, Deepgram multi, ElevenLabs Scribe) on your own recorded test set; script normalisation (Devanagari ↔ Latin); auto-escalation from local EN to cloud on mixed speech.
- [ ] Overnight queue: dry-run first, fixed permission tier (no learned autonomy), budget caps, no pushes, prefer quota/credits that would expire.
- [ ] Morning digest (spoken + written).

**Exit criteria**
- [ ] Hinglish WER on your test set beats the local EN path on mixed utterances.
- [ ] Three overnight runs finish within budget with digests delivered.

## 3. Parallel track: Cressida goal loop

Built alongside the harness, in this order. Each milestone unlocks a harness capability.

| # | Cressida milestone | Content | Unlocks in harness |
|---|---|---|---|
| C1 | Structured verdicts | JSON-schema outputs for BOND/REVIEW/TANNER, Pydantic validation, one retry, fail closed; remove regex parsers | Reliable `verdict` events (v0.3) |
| C2 | Failure → decision | `FailureRecord`; retry / switch agent / replan / escalate instead of `FAILED` | Recoverable goals; escalations in the approvals UI |
| C3 | Task graph that grows during the run | `extend_graph()` with cycle check; `get_next_batch()` loop; resume persists added tasks | True `goal.iteration` stream |
| C4 | Review folded into the loop | REVIEW as an in-loop check; delete `_run_review_loop` / `_fixN` | Simpler goal semantics, fewer sub-missions |
| C5 | Goal contract + CLI/MCP + `events.jsonl` | Exactly per `ARCHITECTURE.md` §8 | Cressida adapter goes live (v0.3) |

**Integration rule:** the harness depends only on §8 (commands, contract JSON, `events.jsonl`). Cressida internals can change freely behind it.

**Python compatibility rule:** the harness is TypeScript, Cressida is Python, and that must never force a rewrite on either side. Cressida imports the generated Pydantic contracts from `harness_py.contracts` for its goal contract and event types, and both repos run the shared contract tests (ARCHITECTURE §8A).

## 4. Pulled forward from deferred phases

| Item | From | Into | Why |
|---|---|---|---|
| Nightly backup of `rl.db` + `app.db` | v1.0 | v0.1 | Months of learning data can't be rebuilt |
| DB snapshot before migrations/updates | v1.0 | v0.2 | Protects against a failed schema change |
| Random spot-checks of low-risk results | v0.8 | v0.6 | Cheap extra reward labels |
| Fixed permission tier for overnight runs | — | v0.9 | Safe overnight work without learned autonomy |
| Rule-based breakpoint notifications | v0.8 | v0.5 | Covers most of the value of learned timing |

## 5. Week 1 task list

- [x] Create the monorepo: `packages/{contracts,server,web}` (pnpm, TS) + `python/{harness_py,voiced,routerd,hwreport}` (uv) + `docs/` (move these three docs into `docs/`).
- [x] CI: Windows + Linux runners; TS: `tsc --strict`, ESLint, vitest; Python: ruff, mypy, pytest; complexity/duplication/cycle gates with your thresholds in both languages. The contract-codegen freshness check (`pnpm contracts:check`) lands with item 3, which creates the schemas and the generator — there is nothing to check until then, and `verify.ps1` reports it as skipped.
- [x] `contracts/`: JSON Schemas for `HarnessEvent`, task, approval; generate zod/TS + Pydantic. `pnpm contracts:check` regenerates into a scratch directory and compares bytes, so it catches a hand-edited generated file as well as a stale one; it runs in its own CI job because it needs both toolchains.
- [ ] `domain/` types and task state machine (pure, fully unit-tested).
- [ ] `store/` with `app.db` schema v1, outbox table, migration runner, snapshot helper.
- [ ] `rl-log/` with `rl.db` schema v1 (episodes, outcomes, arms, policies).
- [ ] `supervisor/` with Job Objects + graceful stop + tree-kill tests on Windows.
- [ ] `pybridge/` + echo sidecar: handshake, RPC round-trip, crash restart, UTF-8 on Windows.
- [ ] `workspace/` worktree create/remove/sweep.
- [ ] Claude adapter spike: TS SDK session, stream events into `HarnessEvent`, interrupt, resume after kill.
- [ ] Minimal web lane: transcript + stop.

## 6. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Review bandwidth caps parallelism at 3–8 agents | High | Product feels slow | Attention-first queue; risk-scaled review; spot-checks instead of reviewing everything |
| Reward signals stay sparse for months | High | Router stays in apprentice mode | Log from day one; discard-reason taps; gate outcomes as dense signal; patience: don't ship a confident UI on noise |
| CLI/provider changes break adapters | High | Lanes fail | Version logging, stable channel, replay contract tests, capability detection |
| Subscription policy changes | Medium | Billing/compliance | Billing-lane assertion; API-key lane ready; re-check terms quarterly |
| TS/Python boundary drift (harness vs Cressida and sidecars) | Medium | Integration breaks silently | JSON Schema as single source of truth, generated zod + Pydantic, versioned contracts accepting N and N−1, Cressida contract suite in CI (ARCHITECTURE §8A) |
| Two-language overhead for a small team | Medium | Slower builds, duplicated tooling | Python limited to sidecars with narrow RPC interfaces; shared CI templates; same quality gates in both languages |
| Windows process/file-lock edge cases | High | Orphans, locked worktrees | Job Objects, retrying removal, Windows CI, crash-kill tests |
| Hinglish STT accuracy | Medium | Voice frustration | Local EN default; A/B on own speech before enabling cloud |
| Cressida refactor slips | Medium | Goal runtime late | Harness has no dependency on Cressida until v0.3; the adapter targets only §8 |
| Agents game the gate (edit tests) | Medium | Inflated rewards | Protected paths, hidden tests, tamper → reward 0, abort tool |

## 7. Definition of done (per phase)

- Exit criteria met in daily use, recorded in `docs/phase-log.md` with dates.
- Quality targets met as project averages; no new import cycles.
- Crash-recovery and adapter replay tests green on the Windows runner.
- Backups verified by a restore.
- `PRD.md` / `ARCHITECTURE.md` updated for anything that changed.
