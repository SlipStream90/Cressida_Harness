# Cressida Harness: Product Requirements Document

| | |
|---|---|
| **Status** | Draft v0.1 |
| **Date** | 2026-11-28 |
| **Owner** | Anuj Singh |
| **Related** | `ARCHITECTURE.md`, `PLAN.md`, Cressida (`SlipStream90/Cressida`, branch MI6) |

---

## 1. Summary

Cressida Harness is a local-first control plane for supervising several AI coding agents in parallel during daily work. It is a smaller, personal take on T3 Code.

It runs your own logged-in coding agents: Claude Code, Codex, OpenCode, any ACP agent, and the Cressida multi-agent goal engine. Each one works in an isolated git worktree. You supervise from a desktop UI, from your phone, and by voice.

A router learns from real outcomes which agent and configuration to trust with which kind of task. It also learns how much autonomy each task type can have. It paces work against your subscription quotas.

**Positioning:** a chief of staff for your coding agents. It decides who gets each task, tells you only what needs you, and earns the right to act alone.

## 2. Problem

- **Review is the bottleneck, not agent count.** Practitioners top out at about 3–5 parallel agents because human attention does not run in parallel. Existing managers maximise how many agents run, not how well your attention is spent.
- **Routing is manual.** You decide every time whether a task deserves Opus, Sonnet, Haiku, Codex or a full Cressida mission. Nobody learns from what worked.
- **Agents conflict and environments collide.** Agent PRs that are open at the same time conflict 19.8% (same agent) to 41.7% (different agents) of the time. Worktrees isolate code but not ports, `.env` files or dependencies.
- **Cost and quota surprises.** Retry storms, subagent fan-out and silent API-key fallback burn money. Plan windows (5-hour and weekly) run out mid-task.
- **Windows is poorly served.** Several managers are macOS-only, or fragile on Windows/WSL.
- **No tool covers firmware.** No agent manager handles build → flash → serial verdict loops on real boards.
- **Cressida is a linear pipeline today.** It needs a goal-driven loop and a cockpit to become a real harness. That work runs in a parallel track; this product is the cockpit.

## 3. Users

| User | Description | When |
|---|---|---|
| **Primary: Anuj** | Founder and engineer. Mixed work: embedded C firmware, Python tools and test automation, web projects. Windows desk with a headset; phone when away from the desk. English first, Hinglish optional. | v0.1 onward |
| Secondary: small team | Engineers at Tibe who would each use their own agent subscriptions. | Designed for, built after v1.0 |

## 4. Goals and non-goals

### Goals
1. **Reliable daily driver.** Starts with Windows, survives crashes, never loses work or learning data.
2. **Attention-first supervision.** You see and hear only what needs you, and every decision is one click or one word.
3. **Learned routing and autonomy.** The router learns from your outcomes. Autonomy is promoted slowly with evidence and demoted instantly.
4. **Quota- and cost-aware.** Work is paced against plan windows and budgets. API billing never takes over silently.
5. **Two-way voice supervision.** Spoken capture, spoken approvals and short spoken status updates, with no agents talking over each other.
6. **Hardware lane.** Firmware tasks run through build → flash (with approval) → serial verdict → test report.
7. **Cressida as a first-class runtime.** You can start goals on Cressida, watch them and steer them from the harness.
8. **Python-compatible by design.** The core is TypeScript, but Cressida and other Python code (sidecars, adapters, gate checks, report tools) plug in natively through shared, generated contracts.

### Non-goals (for v1.0)
- Competing with T3 Code on breadth of providers or platforms.
- Reselling tokens, offering Claude.ai login, or handling anyone's credentials.
- Multi-user accounts, roles and sharing.
- A native mobile app. The PWA comes first.
- Learned autonomy and learned notification timing (roadmap v0.8, deferred).
- Fine-tuning models.

## 5. Key use cases

| ID | Use case |
|---|---|
| UC-1 | "Fix the failing UART parser tests in `test-reports`." The router picks Sonnet-direct, the agent works in a worktree, checks pass, you review the diff and commit. |
| UC-2 | You say "Bravo, add retry to the Modbus poller." The intent parser targets an agent, it runs, and a spoken summary comes back when it finishes. |
| UC-3 | An agent wants to `git push`. A tier-2 approval appears with a challenge phrase. You approve on your phone from the factory floor. |
| UC-4 | Firmware change on the charger controller. The agent builds, checks size, asks before flashing, reads the serial log, gives a verdict and exports an Excel report. |
| UC-5 | "Goal: migrate the dashboard to the new API until all integration tests pass, budget $5." A Cressida goal runs with live iterations in the harness, escalations reach you, and the goal completes or blocks with a reason. |
| UC-6 | Late evening you queue three non-urgent tasks for overnight. They run within budget and plan quota, and a morning digest is waiting. |
| UC-7 | "Why did you give that to Haiku?" A routing card explains similar past tasks, expected success and the cost ratio. |
| UC-8 | The 5-hour Claude window is at 85%. Non-urgent tasks are deferred or routed to Codex, and you are told once. |

