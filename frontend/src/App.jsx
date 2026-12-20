import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Shell from './components/Shell';
import Lab from './pages/Lab';
import Simulator from './pages/Simulator';
import Replay from './pages/Replay';
import { Article, Articles } from './pages/Articles';
import { Loading } from './components/ui';

// Charts pull in Recharts, so the results views load on demand.
const Comparison = lazy(() => import('./pages/Results').then((m) => ({ default: m.Comparison })));
const Analytics = lazy(() => import('./pages/Results').then((m) => ({ default: m.Analytics })));
const Recommendation = lazy(() => import('./pages/Results').then((m) => ({ default: m.Recommendation })));

export default function App() {
  return (
    <Shell>
      <Suspense fallback={<div className="page"><Loading>Loading…</Loading></div>}>
      <Routes>
        <Route path="/" element={<Lab />} />
        <Route path="/articles" element={<Articles />} />
        <Route path="/article/:id" element={<Article />} />
        <Route path="/simulator" element={<Simulator />} />
        <Route path="/comparison" element={<Comparison />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/recommendation" element={<Recommendation />} />
        <Route path="/visualizer" element={<Replay />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </Shell>
  );
}
