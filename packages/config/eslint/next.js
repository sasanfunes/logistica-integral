// Flat ESLint config for Next.js apps (App Router).
import nextPlugin from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import { createBaseConfig } from './base.js';

/**
 * @param {{ tsconfigRootDir: string, ignores?: string[] }} options
 */
export function createNextConfig(options) {
  return [
    ...createBaseConfig(options),
    {
      languageOptions: { globals: { ...globals.browser } },
      plugins: {
        '@next/next': nextPlugin,
        'react-hooks': reactHooks,
      },
      rules: {
        ...nextPlugin.configs.recommended.rules,
        ...nextPlugin.configs['core-web-vitals'].rules,
        ...reactHooks.configs.recommended.rules,
      },
    },
  ];
}