## 6. Functional requirements

Priority: **P0** = required by the phase listed, **P1** = should have, **P2** = later.

### 6.1 Core runtime
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-RT-1 | A background service (`harnessd`) starts on login and runs without the UI open. | P0 | v0.1 |
| F-RT-2 | Supervises agent processes with full process-tree kill on Windows. No orphan processes. | P0 | v0.1 |
| F-RT-3 | Crash recovery: on restart, every in-flight turn either resumes (session resume) or settles cleanly. Turns the user stopped and turns awaiting approval are never auto-continued. | P0 | v0.1 |
| F-RT-4 | Each task runs in its own git worktree created by the harness, with startup sweep and cleanup. | P0 | v0.1 |
| F-RT-5 | Per-repo config: setup/run/archive scripts, files to copy (`.env`), port block per worktree. | P0 | v0.2 |
| F-RT-6 | Hidden-ref git checkpoint per agent turn, with rewind. | P0 | v0.2 |
| F-RT-7 | Database snapshot before any schema migration or update, with restore on failure. | P0 | v0.2 |

### 6.2 Providers
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-PR-1 | Claude Code adapter driving the user's own installed, logged-in CLI (Agent SDK, with `claude -p` stream-json as fallback). Never reads or stores credentials. | P0 | v0.1 |
| F-PR-2 | Codex adapter (`codex app-server` over stdio). | P0 | v0.3 |
| F-PR-3 | OpenCode adapter (HTTP server). | P1 | v0.3 |
| F-PR-4 | Generic ACP adapter for other agents. | P1 | v0.3 |
| F-PR-5 | **Cressida adapter**: start goals, read the `events.jsonl` stream, pause/resume, resolve escalations. | P0 | v0.3 |
| F-PR-6 | Capability declaration per adapter. Never fake a capability (for example, auto-answering approvals). | P0 | v0.3 |
| F-PR-7 | Log the CLI version on every run. Replay-fixture contract tests per adapter. | P0 | v0.3 |

### 6.2A Python compatibility (Cressida-style code)
The harness core is TypeScript; Cressida and several components are Python. The harness must work with Python code natively, with no rewrites on either side.

| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-PY-1 | Every type that crosses the TS/Python boundary is defined once as JSON Schema; zod/TS and Pydantic models are generated from it, and CI fails on stale generated code. | P0 | v0.1 |
| F-PY-2 | Python sidecar host: launches Python components from their own venv/uv env (Windows `py` launcher fallback), talks JSON-RPC over stdio, version handshake, health checks, supervised like agent CLIs. | P0 | v0.1 |
| F-PY-3 | A provider adapter can be written in Python (`harness_py.adapter`) and behave identically to a TS adapter in the UI, router and audit log. | P0 | v0.3 |
| F-PY-4 | Cressida integrates only through its CLI/MCP and `events.jsonl`, using the shared generated contracts; the harness never imports or patches Cressida internals. | P0 | v0.3 |
| F-PY-5 | Gate checks, hardware verdicts and report export can be Python callables declared in config (`python: module:function`), so existing Python tools (e.g. openpyxl UART report generators) are reused as-is. | P0 | v0.7 |
| F-PY-6 | Contracts are versioned; the harness accepts the current and previous major version so Cressida and the harness upgrade independently. | P0 | v0.3 |
| F-PY-7 | Shared contract test suite runs against a pinned Cressida checkout in CI. | P1 | v0.3 |

### 6.3 Review and merge
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-RV-1 | Diff view (turn / task / branch scope) with inline comments sent back to the agent. | P0 | v0.2 |
| F-RV-2 | Automatic gate before review: build, tests, lint/type-check, protected-path check (tests and CI edits flagged). | P0 | v0.2 |
| F-RV-3 | Commits and PRs happen only on explicit user action. | P0 | v0.2 |
| F-RV-4 | Overlap warning when two active tasks touch the same files. | P1 | v0.3 |
| F-RV-5 | Best-of-N: run one task on 2–3 configurations and compare side by side. | P1 | v0.3 |
| F-RV-6 | A review queue ranked by blocking > risk > age. | P0 | v0.2 |

