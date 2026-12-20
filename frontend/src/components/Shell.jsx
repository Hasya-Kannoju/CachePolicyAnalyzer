import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { checkHealth } from '../services/api';

const RESULT_PATHS = ['/comparison', '/analytics', '/recommendation'];

const NAV = [
  { to: '/', label: 'Lab', end: true },
  { to: '/articles', label: 'News desk' },
  { to: '/simulator', label: 'Simulator' },
  { to: '/comparison', label: 'Results', match: RESULT_PATHS },
  { to: '/visualizer', label: 'Replay' },
];

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--ink)" />
      <rect x="6" y="8" width="20" height="4.5" rx="2" fill="#2e6bf2" />
      <rect x="6" y="14" width="14" height="4.5" rx="2" fill="#e59a0e" />
      <rect x="6" y="20" width="9" height="4.5" rx="2" fill="#8b5cf6" />
    </svg>
  );
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('newswire-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      /* ignore */
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = () =>
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('newswire-theme', next);
      } catch {
        /* ignore */
      }
      return next;
    });

  return [theme, toggle];
}

export default function Shell({ children }) {
  const { pathname } = useLocation();
  const [health, setHealth] = useState('checking');
  const [theme, toggleTheme] = useTheme();

  const ping = useCallback(() => {
    let live = true;
    checkHealth()
      .then(() => live && setHealth('connected'))
      .catch(() => live && setHealth('offline'));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let cancel = ping();
    const timer = setInterval(() => {
      cancel();
      cancel = ping();
    }, 20000);
    return () => {
      cancel();
      clearInterval(timer);
    };
  }, [ping]);

  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);

  const statusText = { connected: 'API connected', offline: 'API offline', checking: 'Checking API' }[health];

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Newswire cache lab, home">
          <Logo />
          <span>Newswire</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map(({ to, label, end, match }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive || match?.includes(pathname) ? 'active' : ''}`}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="top-actions">
          <button type="button" className={`api-status ${health}`} onClick={ping} title="Check the API again">
            <i aria-hidden="true" />
            {statusText}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

      {health === 'offline' && (
        <div className="offline-bar" role="alert">
          The simulation API isn’t reachable. Start it with <code>cd backend &amp;&amp; npm run dev</code>, then select
          “API offline” to retry.
        </div>
      )}

      <main id="main" className="main">
        {children}
      </main>

      <footer className="footer">
        Newswire cache lab. Article traffic is simulated, not collected from a live site.
      </footer>
    </div>
  );
}
