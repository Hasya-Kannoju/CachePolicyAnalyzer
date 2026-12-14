import {demoNews} from '../data/demoNews';
// No article/search endpoints exist in the inspected backend. Replace this adapter when teammates add them.
export const getArticles=async()=>({articles:demoNews,source:'demo'});
export const getArticleById=async(id)=>({article:demoNews.find(a=>a.id===id)||null,source:'demo'});
