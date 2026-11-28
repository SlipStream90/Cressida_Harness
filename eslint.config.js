import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Untyped linting only: typescript-eslint supports TypeScript >=4.8.4 <6.1.0
// and this project is pinned to 7.x (ARCHITECTURE.md ADR-001c). Type safety
// comes from `tsc --strict` and zod at the boundaries, not from ESLint.
// Thresholds back the quality targets in ARCHITECTURE.md §17.

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', 'python/**', '**/*.tsbuildinfo'],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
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
