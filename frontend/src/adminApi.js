import axios from 'axios';

const ADMIN_API = axios.create({ baseURL: (process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? 'https://gigshield-backend-p3-v3-final-sh.onrender.com/api' : 'http://localhost:5000/api')) + '/admin' });

ADMIN_API.interceptors.request.use(config => {
  const token = localStorage.getItem('adminToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const adminAuth = {
  login: (data) => ADMIN_API.post('/login', data),
};

export const adminData = {
  getStats: () => ADMIN_API.get('/stats'),
  getWorkers: () => ADMIN_API.get('/workers'),
  getClaims: () => ADMIN_API.get('/claims'),
  approveClaim: (id) => ADMIN_API.post(`/claims/${id}/approve`),
  rejectClaim: (id, reason) => ADMIN_API.post(`/claims/${id}/reject`, { reason }),
};

export default ADMIN_API;
