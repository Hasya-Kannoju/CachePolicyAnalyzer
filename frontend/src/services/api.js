import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE_URL||'http://localhost:5000',timeout:30000,headers:{'Content-Type':'application/json'}});
export const checkHealth=async()=>(await api.get('/api/health')).data;
export const postSimulation=async(payload)=>(await api.post('/api/simulations',payload)).data;
export const getSimulation=async(id)=>(await api.get(`/api/simulations/${encodeURIComponent(id)}`)).data;
