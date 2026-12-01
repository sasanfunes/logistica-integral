// Flat ESLint config for React / React Native packages.
import reactHooks from 'eslint-plugin-react-hooks';
import { createBaseConfig } from './base.js';

/**
 * @param {{ tsconfigRootDir: string, ignores?: string[] }} options
 */
export function createReactConfig(options) {
  return [
    ...createBaseConfig(options),
    {
      plugins: { 'react-hooks': reactHooks },
      rules: { ...reactHooks.configs.recommended.rules },
    },
  ];
}
