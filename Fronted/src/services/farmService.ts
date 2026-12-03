import { api } from './api';
import { Farm } from '../types';

export const farmService = {
  async list(params?: { farmer_id?: number; soil_type?: string; search?: string; page?: number; limit?: number }): Promise<{
    items: Farm[];
    total: number;
  }> {
    const { data } = await api.get('/api/farms', { params });
    return data;
  },

  async getDetail(id: number): Promise<any> {
    const { data } = await api.get(`/api/farms/${id}`);
    return data;
  },

  async create(payload: {
    farmer_id: number;
    farm_name: string;
    land_area: number;
    soil_type: string;
    irrigation_type: string;
    location: string;
    notes?: string;
  }): Promise<Farm> {
    const { data } = await api.post('/api/farms', payload);
    return data;
  },

  async update(id: number, payload: Partial<Farm>): Promise<Farm> {
    const { data } = await api.put(`/api/farms/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/api/farms/${id}`);
  },
};
