# Generated from packages/contracts/schemas. Do not edit by hand.

from __future__ import annotations

from enum import StrEnum
from typing import Annotated, Literal
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field


class State(StrEnum):
    """
    Lifecycle state. The members are exactly the states in ARCHITECTURE.md section 10, lowercased to match the snake_case wire convention. Which transitions are legal is the state machine's business, not this schema's (week 1 item 4).
    """

    created = "created"
    routed = "routed"
    preparing = "preparing"
    running = "running"
    awaiting_approval = "awaiting_approval"
    gating = "gating"
    review_ready = "review_ready"
    merged = "merged"
    discarded = "discarded"
    rework = "rework"
    failed = "failed"
    paused = "paused"


class Task(BaseModel):
    """
    One unit of agent work against one repo, in one worktree (ARCHITECTURE.md sections 9.1 and 10). Field names are snake_case: this is the wire format shared with the Python sidecars, and it matches the app.db tasks table column for column.
    """

    model_config = ConfigDict(
        extra="forbid",
    )
    schema_version: Literal[1]
    """
    Contract major version (ARCHITECTURE.md section 8A.1 rule 5).
    """
    id: Annotated[str, Field(pattern="^[0-9A-HJKMNP-TV-Z]{26}$")]
    """
    Canonical 26-character Crockford base32 ULID, uppercase.
    """
    repo_id: Annotated[str, Field(pattern="^[0-9A-HJKMNP-TV-Z]{26}$")]
    """
    The repo this task runs against.
    """
    title: Annotated[str, Field(min_length=1)]
    """
    Short human label, shown in the lane list and spoken by the voice lane.
    """
    prompt: str
    """
    The instruction given to the agent.
    """
    state: State
    """
    Lifecycle state. The members are exactly the states in ARCHITECTURE.md section 10, lowercased to match the snake_case wire convention. Which transitions are legal is the state machine's business, not this schema's (week 1 item 4).
    """
    arm_id: Annotated[str | None, Field(min_length=1)]
    """
    The router arm this task was assigned, or null before it is routed. Arms are identified in rl.db, not here.
    """
    worktree_path: Annotated[str | None, Field(min_length=1)]
    """
    Absolute path to the harness-owned worktree, or null before PREPARING. Windows paths with spaces are expected.
    """
    branch: Annotated[str | None, Field(min_length=1)]
    """
    Branch created for this task, or null before PREPARING.
    """
    base_sha: Annotated[str | None, Field(pattern="^[0-9a-f]{40}$")]
    """
    Full commit the worktree was cut from, or null before PREPARING.
    """
    created_at: AwareDatetime
    settled_at: AwareDatetime | None
    """
    When the task reached a terminal state, or null while it is still live.
    """
    outcome: Annotated[str | None, Field(min_length=1)]
    """
    Settled outcome, or null while live. Left as an open string on purpose: the reward ladder that consumes it (F-RL-4) is a v0.6 item and the specs do not enumerate the values, so a generated enum here would freeze a guess. Item 4 pins the vocabulary down with the state machine.
    """
    discard_reason: Annotated[str | None, Field(min_length=1)]
    """
    Why the work was thrown away, or null when it was not. Open string for the same reason as outcome.
    """
