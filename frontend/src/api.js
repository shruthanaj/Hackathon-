import axios from 'axios';

const API = axios.create({ baseURL: process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? 'https://gigshield-backend-p3-v3-final-sh.onrender.com/api' : 'http://localhost:5000/api') });

API.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  response => response,
  error => {
    const status = error?.response?.status;
    const message = error?.response?.data?.error;
    const isAuthError = status === 401 && (
      message === 'Invalid token' ||
      message === 'No token provided' ||
      message === 'No token'
    );

    if (isAuthError) {
      localStorage.removeItem('token');
      localStorage.removeItem('worker');
      // Let AuthContext and pages react consistently.
      window.dispatchEvent(new Event('auth:logout'));
    }

    return Promise.reject(error);
  }
);

export const auth = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
};

export const policies = {
  getQuote: () => API.get('/policies/quote'),
  getQuoteParams: (data) => API.post('/policies/quote', data),
  activate: () => API.post('/policies/activate'),
  getMy: () => API.get('/policies/my'),
  renew: (id) => API.post(`/policies/${id}/renew`),
};

export const disruptions = {
  monitor: () => API.get('/disruptions/monitor'),
  simulate: (type) => API.post('/disruptions/simulate', { type }),
  fileClaim: (data) => API.post('/disruptions/claims/auto', data),
  getClaims: () => API.get('/disruptions/claims'),
  getTransactions: () => API.get('/disruptions/transactions'),
  getAdminStats: () => API.get('/disruptions/admin/stats'),
};

export default API;
