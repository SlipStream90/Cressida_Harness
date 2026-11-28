// Import-graph gates. Enforces the module boundaries in CLAUDE.md and
// ARCHITECTURE.md §5: domain/ and orchestrator/ stay pure, side effects stay
// in effects/, and contracts depend on nothing in the workspace.
//
// Rules for directories that do not exist yet are inert, not wrong: they fail
// the moment the first import crosses a boundary.

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular imports (ARCHITECTURE.md §17: no new import cycles).',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'domain-is-pure',
      severity: 'error',
      comment: 'domain/ holds types and state machines only: no I/O, no infrastructure.',
      from: { path: '^packages/server/src/domain/' },
      to: {
        path: '^packages/server/src/(api|store|effects|supervisor|providers|pybridge|notify|gate|hardware|rl-log)/',
      },
    },
    {
      name: 'orchestrator-is-a-pure-decider',
      severity: 'error',
      comment: 'orchestrator/ maps (command, state) to events + outbox rows. Nothing else.',
      from: { path: '^packages/server/src/orchestrator/' },
      to: {
        path: '^packages/server/src/(api|store|effects|supervisor|providers|pybridge|notify|gate|hardware)/',
      },
    },
    {
      name: 'contracts-depend-on-nothing',
      severity: 'error',
      comment: 'packages/contracts is generated from JSON Schema and stands alone.',
      from: { path: '^packages/contracts/' },
      to: { path: '^packages/(server|web)/' },
    },
    {
      name: 'web-does-not-import-the-server',
      severity: 'error',
      from: { path: '^packages/web/' },
      to: { path: '^packages/server/' },
    },
    {
      name: 'no-dev-dep-in-production-code',
      severity: 'error',
      from: { path: '^packages/.+/src/', pathNot: '\\.(test|spec)\\.tsx?$' },
      to: { dependencyTypes: ['npm-dev'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(dist|node_modules)/' },
    // swc, not tsc: TypeScript 7.0's API lacks what dependency-cruiser needs
    // (it supports <7.0.0 || >=7.1.0). ARCHITECTURE.md ADR-001c.
    parser: 'swc',
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'require'] },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
