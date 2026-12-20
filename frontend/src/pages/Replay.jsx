import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { getSimulation } from '../services/api';
import { POLICY_COLOR, orderPolicies, shortKey } from '../lib/policies';
import { prefixHits, rateAt, sampleIndexes } from '../lib/series';
import { Empty, Loading, PageHead, PolicyTag } from '../components/ui';

const SPEEDS = [
  [2, '2 requests a second'],
  [5, '5 requests a second'],
  [10, '10 requests a second'],
  [30, '30 requests a second'],
  [100, '100 requests a second'],
];

function Sparkline({ prefix, index, color, ceiling }) {
  const points = useMemo(() => {
    const upto = index + 1;
    const span = Math.max(1, prefix.length - 1);
    return sampleIndexes(upto, 120)
      .map((i) => {
        const x = (i / span) * 100;
        const y = 28 - (Math.min(rateAt(prefix, i), ceiling) / ceiling) * 26 - 1;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [prefix, index, ceiling]);
  return (
    <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" y1="27" x2="100" y2="27" className="spark-base" />
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Lane({ policy, steps, prefix, index, capacity, focusKey, onFocus, leading, ceiling }) {
  const step = steps[index];
  const state = step.cacheState || [];
  const empties = Math.max(0, capacity - state.length);
  const full = state.length >= capacity;
  const rate = rateAt(prefix, index);
  const evicted = step.evicted !== null && step.evicted !== undefined;

  return (
    <section className={`lane ${leading ? 'leading' : ''}`} style={{ '--p': POLICY_COLOR[policy] }} aria-label={`${policy} cache`}>
      <header>
        <PolicyTag policy={policy} />
        {leading && <em>Leading</em>}
        <span className={`status ${step.status === 'HIT' ? 'hit' : 'miss'}`}>{step.status === 'HIT' ? 'Hit' : 'Miss'}</span>
      </header>

      <div className="lane-rate">
        <strong>{rate.toFixed(1)}%</strong>
        <span>
          {prefix[index]} of {index + 1} served from cache
        </span>
      </div>
      <Sparkline prefix={prefix} index={index} color={POLICY_COLOR[policy]} ceiling={ceiling} />

      <p className={`evicted ${evicted ? 'on' : ''}`} aria-live="off">
        {evicted ? (
          <>
            Evicted <code>{String(step.evicted)}</code>
          </>
        ) : (
          'Nothing evicted'
        )}
      </p>

      <div className="slots" onMouseLeave={() => onFocus(null)}>
        {state.map((key, i) => {
          const isCurrent = String(key) === String(step.key);
          const cls = [
            'tile',
            isCurrent ? `current ${step.status === 'HIT' ? 'hit' : 'miss'}` : '',
            focusKey !== null && String(focusKey) === String(key) ? 'focus' : '',
            full && i === 0 ? 'next' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div
              key={isCurrent ? `${String(key)}@${index}` : String(key)}
              className={cls}
              title={`${String(key)}${full && i === 0 ? ' (next to be evicted)' : ''}`}
              onMouseEnter={() => onFocus(key)}
            >
              {shortKey(key)}
              {full && i === 0 && <small>next out</small>}
            </div>
          );
        })}
        {Array.from({ length: empties }).map((_, i) => (
          <div key={`empty-${i}`} className="tile vacant" aria-hidden="true" />
        ))}
      </div>
    </section>
  );
}

export default function Replay() {
  const { latest, hydrate } = useSimulation();
  const data = latest?.data;

  const names = useMemo(
    () => orderPolicies(Object.keys(data?.results || {}).filter((p) => data.results[p].steps?.length)),
    [data]
  );
  const lanes = useMemo(
    () => names.map((p) => ({ policy: p, steps: data.results[p].steps, prefix: prefixHits(data.results[p].steps) })),
    [data, names]
  );

  const total = lanes.length ? Math.min(...lanes.map((l) => l.steps.length)) : 0;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(5);
  const [focusKey, setFocusKey] = useState(null);

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [data]);

  // After a reload the saved run has no steps; the backend may still hold them.
  const runId = data?.runId;
  const [restore, setRestore] = useState('idle');
  useEffect(() => {
    if (total || !runId) return undefined;
    let active = true;
    setRestore('loading');
    getSimulation(runId)
      .then((res) => {
        if (!active) return;
        if (res?.data?.results) hydrate(res.data);
        setRestore('done');
      })
      .catch(() => active && setRestore('failed'));
    return () => {
      active = false;
    };
  }, [runId, total, hydrate]);

  useEffect(() => {
    if (!playing || total < 2) return undefined;
    const perTick = Math.max(1, Math.round(speed / 20));
    const timer = setInterval(() => setIndex((i) => Math.min(total - 1, i + perTick)), 1000 / Math.min(speed, 20));
    return () => clearInterval(timer);
  }, [playing, speed, total]);

  useEffect(() => {
    if (total && index >= total - 1) setPlaying(false);
  }, [index, total]);

  useEffect(() => {
    if (!total) return undefined;
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName)) return;
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') setIndex((i) => Math.min(total - 1, i + 1));
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
      else if (e.key === 'Home') setIndex(0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  const head = <PageHead title="Cache visualizer" desc="The same request stream, replayed through each policy. Every cache state comes straight from the backend." />;

  if (!data) {
    return (
      <div className="page">
        {head}
        <Empty title="Nothing to replay yet" desc="Start a race from the lab or the simulator, then come back to watch it." cta="Set up a simulation" />
      </div>
    );
  }
  if (!total && (restore === 'loading' || (runId && restore === 'idle'))) {
    return (
      <div className="page">
        {head}
        <Loading>Restoring your run…</Loading>
      </div>
    );
  }
  if (!total) {
    return (
      <div className="page">
        {head}
        <Empty
          title="This run has no replay data"
          desc={
            runId
              ? 'The server no longer has this run, probably because it restarted. Run it again to watch it.'
              : 'The run was made without “Record every step”. Run it again with that switched on to watch it.'
          }
          cta="Run again"
        />
      </div>
    );
  }

  // One shared vertical scale keeps the three sparklines comparable. The first
  // few requests swing wildly, so the scale is set from the settled part of the run.
  const settled = Math.min(total - 1, Math.max(20, Math.floor(total * 0.1)));
  const peak = Math.max(...lanes.flatMap((l) => l.prefix.slice(settled).map((h, k) => (h / (settled + k + 1)) * 100)));
  const ceiling = Math.min(100, Math.max(20, Math.ceil((peak * 1.1) / 10) * 10));

  const stream = lanes[0].steps;
  const current = stream[index];
  const bestRate = Math.max(...lanes.map((l) => rateAt(l.prefix, index)));
  const from = Math.min(Math.max(0, index - 8), Math.max(0, total - 25));
  const to = Math.min(total, from + 25);

  return (
    <div className="page">
      {head}

      <div className="deck-bar">
        <div className="now">
          <p>
            <b>Request {index + 1} of {total}</b>
          </p>
          <p>
            <span className="now-key">Key: {String(current.key)}</span>
          </p>
        </div>

        <div className="transport" role="group" aria-label="Playback controls">
          <button type="button" className="icon-btn" onClick={() => { setIndex(0); setPlaying(false); }} aria-label="Restart">
            <RotateCcw size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} aria-label="Previous request">
            <ChevronLeft size={19} />
          </button>
          <button
            type="button"
            className="play"
            onClick={() => {
              if (index >= total - 1) setIndex(0);
              setPlaying((p) => !p);
            }}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button type="button" className="icon-btn" onClick={() => setIndex((i) => Math.min(total - 1, i + 1))} disabled={index >= total - 1} aria-label="Next request">
            <ChevronRight size={19} />
          </button>
          <select aria-label="Playback speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <input
        className="scrub"
        type="range"
        min="0"
        max={total - 1}
        value={index}
        onChange={(e) => setIndex(Number(e.target.value))}
        aria-label="Request position"
      />

      <div className="ribbon" aria-label="Nearby requests">
        {stream.slice(from, to).map((s, offset) => {
          const i = from + offset;
          return (
            <button
              key={i}
              type="button"
              className={`chip-key ${i === index ? 'now' : i < index ? 'past' : ''} ${focusKey !== null && String(focusKey) === String(s.key) ? 'focus' : ''}`}
              onClick={() => setIndex(i)}
              onMouseEnter={() => setFocusKey(s.key)}
              onMouseLeave={() => setFocusKey(null)}
              title={`Request ${i + 1}: ${String(s.key)}`}
            >
              {shortKey(s.key)}
            </button>
          );
        })}
      </div>

      <div className="lanes" style={{ '--n': lanes.length }}>
        {lanes.map((l) => (
          <Lane
            key={l.policy}
            {...l}
            index={index}
            capacity={data.capacity}
            focusKey={focusKey}
            onFocus={setFocusKey}
            ceiling={ceiling}
            leading={lanes.length > 1 && index > 0 && rateAt(l.prefix, index) === bestRate}
          />
        ))}
      </div>

      <p className="legend">
        <span className="swatch hit" /> Hit: the article was already cached.
        <span className="swatch miss" /> Miss: it had to be loaded in.
        Tiles run from next-to-leave on the left to safest on the right. Hover an article to follow it across all three caches.
        Keyboard: space plays or pauses, arrow keys step.
      </p>
      <p className="muted">
        <Link to="/comparison">See the final numbers</Link>
      </p>
    </div>
  );
}
