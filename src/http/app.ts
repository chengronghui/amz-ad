import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AuthService } from '../auth/service.js';
import type { AppConfig } from '../config.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerWorkspaceRoutes } from './routes/workspace.js';
import type { WorkspaceService } from '../services/workspace.js';

export interface AppDependencies {
  config: AppConfig;
  authService: AuthService;
  workspace: WorkspaceService;
}

export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    logger: deps.config.NODE_ENV !== 'test',
  });

  await app.register(helmet);
  await app.register(cookie);

  app.get('/health', async () => ({ ok: true }));

  registerAuthRoutes(app, deps);
  registerWorkspaceRoutes(app, deps);

  const webRoot = resolve(process.cwd(), 'dist/web');
  if (existsSync(webRoot)) {
    await app.register(fastifyStatic, { root: webRoot, prefix: '/', wildcard: false, index: false });
    app.get('/', async (_request, reply) => reply.sendFile('index.html'));
  }

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    app.log.error(error);
    const statusCode = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    return reply.code(statusCode).send({ error: 'internal_error' });
  });

  return app;
}
