import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { MockAdsAdapter } from '../adapters/mock/ads.js';
import { MockErpAdapter, MockLlmAdapter } from '../adapters/mock/external.js';
import { prototypeData } from '../adapters/mock/prototype-data.js';
import { exactNegativeCandidates } from '../rules/negative-keywords.js';
import type { SearchTermRow } from '../rules/negative-keywords.js';

const TENANT_ID = '1c2a0000-0000-4000-8000-000000000001';
export const MOCK_STORE_ID = '1c2a0000-0000-4000-8000-000000000002';
const MARKETPLACE = 'US';

interface ProposalRow {
  id: string;
  type: string;
  asin: string;
  scope: string;
  value: string;
  action: string;
  status: string;
  evidence: string;
  ai_reason: string | null;
  execution_objects: string;
  created_at: string;
  expires_at: string | null;
}

interface SearchRow {
  date: string;
  campaign_id: string;
  campaign_name: string | null;
  ad_group_id: string;
  ad_group_name: string | null;
  target_id: string;
  target_text: string | null;
  match_type: string | null;
  search_term: string;
  impressions: number;
  clicks: number;
  spend: number;
  orders: number;
  sales: number;
}

export class WorkspaceService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly ads = new MockAdsAdapter(),
    private readonly erp = new MockErpAdapter(),
    private readonly llm = new MockLlmAdapter(),
  ) {}

  async initialize(): Promise<void> {
    this.seedStore();
    this.seedCampaignEntities();
    this.seedKnowledgeAndSettings();
    await this.seedProposals();
    this.seedIgnoredProposals();
    await this.syncMockData();
  }

  private seedStore(): void {
    const exists = this.db.prepare('SELECT id FROM store_authorizations WHERE id = ?').get(MOCK_STORE_ID);
    if (exists) return;
    this.db.prepare(`
      INSERT INTO store_authorizations
        (id, tenant_id, store_alias, auth_type, region, seller_id, lingxing_sid,
         encrypted_refresh_token, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      MOCK_STORE_ID,
      TENANT_ID,
      '北辰家居 US（Mock）',
      'ads',
      'NA',
      'MOCK-SELLER-US',
      'mock-sid-1',
      'mock-token-not-a-real-secret',
      'active',
      'system',
    );
    this.db.prepare(`
      INSERT INTO marketplaces
        (id, store_authorization_id, marketplace_id, country, currency, timezone, sync_enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), MOCK_STORE_ID, MARKETPLACE, 'US', 'USD', 'America/Los_Angeles', 1);
  }

  private seedCampaignEntities(): void {
    const exists = this.db.prepare(
      "SELECT id FROM ads_entities WHERE store_authorization_id = ? AND entity_type = 'campaign' LIMIT 1",
    ).get(MOCK_STORE_ID);
    if (exists) return;
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO ads_entities
        (id, tenant_id, store_authorization_id, marketplace, entity_type, amazon_id, name,
         status, daily_budget, bidding_strategy, ad_type, synced_at, raw_json)
      VALUES (?, ?, ?, ?, 'campaign', ?, ?, ?, ?, ?, 'SP', ?, '{}')
    `);
    for (const [name, campaign] of Object.entries(prototypeData.CAMPAIGNS)) {
      insert.run(
        randomUUID(),
        TENANT_ID,
        MOCK_STORE_ID,
        MARKETPLACE,
        campaign.id,
        name,
        campaign.status,
        Number(campaign.budget.replace(/[^\d.]/g, '')) || 50,
        campaign.strategy,
        new Date().toISOString(),
      );
    }
  }

  private seedKnowledgeAndSettings(): void {
    const thresholds = {
      'negative.exact.minClicks': 20,
      'negative.exact.lowCvr': 0.02,
      'negative.phrase.minClicks': 100,
      'bidding.reducePct': 0.1,
      'bidding.bidFloor': 0.15,
      'budget.floor': 5,
      'cpa.overallNetProfitRate': 0.1,
      'cpa.adOrderTargetProfitRate': 0,
    };
    const insertThreshold = this.db.prepare(`
      INSERT OR IGNORE INTO global_thresholds (key, value, updated_at, updated_by)
      VALUES (?, ?, ?, 'system')
    `);
    for (const [key, value] of Object.entries(thresholds)) {
      insertThreshold.run(key, JSON.stringify(value), new Date().toISOString());
    }
    insertThreshold.run('runtime.executor_enabled', JSON.stringify(false), new Date().toISOString());

    const knowledgeExists = this.db
      .prepare('SELECT id FROM kb_knowledge_bases WHERE id = ?')
      .get('mock-kb-1');
    if (!knowledgeExists) {
      this.db.prepare(`
        INSERT INTO kb_knowledge_bases
          (id, tenant_id, store_authorization_id, marketplace, name, own_asins, primary_asins,
           competitor_asins, threshold_overrides, manual_core_words, allowlist, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, 'system')
      `).run(
        'mock-kb-1',
        TENANT_ID,
        MOCK_STORE_ID,
        MARKETPLACE,
        String(prototypeData.KB_PRODUCTS[0]?.name ?? 'Mock 产品知识库'),
        JSON.stringify(prototypeData.KB_PRODUCTS.map((item) => item.asin)),
        JSON.stringify([prototypeData.KB_PRODUCTS[0]?.asin ?? 'B0F2K8M1Q7']),
        JSON.stringify([]),
        JSON.stringify([]),
        JSON.stringify(['hurricane shutters']),
      );
    }
  }

  async syncMockData(): Promise<{ searchRows: number; orders: number; sales: number }> {
    const date = new Date().toISOString().slice(0, 10);
    const rows = await this.ads.getSearchTermRows(MOCK_STORE_ID, MARKETPLACE, date);
    const summary = await this.erp.getDailySummary(MOCK_STORE_ID, MARKETPLACE, date);
    const insertSearch = this.db.prepare(`
      INSERT OR IGNORE INTO ads_search_term_daily
        (tenant_id, store_authorization_id, marketplace, date, campaign_id, campaign_name,
         ad_group_id, ad_group_name, target_id, target_text, match_type, search_term,
         is_asin_traffic, impressions, clicks, spend, orders, sales)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
    `);
    const insertCampaign = this.db.prepare(`
      INSERT OR IGNORE INTO ads_campaign_daily
        (tenant_id, store_authorization_id, marketplace, date, campaign_id, campaign_name,
         impressions, clicks, spend, orders, sales)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      for (const row of rows) {
        insertSearch.run(
          TENANT_ID,
          MOCK_STORE_ID,
          MARKETPLACE,
          row.date,
          row.campaignId,
          row.campaignName,
          row.adGroupId,
          row.adGroupName,
          row.targetId,
          row.targetText,
          row.matchType,
          row.searchTerm,
          row.impressions,
          row.clicks,
          row.spend,
          row.orders,
          row.sales,
        );
        insertCampaign.run(
          TENANT_ID,
          MOCK_STORE_ID,
          MARKETPLACE,
          row.date,
          row.campaignId,
          row.campaignName,
          row.impressions,
          row.clicks,
          row.spend,
          row.orders,
          row.sales,
        );
      }
      this.db.prepare(`
        INSERT OR IGNORE INTO erp_total_orders_daily
          (tenant_id, store_authorization_id, marketplace, date, total_orders, total_units,
           total_sales, allocated, currency, source)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'mock')
      `).run(TENANT_ID, MOCK_STORE_ID, MARKETPLACE, date, summary.totalOrders, summary.totalOrders, summary.totalSales, summary.currency);
      this.db.prepare(`
        INSERT INTO ads_sync_logs
          (id, worker, action, store_authorization_id, marketplace, started_at, finished_at,
           report_count, row_count, success, error)
        VALUES (?, 'mock-worker', 'mock_sync', ?, ?, ?, ?, 1, ?, 1, NULL)
      `).run(randomUUID(), MOCK_STORE_ID, MARKETPLACE, new Date().toISOString(), new Date().toISOString(), rows.length);
      this.db.exec('COMMIT;');
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
    this.generateRuleProposals();
    return { searchRows: rows.length, orders: summary.totalOrders, sales: summary.totalSales };
  }

  private generateRuleProposals(): void {
    const rawRows = this.db.prepare(`
      SELECT search_term, campaign_id, campaign_name, ad_group_id, ad_group_name, clicks, spend, orders, sales
      FROM ads_search_term_daily WHERE store_authorization_id = ?
    `).all(MOCK_STORE_ID) as Array<{
      search_term: string;
      campaign_id: string;
      campaign_name: string | null;
      ad_group_id: string;
      ad_group_name: string | null;
      clicks: number;
      spend: number;
      orders: number;
      sales: number;
    }>;
    const candidates = exactNegativeCandidates(rawRows.map((row) => ({
      searchTerm: row.search_term,
      campaignId: row.campaign_id,
      campaignName: row.campaign_name ?? undefined,
      adGroupId: row.ad_group_id,
      adGroupName: row.ad_group_name ?? undefined,
      clicks: Number(row.clicks),
      spend: Number(row.spend),
      orders: Number(row.orders),
      sales: Number(row.sales),
    })));
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO change_orders
        (id, tenant_id, store_authorization_id, marketplace, type, asin, scope, value, action,
         object_level, execution_objects, current_value, proposed_value, evidence, ai_reason,
         relevance, relevance_source, status, expires_at, round)
      VALUES (?, ?, ?, ?, 'negative', ?, 'exact', ?, 'negative_exact', 'ad_group', ?, '{}', '{}', ?, ?,
        'unknown', 'rule', 'pending', ?, 1)
    `);
    for (const candidate of candidates) {
      insert.run(
        `rule-${randomUUID()}`,
        TENANT_ID,
        MOCK_STORE_ID,
        MARKETPLACE,
        'B0F2K8M1Q7',
        candidate.term,
        JSON.stringify(candidate.targets),
        JSON.stringify({ clicks: candidate.clicks, spend: candidate.spend, orders: candidate.orders, urgency: candidate.urgency }),
        candidate.reason,
        new Date(Date.now() + 7 * 86_400_000).toISOString(),
      );
    }
  }

  async seedProposals(): Promise<void> {
    const count = this.db.prepare("SELECT COUNT(*) AS count FROM change_orders WHERE status = 'pending'").get() as { count: number };
    if (count.count > 0) return;
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO change_orders
        (id, tenant_id, store_authorization_id, marketplace, type, asin, scope, value, action,
         object_level, execution_objects, current_value, proposed_value, evidence, ai_reason,
         relevance, relevance_source, status, expires_at, round)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', '{}', ?, ?, ?, 'mock', 'pending', ?, 1)
    `);
    for (const proposal of prototypeData.PROPOSAL_SEED) {
      const phrase = proposal.type.includes('词组');
      const sameTerm = proposal.type.includes('同词');
      const candidate = {
        term: proposal.term,
        clicks: proposal.clicks,
        spend: proposal.spend,
        orders: proposal.orders,
      };
      const aiReason = await this.llm.explainProposal(proposal.term, candidate);
      insert.run(
        proposal.id,
        TENANT_ID,
        MOCK_STORE_ID,
        MARKETPLACE,
        'negative',
        proposal.asin,
        sameTerm ? `same_term:${proposal.scope}` : phrase ? 'phrase' : 'exact',
        proposal.term,
        phrase ? 'negative_phrase' : 'negative_exact',
        phrase ? 'campaign' : 'ad_group',
        JSON.stringify([{ scope: proposal.scope, scopeSub: proposal.scopeSub }]),
        JSON.stringify({ clicks: proposal.clicks, spend: proposal.spend, orders: proposal.orders, urgency: proposal.urgency, product: proposal.product, setting: proposal.setting }),
        aiReason,
        new Date(Date.now() + 7 * 86_400_000).toISOString(),
      );
    }
  }

  private seedIgnoredProposals(): void {
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO change_orders
        (id, tenant_id, store_authorization_id, marketplace, type, asin, scope, value, action,
         object_level, execution_objects, current_value, proposed_value, evidence, ai_reason,
         relevance, relevance_source, status, expires_at, handler, handled_at, round)
      VALUES (?, ?, ?, ?, 'negative', ?, 'exact', ?, 'negative_exact', 'ad_group', '[]', '{}', '{}', ?, ?,
        'unknown', 'mock', 'ignored', ?, 'mock-user', ?, 1)
    `);
    for (const item of prototypeData.IGNORED_ARCHIVE) {
      insert.run(
        item.id ?? `ignored-${randomUUID()}`,
        TENANT_ID,
        MOCK_STORE_ID,
        MARKETPLACE,
        'B0F2K8M1Q7',
        item.term ?? 'prototype ignored keyword',
        JSON.stringify({ source: 'prototype-seed' }),
        item.reason ?? 'prototype ignored seed',
        new Date(Date.now() - 86_400_000).toISOString(),
        new Date(Date.now() - 86_400_000).toISOString(),
      );
    }
  }

  getOverview(): Record<string, unknown> {
    const date = new Date().toISOString().slice(0, 10);
    const totals = this.db.prepare(`
      SELECT COALESCE(SUM(spend), 0) AS spend, COALESCE(SUM(orders), 0) AS orders,
             COALESCE(SUM(sales), 0) AS sales, COALESCE(SUM(clicks), 0) AS clicks
      FROM ads_search_term_daily WHERE store_authorization_id = ?
        AND date >= date(?, '-6 day') AND date <= ?
    `).get(MOCK_STORE_ID, date, date) as { spend: number; orders: number; sales: number; clicks: number };
    const previous = this.db.prepare(`
      SELECT COALESCE(SUM(spend), 0) AS spend, COALESCE(SUM(orders), 0) AS orders
      FROM ads_search_term_daily WHERE store_authorization_id = ?
        AND date >= date(?, '-13 day') AND date < date(?, '-6 day')
    `).get(MOCK_STORE_ID, date, date) as { spend: number; orders: number };
    const totalOrders = this.db.prepare(`
      SELECT COALESCE(SUM(total_orders), 0) AS orders, COALESCE(SUM(total_sales), 0) AS sales
      FROM erp_total_orders_daily WHERE store_authorization_id = ? AND date >= date(?, '-6 day')
    `).get(MOCK_STORE_ID, date) as { orders: number; sales: number };
    const pending = this.db.prepare("SELECT COUNT(*) AS count FROM change_orders WHERE status = 'pending'").get() as { count: number };
    const tacos = this.db.prepare('SELECT COALESCE(SUM(spend), 0) AS spend FROM ads_non_sp_sku_cost_daily WHERE store_authorization_id = ?').get(MOCK_STORE_ID) as { spend: number };
    return {
      date,
      currency: 'USD',
      spend: totals.spend,
      orders: totals.orders,
      sales: totals.sales,
      cpa: totals.orders ? totals.spend / totals.orders : null,
      acos: totals.sales ? totals.spend / totals.sales : null,
      tacos: totalOrders.sales ? (totals.spend + tacos.spend) / totalOrders.sales : null,
      totalOrders: totalOrders.orders,
      totalSales: totalOrders.sales,
      clicks: totals.clicks,
      pendingProposals: pending.count,
      previousSpend: previous.spend,
      previousOrders: previous.orders,
      store: { id: MOCK_STORE_ID, name: '北辰家居 US（Mock）', marketplace: MARKETPLACE },
      mock: true,
    };
  }

  listProposals(status = 'pending'): Array<Record<string, unknown>> {
    let where = "WHERE status = 'pending'";
    if (status === 'processed') where = "WHERE status IN ('manual_adopted', 'effective', 'failed', 'rolled_back')";
    if (status === 'ignored') where = "WHERE status IN ('ignored', 'expired')";
    const rows = this.db.prepare(`SELECT * FROM change_orders ${where} ORDER BY created_at DESC`).all() as unknown as ProposalRow[];
    return rows.map((row) => {
      const evidence = JSON.parse(row.evidence || '{}') as Record<string, unknown>;
      return {
        id: row.id,
        term: row.value,
        type: row.action,
        status: row.status,
        scope: row.scope,
        asin: row.asin,
        clicks: evidence.clicks ?? 0,
        spend: evidence.spend ?? 0,
        orders: evidence.orders ?? 0,
        urgency: evidence.urgency ?? 'observe',
        reason: row.ai_reason,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
      };
    });
  }

  transitionProposal(id: string, action: 'approve' | 'ignore', actor: string): boolean {
    const nextStatus = action === 'approve' ? 'manual_adopted' : 'ignored';
    const result = this.db.prepare(`
      UPDATE change_orders SET status = ?, handler = ?, handled_at = ?, updated_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(nextStatus, actor, new Date().toISOString(), new Date().toISOString(), id);
    return result.changes > 0;
  }

  getSearchTerms(options: { days?: number; query?: string } = {}): Array<Record<string, unknown>> {
    const days = [7, 14, 30].includes(options.days ?? 7) ? options.days ?? 7 : 7;
    const rows = this.db.prepare(`
      SELECT date, campaign_id, campaign_name, ad_group_id, ad_group_name, target_id, target_text,
             match_type, search_term, impressions, clicks, spend, orders, sales
      FROM ads_search_term_daily
      WHERE store_authorization_id = ? AND date >= date('now', ?)
      ORDER BY spend DESC
    `).all(MOCK_STORE_ID, `-${days - 1} day`) as unknown as SearchRow[];
    const grouped = new Map<string, { term: string; impressions: number; clicks: number; spend: number; orders: number; sales: number; children: SearchRow[] }>();
    for (const row of rows) {
      if (options.query && !row.search_term.toLowerCase().includes(options.query.toLowerCase())) continue;
      const item = grouped.get(row.search_term) ?? {
        term: row.search_term,
        impressions: 0,
        clicks: 0,
        spend: 0,
        orders: 0,
        sales: 0,
        children: [],
      };
      item.impressions += Number(row.impressions);
      item.clicks += Number(row.clicks);
      item.spend += Number(row.spend);
      item.orders += Number(row.orders);
      item.sales += Number(row.sales);
      item.children.push(row);
      grouped.set(row.search_term, item);
    }
    return [...grouped.values()]
      .sort((a, b) => b.spend - a.spend)
      .map((item) => ({
        ...item,
        ctr: item.impressions ? item.clicks / item.impressions : null,
        cvr: item.clicks ? item.orders / item.clicks : null,
        cpa: item.orders ? item.spend / item.orders : null,
        acos: item.sales ? item.spend / item.sales : null,
        roas: item.spend ? item.sales / item.spend : null,
        sources: item.children.length,
        children: item.children.map((child) => ({
          campaignId: child.campaign_id,
          campaign: child.campaign_name,
          adGroupId: child.ad_group_id,
          adGroup: child.ad_group_name,
          target: child.target_text,
          match: child.match_type,
          clicks: child.clicks,
          spend: child.spend,
          orders: child.orders,
          cpa: child.orders ? child.spend / child.orders : null,
        })),
      }));
  }

  getAdsTabs(): Record<string, unknown> {
    return prototypeData.ADS;
  }

  getCampaigns(): Array<Record<string, unknown>> {
    const campaigns = this.db.prepare(`
      SELECT e.amazon_id AS id, e.name, e.status, e.daily_budget AS budget,
             COALESCE(SUM(d.spend), 0) AS spend, COALESCE(SUM(d.orders), 0) AS orders,
             COALESCE(SUM(d.sales), 0) AS sales
      FROM ads_entities e LEFT JOIN ads_campaign_daily d ON d.campaign_id = e.amazon_id
      WHERE e.store_authorization_id = ? AND e.entity_type = 'campaign'
      GROUP BY e.amazon_id, e.name, e.status, e.daily_budget ORDER BY spend DESC
    `).all(MOCK_STORE_ID) as Array<{ id: string; name: string; status: string; budget: number; spend: number; orders: number; sales: number }>;
    return campaigns.map((campaign) => ({
      ...campaign,
      cpa: campaign.orders ? campaign.spend / campaign.orders : null,
      acos: campaign.sales ? campaign.spend / campaign.sales : null,
    }));
  }

  getKnowledge(): Array<Record<string, unknown>> {
    return prototypeData.KB_PRODUCTS;
  }

  saveKnowledgeAdvice(asin: string, keyword: string, advice: string): boolean {
    const kb = this.db.prepare('SELECT id FROM kb_knowledge_bases WHERE own_asins LIKE ? LIMIT 1').get(`%${asin}%`) as { id: string } | undefined;
    if (!kb) return false;
    const update = this.db.prepare(`
      UPDATE kb_battle_results SET ai_suggestion = ?, ai_modified = 1
      WHERE kb_id = ? AND keyword = ?
    `).run(advice, kb.id, keyword);
    return update.changes > 0;
  }

  getListingSummary(): Record<string, unknown> {
    return {
      modules: prototypeData.LISTING_MODULES,
      reports: prototypeData.REPORTS,
      tasks: this.db.prepare('SELECT * FROM diagnosis_tasks ORDER BY created_at DESC LIMIT 20').all(),
      vocTasks: this.db.prepare('SELECT * FROM voc_tasks ORDER BY created_at DESC LIMIT 20').all(),
    };
  }

  createDiagnosis(asin: string, marketplace = 'US'): Record<string, unknown> {
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO diagnosis_tasks (id, tenant_id, asin, marketplace, status, created_at)
      VALUES (?, ?, ?, ?, 'pending', ?)
    `).run(id, TENANT_ID, asin, marketplace, createdAt);
    return { id, asin, marketplace, status: 'pending', createdAt };
  }

  getSettings(): Record<string, unknown> {
    const rows = this.db.prepare('SELECT key, value, updated_at FROM global_thresholds ORDER BY key').all() as Array<{ key: string; value: string; updated_at: string }>;
    return Object.fromEntries(rows.map((row) => [row.key, { value: JSON.parse(row.value), updatedAt: row.updated_at }]));
  }

  saveThreshold(key: string, value: unknown, actor: string): void {
    this.db.prepare(`
      INSERT INTO global_thresholds (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by
    `).run(key, JSON.stringify(value), new Date().toISOString(), actor);
  }

  isExecutorEnabled(): boolean {
    const row = this.db.prepare("SELECT value FROM global_thresholds WHERE key = 'runtime.executor_enabled'").get() as { value: string } | undefined;
    return row ? JSON.parse(row.value) === true : false;
  }

  setExecutorEnabled(enabled: boolean, actor: string): void {
    this.saveThreshold('runtime.executor_enabled', enabled, actor);
  }

  getSyncLogs(): Array<Record<string, unknown>> {
    return this.db.prepare('SELECT * FROM ads_sync_logs ORDER BY started_at DESC LIMIT 20').all() as Array<Record<string, unknown>>;
  }
}
