import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { postSimulation } from '../services/api';
import { useSimulation } from '../context/SimulationContext';
import { POLICIES, POLICY_COLOR, POLICY_META } from '../lib/policies';
import { WORKLOADS, buildPayload, describeError, quickParams, workloadById } from '../lib/workloads';
import { resultRows, bestPolicies, percent } from '../utils/metrics';
import WorkloadPreview from '../components/WorkloadPreview';
import { Notice, PolicyTag, Spinner } from '../components/ui';

const QUICK = WORKLOADS.filter((w) => w.id !== 'custom');

export default function Lab() {
  const navigate = useNavigate();
  const { latest, save } = useSimulation();
  const [workload, setWorkload] = useState('trendingNews');
  const [capacity, setCapacity] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const params = useMemo(() => quickParams(workload, capacity), [workload, capacity]);

  const start = async () => {
    setError('');
    setBusy(true);
    try {
      const payload = buildPayload(workload, params);
      const response = await postSimulation(payload);
      if (!response?.success || !response?.data?.results) {
        throw new Error(response?.message || 'The API returned an unexpected simulation response.');
      }
      save({
        data: response.data,
        message: response.message,
        payload,
        workloadName: workloadById(workload).name,
        settings: { workload, params },
      });
      navigate('/visualizer');
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const rows = resultRows(latest?.data);
  const best = bestPolicies(latest?.data);

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-copy">
          <h1>Which cache keeps up when the news breaks?</h1>
          <p className="lede">
            Send one stream of article requests through three cache policies and watch where each one hits, misses and
            lets a story go.
          </p>
          <ol className="steps">
            <li>
              <span>
                <b>Pick a traffic pattern.</b> Normal days, trending stories or a breaking-news surge.
              </span>
            </li>
            <li>
              <span>
                <b>Run it once.</b> The backend feeds the same requests to LRU, LFU and FIFO.
              </span>
            </li>
            <li>
              <span>
                <b>Watch the replay.</b> Step through every request and compare the three caches side by side.
              </span>
            </li>
          </ol>
        </div>

        <div className="quick">
          <h2>Start a race</h2>
          <fieldset className="chooser">
            <legend>Traffic pattern</legend>
            {QUICK.map((w) => (
              <label key={w.id} className={workload === w.id ? 'chosen' : ''}>
                <input type="radio" name="quick-workload" checked={workload === w.id} onChange={() => setWorkload(w.id)} />
                {w.name}
              </label>
            ))}
          </fieldset>
          <p className="quick-blurb">{workloadById(workload).blurb}</p>
          <WorkloadPreview workload={workload} params={params} />
          <div className="field">
            <label htmlFor="quick-capacity">
              Cache holds <b>{capacity}</b> articles
            </label>
            <input
              id="quick-capacity"
              type="range"
              min="3"
              max="40"
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
            />
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <button type="button" className="btn btn-primary btn-wide" onClick={start} disabled={busy}>
            {busy ? <Spinner label="Running" /> : <Play size={16} />}
            {busy ? 'Starting the race…' : 'Start the race'}
          </button>
          <p className="quick-note">
            400 requests, 100 articles. <Link to="/simulator">Fine-tune every setting</Link>
          </p>
        </div>
      </section>

      <section className="block">
        <h2>How each policy decides what to drop</h2>
        <div className="policy-grid">
          {POLICIES.map((p) => (
            <article key={p} className="policy-card" style={{ '--p': POLICY_COLOR[p] }}>
              <header>
                <PolicyTag policy={p} />
                <span>{POLICY_META[p].name}</span>
              </header>
              <p className="policy-rule">{POLICY_META[p].rule}</p>
              <dl>
                <dt>Works well when</dt>
                <dd>{POLICY_META[p].strength}</dd>
                <dt>Struggles when</dt>
                <dd>{POLICY_META[p].weakness}</dd>
              </dl>
            </article>
          ))}
        </div>
      </section>

      {rows.length > 0 && (
        <section className="block">
          <div className="block-head">
            <h2>Your latest run</h2>
            <Link className="text-link" to="/comparison">
              Open results <ArrowRight size={15} />
            </Link>
          </div>
          <p className="muted">
            {latest.workloadName}, {latest.data.totalRequests.toLocaleString()} requests, capacity {latest.data.capacity}.
          </p>
          <div className="latest-grid">
            {rows.map((r) => (
              <div key={r.policy} className="latest-card" style={{ '--p': POLICY_COLOR[r.policy] }}>
                <PolicyTag policy={r.policy} />
                <strong>{percent(r.hitRate)}</strong>
                <div className="meter" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, Number(r.hitRate) || 0)}%` }} />
                </div>
                <small>{best.includes(r.policy) ? 'Highest hit rate' : 'Hit rate'}</small>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
