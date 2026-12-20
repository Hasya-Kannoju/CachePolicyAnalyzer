import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Flame, Globe2, PenLine, Play, TrendingUp, Zap } from 'lucide-react';
import { postSimulation } from '../services/api';
import { getArticles } from '../services/newsService';
import { useSimulation } from '../context/SimulationContext';
import {
  DEFAULT_PARAMS,
  MAX_REQUESTS,
  WORKLOADS,
  buildPayload,
  describeError,
  isBurst,
  newsDeskSequence,
  parseSequence,
  validate,
  workloadById,
} from '../lib/workloads';
import WorkloadPreview from '../components/WorkloadPreview';
import { Notice, PageHead, Spinner } from '../components/ui';

const ICONS = {
  normalNews: Globe2,
  trendingNews: TrendingUp,
  breakingNewsExplosion: Flame,
  multipleBreakingStories: Zap,
  custom: PenLine,
};

function NumberField({ id, label, hint, value, onChange, min, max, step = 1, slider = false }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-row">
        <input id={id} type="number" value={value} min={min} max={max} step={step} onChange={(e) => onChange(e.target.value)} />
        {slider && (
          <input
            type="range"
            aria-label={`${label} slider`}
            value={Number(value) || 0}
            min={min}
            max={max}
            step={step}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </div>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export default function Simulator() {
  const { state } = useLocation();
  const { save } = useSimulation();
  const initial = state?.settings;

  const [workload, setWorkload] = useState(initial?.workload || 'trendingNews');
  const [p, setP] = useState({ ...DEFAULT_PARAMS, ...(initial?.params || {}) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [filling, setFilling] = useState(false);

  const set = (key) => (value) => {
    setDone(false);
    setP((old) => ({ ...old, [key]: value }));
  };

  const problem = useMemo(() => validate(workload, p), [workload, p]);
  const sequence = useMemo(() => (workload === 'custom' ? parseSequence(p.custom) : []), [workload, p.custom]);
  const distinct = useMemo(() => new Set(sequence).size, [sequence]);
  const selected = workloadById(workload);
  const requestTotal = workload === 'custom' ? sequence.length : Number(p.requests) || 0;
  const heavy = p.includeSteps && requestTotal > 5000;

  const fillFromNewsDesk = async () => {
    setError('');
    setFilling(true);
    try {
      const { articles } = await getArticles();
      const text = newsDeskSequence(articles);
      if (!text) throw new Error('The news desk returned no articles.');
      set('custom')(text);
    } catch {
      setError('Could not load news desk articles. Check that the backend is running.');
    } finally {
      setFilling(false);
    }
  };

  const run = async (e) => {
    e.preventDefault();
    setError('');
    setDone(false);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      const payload = buildPayload(workload, p);
      const response = await postSimulation(payload);
      if (!response?.success || !response?.data?.results) {
        throw new Error(response?.message || 'The API returned an unexpected simulation response.');
      }
      const settings = {
        workload,
        params: { ...p, custom: String(p.custom).slice(0, 4000) },
      };
      save({ data: response.data, message: response.message, payload, workloadName: selected.name, settings });
      setDone(true);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHead
        title="Simulate a news cycle"
        desc="Choose how readers behave, set the cache size, then run all three policies against the same stream."
      />

      <form className="sim" onSubmit={run}>
        <div className="sim-main">
          <fieldset className="scenarios">
            <legend>Traffic pattern</legend>
            {WORKLOADS.map((w) => {
              const Icon = ICONS[w.id];
              return (
                <label key={w.id} className={`scenario ${workload === w.id ? 'chosen' : ''}`}>
                  <input
                    type="radio"
                    name="workload"
                    value={w.id}
                    checked={workload === w.id}
                    onChange={() => {
                      setWorkload(w.id);
                      setDone(false);
                    }}
                  />
                  <Icon size={19} aria-hidden="true" />
                  <b>{w.name}</b>
                  <span>{w.blurb}</span>
                </label>
              );
            })}
          </fieldset>

          <section className="card" aria-labelledby="params-title">
            <h2 id="params-title">Settings</h2>
            <div className="fields">
              <NumberField
                id="capacity"
                label="Cache capacity"
                hint="How many articles fit before one must go."
                value={p.capacity}
                onChange={set('capacity')}
                min="1"
                max="100"
                slider
              />
              {workload !== 'custom' && (
                <>
                  <NumberField id="requests" label="Total requests" value={p.requests} onChange={set('requests')} min="1" max={MAX_REQUESTS} />
                  <NumberField id="articles" label="Distinct articles" value={p.articles} onChange={set('articles')} min="1" />
                  <NumberField id="seed" label="Random seed" hint="Same seed, same stream." value={p.seed} onChange={set('seed')} />
                </>
              )}
              {workload === 'trendingNews' && (
                <>
                  <NumberField id="trendingArticles" label="Trending articles" value={p.trendingArticles} onChange={set('trendingArticles')} min="1" />
                  <NumberField
                    id="trendingProbability"
                    label="Share of reads on trending"
                    hint="0 to 1."
                    value={p.trendingProbability}
                    onChange={set('trendingProbability')}
                    min="0"
                    max="1"
                    step="0.05"
                    slider
                  />
                </>
              )}
              {workload === 'breakingNewsExplosion' && (
                <NumberField id="breakingArticleId" label="Breaking article number" value={p.breakingArticleId} onChange={set('breakingArticleId')} min="1" />
              )}
              {workload === 'multipleBreakingStories' && (
                <NumberField id="breakingArticles" label="Breaking stories" value={p.breakingArticles} onChange={set('breakingArticles')} min="1" />
              )}
              {isBurst(workload) && (
                <>
                  <NumberField
                    id="burstStart"
                    label="Surge starts at request"
                    value={p.burstStart}
                    onChange={set('burstStart')}
                    min="0"
                    max={Number(p.requests) || 0}
                    slider
                  />
                  <NumberField
                    id="burstLength"
                    label="Surge length"
                    value={p.burstLength}
                    onChange={set('burstLength')}
                    min="1"
                    max={Number(p.requests) || 1}
                    slider
                  />
                </>
              )}
            </div>

            {workload === 'custom' && (
              <div className="field custom">
                <label htmlFor="custom">Article request sequence</label>
                <textarea
                  id="custom"
                  rows="4"
                  value={p.custom}
                  onChange={(e) => set('custom')(e.target.value)}
                  placeholder="article:1, article:2, article:1"
                />
                <small>
                  Separate keys with commas or spaces. {sequence.length.toLocaleString()} requests, {distinct} distinct{' '}
                  {distinct === 1 ? 'key' : 'keys'}.
                </small>
                <button type="button" className="btn btn-quiet fit" onClick={fillFromNewsDesk} disabled={filling}>
                  {filling ? 'Loading articles…' : 'Use news desk article keys'}
                </button>
              </div>
            )}

            <label className="check">
              <input type="checkbox" checked={p.includeSteps} onChange={(e) => set('includeSteps')(e.target.checked)} />
              <span>
                Record every step for the replay
                <small>Turn this off for very long runs if you only need the totals.</small>
              </span>
            </label>
            {heavy && (
              <Notice tone="info">
                Recording steps for {requestTotal.toLocaleString()} requests produces a large response. The replay may load slowly.
              </Notice>
            )}
          </section>
        </div>

        <aside className="sim-side">
          <div className="card sticky">
            <h2>Your run</h2>
            <WorkloadPreview workload={workload} params={p} />
            <dl className="summary">
              <div>
                <dt>Pattern</dt>
                <dd>{selected.name}</dd>
              </div>
              <div>
                <dt>Requests</dt>
                <dd>{requestTotal.toLocaleString()}</dd>
              </div>
              <div>
                <dt>Cache holds</dt>
                <dd>{p.capacity || '–'} articles</dd>
              </div>
              <div>
                <dt>Policies</dt>
                <dd>LRU, LFU, FIFO</dd>
              </div>
            </dl>

            {problem && <Notice tone="error">{problem}</Notice>}
            {error && !problem && <Notice tone="error">{error}</Notice>}
            {done && (
              <Notice tone="success">
                Simulation completed. Results are ready in the replay and results views.
                <span className="notice-links">
                  <Link to="/visualizer">Watch the replay</Link>
                  <Link to="/comparison">Compare policies</Link>
                </span>
              </Notice>
            )}

            <button className="btn btn-primary btn-wide" type="submit" disabled={busy || Boolean(problem)}>
              {busy ? <Spinner label="Running" /> : <Play size={16} />}
              {busy ? 'Running simulation…' : 'Run simulation'}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
