import { useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, Download, Play, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '../context/SimulationContext';
import { POLICIES, POLICY_COLOR, POLICY_META } from '../lib/policies';
import { hasSteps, prefixHits, rateAt, sampleIndexes } from '../lib/series';
import { averageHitRate, bestPolicies, number, percent, resultRows } from '../utils/metrics';
import { saveCsv } from '../utils/format';
import { Empty, PageHead, PolicyTag, Stat } from '../components/ui';

// Policies often tie exactly, so overlapping lines differ in weight and dash to stay visible.
const LINE_STYLE = {
  LRU: { strokeWidth: 6, strokeOpacity: 0.35 },
  LFU: { strokeWidth: 2.5 },
  FIFO: { strokeWidth: 2.5, strokeDasharray: '6 4' },
};

const TABS = [
  ['/comparison', 'Compare'],
  ['/analytics', 'Charts'],
  ['/recommendation', 'Verdict'],
];

function Frame({ title, desc, children }) {
  const { latest } = useSimulation();
  const data = latest?.data;
  return (
    <div className="page">
      <PageHead
        title={title}
        desc={desc}
        action={
          <Link to="/simulator" className="btn btn-primary">
            <Play size={15} /> New run
          </Link>
        }
      />
      <nav className="tabs" aria-label="Result views">
        {TABS.map(([to, label]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      {data ? (
        <>
          <p className="run-line">
            <b>{latest.workloadName}</b>
            <span>{number(data.totalRequests)} requests</span>
            <span>Cache holds {data.capacity}</span>
          </p>
          {children}
        </>
      ) : (
        <Empty
          title="No results yet"
          desc="Run a simulation and its numbers will appear here."
          cta="Set up a simulation"
        />
      )}
    </div>
  );
}

function ChartBox({ title, note, children }) {
  return (
    <section className="card chart-card">
      <h2>{title}</h2>
      {note && <p className="muted">{note}</p>}
      <div className="chart">{children}</div>
    </section>
  );
}

function PolicyChart({ data, keys, unit = '', stacked = false }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="policy" tickLine={false} />
        <YAxis tickLine={false} axisLine={false} unit={unit} />
        <Tooltip cursor={{ fill: 'rgba(120,130,150,.12)' }} />
        {keys.length > 1 && <Legend />}
        {keys.map(({ key, color }) => (
          <Bar key={key} dataKey={key} fill={color} maxBarSize={72} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : [5, 5, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ---------------------------------------------------------------- Compare */

const COLUMNS = [
  ['policy', 'Policy'],
  ['hits', 'Hits'],
  ['misses', 'Misses'],
  ['hitRate', 'Hit rate'],
  ['missRate', 'Miss rate'],
  ['evictions', 'Evictions'],
  ['executionTimeMs', 'Time (ms)'],
];

function ResultTable({ rows, best }) {
  const [sort, setSort] = useState({ key: 'hitRate', dir: 'desc' });
  const sorted = useMemo(() => {
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) =>
      sort.key === 'policy'
        ? factor * a.policy.localeCompare(b.policy)
        : factor * (Number(a[sort.key]) - Number(b[sort.key]))
    );
  }, [rows, sort]);

  const toggle = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'policy' ? 'asc' : 'desc' }));

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {COLUMNS.map(([key, label]) => (
              <th key={key} aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                <button type="button" onClick={() => toggle(key)}>
                  {label}
                  {sort.key === key && (sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.policy}>
              <td>
                <span className="cell-policy">
                  <PolicyTag policy={r.policy} />
                  {best.includes(r.policy) && <Check size={14} className="tick" aria-label="Highest hit rate" />}
                </span>
              </td>
              <td>{number(r.hits)}</td>
              <td>{number(r.misses)}</td>
              <td>{percent(r.hitRate)}</td>
              <td>{percent(r.missRate)}</td>
              <td>{number(r.evictions)}</td>
              <td>{Number(r.executionTimeMs || 0).toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VsBaseline({ data, policy }) {
  const comparison = data?.comparison;
  if (!comparison) return null;
  if (policy === comparison.baseline) return <p className="vs">Baseline for comparison</p>;
  const gain = comparison.policies?.[policy]?.pointsGained;
  if (gain === undefined) return null;
  const sign = gain > 0 ? '+' : gain < 0 ? '−' : '';
  return (
    <p className={`vs ${gain > 0 ? 'up' : gain < 0 ? 'down' : ''}`}>
      {sign}
      {Math.abs(gain).toFixed(2)} points vs {comparison.baseline}
    </p>
  );
}

export function Comparison() {
  const { latest } = useSimulation();
  const data = latest?.data;
  const rows = resultRows(data);
  const best = bestPolicies(data);
  const chart = rows.map((r) => ({
    policy: r.policy,
    Hits: Number(r.hitRate || 0),
    Misses: Number(r.missRate || 0),
  }));

  return (
    <Frame title="Cache policy comparison" desc="FIFO, LRU and LFU, each given the exact same request stream.">
      <div className="policy-results">
        {rows.map((r) => (
          <article key={r.policy} className={`result-card ${best.includes(r.policy) ? 'best' : ''}`} style={{ '--p': POLICY_COLOR[r.policy] }}>
            <header>
              <PolicyTag policy={r.policy} />
              {best.includes(r.policy) && <em>Best hit rate</em>}
            </header>
            <strong className="big">{percent(r.hitRate)}</strong>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${Math.min(100, Number(r.hitRate) || 0)}%` }} />
            </div>
            <p>
              {number(r.hits)} hits, {number(r.misses)} misses, {number(r.evictions)} evictions
            </p>
            <VsBaseline data={data} policy={r.policy} />
          </article>
        ))}
      </div>

      <div className="block-head">
        <h2>All numbers</h2>
        <button type="button" className="btn btn-quiet" onClick={() => saveCsv(data.results)}>
          <Download size={15} /> Export CSV
        </button>
      </div>
      <ResultTable rows={rows} best={best} />

      <ChartBox title="Hits and misses" note="Share of all requests, per policy.">
        <PolicyChart
          data={chart}
          stacked
          unit="%"
          keys={[
            { key: 'Hits', color: '#17a168' },
            { key: 'Misses', color: '#e5533d' },
          ]}
        />
      </ChartBox>
    </Frame>
  );
}

/* --------------------------------------------------------------- Analytics */

function HistoryList() {
  const { history, clear } = useSimulation();
  if (!history.length) return <p className="muted">No saved runs yet.</p>;
  return (
    <>
      <ul className="history">
        {history.map((h) => (
          <li key={h.id}>
            <div>
              <b>{h.workloadName || 'Simulation'}</b>
              <small>
                {new Date(h.savedAt).toLocaleString()}, {number(h.data?.totalRequests)} requests, capacity {h.data?.capacity}
              </small>
            </div>
            <span className="history-best">{bestPolicies(h.data).join(' / ') || 'No winner'}</span>
            {h.settings && (
              <Link className="text-link" to="/simulator" state={{ settings: h.settings }}>
                Reuse settings
              </Link>
            )}
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-quiet" onClick={clear}>
        <Trash2 size={15} /> Clear saved runs
      </button>
    </>
  );
}

export function Analytics() {
  const { latest } = useSimulation();
  const data = latest?.data;
  const rows = resultRows(data);
  const [hidden, setHidden] = useState([]);

  const curve = useMemo(() => {
    if (!data || !hasSteps(data)) return [];
    const names = POLICIES.filter((p) => data.results[p]?.steps?.length);
    const prefixes = Object.fromEntries(names.map((p) => [p, prefixHits(data.results[p].steps)]));
    const length = Math.min(...names.map((p) => prefixes[p].length));
    return sampleIndexes(length).map((i) => ({
      request: i + 1,
      ...Object.fromEntries(names.map((p) => [p, Number(rateAt(prefixes[p], i).toFixed(2))])),
    }));
  }, [data]);

  const hits = rows.reduce((s, r) => s + Number(r.hits || 0), 0);
  const evictions = rows.reduce((s, r) => s + Number(r.evictions || 0), 0);
  const bars = rows.map((r) => ({
    policy: r.policy,
    Evictions: Number(r.evictions || 0),
    'Execution time': Number(Number(r.executionTimeMs || 0).toFixed(3)),
  }));

  const toggle = (p) => setHidden((h) => (h.includes(p) ? h.filter((x) => x !== p) : [...h, p]));

  return (
    <Frame title="Analytics dashboard" desc="How each policy behaved over the course of the latest run.">
      <div className="stats">
        <Stat label="Requests" value={number(data?.totalRequests)} />
        <Stat label="Average hit rate" value={percent(averageHitRate(rows))} sub="across the three policies" />
        <Stat label="Hits, all policies" value={number(hits)} />
        <Stat label="Evictions, all policies" value={number(evictions)} />
      </div>

      <section className="card chart-card">
        <div className="block-head">
          <h2>Hit rate as the run unfolds</h2>
          <div className="chips" role="group" aria-label="Show policies">
            {POLICIES.filter((p) => data?.results?.[p]).map((p) => (
              <button
                key={p}
                type="button"
                className={`chip policy-chip ${hidden.includes(p) ? '' : 'selected'}`}
                style={{ '--p': POLICY_COLOR[p] }}
                aria-pressed={!hidden.includes(p)}
                onClick={() => toggle(p)}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        {curve.length ? (
          <>
            <p className="muted">
              Running hit rate after each request. Dips and recoveries show how quickly a policy adapts. When two lines
              match exactly, the thicker one sits underneath.
            </p>
            <div className="chart tall">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={curve} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="request" tickLine={false} minTickGap={36} />
                  <YAxis tickLine={false} axisLine={false} unit="%" domain={[0, 'auto']} />
                  <Tooltip />
                  {POLICIES.filter((p) => curve[0]?.[p] !== undefined && !hidden.includes(p)).map((p) => (
                    <Line key={p} type="monotone" dataKey={p} stroke={POLICY_COLOR[p]} {...LINE_STYLE[p]} dot={false} isAnimationActive={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <p className="muted">
            This run has no step data, so the timeline can’t be drawn. Run it again with “Record every step” switched on.
          </p>
        )}
      </section>

      <div className="two-col">
        <ChartBox title="Evictions">
          <PolicyChart data={bars} keys={[{ key: 'Evictions', color: '#6b7a90' }]} />
        </ChartBox>
        <ChartBox title="Execution time" note="Milliseconds, for the whole stream.">
          <PolicyChart data={bars} keys={[{ key: 'Execution time', color: '#6b7a90' }]} />
        </ChartBox>
      </div>

      <section className="block">
        <h2>Saved runs</h2>
        <HistoryList />
      </section>
    </Frame>
  );
}

/* ----------------------------------------------------------- Recommendation */

export function Recommendation() {
  const { latest } = useSimulation();
  const data = latest?.data;
  const rows = resultRows(data);
  const best = bestPolicies(data);
  const top = rows.filter((r) => best.includes(r.policy));
  const worst = rows.length ? Math.min(...rows.map((r) => Number(r.hitRate) || 0)) : 0;
  const lead = top.length ? Number(top[0].hitRate) - worst : 0;
  const settings = latest?.settings;

  const variants = settings
    ? [
        {
          label: `Try capacity ${Number(settings.params.capacity) * 2}`,
          settings: { ...settings, params: { ...settings.params, capacity: Number(settings.params.capacity) * 2 } },
        },
        ...(Number(settings.params.capacity) > 1
          ? [
              {
                label: `Try capacity ${Math.max(1, Math.floor(Number(settings.params.capacity) / 2))}`,
                settings: {
                  ...settings,
                  params: { ...settings.params, capacity: Math.max(1, Math.floor(Number(settings.params.capacity) / 2)) },
                },
              },
            ]
          : []),
      ]
    : [];

  return (
    <Frame title="Policy recommendation" desc="Which policy suited this traffic best, and why.">
      <section className="verdict">
        <h2>{top.length ? top.map((r) => r.policy).join(' and ') : 'No clear winner'}</h2>
        <p>
          {top.length > 1
            ? 'These policies are tied for the highest hit rate.'
            : top.length === 1
              ? `${top[0].policy} achieved the highest hit rate for ${latest.workloadName}.`
              : 'The backend did not report a best policy for this run.'}
        </p>
        {top.length === 1 && rows.length > 1 && (
          <p className="verdict-lead">
            It served {lead.toFixed(2)} percentage points more requests from cache than the weakest policy.
          </p>
        )}
      </section>

      {top.length > 0 && (
        <div className="two-col">
          {top.map((r) => (
            <section key={r.policy} className="card" style={{ '--p': POLICY_COLOR[r.policy] }}>
              <PolicyTag policy={r.policy} />
              <p className="policy-rule">{POLICY_META[r.policy].rule}</p>
              <dl className="trade">
                <dt>Why it can win</dt>
                <dd>{POLICY_META[r.policy].strength}</dd>
                <dt>What to watch for</dt>
                <dd>{POLICY_META[r.policy].weakness}</dd>
              </dl>
              <p className="muted">
                {percent(r.hitRate)} hit rate, {number(r.evictions)} evictions, {Number(r.executionTimeMs || 0).toFixed(3)} ms.
              </p>
            </section>
          ))}
        </div>
      )}

      {variants.length > 0 && (
        <section className="block">
          <h2>See whether the answer holds</h2>
          <p className="muted">The best policy depends on the traffic and on how much the cache can hold.</p>
          <div className="actions">
            {variants.map((v) => (
              <Link key={v.label} className="btn btn-quiet" to="/simulator" state={{ settings: v.settings }}>
                {v.label}
              </Link>
            ))}
            <Link className="btn btn-quiet" to="/simulator" state={{ settings }}>
              Try another pattern
            </Link>
          </div>
        </section>
      )}

      <p className="muted">
        This result applies to the selected pattern, request stream and cache size. Another stream can rank the policies
        differently.
      </p>
    </Frame>
  );
}
