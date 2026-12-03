import { api } from './api';
import { DashboardSummary } from '../types';

export const analyticsService = {
  async getDashboard(): Promise<DashboardSummary> {
    const { data } = await api.get('/api/analytics/dashboard');
    return data;
  },

  async getNutrients(crop_id: number, area_ha: number): Promise<any> {
    const { data } = await api.get('/api/analytics/nutrients', { params: { crop_id, area_ha } });
    return data;
  },

  async getProfit(): Promise<any> {
    const { data } = await api.get('/api/analytics/profit');
    return data;
  },

  async getCropDistribution(): Promise<any> {
    const { data } = await api.get('/api/analytics/crop-distribution');
    return data;
  },
};
