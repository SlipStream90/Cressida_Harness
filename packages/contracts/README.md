JSON Schemas live in `schemas/`, one file per contract type. They are the
source of truth for every type that crosses the TypeScript/Python boundary:
`zod`/TS types for the harness and Pydantic v2 models for the Python sidecars
and Cressida are generated from them, and CI fails on stale generated code
(ARCHITECTURE.md §8A, F-PY-1).

```powershell
pnpm contracts:gen     # rewrite the generated files
pnpm contracts:check   # fail if they are stale (what CI and verify.ps1 run)
```

Outputs, neither of which is ever edited by hand:

| Target | Path |
|---|---|
| zod + TS | `src/generated/` |
| Pydantic v2 | `../../python/harness_py/src/harness_py/contracts/` |

`schemas/` holds nothing but schemas, because `datamodel-codegen` reads the
whole directory and tries to parse every file in it as a schema — which is why
this note sits here rather than in there.
