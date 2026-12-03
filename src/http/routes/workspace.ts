import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../../config.js';
import type { AuthService } from '../../auth/service.js';
import type { WorkspaceService } from '../../services/workspace.js';

const thresholdSchema = z.object({ key: z.string().min(1).max(120), value: z.unknown() });
const diagnosticSchema = z.object({ asin: z.string().regex(/^B0[A-Z0-9]{8}$/i), marketplace: z.string().default('US') });
const batchSchema = z.object({ action: z.enum(['approve', 'ignore']), ids: z.array(z.string().min(1)).min(1).max(100) });

function getToken(request: FastifyRequest, config: AppConfig): string | undefined {
  return (request.cookies as Record<string, string | undefined>)[config.SESSION_COOKIE_NAME];
}

async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
  config: AppConfig,
  auth: AuthService,
) {
  const token = getToken(request, config);
  if (!token) {
    await reply.code(401).send({ error: 'unauthenticated' });
    return null;
  }
  const user = await auth.authenticate(token);
  if (!user) {
    await reply.code(401).send({ error: 'unauthenticated' });
    return null;
  }
  return user;
}

export function registerWorkspaceRoutes(
  app: FastifyInstance,
  deps: { config: AppConfig; authService: AuthService; workspace: WorkspaceService },
): void {
  const { config, authService, workspace } = deps;
  const guard = (handler: (request: FastifyRequest, reply: FastifyReply, user: { id: string; username: string }) => unknown) =>
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = await authenticate(request, reply, config, authService);
      if (!user) return reply;
      return handler(request, reply, user);
    };

  app.get('/api/dashboard', guard(() => workspace.getOverview()));

  app.get('/api/proposals', guard((request) => {
    const query = request.query as { status?: string };
    const status = ['pending', 'processed', 'ignored'].includes(query.status ?? '') ? query.status : 'pending';
    return { items: workspace.listProposals(status) };
  }));

  app.post('/api/proposals/:id/approve', guard((request, reply, user) => {
    const { id } = request.params as { id: string };
    const changed = workspace.transitionProposal(id, 'approve', user.id);
    if (!changed) return reply.code(409).send({ error: 'proposal_not_pending' });
    return { id, status: 'manual_adopted' };
  }));

  app.post('/api/proposals/:id/ignore', guard((request, reply, user) => {
    const { id } = request.params as { id: string };
    const changed = workspace.transitionProposal(id, 'ignore', user.id);
    if (!changed) return reply.code(409).send({ error: 'proposal_not_pending' });
    return { id, status: 'ignored' };
  }));

  app.post('/api/proposals/batch', guard((request, reply, user) => {
    const parsed = batchSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    const results = parsed.data.ids.map((id) => ({
      id,
      changed: workspace.transitionProposal(id, parsed.data.action, user.id),
    }));
    return { results, changedCount: results.filter((result) => result.changed).length };
  }));

  app.get('/api/search-terms', guard((request) => {
    const query = request.query as { days?: string; q?: string };
    const days = Number(query.days ?? 7);
    return { items: workspace.getSearchTerms({ days, query: query.q }) };
  }));

  app.get('/api/ads/tabs', guard(() => workspace.getAdsTabs()));
  app.get('/api/ads/campaigns', guard(() => ({ items: workspace.getCampaigns() })));
  app.get('/api/knowledge', guard(() => ({ items: workspace.getKnowledge() })));
  app.get('/api/listing', guard(() => workspace.getListingSummary()));

  app.post('/api/listing/diagnostics', guard((request, reply) => {
    const parsed = diagnosticSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.flatten() });
    return reply.code(202).send(workspace.createDiagnosis(parsed.data.asin, parsed.data.marketplace));
  }));

  app.get('/api/settings', guard(() => ({
    thresholds: workspace.getSettings(),
    executorEnabled: workspace.isExecutorEnabled(),
    syncLogs: workspace.getSyncLogs(),
  })));

  app.put('/api/settings/threshold', guard((request, reply, user) => {
    const parsed = thresholdSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    workspace.saveThreshold(parsed.data.key, parsed.data.value, user.id);
    return { key: parsed.data.key, value: parsed.data.value };
  }));

  app.post('/api/settings/executor', guard((request, reply, user) => {
    const body = request.body as { enabled?: unknown; confirm?: unknown };
    if (typeof body.enabled !== 'boolean' || body.confirm !== true) {
      return reply.code(400).send({ error: 'confirmation_required' });
    }
    workspace.setExecutorEnabled(body.enabled, user.id);
    return { enabled: workspace.isExecutorEnabled(), externalExecution: false };
  }));

  app.post('/api/sync/mock', guard(async () => ({ result: await workspace.syncMockData() })));
}
