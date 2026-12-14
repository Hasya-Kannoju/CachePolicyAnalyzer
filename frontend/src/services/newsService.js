import { api } from './api';

// Fetch all news articles from the backend
export const getArticles = async () => {
  const response = await api.get('/api/news');

  return {
    articles: response.data.data,
    source: 'backend',
    cacheStatus: response.data.cacheStatus,
  };
};

// Search news articles by keyword
export const searchArticles = async (keyword) => {
  const response = await api.get('/api/news/search', {
    params: { keyword },
  });

  return {
    articles: response.data.data,
    source: 'backend',
    cacheStatus: response.data.cacheStatus,
  };
};

// Fetch a single article using its ID
export const getArticleById = async (id) => {
  const response = await api.get(`/api/news/${id}`);

  return {
    article: response.data.data,
    source: 'backend',
    cacheStatus: response.data.cacheStatus,
  };
};