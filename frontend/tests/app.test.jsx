import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import { SimulationProvider } from '../src/context/SimulationContext';
import * as apiModule from '../src/services/api';
import * as newsService from '../src/services/newsService';

vi.mock('recharts', () => {
  const Dummy = ({ children }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Dummy,
    BarChart: Dummy,
    LineChart: Dummy,
    Bar: () => null,
    Line: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    CartesianGrid: () => null,
    Legend: () => null,
  };
});

function renderApp(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <SimulationProvider>
        <App />
      </SimulationProvider>
    </MemoryRouter>
  );
}

const policyResult = (hits, misses, evictions, hitRate, missRate, time) => ({
  hits,
  misses,
  evictions,
  totalRequests: 5,
  hitRate,
  missRate,
  executionTimeMs: time,
  steps: [
    { key: 'article:1', status: 'MISS', evicted: null, cacheState: ['article:1'] },
    { key: 'article:1', status: 'HIT', evicted: null, cacheState: ['article:1'] },
  ],
});

const simulationResponse = {
  success: true,
  message: 'Cache simulation completed successfully!',
  data: {
    capacity: 2,
    totalRequests: 5,
    bestByHitRate: ['LFU'],
    results: {
      LRU: policyResult(1, 4, 2, 20, 80, 0.123),
      LFU: policyResult(2, 3, 1, 40, 60, 0.145),
      FIFO: policyResult(1, 4, 2, 20, 80, 0.089),
    },
  },
};

