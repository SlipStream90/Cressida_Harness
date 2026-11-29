// Behaviour tests for the generated contracts (ARCHITECTURE.md §8A.1, F-PY-1).
//
// The point is not that the generator ran. It is that the generated validators
// reject the wire data they are supposed to reject, and that the Python half
// agrees: python/harness_py/tests/test_contracts.py loads the same sample files
// and asserts the same accept/reject outcomes. If the two drift, one suite goes
// red while the other stays green, which is the signal worth having.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';

import { Approval } from './generated/approval.js';
import { HarnessEvent } from './generated/harness-event.js';
import { Task } from './generated/task.js';

// Importing the generated types, not just the validators: if the generator
// stops emitting `export type X`, as it silently did when --type was passed
// without a value, this file stops compiling and `pnpm typecheck` says so.
import type { Approval as ApprovalType } from './generated/approval.js';
import type { HarnessEvent as HarnessEventType } from './generated/harness-event.js';
import type { Task as TaskType } from './generated/task.js';

const CONTRACTS_DIR = join(import.meta.dirname, '..');
const SAMPLES = join(CONTRACTS_DIR, 'samples');
const GENERATED = join(CONTRACTS_DIR, 'src', 'generated');

function loadSample(file: string): Record<string, unknown> {
  const raw: unknown = JSON.parse(readFileSync(join(SAMPLES, file), 'utf8'));
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`${file} is not a JSON object`);
  }
  return raw as Record<string, unknown>;
}

interface Contract {
  name: string;
  schema: ZodType;
  file: string;
  generated: string;
  /** A field holding a ULID, and one holding a closed enum. */
  ulidField: string;
  enumField: string;
}

const CONTRACTS: Contract[] = [
  {
    name: 'HarnessEvent',
    schema: HarnessEvent,
    file: 'harness-event.json',
    generated: 'harness-event.ts',
    ulidField: 'id',
    enumField: 'source',
  },
  {
    name: 'Task',
    schema: Task,
    file: 'task.json',
    generated: 'task.ts',
    ulidField: 'id',
    enumField: 'state',
  },
  {
    name: 'Approval',
    schema: Approval,
    file: 'approval.json',
    generated: 'approval.ts',
    ulidField: 'request_id',
    enumField: 'status',
  },
];

describe.each(CONTRACTS)('$name', (contract) => {
  const sample = (): Record<string, unknown> => loadSample(contract.file);
  const rejects = (over: Record<string, unknown>): boolean =>
    !contract.schema.safeParse({ ...sample(), ...over }).success;

  it('accepts its wire sample', () => {
    const result = contract.schema.safeParse(sample());
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it('rejects an unknown field, so a typo cannot pass silently', () => {
    expect(rejects({ surprise: 1 })).toBe(true);
  });

  it('rejects a schema_version it was not generated for', () => {
    expect(rejects({ schema_version: 2 })).toBe(true);
  });

  it('rejects a lowercase ULID', () => {
    expect(rejects({ [contract.ulidField]: 'lowercase0123456789abcdef' })).toBe(true);
  });

  it('rejects a ULID using an excluded Crockford letter', () => {
    // I, L, O and U are not in the alphabet; a 26-character string of the right
    // shape still has to fail, or the pattern is not doing its job.
    expect(rejects({ [contract.ulidField]: '01JQBX7Y8ZABCDEFGHIKMNPQRS' })).toBe(true);
  });

  it('rejects a value outside its enum', () => {
    expect(rejects({ [contract.enumField]: 'not-a-member' })).toBe(true);
  });

  it('rejects a missing required field', () => {
    const incomplete = sample();
    delete incomplete[contract.ulidField];
    expect(contract.schema.safeParse(incomplete).success).toBe(false);
  });

  it('is generated without any, which the generator substitutes away', () => {
    const code = readFileSync(join(GENERATED, contract.generated), 'utf8');
    expect(code).not.toContain('z.any()');
  });
});

describe('HarnessEvent payload', () => {
  it('carries arbitrary JSON through', () => {
    const sample = loadSample('harness-event.json');
    const parsed = HarnessEvent.parse({ ...sample, payload: { nested: { deep: [1, 'two'] } } });
    expect(parsed.payload).toEqual({ nested: { deep: [1, 'two'] } });
  });

  it('is an object, not a scalar', () => {
    const sample = loadSample('harness-event.json');
    expect(HarnessEvent.safeParse({ ...sample, payload: 'a string' }).success).toBe(false);
  });
});

describe('Task', () => {
  it('accepts a Windows worktree path containing spaces', () => {
    const parsed = Task.parse(loadSample('task.json'));
    expect(parsed.worktree_path).toContain('My Projects');
  });

  it('rejects an abbreviated base_sha', () => {
    const sample = loadSample('task.json');
    expect(Task.safeParse({ ...sample, base_sha: '4f8c2b1' }).success).toBe(false);
  });
});

describe('Approval', () => {
  it('rejects tier 0 and tier 3, which never produce a record', () => {
    const sample = loadSample('approval.json');
    expect(Approval.safeParse({ ...sample, tier: 0 }).success).toBe(false);
    expect(Approval.safeParse({ ...sample, tier: 3 }).success).toBe(false);
  });
});

describe('generated types', () => {
  it('are importable as types and describe the samples', () => {
    const event: HarnessEventType = HarnessEvent.parse(loadSample('harness-event.json'));
    const task: TaskType = Task.parse(loadSample('task.json'));
    const approval: ApprovalType = Approval.parse(loadSample('approval.json'));
    expect([event.schema_version, task.schema_version, approval.schema_version]).toEqual([1, 1, 1]);
  });
});
