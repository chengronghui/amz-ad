import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';

type ViewId = 'overview' | 'proposals' | 'searchterms' | 'ads' | 'knowledge' | 'listing' | 'settings';
type ProposalStatus = 'pending' | 'processed' | 'ignored';

interface User {
  id: string;
  username: string;
  displayName?: string;
}

interface Proposal {
  id: string;
  term: string;
  type: string;
  status: string;
  scope: string;
  asin: string;
  clicks: number;
  spend: number;
  orders: number;
  urgency: string;
  reason: string;
  product?: string;
  createdAt?: string;
}

interface Dashboard {
  date: string;
  currency: string;
  spend: number;
  orders: number;
  sales: number;
  cpa: number | null;
  acos: number | null;
  tacos: number | null;
  totalOrders: number;
  totalSales: number;
  pendingProposals: number;
  store: { name: string; marketplace: string };
  mock: boolean;
}

interface SearchTerm {
  term: string;
  impressions: number;
  clicks: number;
  spend: number;
  orders: number;
  sales: number;
  ctr: number | null;
  cvr: number | null;
  cpa: number | null;
  acos: number | null;
  roas: number | null;
  sources: number;
  children: Array<{ campaign: string; adGroup: string; match: string; clicks: number; spend: number; orders: number; cpa: number | null }>;
}

interface Campaign {
  id: string;
  name: string;
  status: string;
  budget: number;
  spend: number;
  orders: number;
  cpa: number | null;
  acos: number | null;
}

