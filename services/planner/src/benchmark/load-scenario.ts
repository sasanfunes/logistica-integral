import { readFileSync } from 'node:fs';
import { type Scenario, scenarioSchema } from './scenario-schema';

export function loadScenario(path: string): Scenario {
  return scenarioSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

export const DEFAULT_SCENARIO_PATH = new URL('./scenarios/cortes-h0b.json', import.meta.url);