describe('NEWSWIRE frontend integration', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(apiModule, 'checkHealth').mockResolvedValue({ success: true, status: 'healthy' });
  });

  it('loads news desk articles from the backend and supports keyword search', async () => {
    const articles = [
      { id: 'N101', title: 'Major Breaking Political Announcement', description: 'Policy update', category: 'Politics', source: 'National News', priority: 'high' },
      { id: 'N102', title: 'India Wins the International Cricket Final', description: 'Cricket final victory', category: 'Sports', source: 'Sports Daily', priority: 'high' },
    ];
    vi.spyOn(newsService, 'getArticles').mockResolvedValue({ articles, source: 'backend', cacheStatus: 'MISS' });
    vi.spyOn(newsService, 'searchArticles').mockResolvedValue({ articles: [articles[1]], source: 'backend', cacheStatus: 'HIT' });

    const user = userEvent.setup();
    renderApp('/articles');

    expect(await screen.findByText('Major Breaking Political Announcement')).toBeInTheDocument();
    expect(screen.getByText('Cache status: MISS')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search stories'), 'cricket');
    await waitFor(() => expect(newsService.searchArticles).toHaveBeenCalledWith('cricket'));
    expect(await screen.findByText('India Wins the International Cricket Final')).toBeInTheDocument();
    expect(screen.queryByText('Major Breaking Political Announcement')).not.toBeInTheDocument();
  });

  it('requesting a story again refetches it so a miss can become a hit', async () => {
    const articles = [{ id: 'N101', title: 'First story', description: 'd', category: 'Politics', source: 's', priority: 'low' }];
    const getArticles = vi
      .spyOn(newsService, 'getArticles')
      .mockResolvedValueOnce({ articles, source: 'backend', cacheStatus: 'MISS' })
      .mockResolvedValue({ articles, source: 'backend', cacheStatus: 'HIT' });

    const user = userEvent.setup();
    renderApp('/articles');
    expect(await screen.findByText('Cache status: MISS')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Request again/i }));
    expect(await screen.findByText('Cache status: HIT')).toBeInTheDocument();
    expect(getArticles).toHaveBeenCalledTimes(2);
  });

  it('runs a simulation, then shows results, the verdict and a steppable replay', async () => {
    const postSimSpy = vi.spyOn(apiModule, 'postSimulation').mockResolvedValue(simulationResponse);
    const user = userEvent.setup();
    renderApp('/simulator');

    await user.click(screen.getByRole('button', { name: /Run simulation/i }));
    expect(await screen.findByText(/Simulation completed\. Results are ready/i)).toBeInTheDocument();
    expect(postSimSpy).toHaveBeenCalledWith(
      expect.objectContaining({ policies: ['LRU', 'LFU', 'FIFO'], workloadType: 'trendingNews' })
    );

    await user.click(screen.getByRole('link', { name: 'Results' }));
    expect(await screen.findByRole('heading', { name: 'Cache policy comparison' })).toBeInTheDocument();
    expect(screen.getAllByText('40.00%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('20.00%').length).toBeGreaterThan(0);
    expect(screen.getByText('Best hit rate')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Verdict' }));
    expect(await screen.findByRole('heading', { name: 'Policy recommendation' })).toBeInTheDocument();
    expect(screen.getByText(/LFU achieved the highest hit rate/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Replay' }));
    expect(await screen.findByRole('heading', { name: 'Cache visualizer' })).toBeInTheDocument();
    expect(screen.getByText('Request 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('Key: article:1')).toBeInTheDocument();
    expect(screen.getAllByRole('region').length).toBe(3);

    await user.click(screen.getByRole('button', { name: 'Next request' }));
    expect(screen.getByText('Request 2 of 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(screen.getByText('Request 1 of 2')).toBeInTheDocument();
  });

  it('blocks a run when a surge does not fit inside the request count', async () => {
    const postSimSpy = vi.spyOn(apiModule, 'postSimulation');
    const user = userEvent.setup();
    renderApp('/simulator');

    await user.click(screen.getByRole('radio', { name: /One breaking story/i }));
    const start = screen.getByLabelText('Surge starts at request', { selector: 'input[type=number]' });
    await user.clear(start);
    await user.type(start, '950');

    expect(screen.getByText(/must fit inside the total request count/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Run simulation/i })).toBeDisabled();
    expect(postSimSpy).not.toHaveBeenCalled();
  });

  it('shows a clear message when the API cannot be reached', async () => {
    vi.spyOn(apiModule, 'postSimulation').mockRejectedValue(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
    const user = userEvent.setup();
    renderApp('/simulator');
    await user.click(screen.getByRole('button', { name: /Run simulation/i }));
    expect(await screen.findByText(/Could not reach the simulation API/i)).toBeInTheDocument();
  });

  it('starts a race from the lab and lands on the replay', async () => {
    vi.spyOn(apiModule, 'postSimulation').mockResolvedValue(simulationResponse);
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: /Start the race/i }));
    expect(await screen.findByRole('heading', { name: 'Cache visualizer' })).toBeInTheDocument();
    expect(screen.getByText('Request 1 of 2')).toBeInTheDocument();
  });

  it('restores a replay from the backend after a reload', async () => {
    const saved = {
      workloadName: 'Trending stories',
      data: {
        capacity: 2,
        totalRequests: 2,
        runId: '11111111-1111-1111-1111-111111111111',
        bestByHitRate: ['LFU'],
        results: Object.fromEntries(
          ['LRU', 'LFU', 'FIFO'].map((p) => [p, { hits: 1, misses: 1, evictions: 0, hitRate: 50, missRate: 50, hasSteps: true }])
        ),
      },
    };
    localStorage.setItem('newswire-latest', JSON.stringify(saved));
    const fetchRun = vi.spyOn(apiModule, 'getSimulation').mockResolvedValue({
      success: true,
      data: { ...simulationResponse.data, runId: saved.data.runId },
    });

    renderApp('/visualizer');
    expect(await screen.findByText('Request 1 of 2')).toBeInTheDocument();
    expect(fetchRun).toHaveBeenCalledWith(saved.data.runId);
  });

  it('says so when the server no longer has the run', async () => {
    localStorage.setItem(
      'newswire-latest',
      JSON.stringify({
        workloadName: 'x',
        data: { capacity: 2, totalRequests: 2, runId: '22222222-2222-2222-2222-222222222222', bestByHitRate: [], results: { LRU: { hits: 1, misses: 1, hitRate: 50, missRate: 50 } } },
      })
    );
    vi.spyOn(apiModule, 'getSimulation').mockRejectedValue(new Error('404'));
    renderApp('/visualizer');
    expect(await screen.findByText(/no longer has this run/i)).toBeInTheDocument();
  });

  it('shows each policy’s gain over FIFO from the backend comparison', async () => {
    const withComparison = {
      ...simulationResponse,
      data: {
        ...simulationResponse.data,
        comparison: { baseline: 'FIFO', policies: { LRU: { pointsGained: 0, relativeImprovement: 0 }, LFU: { pointsGained: 20, relativeImprovement: 100 } } },
      },
    };
    vi.spyOn(apiModule, 'postSimulation').mockResolvedValue(withComparison);
    const user = userEvent.setup();
    renderApp('/simulator');
    await user.click(screen.getByRole('button', { name: /Run simulation/i }));
    await screen.findByText(/Simulation completed/i);
    await user.click(screen.getByRole('link', { name: 'Results' }));
    expect(await screen.findByText('+20.00 points vs FIFO')).toBeInTheDocument();
    expect(screen.getByText('Baseline for comparison')).toBeInTheDocument();
  });

  it('fills the custom sequence from news desk article keys', async () => {
    vi.spyOn(newsService, 'getArticles').mockResolvedValue({
      articles: [{ id: 'N101', priority: 'high' }, { id: 'N102', priority: 'low' }],
      cacheStatus: 'MISS',
    });
    const user = userEvent.setup();
    renderApp('/simulator');
    await user.click(screen.getByRole('radio', { name: /Your own sequence/i }));
    await user.click(screen.getByRole('button', { name: /Use news desk article keys/i }));
    await waitFor(() => expect(screen.getByLabelText('Article request sequence').value).toMatch(/news:N101/));
  });

  it('explains what to do when there is nothing to replay yet', async () => {
    renderApp('/visualizer');
    expect(await screen.findByText('Nothing to replay yet')).toBeInTheDocument();
  });
});
