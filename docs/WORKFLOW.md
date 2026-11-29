# Build workflow — document & clear

One slice per session. Never build a whole phase in one continuous session: as the context window fills, architectural constraints get dropped and shortcuts appear.

## The loop

**1. Open a fresh session.** First message:

```
Read @CLAUDE.md and @docs/PLAN.md. We are on <phase>, item <n>. Do not write code yet — tell me your plan for that item only.
```

For anything involving new structure, enter Plan Mode first (`Shift+Tab` twice) and let it read `PRD.md` / `ARCHITECTURE.md` before it proposes anything.

**2. Scaffold and types first.** For a new area, the first change is only: directories, JSON Schemas in `packages/contracts/`, generated types, TS interfaces, DB migrations, and stubbed functions that throw `new Error("not implemented")`. Review that shape before any logic lands.

**3. Tests before logic** for the pure core (`domain/`, `orchestrator/`, gate, reward functions):

```
Write the tests for <item> from the acceptance criteria in @docs/PRD.md first. Run them and confirm they fail. Do not modify the test files while implementing.
```

**4. Implement the one item.** Say explicitly: *only item `<n>`*. If it proposes extra files, abstractions or refactors, say no — they belong in a later slice or nowhere.

**5. Verify.** Run `scripts\verify.ps1` (the Stop hook runs it too, so a failing turn comes back to the agent instead of to you). Red means not done.

**6. Close the slice.**
- **Tests for this item are in and passing**, and `pnpm test` / `pytest` actually collected them. Check the counts, not the exit code: both runners pass on an empty suite. An item with nothing to assert gets one line in `phase-log.md` saying so.
- Tick the box in `PLAN.md`.
- Add a line to `docs/phase-log.md` with the date.
- `git commit` — one slice per commit.
- `/clear`.

**7. Next slice** starts from step 1 with a fresh context.

## When to clear

Clear after every committed slice. Also clear when:
- context passes ~60–70% (watch `/context`),
- the agent starts re-reading files it already read,
- it suggests a dependency or abstraction already banned in `CLAUDE.md` — a sign the rules have fallen out of its working context,
- you have just had a long debugging detour. Commit the fix, clear, then continue.

Use `/compact` instead of `/clear` only mid-slice, when the work is genuinely unfinished.

## Phase boundaries

At the end of a phase, the Exit criteria boxes in `PLAN.md` must all be ticked from **real daily use**, not a demo. Then:

```
Review the v0.x slice against @docs/PRD.md and @docs/ARCHITECTURE.md. List anything we built that is not in the spec, and anything in the spec we skipped.
```

Cut what crept in before starting the next phase. Update `PRD.md` / `ARCHITECTURE.md` for anything that genuinely changed.

## Review checklist for each slice

- Does it belong to the current `PLAN.md` item, and nothing else?
- New files: was each one asked for?
- New dependency: was it approved?
- Is `domain/` still pure, `orchestrator/` still a pure decider, side effects still only in `effects/`?
- Any `any`, `as unknown as`, `@ts-ignore`, `# type: ignore`, `eslint-disable`, `.skip`?
- Any cross-language type written by hand instead of generated?
- Any swallowed exception?
- Were test files edited to make the implementation pass?
