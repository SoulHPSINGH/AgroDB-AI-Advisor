import { api } from './api';
import { RecommendedCropItem } from '../types';

export const recommendationService = {
  async recommend(payload: {
    farmer_id?: number;
    farm_id?: number;
    land_area: number;
    area_unit: 'Hectare' | 'Acre';
    soil_type: string;
    soil_ph: number;
    season: string;
    irrigation_available: boolean;
    water_availability: 'Low' | 'Medium' | 'High';
    location: string;
    temperature?: number;
    rainfall?: number;
    save_top_recommendation?: boolean;
  }): Promise<{
    land_area_ha: number;
    input_summary: Record<string, any>;
    recommendations: RecommendedCropItem[];
    saved_recommendation_id?: number | null;
  }> {
    const { data } = await api.post('/api/recommendations', payload);
    return data;
  },

  async save(payload: {
    farmer_id?: number;
    farm_id?: number;
    crop_id: number;
    land_area_ha: number;
    soil_type: string;
    soil_ph: number;
    season: string;
    irrigation_available: boolean;
    water_availability: string;
    location: string;
    temperature_c?: number;
    rainfall_mm?: number;
  }): Promise<any> {
    const { data } = await api.post('/api/recommendations/save', payload);
    return data;
  },

  async list(farmer_id?: number): Promise<any[]> {
    const { data } = await api.get('/api/recommendations', { params: farmer_id ? { farmer_id } : undefined });
    return data;
  },
};
