import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Untyped linting only. typescript-eslint reads the classic TypeScript 6 API,
// which this project installs under the `typescript` alias purely for tooling;
// `tsc -b` runs the native 7.x from `@typescript/native` (ARCHITECTURE.md
// ADR-001c). Type safety comes from `tsc --strict` and zod at the boundaries,
// not from ESLint. Thresholds back the quality targets in ARCHITECTURE.md §17.

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'python/**',
      '**/*.tsbuildinfo',
      // Generated from packages/contracts/schemas and never edited by hand, so
      // style rules have nothing to act on here. `pnpm contracts:check` is what
      // guards these files; typecheck still covers them.
      'packages/contracts/src/generated/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    // Tool configs are CommonJS; without this `module` reads as undefined.
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly', __dirname: 'readonly' },
    },
  },
  {
    // Codegen scripts run in Node, not a browser.
    files: ['**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly' },
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      complexity: ['error', { max: 10 }],
      'max-depth': ['error', 3],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      eqeqeq: ['error', 'always'],
      'no-console': 'error',
      'no-param-reassign': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSAsExpression > TSUnknownKeyword',
          message: 'Casting through unknown defeats strict typing (CLAUDE.md).',
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
);
