import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [worker, setWorker] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('worker');
    if (stored) setWorker(JSON.parse(stored));

    const onForcedLogout = () => {
      localStorage.removeItem('token');
      localStorage.removeItem('worker');
      setWorker(null);
    };

    window.addEventListener('auth:logout', onForcedLogout);
    setLoading(false);

    return () => {
      window.removeEventListener('auth:logout', onForcedLogout);
    };
  }, []);

  const login = (workerData, token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('worker', JSON.stringify(workerData));
    setWorker(workerData);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('worker');
    setWorker(null);
  };

  const updateWorker = (data) => {
    const updated = { ...worker, ...data };
    localStorage.setItem('worker', JSON.stringify(updated));
    setWorker(updated);
  };

  return (
    <AuthContext.Provider value={{ worker, login, logout, loading, updateWorker }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
