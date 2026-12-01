import { GoogleAuth } from 'google-auth-library';
import { SolverError } from '../../domain';
import { HttpTimeoutError, type HttpTransport } from '../../http/transport';
import type { GoogleRequest } from './request';

export interface AccessTokenProvider {
  getAccessToken(): Promise<string>;
}

/**
 * Application Default Credentials: a service account key file (GOOGLE_APPLICATION_CREDENTIALS),
 * Workload Identity Federation (e.g. GitHub Actions) or the Cloud Run service account.
 * The API accepts OAuth 2.0 only (no API keys).
 */
export function adcTokenProvider(): AccessTokenProvider {
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
  return {
    async getAccessToken() {
      const token = await auth.getAccessToken();
      if (!token) throw new SolverError('auth', 'No se obtuvo token de acceso de Google.');
      return token;
    },
  };
}

export interface GoogleOptimizeClient {
  optimizeTours(request: GoogleRequest): Promise<unknown>;
}

const ENDPOINT = 'https://routeoptimization.googleapis.com/v1';

export class GoogleRouteOptimizationClient implements GoogleOptimizeClient {
  constructor(
    private readonly transport: HttpTransport,
    private readonly tokens: AccessTokenProvider,
    private readonly projectId: string,
  ) {}

  async optimizeTours(request: GoogleRequest): Promise<unknown> {
    const solveS = Number(request.timeout.replace('s', ''));
    const token = await this.tokens.getAccessToken();
    let res;
    try {
      res = await this.transport.send({
        method: 'POST',
        url: `${ENDPOINT}/projects/${this.projectId}:optimizeTours`,
        headers: {
          authorization: `Bearer ${token}`,
          // REST default deadline is 60 s; allow the solve time plus network margin.
          'x-server-timeout': String(solveS + 30),
        },
        body: request,
        timeoutMs: (solveS + 45) * 1000,
      });
    } catch (err) {
      if (err instanceof HttpTimeoutError)
        throw new SolverError('timeout', 'Google no respondió a tiempo.');
      throw new SolverError(
        'network',
        'No se pudo conectar con Google Route Optimization.',
        String(err),
      );
    }
    if (res.status === 200) return res.body;
    if (res.status === 401 || res.status === 403) {
      throw new SolverError('auth', 'Google rechazó las credenciales.', res.body);
    }
    if (res.status === 429) throw new SolverError('quota', 'Cuota de Google agotada.', res.body);
    if (res.status === 400)
      throw new SolverError('invalid_request', 'Google rechazó la solicitud.', res.body);
    if (res.status === 504) throw new SolverError('timeout', 'Google excedió el tiempo.', res.body);
    throw new SolverError('provider_error', `Error de Google (${res.status}).`, res.body);
  }
}
