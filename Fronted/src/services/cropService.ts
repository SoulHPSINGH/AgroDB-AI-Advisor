import { api } from './api';
import { Crop } from '../types';

export const cropService = {
  async list(params?: { search?: string; soil?: string; season?: string; page?: number; limit?: number }): Promise<{
    items: Crop[];
    total: number;
  }> {
    const { data } = await api.get('/api/crops', { params });
    return data;
  },

  async get(id: number): Promise<Crop> {
    const { data } = await api.get(`/api/crops/${id}`);
    return data;
  },

  async create(payload: Omit<Crop, 'crop_id' | 'data_disclaimer'>): Promise<Crop> {
    const { data } = await api.post('/api/crops', payload);
    return data;
  },

  async update(id: number, payload: Partial<Crop>): Promise<Crop> {
    const { data } = await api.put(`/api/crops/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/api/crops/${id}`);
  },
};
