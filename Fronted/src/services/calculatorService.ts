import { api } from './api';

export const calculatorService = {
  async npk(payload: {
    crop_id?: number;
    crop_name?: string;
    land_area: number;
    area_unit: 'Hectare' | 'Acre';
    nitrogen_per_ha?: number;
    phosphorus_per_ha?: number;
    potassium_per_ha?: number;
    urea_n_pct?: number;
    dap_n_pct?: number;
    dap_p_pct?: number;
    mop_k_pct?: number;
  }): Promise<any> {
    const { data } = await api.post('/api/calculator/npk', payload);
    return data;
  },

  async seed(payload: {
    crop_id?: number;
    crop_name?: string;
    land_area: number;
    area_unit: 'Hectare' | 'Acre';
    seed_rate_kg_per_ha?: number;
    seed_price_per_kg?: number;
  }): Promise<any> {
    const { data } = await api.post('/api/calculator/seed', payload);
    return data;
  },

  async water(payload: {
    crop_id?: number;
    crop_name?: string;
    cultivated_area: number;
    area_unit: 'Hectare' | 'Acre';
    irrigation_method: 'Drip' | 'Sprinkler' | 'Flood' | 'Furrow' | 'Rainfed';
    crop_water_requirement_mm?: number;
    duration_days?: number;
  }): Promise<any> {
    const { data } = await api.post('/api/calculator/water', payload);
    return data;
  },

  async profit(payload: {
    crop_id?: number;
    crop_name?: string;
    land_area: number;
    area_unit: 'Hectare' | 'Acre';
    expected_yield_qtl_per_ha: number;
    market_price_per_qtl: number;
    seed_cost: number;
    fertilizer_cost: number;
    labour_cost: number;
    irrigation_cost: number;
    transportation_cost: number;
    other_expenses: number;
  }): Promise<any> {
    const { data } = await api.post('/api/calculator/profit', payload);
    return data;
  },
};