### 6.4 Budget, quota and safety
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-BQ-1 | Per-task budget ($ and turns) with hard stop. | P0 | v0.2 |
| F-BQ-2 | Quota meter for the Claude plan (5-hour and weekly windows) and Codex where available. | P0 | v0.2 |
| F-BQ-3 | Billing-lane assertion: the harness refuses to run, and alerts, if a session would silently bill an API key instead of the plan (or the reverse). | P0 | v0.1 |
| F-BQ-4 | Retry-storm breaker and loop detector. | P0 | v0.2 |
| F-SF-1 | Four permission tiers (auto, notify, confirm, blocked), enforced by hooks. | P0 | v0.2 |
| F-SF-2 | Tier-2 confirmations need a challenge phrase. TTS output can never count as a confirmation. | P0 | v0.5 |
| F-SF-3 | Credentials kept outside agent reach. `~/.ssh` and `~/.aws` denied. Network egress allowlist per repo. | P0 | v0.2 |
| F-SF-4 | Append-only audit log of every tool call, approval and billing event. | P0 | v0.1 |

### 6.5 Phone
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-PH-1 | The same web app works as a PWA over Tailscale Serve. The server binds to localhost only. | P0 | v0.4 |
| F-PH-2 | Device pairing with scoped, revocable tokens and short-lived WebSocket tickets. | P0 | v0.4 |
| F-PH-3 | Push notifications via ntfy for blocking approvals and failures. | P0 | v0.4 |
| F-PH-4 | Approvals are bound to a specific request ID and expire. There is never an "approve latest". | P0 | v0.4 |
| F-PH-5 | Foreground push-to-talk from the phone, streamed to the desktop voice pipeline. | P1 | v0.5 |

### 6.6 Voice
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-VO-1 | Global push-to-talk (hotkey, foot pedal, mouse button, headset key). Hands-free mode optional. | P0 | v0.5 |
| F-VO-2 | Local English STT (Parakeet TDT v3 or Moonshine) as default. | P0 | v0.5 |
| F-VO-3 | Regex fast path ("approve", "reject", "stop all", "undo") plus a small-LLM intent parser that returns structured commands. | P0 | v0.5 |
| F-VO-4 | NATO call-signs per agent (Alpha, Bravo…), used in vocabulary, UI badges and speech. | P0 | v0.5 |
| F-VO-5 | TTS through a single priority queue (P0 approvals/errors, P1 done/failed, P2 progress), with earcons per agent and per event type. No overlapping speech. | P0 | v0.5 |
| F-VO-6 | Breakpoint-aware delivery: hold non-blocking speech during full-screen, presentations, a locked screen, or active typing. | P0 | v0.5 |
| F-VO-7 | Three-layer vocabulary: personal list, per-repo terms (branches, files, symbols), learned misheard→intended map. | P0 | v0.5 |
| F-VO-8 | Hinglish via cloud STT, enabled only after an A/B test on the user's own speech. | P0 | v0.9 |
| F-VO-9 | "Undo that" maps to checkpoint rewind. "Standup" gives spoken status per agent. | P1 | v0.5 |

### 6.7 Router and learning
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-RL-1 | Every task is logged to `rl.db` from v0.1: context, arm, propensity, outcomes. Append-only and schema-versioned. | P0 | v0.1 |
| F-RL-2 | Apprentice mode: the router copies your choices until offline evaluation shows it beats them. | P0 | v0.6 |
| F-RL-3 | Hierarchical linear Thompson sampling over arms (provider × model × strategy × autonomy × effort), with per-repo and per-language offsets and kNN memory. | P0 | v0.6 |
| F-RL-4 | Reward ladder: gate result, review accept/rewrite, discard reason, merge/revert, edit distance after accept, cost, time. Test-tamper sets reward to 0. | P0 | v0.6 |
| F-RL-5 | Quota pacer treats each plan window as a price that rises as it fills and drops near reset. | P0 | v0.6 |
| F-RL-6 | Risk tiers: no exploration on high-risk tasks. A "try something new" voice command. | P0 | v0.6 |
| F-RL-7 | "Why this arm" card, with override. Router dashboard. | P0 | v0.6 |
| F-RL-8 | Random spot-checks of low-risk results to collect labels. | P1 | v0.6 |
| F-RL-9 | Cressida goal iterations become router episodes; the router picks a provider/model per Cressida role. | P1 | v0.6 |

