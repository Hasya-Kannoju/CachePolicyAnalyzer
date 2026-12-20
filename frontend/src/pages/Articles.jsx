import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, RefreshCw, Search } from 'lucide-react';
import { getArticleById, getArticles, searchArticles } from '../services/newsService';
import { Empty, Loading, PageHead } from '../components/ui';

function CacheStrip({ status, stats, onAgain, busy }) {
  return (
    <div className="cache-strip">
      <div>
        <p className={`cache-line ${String(status).toLowerCase()}`}>Cache status: {status}</p>
        {stats && (
          <p className="cache-stats">
            Server cache uses {stats.policy}, holding {stats.cachedEntries} of {stats.capacity} entries. It has served{' '}
            {stats.hits} {stats.hits === 1 ? 'hit' : 'hits'} and {stats.misses} {stats.misses === 1 ? 'miss' : 'misses'} so far.
          </p>
        )}
      </div>
      <button type="button" className="btn btn-quiet" onClick={onAgain} disabled={busy}>
        <RefreshCw size={15} />
        Request again
      </button>
    </div>
  );
}

function StoryCard({ article }) {
  const breaking = article.priority === 'high';
  return (
    <Link to={`/article/${encodeURIComponent(article.id)}`} className={`story ${breaking ? 'high' : ''}`}>
      <div className="story-meta">
        <span>{article.category}</span>
        {breaking && <b>Breaking</b>}
      </div>
      <h3>{article.title}</h3>
      <p>{article.description || article.excerpt}</p>
      <div className="story-foot">
        <span>{article.source}</span>
        <code>{article.id}</code>
      </div>
    </Link>
  );
}

export function Articles() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cacheStatus, setCacheStatus] = useState('');
  const [cacheStats, setCacheStats] = useState(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(
      async () => {
        try {
          const result = q.trim() ? await searchArticles(q.trim()) : await getArticles();
          if (!active) return;
          setArticles(result.articles);
          setCacheStatus(result.cacheStatus || '');
          setCacheStats(result.cacheStats || null);
          setCat((current) =>
            current === 'All' || result.articles.some((a) => a.category === current) ? current : 'All'
          );
        } catch {
          if (active) {
            setArticles([]);
            setError('Unable to load news. Check that the backend is running.');
          }
        } finally {
          if (active) setLoading(false);
        }
      },
      q.trim() ? 300 : 0
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, round]);

  const filtered = articles.filter((a) => cat === 'All' || a.category === cat);
  const categories = ['All', ...new Set(articles.map((a) => a.category).filter(Boolean))];

  return (
    <div className="page">
      <PageHead
        title="News desk"
        desc="These stories come from the backend, which keeps recent responses in its own cache. Request the same page twice to watch a miss turn into a hit."
      />

      <div className="toolbar">
        <div className="search">
          <Search size={17} aria-hidden="true" />
          <input aria-label="Search stories" placeholder="Search by keyword" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips" role="group" aria-label="Filter by category">
          {categories.map((c) => (
            <button key={c} type="button" className={`chip ${cat === c ? 'selected' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {!loading && !error && cacheStatus && (
        <CacheStrip status={cacheStatus} stats={cacheStats} onAgain={() => setRound((n) => n + 1)} busy={loading} />
      )}

      {loading ? (
        <Loading>Loading stories…</Loading>
      ) : error ? (
        <Empty title="Unable to load news" desc={error} icon={Search} />
      ) : filtered.length ? (
        <div className="story-grid">
          {filtered.map((a) => (
            <StoryCard key={a.id} article={a} />
          ))}
        </div>
      ) : (
        <Empty title="No matching stories" desc="Try another keyword or category." icon={Search} />
      )}
    </div>
  );
}

export function Article() {
  const { id } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cacheStatus, setCacheStatus] = useState('');
  const [cacheStats, setCacheStats] = useState(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getArticleById(id)
      .then((result) => {
        if (!active) return;
        setArticle(result.article);
        setCacheStatus(result.cacheStatus || '');
        setCacheStats(result.cacheStats || null);
      })
      .catch((err) => {
        if (active) {
          setArticle(null);
          setError(err.response?.status === 404 ? 'This article does not exist.' : 'Unable to fetch this article from the backend.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, round]);

  const back = (
    <Link className="back-link" to="/articles">
      <ChevronLeft size={16} /> Back to news desk
    </Link>
  );

  if (loading && !article) return <div className="page">{back}<Loading>Loading story…</Loading></div>;
  if (error || !article) {
    return (
      <div className="page">
        {back}
        <Empty title="Unable to load story" desc={error || 'This article does not exist.'} icon={Search} />
      </div>
    );
  }

  return (
    <div className="page narrow">
      {back}
      <article className="article">
        <div className="story-meta">
          <span>
            {article.category} / {article.source}
          </span>
          {article.priority === 'high' && <b>Breaking</b>}
        </div>
        <h1>{article.title}</h1>
        <p className="deck">{article.description || article.excerpt}</p>
        <CacheStrip status={cacheStatus} stats={cacheStats} onAgain={() => setRound((n) => n + 1)} busy={loading} />
        <p className="muted">
          Article key <code>{article.id}</code>. Each request for it counts as one read in the server’s cache.
        </p>
      </article>
    </div>
  );
}
