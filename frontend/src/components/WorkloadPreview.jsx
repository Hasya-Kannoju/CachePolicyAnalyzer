import { isBurst } from '../lib/workloads';

const W = 320;
const H = 96;
const PAD = 6;

/**
 * A schematic of how much of the traffic goes to "hot" articles over the run.
 * It illustrates the chosen workload settings; it does not run any cache logic.
 */
export default function WorkloadPreview({ workload, params }) {
  const total = Math.max(1, Number(params.requests) || 1);
  const articles = Math.max(1, Number(params.articles) || 1);
  const x = (n) => PAD + (Math.min(Math.max(n, 0), total) / total) * (W - PAD * 2);
  const y = (share) => H - PAD - Math.min(Math.max(share, 0), 1) * (H - PAD * 2);

  if (workload === 'custom') {
    return (
      <div className="shape">
        <p className="shape-empty">Your sequence is replayed exactly as typed.</p>
      </div>
    );
  }

  const baseline = Math.min(1, 1 / articles + 0.04);
  let line;
  let band = null;
  let caption;

  if (workload === 'normalNews') {
    line = `M${x(0)},${y(baseline)} L${x(total)},${y(baseline)}`;
    caption = 'Reads stay evenly spread, so no article stands out.';
  } else if (workload === 'trendingNews') {
    const share = Number(params.trendingProbability) || 0;
    line = `M${x(0)},${y(share)} L${x(total)},${y(share)}`;
    caption = `${Math.round(share * 100)}% of reads go to ${params.trendingArticles} trending articles.`;
  } else {
    const start = Number(params.burstStart) || 0;
    const end = start + (Number(params.burstLength) || 0);
    const peak = workload === 'breakingNewsExplosion' ? 0.92 : 0.78;
    line =
      `M${x(0)},${y(baseline)} L${x(start)},${y(baseline)} L${x(start)},${y(peak)} ` +
      `L${x(end)},${y(peak)} L${x(end)},${y(baseline)} L${x(total)},${y(baseline)}`;
    band = { x: x(start), width: Math.max(0, x(end) - x(start)) };
    caption = isBurst(workload)
      ? `Surge from request ${start.toLocaleString()} to ${end.toLocaleString()}.`
      : '';
  }

  return (
    <figure className="shape">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Traffic shape: ${caption}`}>
        <line className="shape-axis" x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} />
        {band && <rect className="shape-band" x={band.x} y={PAD} width={band.width} height={H - PAD * 2} rx="4" />}
        <path className="shape-line" d={line} />
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