### 6.8 Hardware lane
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-HW-1 | `hardware.yaml` per repo: toolchain, build command, size limits, board ports, flash command, serial settings, verdict patterns. | P0 | v0.7 |
| F-HW-2 | Board lock so only one agent uses a board at a time. | P0 | v0.7 |
| F-HW-3 | Flashing is a tier-2 approval. | P0 | v0.7 |
| F-HW-4 | Serial capture with regex verdicts, and retries on USB or power dropouts. | P0 | v0.7 |
| F-HW-5 | Firmware size hook, and a QEMU/native pre-gate where possible. | P1 | v0.7 |
| F-HW-6 | Excel test-report export (openpyxl), compatible with the existing UART report generators. | P0 | v0.7 |

### 6.9 Overnight runs
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| F-ON-1 | Overnight queue with dry-run gating, fixed (non-learned) permission tier, budget caps, no pushes. | P0 | v0.9 |
| F-ON-2 | Prefer monthly API credits or quota that would otherwise expire. | P1 | v0.9 |
| F-ON-3 | Morning digest, spoken and written. | P0 | v0.9 |

## 7. Non-functional requirements

| ID | Requirement | Target |
|---|---|---|
| NF-1 | Reliability | Zero data loss and no unrecovered crash over 30 days of daily use (v1.0) |
| NF-2 | Recovery | Killing the server mid-turn 10× leaves every turn resumed or cleanly settled |
| NF-3 | Hygiene | 0 orphan processes and 0 locked worktrees after 50 runs |
| NF-4 | Voice latency | Median time from key release to action < 1.5 s |
| NF-5 | Voice accuracy | ≥ 80% of commands parsed correctly on the first try (measured from the log) |
| NF-6 | Push latency | Approval push arrives in under 5 s on Android and iOS |
| NF-7 | Security | Server binds to localhost only. Remote access only via Tailscale with app-level auth. |
| NF-8 | Privacy | Raw audio is not retained. Secrets are redacted before transcripts reach an LLM or logs. |
| NF-9 | Platform | Windows 10 1809+ / 11 primary; macOS and Linux best effort |
| NF-10 | Code quality (project averages, TS and Python) | CC < 3.5, DC < 4.0, CBO < 3.5, GM < 3.5, CCD < 3.5; Physical LOC and Build LOC tracked separately |
| NF-12 | Stack | TypeScript core on Node 22+; Python 3.11+ for sidecars and Cressida interop |
| NF-11 | Backups | Nightly `rl.db` and `app.db` backup, with a restore drill that passes |

## 8. Success metrics

- **Adoption:** every merge for 2 consecutive weeks goes through the harness (v0.2).
- **Attention:** median user decisions per merged task trends down over time.
- **Routing:** the doubly robust offline lower bound of the learned policy is at least the apprentice baseline (v0.6), and cost per merged task falls with no drop in merge rate.
- **Notification quality:** dismissed or "not now" notifications per day trend down.
- **Hardware:** one firmware change goes voice → flashed, verified board → report with no manual terminal steps except approvals (v0.7).
- **Quota:** zero unplanned plan-window exhaustion during working hours.

## 9. Constraints and policy

- **Subscriptions:** drive only the unmodified, user-installed Claude Code binary logged in with the user's own plan. Anthropic's terms allow this. The harness must never offer Claude.ai login, route other people's requests through a plan, or store credentials. The same applies to Codex with a ChatGPT plan. Re-check terms before team use.
- **Team use (later):** each member signs in with their own plan or key. No pooling.
- **Branding:** do not call the product "Claude Code"; use "Cressida Harness".
- **Code signing:** Azure Artifact Signing public trust is not available in India. Personal builds stay unsigned; distribution needs another CA.

## 10. Assumptions

These were not specified and are assumed throughout. Revise if wrong.

- Windows 10/11 is the primary machine; repos are on NTFS.
- Claude Code is logged in with a Max or Ultra plan. Codex (ChatGPT plan) and an Anthropic API key are optional.
- Work mix: embedded C firmware, Python tools and test automation, web projects.
- Voice: headset at the desk most of the day, phone when away. English first, Hinglish later.
- The Cressida goal-loop refactor (structured verdicts, failure → replan, a task graph that grows as it runs, review folded into the loop) proceeds in parallel and exposes the integration contract in `ARCHITECTURE.md` §8.

## 11. Open questions

1. Desktop shell: browser PWA + tray only, or wrap in Electron/Tauri later? (Default: PWA + tray until v1.0.)
2. Hinglish STT vendor: Sarvam vs Deepgram vs ElevenLabs. Decide by A/B on your own speech at v0.9.
3. Should the Cressida adapter route each Cressida role through the harness router (F-RL-9), or leave Cressida's own `model_tiers.py` in charge at first?
4. Which repos and boards are first for the hardware lane?
5. What is the exact source for reading Claude plan quota? Statusline `rate_limits` JSON is the documented route; it needs validation inside `-p`/SDK sessions in v0.2.