interface ApiError extends Error {
  status?: number;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const response = await fetch(url, {
    ...init,
    credentials: 'same-origin',
    headers,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    const error = new Error(body.error ?? `请求失败 (${response.status})`) as ApiError;
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function money(value: number | null | undefined, currency = 'USD'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
}

function percent(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : `${(value * 100).toFixed(1)}%`;
}

function integer(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : new Intl.NumberFormat('en-US').format(value);
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></>,
    review: <><path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h6M8 16h4"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4.5 4.5"/></>,
    bars: <><path d="M4 19V9l5-3v13M9 19V5l5-2v16M14 19v-8l6-2v10"/></>,
    book: <><path d="M4 5.5c3.2-1.2 5.3-.7 8 1v13c-2.7-1.7-4.8-2.2-8-1z"/><path d="M20 5.5c-3.2-1.2-5.3-.7-8 1v13c2.7-1.7 4.8-2.2 8-1z"/></>,
    building: <><path d="M4 19V8l8-4 8 4v11M8 19v-7h8v7M4 19h16"/></>,
    settings: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    shield: <><path d="M12 3 19 6v5c0 4.5-2.8 8.2-7 10-4.2-1.8-7-5.5-7-10V6z"/><path d="m9.5 12 1.8 1.8 3.5-4"/></>,
    bell: <><path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 6 2 6 2 7.5h-15c0-1.5 2-1.5 2-7.5z"/><path d="M10 20h4"/></>,
  };
  return <svg className="od-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name] ?? paths.grid}</svg>;
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await api<{ user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      onLogin(result.user);
    } catch (reason) {
      setError(reason instanceof Error && (reason as ApiError).status === 401 ? '用户名或密码不正确。' : '登录失败，请检查服务状态。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand"><span className="brand-mark">A</span><span className="brand-copy"><strong>Ads Copilot</strong><span>Amazon Ads Operations</span></span></div>
        <p className="eyebrow">WELCOME BACK</p>
        <h1>登录工作台</h1>
        <p className="login-copy">先看证据，再做决定。</p>
        <div className="login-field"><label htmlFor="username">用户名</label><input id="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required /></div>
        <div className="login-field"><label htmlFor="password">密码</label><input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="btn btn-primary login-submit" disabled={busy}>{busy ? '正在登录…' : '登录'}</button>
        <p className="login-foot">Ads Copilot · 本地演示环境 · Not affiliated with Amazon</p>
      </form>
    </main>
  );
}

const navigation: Array<{ id: ViewId; label: string; icon: string; group: string }> = [
  { id: 'overview', label: '总览', icon: 'grid', group: '工作台' },
  { id: 'proposals', label: 'AI 提案', icon: 'review', group: '工作台' },
  { id: 'searchterms', label: '搜索词分析', icon: 'search', group: '工作台' },
  { id: 'ads', label: '广告管理', icon: 'bars', group: '工作台' },
  { id: 'knowledge', label: '知识库', icon: 'book', group: '工作台' },
  { id: 'listing', label: 'Listing & VOC', icon: 'building', group: '工作台' },
  { id: 'settings', label: '阈值与配置', icon: 'settings', group: '系统' },
];

const viewTitles: Record<ViewId, { section: string; title: string }> = {
  overview: { section: '工作台', title: '总览' },
  proposals: { section: '工作台', title: 'AI 提案' },
  searchterms: { section: '流量', title: '搜索词分析' },
  ads: { section: '运营', title: '广告管理' },
  knowledge: { section: '资产', title: 'AI 广告知识库' },
  listing: { section: '诊断', title: 'Listing & VOC' },
  settings: { section: '系统', title: '阈值与配置' },
};

function Urgency({ urgency }: { urgency: string }) {
  const tone = urgency === 'urgent' || urgency === 'high' ? 'status-danger' : urgency === 'warning' || urgency === 'medium' ? 'status-warning' : 'status-neutral';
  const label = urgency === 'urgent' || urgency === 'high' ? '紧急' : urgency === 'warning' || urgency === 'medium' ? '需确认' : '观察';
  return <span className={`status-pill ${tone}`}><span className="urgency-dot" />{label}</span>;
}

function Overview({
  dashboard,
  proposals,
  executorEnabled,
  onNavigate,
  onToggleExecutor,
}: {
  dashboard: Dashboard | null;
  proposals: Proposal[];
  executorEnabled: boolean;
  onNavigate: (view: ViewId) => void;
  onToggleExecutor: (enabled: boolean) => void;
}) {
  const items = proposals.slice(0, 3);
  const chartValues = [34, 52, 45, 70, 61, 82, 73, 91, 77, 100, 84, 93];
  return (
    <section className="view" id="view-overview">
      <div className="page-head overview-head">
        <div><p className="eyebrow">ADS COPILOT · DAILY</p><h1>早上好。</h1><p className="page-subtitle">先看证据，再做决定。今日有 {dashboard?.pendingProposals ?? proposals.length} 条待审建议。</p></div>
        <div className="page-actions"><button className="btn btn-secondary" onClick={() => onNavigate('proposals')}>查看提案</button><button className="btn btn-primary" onClick={() => onNavigate('proposals')}>处理待办 <Icon name="arrow" /></button></div>
      </div>
      <div className="status-banner"><div className="status-banner-main"><span className="status-icon status-icon-green"><Icon name="check" /></span><div><strong>Mock 数据链路正常</strong><p>原型数据已载入本地 SQLite；Ads、领星 ERP、LLM 和对象存储均为 mock adapter。</p></div></div><span className="text-button">更新于 {dashboard?.date ?? '—'}</span></div>
      <div className="kpi-grid" aria-label="核心广告指标">
        <Kpi label="广告花费" value={money(dashboard?.spend, dashboard?.currency)} caption="近 7 天 · Ads API Mock" delta="汇总原始花费" />
        <Kpi label="广告订单" value={integer(dashboard?.orders)} caption="7 天归因" delta="Ads API Mock" />
        <Kpi label="CPA" value={money(dashboard?.cpa, dashboard?.currency)} caption="按广告订单计算" delta="毛利与 CPA 规则可配置" />
        <Kpi label="TACOS" value={percent(dashboard?.tacos)} caption="含 SP + SB + SD" delta="总销售额来自 ERP Mock" />
      </div>
      <div className="overview-grid">
        <section className="panel panel-span-2">
          <div className="panel-head"><div><p className="eyebrow">Decision queue</p><h2>今日需要决策</h2></div><button className="text-button" onClick={() => onNavigate('proposals')}>进入提案工作台 →</button></div>
          <div className="decision-list">
            {items.length ? items.map((item) => <article className="decision-row" key={item.id}>
              <div className="decision-main"><Urgency urgency={item.urgency} /><div className="decision-copy"><strong>{item.term}</strong><span>{item.asin} · {integer(item.clicks)} 次点击 · {integer(item.orders)} 单</span></div></div>
              <span className="decision-spend">{money(item.spend)}</span><button className="btn btn-sm btn-secondary" onClick={() => onNavigate('proposals')}>审阅</button>
            </article>) : <div className="empty-cell">当前没有待处理建议。</div>}
          </div>
        </section>
        <section className="panel executor-panel">
          <div className="panel-head"><div><p className="eyebrow">Safety gate</p><h2>执行器安全闸</h2></div><span className={`status-pill ${executorEnabled ? 'status-warning' : 'status-neutral'}`}>{executorEnabled ? '已开启' : '关闭'}</span></div>
          <p className="panel-copy">本阶段只支持审批状态演示，不会调用外部写接口。执行器设置需要二次确认。</p>
          <button className="executor-switch" type="button" role="switch" aria-checked={executorEnabled} onClick={() => onToggleExecutor(!executorEnabled)}>
            <span className="switch-track"><span className="switch-thumb" /></span><span className="switch-copy"><strong>执行器{executorEnabled ? '已开启' : '已关闭'}</strong><span>外部执行仍禁用</span></span>
          </button>
          <div className="phase-stats"><div><strong>{dashboard?.pendingProposals ?? 0}</strong><span>待审批</span></div><div><strong>0</strong><span>排队中</span></div><div><strong>0</strong><span>已执行</span></div><div><strong>0</strong><span>待回滚</span></div></div>
          <div className="safety-note"><Icon name="shield" /><span>执行器当前不写 Amazon；所有外部接口均为 mock。</span></div>
        </section>
      </div>
      <section className="panel chart-panel">
        <div className="panel-head"><div><p className="eyebrow">Last 7 days</p><h2>花费与订单概况</h2></div><span className="tiny-chip">本地 mock 数据</span></div>
        <div className="chart-bars" role="img" aria-label="近 12 个时间点花费示意图">{chartValues.map((value, index) => <div className="chart-bar-wrap" key={index}><div className="chart-bar" style={{ height: `${value}%` }} /><small>{index % 2 === 0 ? `${index + 1}` : ''}</small></div>)}</div>
        <div className="chart-legend"><span><i className="legend-dot" />广告花费趋势（示意）</span><span>总销售额 {money(dashboard?.totalSales)}</span><span>总订单 {integer(dashboard?.totalOrders)}</span></div>
      </section>
    </section>
  );
}

function Kpi({ label, value, caption, delta }: { label: string; value: string; caption: string; delta: string }) {
  return <article className="kpi-card"><div className="kpi-topline"><span>{label}</span><span className="tiny-chip">近 7 天</span></div><p className="kpi-value">{value}</p><p className="kpi-delta"><span className="delta up">{delta}</span></p><span className="cell-sub">{caption}</span></article>;
}

function Proposals({ onChanged }: { onChanged: () => void }) {
  const [tab, setTab] = useState<ProposalStatus>('pending');
  const [items, setItems] = useState<Proposal[]>([]);
  const [counts, setCounts] = useState({ pending: 0, processed: 0, ignored: 0 });
  const [query, setQuery] = useState('');
  const [urgency, setUrgency] = useState('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [current, pending, processed, ignored] = await Promise.all([
        api<{ items: Proposal[] }>(`/api/proposals?status=${tab}`),
        api<{ items: Proposal[] }>('/api/proposals?status=pending'),
        api<{ items: Proposal[] }>('/api/proposals?status=processed'),
        api<{ items: Proposal[] }>('/api/proposals?status=ignored'),
      ]);
      setItems(current.items);
      setCounts({ pending: pending.items.length, processed: processed.items.length, ignored: ignored.items.length });
      setSelected(new Set());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '加载提案失败');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { void refresh(); }, [refresh]);

