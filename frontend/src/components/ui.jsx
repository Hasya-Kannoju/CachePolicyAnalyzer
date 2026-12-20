import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Database, Info } from 'lucide-react';
import { POLICY_COLOR } from '../lib/policies';

export function PageHead({ title, desc, action }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {action}
    </header>
  );
}

export function Empty({ title, desc, to = '/simulator', cta, icon: Icon = Database }) {
  return (
    <div className="empty">
      <Icon size={26} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{desc}</p>
      {cta && (
        <Link className="btn btn-primary" to={to}>
          {cta}
        </Link>
      )}
    </div>
  );
}

export function PolicyTag({ policy }) {
  return (
    <span className="policy-tag" style={{ '--p': POLICY_COLOR[policy] || 'var(--muted)' }}>
      <i aria-hidden="true" />
      {policy}
    </span>
  );
}

export function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}

const NOTICE_ICON = { error: AlertCircle, success: CheckCircle2, info: Info };

export function Notice({ tone = 'info', children }) {
  const Icon = NOTICE_ICON[tone];
  return (
    <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={17} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function Spinner({ label = 'Loading' }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function Loading({ children }) {
  return (
    <div className="loading">
      <Spinner />
      <span>{children}</span>
    </div>
  );
}
