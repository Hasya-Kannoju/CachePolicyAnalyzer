import { api } from './api';

function validateArticles(data) {
  if (!Array.isArray(data)) throw new Error('Unexpected news API response');
  return data;
}

// Fetch all news articles from the backend
export const getArticles = async () => {
  const response = await api.get('/api/news');
  return {
    articles: validateArticles(response.data.data),
    source: 'backend',
    cacheStatus: response.data.cacheStatus,
    cacheStats: response.data.cacheStats,
  };
};

// Search news articles by keyword
export const searchArticles = async (keyword) => {
  const response = await api.get('/api/news/search', { params: { keyword } });
  return {
    articles: validateArticles(response.data.data),
    source: 'backend',
    cacheStatus: response.data.cacheStatus,
    cacheStats: response.data.cacheStats,
  };
};

// Fetch a single article using its ID
export const getArticleById = async (id) => {
  const response = await api.get(`/api/news/${encodeURIComponent(id)}`);
  return {
    article: response.data.data,
    source: 'backend',
    cacheStatus: response.data.cacheStatus,
    cacheStats: response.data.cacheStats,
  };
};