  const visible = useMemo(() => items.filter((item) => {
    const matchesText = !query || `${item.term} ${item.asin} ${item.scope}`.toLowerCase().includes(query.toLowerCase());
    const matchesUrgency = urgency === 'all' || item.urgency === urgency || (urgency === 'urgent' && item.urgency === 'high');
    return matchesText && matchesUrgency;
  }), [items, query, urgency]);

  async function act(id: string, action: 'approve' | 'ignore') {
    setError('');
    try {
      await api(`/api/proposals/${id}/${action}`, { method: 'POST' });
      await refresh();
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '操作失败');
    }
  }

  async function batch(action: 'approve' | 'ignore') {
    if (!selected.size) return;
    setError('');
    try {
      await api('/api/proposals/batch', { method: 'POST', body: JSON.stringify({ action, ids: [...selected] }) });
      await refresh();
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '批量操作失败');
    }
  }

  function toggleSelected(id: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  return (
    <section className="view" id="view-proposals">
      <div className="page-head"><div><p className="eyebrow">HUMAN APPROVAL · MOCK ADAPTERS</p><h1>AI 提案工作台</h1><p className="page-subtitle">建议由规则生成；你确认后才记录状态。本阶段的执行器不会对 Amazon 发起写操作。</p></div><div className="page-actions"><button className="btn btn-secondary" onClick={() => void refresh()}>刷新列表</button></div></div>
      <div className="executor-strip"><div><strong>执行器：关闭</strong><p>采纳会标记为“已采纳·手动”，不执行外部接口。</p></div><span className="status-pill status-neutral">安全闸关闭</span></div>
      <div className="view-tabs" role="tablist" aria-label="提案状态">
        <Tab active={tab === 'pending'} count={counts.pending} onClick={() => setTab('pending')}>待处理</Tab>
        <Tab active={tab === 'processed'} count={counts.processed} onClick={() => setTab('processed')}>已处理</Tab>
        <Tab active={tab === 'ignored'} count={counts.ignored} onClick={() => setTab('ignored')}>已忽略 · 已过期</Tab>
      </div>
      <div className="toolbar-row"><div className="toolbar-left"><input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索搜索词、ASIN 或活动" aria-label="搜索提案" />{tab === 'pending' && <select className="filter-select" value={urgency} onChange={(event) => setUrgency(event.target.value)}><option value="all">全部紧急程度</option><option value="urgent">紧急</option><option value="warning">需确认</option><option value="observe">观察</option></select>}</div><div className="toolbar-right"><span className="cell-sub">按近 30 天证据排序 · 数据截至站点当地昨天</span></div></div>
      {tab === 'pending' && selected.size > 0 && <div className="selection-bar"><strong>已选 {selected.size} 条</strong><button className="btn btn-sm btn-primary" onClick={() => void batch('approve')}>批量采纳</button><button className="btn btn-sm btn-secondary" onClick={() => void batch('ignore')}>批量忽略</button><button className="icon-action push" onClick={() => setSelected(new Set())}>取消选择</button></div>}
      {error && <div className="page-error" role="alert">{error}</div>}
      {loading ? <div className="loading-state">加载提案…</div> : <div className="table-scroll proposal-table-wrap"><table className="data-table proposal-table"><thead><tr>{tab === 'pending' && <th><input type="checkbox" aria-label="选择当前列表" checked={visible.length > 0 && visible.every((item) => selected.has(item.id))} onChange={(event) => setSelected(event.target.checked ? new Set(visible.map((item) => item.id)) : new Set())} /></th>}<th>搜索词</th><th>类型</th><th>挂载范围</th><th>点击</th><th>订单</th><th className="num">花费</th><th>紧急程度</th><th>建议原因</th><th>操作</th></tr></thead><tbody>
        {visible.length === 0 ? <tr><td className="empty-cell" colSpan={tab === 'pending' ? 10 : 9}>{tab === 'pending' ? '当前没有待处理建议。' : '没有匹配的记录。'}</td></tr> : visible.map((item) => <ProposalTableRows key={item.id} item={item} pending={tab === 'pending'} selected={selected.has(item.id)} expanded={expanded.has(item.id)} onSelect={() => toggleSelected(item.id)} onExpand={() => setExpanded((old) => { const next = new Set(old); if (next.has(item.id)) next.delete(item.id); else next.add(item.id); return next; })} onApprove={() => void act(item.id, 'approve')} onIgnore={() => void act(item.id, 'ignore')} />)}
      </tbody></table></div>}
      <div className="proposal-footer"><span>共 {visible.length} 条记录 · 原型种子与规则建议均为 mock 数据</span><span>外部写操作：0</span></div>
    </section>
  );
}

