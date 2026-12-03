import axios from 'axios';
import { WeatherLocationOption, WeatherResponse } from '../types';
import { api } from './api';

const DEFAULT_LAT = 26.8467;
const DEFAULT_LON = 80.9462;

function buildClientWeatherTips(data: Partial<WeatherResponse>): string[] {
  const temp = Number(data.temperature_c ?? 26);
  const humidity = Number(data.humidity_pct ?? 60);
  const wind = Number(data.wind_speed_kmh ?? 8);
  const rain = Number(data.rainfall_mm ?? 0);
  const upcomingRain = (data.forecast || [])
    .slice(0, 2)
    .reduce((sum, day) => sum + Number(day.rainfall_mm || 0), 0);

  const tips: string[] = [];
  if (rain >= 5 || upcomingRain >= 10) {
    tips.push('Significant rain expected — pause scheduled irrigation and ensure field drainage.');
  } else if (rain === 0 && upcomingRain < 2 && temp >= 34) {
    tips.push('Hot & dry conditions — schedule light irrigation early morning or late evening.');
  }
  if (wind >= 15) {
    tips.push('High wind speed (>15 km/h) — avoid pesticide or foliar fertilizer spraying to prevent drift.');
  } else {
    tips.push('Calm wind conditions — suitable window for foliar spray or micronutrient application.');
  }
  if (humidity >= 80) {
    tips.push('High humidity (>80%) — monitor crops closely for fungal leaf spots, blight, or mildew.');
  }
  return tips.slice(0, 3);
}

async function reverseGeocodeFallback(lat: number, lon: number): Promise<string | undefined> {
  try {
    const { data } = await axios.get('https://api.bigdatacloud.net/data/reverse-geocode-client', {
      params: { latitude: lat, longitude: lon, localityLanguage: 'en' },
      timeout: 5000,
    });
    const parts = [data?.city || data?.locality, data?.principalSubdivision, data?.countryName]
      .filter(Boolean)
      .filter((val, idx, arr) => arr.indexOf(val) === idx);
    if (parts.length > 0) return parts.join(', ');
  } catch {
    // Fallback cleanly to coordinates label
  }
  return `GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
}

export const extrasService = {
  async health(): Promise<any> {
    const { data } = await api.get('/api/health');
    return data;
  },

  async searchWeatherLocations(query: string, limit = 5): Promise<WeatherLocationOption[]> {
    const cleaned = query.trim();
    if (cleaned.length < 2) return [];
    try {
      const { data } = await api.get('/api/weather/locations', { params: { q: cleaned, limit } });
      return data.items || [];
    } catch {
      // Fallback for older backend deployments (e.g. Render) without /api/weather/locations
      try {
        const { data } = await axios.get('https://geocoding-api.open-meteo.com/v1/search', {
          params: { name: cleaned, count: limit, language: 'en', format: 'json' },
          timeout: 5000,
        });
        return (data?.results || []).map((item: any) => ({
          name: item.name,
          admin1: item.admin1,
          country: item.country,
          display_name: [item.name, item.admin1, item.country].filter(Boolean).join(', '),
          latitude: item.latitude,
          longitude: item.longitude,
        }));
      } catch {
        return [];
      }
    }
  },

  async weather(
    cityOrParams?: string | { city?: string; lat?: number; lon?: number; auto_ip?: boolean },
    lat?: number,
    lon?: number
  ): Promise<WeatherResponse> {
    let targetCity: string | undefined;
    let targetLat: number | undefined;
    let targetLon: number | undefined;
    let autoIp = true;

    if (typeof cityOrParams === 'string') {
      targetCity = cityOrParams.trim() || undefined;
      targetLat = lat;
      targetLon = lon;
    } else if (cityOrParams) {
      targetCity = cityOrParams.city?.trim() || undefined;
      targetLat = cityOrParams.lat;
      targetLon = cityOrParams.lon;
      if (cityOrParams.auto_ip !== undefined) autoIp = cityOrParams.auto_ip;
    }

    const hadGpsCoords = targetLat !== undefined && targetLon !== undefined;
    if (hadGpsCoords && !targetCity && targetLat !== undefined && targetLon !== undefined) {
      targetCity = await reverseGeocodeFallback(targetLat, targetLon);
    }

    const params: Record<string, string | number | boolean> = { auto_ip: autoIp };
    if (targetCity) params.city = targetCity;
    if (targetLat !== undefined && targetLon !== undefined) {
      params.lat = targetLat;
      params.lon = targetLon;
    }

    const { data } = await api.get('/api/weather', { params });
    const resolvedLat = data.latitude ?? targetLat ?? DEFAULT_LAT;
    const resolvedLon = data.longitude ?? targetLon ?? DEFAULT_LON;
    const trackingMode =
      data.tracking_mode ??
      (hadGpsCoords ? 'gps_coordinates' : targetCity ? 'city_search' : 'ip_geolocation');

    return {
      ...data,
      location: data.location || targetCity || 'Lucknow, Uttar Pradesh',
      latitude: Number(resolvedLat),
      longitude: Number(resolvedLon),
      tracking_mode: trackingMode,
      advisory_tips:
        Array.isArray(data.advisory_tips) && data.advisory_tips.length > 0
          ? data.advisory_tips
          : buildClientWeatherTips(data),
      forecast: Array.isArray(data.forecast) ? data.forecast : [],
    };
  },

  async marketPrices(params?: { state?: string; refresh?: boolean }): Promise<any> {
    const query: Record<string, string | boolean> = {};
    if (params?.state && params.state.trim()) query.state = params.state.trim();
    if (params?.refresh) query.refresh = true;
    const { data } = await api.get('/api/market-prices', { params: query });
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
