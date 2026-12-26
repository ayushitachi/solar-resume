import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist', '.wrangler']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      // Used where an element or key is known to exist, because it is in index.html or in src/content.
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
);