function Tab({ active, count, onClick, children }: { active: boolean; count: number; onClick: () => void; children: ReactNode }) {
  return <button className={`view-tab${active ? ' is-active' : ''}`} role="tab" aria-selected={active} onClick={onClick}>{children}<span>{count}</span></button>;
}

function ProposalTableRows({ item, pending, selected, expanded, onSelect, onExpand, onApprove, onIgnore }: {
  item: Proposal;
  pending: boolean;
  selected: boolean;
  expanded: boolean;
  onSelect: () => void;
  onExpand: () => void;
  onApprove: () => void;
  onIgnore: () => void;
}) {
  const phrase = item.type.includes('phrase');
  const statusLabel = item.status === 'manual_adopted' ? '已采纳·手动' : item.status === 'ignored' ? '已忽略' : item.status === 'effective' ? '已生效' : item.status;
  return <>
    <tr className="proposal-row" data-proposal-id={item.id}>
      {pending && <td><input type="checkbox" aria-label={`选择 ${item.term}`} checked={selected} onChange={onSelect} /></td>}
      <td className="term-cell"><strong>{item.term}</strong><span className="cell-sub">ASIN {item.asin}</span></td>
      <td><span className="status-pill status-neutral">{phrase ? '词组否定' : item.type === 'negative_exact' ? '精准否定' : item.type}</span></td>
      <td>{item.scope}<span className="cell-sub">SP · US</span></td>
      <td className="num">{integer(item.clicks)}</td><td className="num">{integer(item.orders)}</td><td className="num">{money(item.spend)}</td><td><Urgency urgency={item.urgency} /></td>
      <td className="reason-cell">{item.reason}</td><td><div className="row-actions">{pending ? <><button className="btn btn-sm btn-primary" onClick={onApprove}>采纳</button><button className="icon-action" onClick={onIgnore}>忽略</button></> : <span className="status-pill status-neutral">{statusLabel}</span>}<button className="icon-action" onClick={onExpand}>{expanded ? '收起' : '证据'}</button></div></td>
    </tr>
    {expanded && <tr className="proposal-detail-row"><td colSpan={pending ? 10 : 9}><div className="detail-grid"><Evidence label="点击" value={integer(item.clicks)} /><Evidence label="订单" value={integer(item.orders)} /><Evidence label="花费" value={money(item.spend)} /><Evidence label="执行状态" value="本地 mock · 未调用 Amazon" /><Evidence label="建议方式" value={phrase ? '活动级否定词组' : '广告组级否定精准'} /><Evidence label="保鲜期" value="7 天" /></div><p className="cell-sub" style={{ marginTop: 12 }}>{item.reason}</p></td></tr>}
  </>;
}

