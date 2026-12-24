import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'android', 'playwright-report', 'test-results'] },
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    // src/core is the portable heart of the app: plain data in, plain data out.
    // Keeping it free of React, Konva, storage and UI is what makes it testable and reusable.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['react', 'react-dom', 'konva', 'react-konva', 'zustand', 'idb', 'jszip'],
          patterns: [
            {
              regex: '^@/(?!core)',
              message: 'src/core may only import from src/core. See docs/ARCHITECTURE.md.',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage'],
    },
  },
)
