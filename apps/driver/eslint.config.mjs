import { createReactConfig } from '@li/config/eslint/react';

export default createReactConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: ['jest.config.js', 'babel.config.js', 'metro.config.js'],
});
