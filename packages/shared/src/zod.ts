// Single Zod entry point for the monorepo: configures Spanish error messages once.
// Every package must import `z` from '@li/shared' (not from 'zod') so user-facing
// validation errors are always in Spanish.
import { z } from 'zod';

z.config(z.locales.es());

export { z };
