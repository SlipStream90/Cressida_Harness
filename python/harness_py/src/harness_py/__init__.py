"""Shared runtime for every harness Python sidecar (ARCHITECTURE.md §8A).

Holds the JSON-RPC-over-stdio server, the `hello` version handshake, health
pings, logging, and the Pydantic contract models GENERATED from the JSON
Schemas in packages/contracts/schemas. Never hand-write a contract model here.

The echo sidecar that proves the TS/Python path on Windows lands with the
PLAN.md v0.1 `pybridge` item.
"""