function Evidence({ label, value }: { label: string; value: string }) {
  return <div className="evidence-card"><span>{label}</span><strong>{value}</strong></div>;
}

function FutureView({ view }: { view: ViewId }) {
  const meta = viewTitles[view];
  return <section className="view future-view"><div className="future-card"><p className="eyebrow">NEXT STEP · PHASED DELIVERY</p><h2>{meta.title}</h2><p>按分步计划，当前先完成登录、总览与 AI 提案工作台。这个视图会在下一阶段接入 mock API 并还原原型交互。</p></div></section>;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<ViewId>('overview');
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [pendingProposals, setPendingProposals] = useState<Proposal[]>([]);
  const [executorEnabled, setExecutorEnabled] = useState(false);
  const [toast, setToast] = useState('');
  const [authLoading, setAuthLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const refreshSummary = useCallback(async () => {
    try {
      const [summary, proposals, settings] = await Promise.all([
        api<Dashboard>('/api/dashboard'),
        api<{ items: Proposal[] }>('/api/proposals'),
        api<{ executorEnabled: boolean }>('/api/settings'),
      ]);
      setDashboard(summary);
      setPendingProposals(proposals.items);
      setExecutorEnabled(settings.executorEnabled);
    } catch (error) {
      if ((error as ApiError).status === 401) setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api<{ user: User }>('/api/auth/me')
      .then((result) => { if (active) setUser(result.user); })
      .catch(() => { if (active) setUser(null); })
      .finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => { if (user) void refreshSummary(); }, [user, refreshSummary]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
    setDashboard(null);
  }

  async function toggleExecutor(enabled: boolean) {
    const confirmed = window.confirm(enabled
      ? '开启执行器安全开关？本地演示阶段不会调用 Amazon 写接口。'
      : '确认关闭执行器安全开关？');
    if (!confirmed) return;
    try {
      const result = await api<{ enabled: boolean }>('/api/settings/executor', {
        method: 'POST',
        body: JSON.stringify({ enabled, confirm: true }),
      });
      setExecutorEnabled(result.enabled);
      setToast(`执行器已${result.enabled ? '开启' : '关闭'}（外部执行仍禁用）`);
    } catch {
      setToast('更新执行器状态失败');
    }
  }

  function navigate(next: ViewId) {
    setView(next);
    setSidebarOpen(false);
  }

  if (authLoading) return <div className="loading-state full-loading">正在检查登录状态…</div>;
  if (!user) return <Login onLogin={(next) => setUser(next)} />;

  const activeMeta = viewTitles[view];
  return <>
    <a className="skip-link" href="#mainContent">跳至主要内容</a>
    <div className="app-shell">
      <aside className={`sidebar${sidebarOpen ? ' sidebar-open' : ''}`} id="sidebar" aria-label="主导航">
        <div className="sidebar-head"><a className="brand" href="#overview" onClick={(event) => { event.preventDefault(); navigate('overview'); }}><span className="brand-mark">A</span><span className="brand-copy"><strong>Ads Copilot</strong><span>Amazon Ads Operations</span></span></a><button className="sidebar-close" onClick={() => setSidebarOpen(false)}>×</button></div>
        <div className="workspace-switcher"><span className="workspace-label">当前店铺</span><div className="workspace-button"><span className="store-dot"/><span className="workspace-copy"><strong>北辰家居 · US</strong><span>单店演示 · SQLite</span></span></div></div>
        <nav className="sidebar-nav">{navigation.map((item, index) => <Fragment key={item.id}>{(index === 0 || item.group !== navigation[index - 1]?.group) && <p className={`nav-label${item.group === '系统' ? ' nav-label-spaced' : ''}`}>{item.group}</p>}<button type="button" className={`nav-item${view === item.id ? ' is-active' : ''}`} aria-current={view === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}><Icon name={item.icon}/><span>{item.label}</span>{item.id === 'proposals' && <span className="nav-badge">{dashboard?.pendingProposals ?? pendingProposals.length}</span>}</button></Fragment>)}</nav>
        <div className="sidebar-footer"><div className="sidebar-status"><div className="status-topline"><span className="status-dot status-dot-live"/><span>Mock 数据正常</span><span className="status-time">本机</span></div><p>SQLite · 所有外部服务均为 mock</p></div><div className="user-row"><span className="avatar">{(user.displayName ?? user.username).slice(0, 1)}</span><span className="user-copy"><strong>{user.displayName ?? user.username}</strong><span>本地管理员</span></span><button className="icon-action" onClick={() => void logout()} title="退出登录">退出</button></div><p className="affiliation">Not affiliated with Amazon</p></div>
      </aside>
      {sidebarOpen && <button className="sidebar-scrim" aria-label="关闭导航" onClick={() => setSidebarOpen(false)} />}
      <div className="app-main">
        <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="打开导航">☰</button><div className="breadcrumb"><span>{activeMeta.section}</span><span className="breadcrumb-sep">/</span><strong>{activeMeta.title}</strong></div></div><div className="topbar-actions"><label className="compact-control"><span>店铺</span><select aria-label="店铺"><option>北辰家居 · US</option></select></label><label className="compact-control range-control"><span>周期</span><select aria-label="选择数据周期"><option>近 7 天</option><option>近 14 天</option><option>近 30 天</option></select></label><span className="freshness-pill"><span className="status-dot status-dot-live"/>Mock 同步 · {dashboard?.date ?? '—'}</span><button className="icon-button" aria-label="提醒"><Icon name="bell"/></button><span className="topbar-avatar">{(user.displayName ?? user.username).slice(0, 1)}</span></div></header>
        <main className="main-content" id="mainContent" tabIndex={-1}>
          {view === 'overview' ? <Overview dashboard={dashboard} proposals={pendingProposals} executorEnabled={executorEnabled} onNavigate={navigate} onToggleExecutor={(enabled) => void toggleExecutor(enabled)} /> : view === 'proposals' ? <Proposals onChanged={() => void refreshSummary()} /> : <FutureView view={view} />}
        </main>
      </div>
    </div>
    {toast && <div className="toast-message" role="status">{toast}</div>}
  </>;
}
