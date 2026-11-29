# Generated from packages/contracts/schemas. Do not edit by hand.

from __future__ import annotations

from enum import StrEnum
from typing import Annotated, Literal
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field


class Source(StrEnum):
    """
    Which component produced the event.
    """

    claude = "claude"
    codex = "codex"
    opencode = "opencode"
    acp = "acp"
    cressida = "cressida"
    harness = "harness"
    voice = "voice"
    router = "router"
    hardware = "hardware"


class Type(StrEnum):
    """
    Event type. The concrete values come from the table in ARCHITECTURE.md section 6; the five hardware.* members are the steps that section 15's flow names (gate build, board flash, serial capture, regex verdict, report), since the table writes that family as a wildcard.
    """

    task_created = "task.created"
    task_routed = "task.routed"
    task_settled = "task.settled"
    turn_started = "turn.started"
    turn_completed = "turn.completed"
    message_delta = "message.delta"
    message = "message"
    tool_requested = "tool.requested"
    tool_result = "tool.result"
    approval_requested = "approval.requested"
    approval_resolved = "approval.resolved"
    diff_updated = "diff.updated"
    gate_result = "gate.result"
    usage = "usage"
    quota = "quota"
    rate_limited = "rate_limited"
    retry = "retry"
    goal_iteration = "goal.iteration"
    goal_state = "goal.state"
    hardware_build = "hardware.build"
    hardware_flash = "hardware.flash"
    hardware_serial = "hardware.serial"
    hardware_verdict = "hardware.verdict"
    hardware_report = "hardware.report"


class HarnessEvent(BaseModel):
    """
    The single event type every provider adapter emits and every consumer reads (ARCHITECTURE.md section 6). Field names are snake_case because this file describes the wire format: JSONL streams, WebSocket frames and sidecar JSON-RPC all carry it unchanged so Python reads it natively (section 8A.1 rule 3). The TypeScript layer maps to camelCase at its own boundary, not here.
    """

    model_config = ConfigDict(
        extra="forbid",
    )
    schema_version: Literal[1]
    """
    Contract major version. The harness accepts the current and previous major so Cressida and the harness upgrade independently (section 8A.1 rule 5, F-PY-6).
    """
    id: Annotated[str, Field(pattern="^[0-9A-HJKMNP-TV-Z]{26}$")]
    """
    ULID of this event. Monotonic within a process, so it also orders the stream.
    """
    ts: AwareDatetime
    """
    ISO-8601 instant in UTC.
    """
    task_id: Annotated[str, Field(pattern="^[0-9A-HJKMNP-TV-Z]{26}$")]
    """
    The task this event belongs to.
    """
    turn_id: Annotated[str | None, Field(pattern="^[0-9A-HJKMNP-TV-Z]{26}$")]
    """
    The turn this event belongs to, or null for task-level events such as task.created.
    """
    source: Source
    """
    Which component produced the event.
    """
    type: Type
    """
    Event type. The concrete values come from the table in ARCHITECTURE.md section 6; the five hardware.* members are the steps that section 15's flow names (gate build, board flash, serial capture, regex verdict, report), since the table writes that family as a wildcard.
    """
    payload: dict[str, object]
    """
    Type-specific body, validated per type rather than here. Per-type payload schemas are deliberately not part of this contract yet: ARCHITECTURE.md section 6 lists only payload highlights, and inventing the rest would freeze guesses into a generated type.
    """
