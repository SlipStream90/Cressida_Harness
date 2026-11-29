# Generated from packages/contracts/schemas. Do not edit by hand.

from __future__ import annotations

from enum import StrEnum
from typing import Annotated, Literal
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field


class Status(StrEnum):
    """
    Where the request stands.
    """

    pending = "pending"
    approved = "approved"
    denied = "denied"
    expired = "expired"


class Approval(BaseModel):
    """
    One permission request raised against a task and answered by a human (ARCHITECTURE.md sections 9.1 and 12, F-SF-1). Field names are snake_case: the phone and voice lanes read this over the wire, and it matches the app.db approvals table column for column.
    """

    model_config = ConfigDict(
        extra="forbid",
    )
    schema_version: Literal[1]
    """
    Contract major version (ARCHITECTURE.md section 8A.1 rule 5).
    """
    request_id: Annotated[str, Field(pattern="^[0-9A-HJKMNP-TV-Z]{26}$")]
    """
    Identifies this request. Answers are bound to it so a late or replayed reply cannot approve a different action (section 12, prompt injection).
    """
    task_id: Annotated[str, Field(pattern="^[0-9A-HJKMNP-TV-Z]{26}$")]
    """
    The task this request was raised against.
    """
    tier: Annotated[int, Field(ge=1, le=2)]
    """
    Permission tier, as defined in ARCHITECTURE.md section 12: 1 notifies, 2 requires a challenge phrase. Tier 0 is automatic and tier 3 is blocked outright, so neither ever produces an approval record.
    """
    tool: Annotated[str, Field(min_length=1)]
    """
    The tool or action being requested, for example a git push or a board flash.
    """
    args: dict[str, object]
    """
    Arguments of the requested call, as presented to the human. Shape is tool-specific and deliberately not constrained here.
    """
    challenge: Annotated[str | None, Field(min_length=1)]
    """
    Phrase the human must repeat back for a tier-2 request. Null for tier 1. Text-to-speech can never satisfy this (section 12).
    """
    status: Status
    """
    Where the request stands.
    """
    expires_at: AwareDatetime
    """
    After this instant the request is expired and can no longer be approved.
    """
    resolved_by: Annotated[str | None, Field(min_length=1)]
    """
    Identifier of the device or person that answered, or null while pending. Devices are registered in app.db; no credential or token ever appears here (section 12).
    """
    resolved_via: Annotated[str | None, Field(min_length=1)]
    """
    Which surface answered, or null while pending. Left as an open string on purpose: the specs name the web UI, phone and voice lanes in passing but never enumerate this field, so a generated enum would freeze a guess.
    """
