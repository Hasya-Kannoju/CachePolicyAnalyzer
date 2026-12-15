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
    Bar: () => null,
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

describe('NEWSWIRE frontend integration', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(apiModule, 'checkHealth').mockResolvedValue({
      success: true,
      status: 'healthy',
    });
  });

  it('loads news desk articles from the backend and supports keyword search', async () => {
    const articles = [
      {
        id: 'N101',
        title: 'Major Breaking Political Announcement',
        description: 'Policy update',
        category: 'Politics',
        source: 'National News',
        priority: 'high',
      },
      {
        id: 'N102',
        title: 'India Wins the International Cricket Final',
        description: 'Cricket final victory',
        category: 'Sports',
        source: 'Sports Daily',
        priority: 'high',
      },
    ];

    vi.spyOn(newsService, 'getArticles').mockResolvedValue({
      articles,
      source: 'backend',
      cacheStatus: 'MISS',
    });
    vi.spyOn(newsService, 'searchArticles').mockResolvedValue({
      articles: [articles[1]],
      source: 'backend',
      cacheStatus: 'HIT',
    });

    const user = userEvent.setup();
    renderApp('/articles');

    expect(
      await screen.findByText('Major Breaking Political Announcement')
    ).toBeInTheDocument();
    expect(screen.getByText('Cache status: MISS')).toBeInTheDocument();

    const searchInput = screen.getByLabelText('Search stories');
    await user.type(searchInput, 'cricket');

    await waitFor(() => {
      expect(newsService.searchArticles).toHaveBeenCalledWith('cricket');
    });
    expect(
      await screen.findByText('India Wins the International Cricket Final')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Major Breaking Political Announcement')
    ).not.toBeInTheDocument();
  });

  it('runs a simulation and displays FIFO, LRU, and LFU metrics, recommendation, and visualizer steps', async () => {
    const simulationResponse = {
      success: true,
      message: 'Cache simulation completed successfully!',
      data: {
        capacity: 2,
        totalRequests: 5,
        bestByHitRate: ['LFU'],
        results: {
          LRU: {
            hits: 1,
            misses: 4,
            evictions: 2,
            totalRequests: 5,
            hitRate: 20,
            missRate: 80,
            executionTimeMs: 0.123,
            steps: [
              { key: 'article:1', status: 'MISS', evicted: null, cacheState: ['article:1'] },
              { key: 'article:1', status: 'HIT', evicted: null, cacheState: ['article:1'] },
            ],
          },
          LFU: {
            hits: 2,
            misses: 3,
            evictions: 1,
            totalRequests: 5,
            hitRate: 40,
            missRate: 60,
            executionTimeMs: 0.145,
            steps: [
              { key: 'article:1', status: 'MISS', evicted: null, cacheState: ['article:1'] },
              { key: 'article:1', status: 'HIT', evicted: null, cacheState: ['article:1'] },
            ],
          },
          FIFO: {
            hits: 1,
            misses: 4,
            evictions: 2,
            totalRequests: 5,
            hitRate: 20,
            missRate: 80,
            executionTimeMs: 0.089,
            steps: [
              { key: 'article:1', status: 'MISS', evicted: null, cacheState: ['article:1'] },
              { key: 'article:1', status: 'HIT', evicted: null, cacheState: ['article:1'] },
            ],
          },
        },
      },
    };

    const postSimSpy = vi
      .spyOn(apiModule, 'postSimulation')
      .mockResolvedValue(simulationResponse);

    const user = userEvent.setup();
    renderApp('/simulator');

    await user.click(screen.getByRole('button', { name: /Run simulation/i }));

    expect(
      await screen.findByText(/Simulation completed\. Results are ready/i)
    ).toBeInTheDocument();
    expect(postSimSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        policies: ['LRU', 'LFU', 'FIFO'],
        workloadType: 'trendingNews',
      })
    );

    await user.click(screen.getByRole('link', { name: /Cache comparison/i }));
    expect(
      await screen.findByRole('heading', { name: 'Cache policy comparison' })
    ).toBeInTheDocument();
    expect(screen.getByText('40.00%')).toBeInTheDocument();
    expect(screen.getAllByText('20.00%').length).toBe(2);
    expect(screen.getByText('BEST')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Recommendation/i }));
    expect(
      await screen.findByRole('heading', { name: 'Policy recommendation' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/LFU achieved the highest hit rate/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Cache visualizer/i }));
    expect(
      await screen.findByRole('heading', { name: 'Cache visualizer' })
    ).toBeInTheDocument();
    expect(screen.getByText('Request 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('Key: article:1')).toBeInTheDocument();
  });
});
