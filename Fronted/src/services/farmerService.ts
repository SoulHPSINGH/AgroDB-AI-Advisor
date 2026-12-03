import { api } from './api';
import { Farmer, FarmerProfileDetail } from '../types';

export const farmerService = {
  async list(params?: { search?: string; soil_type?: string; state?: string; page?: number; limit?: number }): Promise<{
    items: Farmer[];
    total: number;
    page: number;
    limit: number;
  }> {
    const { data } = await api.get('/api/farmers', { params });
    return data;
  },

  async getProfile(id: number): Promise<FarmerProfileDetail> {
    const { data } = await api.get(`/api/farmers/${id}`);
    return data;
  },

  async create(payload: {
    farmer_name: string;
    phone: string;
    email?: string | null;
    village: string;
    district: string;
    state: string;
    address?: string;
    primary_soil_type?: string;
    total_land_declared?: number;
    kisan_tag?: string;
  }): Promise<Farmer> {
    const { data } = await api.post('/api/farmers', payload);
    return data;
  },

  async update(id: number, payload: Partial<Farmer>): Promise<Farmer> {
    const { data } = await api.put(`/api/farmers/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/api/farmers/${id}`);
  },
};
