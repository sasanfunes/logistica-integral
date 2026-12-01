import { SolverError } from '../../domain';
import { HttpTimeoutError, type HttpTransport } from '../../http/transport';
import type { HereProblem } from './problem';

export interface HereTourPlanningApi {
  solve(problem: HereProblem): Promise<unknown>;
}

const ENDPOINT = 'https://tourplanning.hereapi.com/v3/problems';

/** Synchronous solve. HERE takes the API key as a query parameter (redacted in recordings). */
export class HereTourPlanningClient implements HereTourPlanningApi {
  constructor(
    private readonly transport: HttpTransport,
    private readonly apiKey: string,
  ) {}

  async solve(problem: HereProblem): Promise<unknown> {
    let res;
    try {
      res = await this.transport.send({
        method: 'POST',
        url: `${ENDPOINT}?apiKey=${encodeURIComponent(this.apiKey)}`,
        headers: {},
        body: problem,
        timeoutMs: (problem.configuration.termination.maxTime + 45) * 1000,
      });
    } catch (err) {
      if (err instanceof HttpTimeoutError)
        throw new SolverError('timeout', 'HERE no respondió a tiempo.');
      throw new SolverError('network', 'No se pudo conectar con HERE Tour Planning.', String(err));
    }
    if (res.status === 200) return res.body;
    if (res.status === 401 || res.status === 403)
      throw new SolverError('auth', 'HERE rechazó la llave.', res.body);
    if (res.status === 429)
      throw new SolverError('quota', 'Límite de solicitudes de HERE.', res.body);
    if (res.status === 400)
      throw new SolverError('invalid_request', 'HERE rechazó el problema.', res.body);
    throw new SolverError('provider_error', `Error de HERE (${res.status}).`, res.body);
  }
}
