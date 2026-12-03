import { api } from './api';

export const extrasService = {
  async health(): Promise<any> {
    const { data } = await api.get('/api/health');
    return data;
  },

  async weather(city = 'Lucknow', lat?: number, lon?: number): Promise<any> {
    const { data } = await api.get('/api/weather', { params: { city, lat, lon } });
    return data;
  },

  async marketPrices(): Promise<any> {
    const { data } = await api.get('/api/market-prices');
    return data;
  },

  async listInventory(): Promise<any[]> {
    const { data } = await api.get('/api/inventory');
    return data;
  },

  async createInventory(payload: {
    fertilizer_name: string;
    stock_quantity_kg: number;
    purchase_price_inr: number;
    supplier: string;
    purchase_date: string;
    usage_notes?: string;
  }): Promise<any> {
    const { data } = await api.post('/api/inventory', payload);
    return data;
  },

  async deleteInventory(id: number): Promise<void> {
    await api.delete(`/api/inventory/${id}`);
  },

  async listIrrigation(): Promise<any[]> {
    const { data } = await api.get('/api/irrigation-schedules');
    return data;
  },

  async createIrrigation(payload: {
    farm_id: number;
    crop_id: number;
    irrigation_date: string;
    water_quantity_liters: number;
    reminder_enabled: boolean;
    notes?: string;
  }): Promise<any> {
    const { data } = await api.post('/api/irrigation-schedules', payload);
    return data;
  },

  async updateIrrigationStatus(id: number, status: string): Promise<any> {
    const { data } = await api.put(`/api/irrigation-schedules/${id}`, { status });
    return data;
  },

  async deleteIrrigation(id: number): Promise<void> {
    await api.delete(`/api/irrigation-schedules/${id}`);
  },

  async listNotifications(): Promise<any[]> {
    const { data } = await api.get('/api/notifications');
    return data;
  },

  async markNotificationRead(id: number): Promise<any> {
    const { data } = await api.put(`/api/notifications/${id}/read`);
    return data;
  },

  async adminUsers(): Promise<any[]> {
    const { data } = await api.get('/api/admin/users');
    return data;
  },

  async adminUpdateUser(userId: number, payload: { role?: string; is_active?: boolean }): Promise<any> {
    const { data } = await api.put(`/api/admin/users/${userId}`, payload);
    return data;
  },

  async adminStats(): Promise<any> {
    const { data } = await api.get('/api/admin/stats');
    return data;
  },
};
