import { api } from './api';
import { FarmRecordRow } from '../types';

export const farmRecordService = {
  async list(params?: {
    search?: string;
    season?: string;
    status?: string;
    farmer_id?: number;
    farm_id?: number;
    sort_by?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: FarmRecordRow[]; total: number; page: number; limit: number }> {
    const { data } = await api.get('/api/farm-records', { params });
    return data;
  },

  async create(payload: {
    farm_id: number;
    crop_id: number;
    season: string;
    cultivated_area: number;
    sowing_date: string;
    harvest_date?: string | null;
    estimated_yield?: number;
    total_cost?: number;
    estimated_revenue?: number;
    status?: string;
    notes?: string;
  }): Promise<FarmRecordRow> {
    const { data } = await api.post('/api/farm-records', payload);
    return data;
  },

  async update(id: number, payload: Partial<FarmRecordRow>): Promise<FarmRecordRow> {
    const { data } = await api.put(`/api/farm-records/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/api/farm-records/${id}`);
  },
};
