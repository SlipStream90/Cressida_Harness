"""Behaviour tests for the generated Pydantic contracts (ARCHITECTURE.md 8A.1, F-PY-1).

The TypeScript half lives in packages/contracts/src/contracts.test.ts and loads
the same sample files with the same expectations. That is the point: one wire
sample, two languages, identical accept and reject outcomes. If the generators
ever disagree, one suite goes red while the other stays green.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import TYPE_CHECKING

import pytest
from harness_py.contracts import Approval, HarnessEvent, Task
from pydantic import ValidationError

if TYPE_CHECKING:
    from pydantic import BaseModel

REPO_ROOT = Path(__file__).resolve().parents[3]
SAMPLES = REPO_ROOT / "packages" / "contracts" / "samples"
GENERATED = REPO_ROOT / "python" / "harness_py" / "src" / "harness_py" / "contracts"


def load_sample(name: str) -> dict[str, object]:
    raw: object = json.loads((SAMPLES / name).read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise TypeError(f"{name} is not a JSON object")
    return raw


# model, sample file, a ULID field, a closed-enum field
CONTRACTS: list[tuple[type[BaseModel], str, str, str]] = [
    (HarnessEvent, "harness-event.json", "id", "source"),
    (Task, "task.json", "id", "state"),
    (Approval, "approval.json", "request_id", "status"),
]
IDS = [model.__name__ for model, *_ in CONTRACTS]


def rejects(model: type[BaseModel], name: str, **over: object) -> bool:
    try:
        model.model_validate({**load_sample(name), **over})
    except ValidationError:
        return True
    return False


@pytest.mark.parametrize(("model", "name", "ulid_field", "enum_field"), CONTRACTS, ids=IDS)
def test_accepts_its_wire_sample(
    model: type[BaseModel], name: str, ulid_field: str, enum_field: str
) -> None:
    assert model.model_validate(load_sample(name))


@pytest.mark.parametrize(("model", "name", "ulid_field", "enum_field"), CONTRACTS, ids=IDS)
def test_rejects_unknown_field(
    model: type[BaseModel], name: str, ulid_field: str, enum_field: str
) -> None:
    assert rejects(model, name, surprise=1)


@pytest.mark.parametrize(("model", "name", "ulid_field", "enum_field"), CONTRACTS, ids=IDS)
def test_rejects_other_schema_version(
    model: type[BaseModel], name: str, ulid_field: str, enum_field: str
) -> None:
    assert rejects(model, name, schema_version=2)


@pytest.mark.parametrize(("model", "name", "ulid_field", "enum_field"), CONTRACTS, ids=IDS)
def test_rejects_lowercase_ulid(
    model: type[BaseModel], name: str, ulid_field: str, enum_field: str
) -> None:
    assert rejects(model, name, **{ulid_field: "lowercase0123456789abcdef"})


@pytest.mark.parametrize(("model", "name", "ulid_field", "enum_field"), CONTRACTS, ids=IDS)
def test_rejects_excluded_crockford_letter(
    model: type[BaseModel], name: str, ulid_field: str, enum_field: str
) -> None:
    # I, L, O and U are not in the alphabet, so a well-shaped 26-character
    # string containing one still has to fail.
    assert rejects(model, name, **{ulid_field: "01JQBX7Y8ZABCDEFGHIKMNPQRS"})


@pytest.mark.parametrize(("model", "name", "ulid_field", "enum_field"), CONTRACTS, ids=IDS)
def test_rejects_value_outside_enum(
    model: type[BaseModel], name: str, ulid_field: str, enum_field: str
) -> None:
    assert rejects(model, name, **{enum_field: "not-a-member"})


@pytest.mark.parametrize(("model", "name", "ulid_field", "enum_field"), CONTRACTS, ids=IDS)
def test_rejects_missing_required_field(
    model: type[BaseModel], name: str, ulid_field: str, enum_field: str
) -> None:
    sample = load_sample(name)
    del sample[ulid_field]
    with pytest.raises(ValidationError):
        model.model_validate(sample)


def test_generated_code_declares_no_any() -> None:
    """mypy runs with disallow_any_explicit, so the generator substitutes object."""
    for path in sorted(GENERATED.glob("*.py")):
        assert "Any" not in path.read_text(encoding="utf-8"), path.name


def test_payload_carries_arbitrary_json() -> None:
    sample = load_sample("harness-event.json")
    event = HarnessEvent.model_validate({**sample, "payload": {"nested": {"deep": [1, "two"]}}})
    assert event.payload == {"nested": {"deep": [1, "two"]}}


def test_payload_is_an_object_not_a_scalar() -> None:
    assert rejects(HarnessEvent, "harness-event.json", payload="a string")


def test_turn_id_may_be_null_for_task_level_events() -> None:
    event = HarnessEvent.model_validate(load_sample("harness-event.json"))
    assert event.turn_id is None


def test_task_accepts_a_windows_path_with_spaces() -> None:
    task = Task.model_validate(load_sample("task.json"))
    assert task.worktree_path is not None
    assert "My Projects" in task.worktree_path


def test_task_rejects_an_abbreviated_base_sha() -> None:
    assert rejects(Task, "task.json", base_sha="4f8c2b1")


@pytest.mark.parametrize("tier", [0, 3])
def test_approval_rejects_tiers_that_never_produce_a_record(tier: int) -> None:
    assert rejects(Approval, "approval.json", tier=tier)


def test_timestamps_must_carry_an_offset() -> None:
    # AwareDatetime: a naive timestamp on the wire is a bug, not a default.
    assert rejects(HarnessEvent, "harness-event.json", ts="2026-11-29T12:00:00")
