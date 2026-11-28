JSON Schemas live here, one file per contract type. They are the source of
truth for every type that crosses the TypeScript/Python boundary: `zod`/TS
types for the harness and Pydantic models for the Python sidecars and Cressida
are generated from them, and CI fails on stale generated code
(ARCHITECTURE.md §8A, F-PY-1).

Empty until the `HarnessEvent`, task and approval schemas land.
