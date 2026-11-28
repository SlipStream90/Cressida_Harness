// Cross-language contracts.
//
// JSON Schemas in ../schemas are the single source of truth. The zod/TS types
// and the Pydantic models in python/harness_py are GENERATED from them.
// Never hand-write a type that crosses the TS/Python boundary (CLAUDE.md).
//
// Schemas and codegen land with PLAN.md v0.1 "packages/contracts: first JSON
// Schemas (HarnessEvent, task, approval)". This file is the package entry point
// and currently exports only the contract version.

export const CONTRACTS_VERSION = '0.0.0' as const;
