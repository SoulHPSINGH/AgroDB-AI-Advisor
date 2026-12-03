import axios from 'axios';
import { useAppStore } from '../store/appStore';
import { useAuthStore } from '../store/authStore';

export const api = axios.create({
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const baseUrl = useAppStore.getState().apiBaseUrl;
  config.baseURL = baseUrl;
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.response?.status === 401 && useAuthStore.getState().isAuthenticated) {
      await useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error: any, fallback = 'Request failed. Check backend connection.'): string {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d: any) => d?.msg || JSON.stringify(d)).join(', ');
  }
  if (error?.code === 'ECONNABORTED' || /timeout/i.test(error?.message || '')) {
    return 'Server is waking up or timed out. Please retry in a few seconds.';
  }
  if (error?.message) return error.message;
  return fallback;
}
