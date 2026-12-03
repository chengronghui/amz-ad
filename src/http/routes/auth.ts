import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AuthService } from '../../auth/service.js';
import type { AppConfig } from '../../config.js';

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

function sessionToken(request: FastifyRequest, config: AppConfig): string | undefined {
  const cookies = request.cookies as Record<string, string | undefined>;
  return cookies[config.SESSION_COOKIE_NAME];
}

function publicUser(user: { id: string; username: string; displayName?: string }) {
  return { id: user.id, username: user.username, displayName: user.displayName ?? user.username };
}

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: { config: AppConfig; authService: AuthService },
): void {
  const { config, authService } = deps;

  app.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_request', details: parsed.error.flatten() });
    }

    const result = await authService.login(parsed.data.username, parsed.data.password);
    if (!result) {
      return reply.code(401).send({ error: 'invalid_credentials' });
    }

    reply.setCookie(config.SESSION_COOKIE_NAME, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      path: '/',
      maxAge: config.sessionTtlDays * 86_400,
    });

    return { user: publicUser(result.user), expiresAt: result.expiresAt.toISOString() };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const token = sessionToken(request, config);
    if (token) await authService.logout(token);
    reply.clearCookie(config.SESSION_COOKIE_NAME, { path: '/' });
    return reply.code(204).send();
  });

  app.get('/api/auth/me', async (request: FastifyRequest, reply: FastifyReply) => {
    const token = sessionToken(request, config);
    if (!token) return reply.code(401).send({ error: 'unauthenticated' });
    const user = await authService.authenticate(token);
    if (!user) return reply.code(401).send({ error: 'unauthenticated' });
    return { user: publicUser(user) };
  });
}
