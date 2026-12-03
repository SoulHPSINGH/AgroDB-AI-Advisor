export type UserRole = 'farmer' | 'agronomist' | 'admin';

export interface User {
  user_id: number;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  role: UserRole;
  state?: string | null;
  district?: string | null;
  village?: string | null;
  preferred_language: 'en' | 'hi';
  is_active: boolean;
  created_at: string;
}

export interface Farmer {
  farmer_id: number;
  farmer_name: string;
  phone: string;
  email?: string | null;
  village: string;
  district: string;
  state: string;
  address?: string | null;
  primary_soil_type?: string | null;
  total_land_declared?: number | null;
  kisan_tag?: string | null;
  qr_token: string;
  total_farms: number;
  total_land_ha: number;
  total_crop_logs: number;
  created_at: string;
}

export interface FarmerProfileDetail extends Farmer {
  total_estimated_production_qtl: number;
  total_estimated_revenue_inr: number;
  total_estimated_cost_inr: number;
  estimated_profit_inr: number;
  farms: Farm[];
  current_crops: FarmRecordRow[];
  previous_crops: FarmRecordRow[];
  ai_advisories: Array<{
    advisory_id: number;
    query_text: string;
    problem_identification: string;
    suggested_treatment: string;
    language: string;
    created_at: string;
  }>;
}

export interface Farm {
  farm_id: number;
  farmer_id: number;
  farmer_name?: string | null;
  farm_name: string;
  land_area: number;
  soil_type: string;
  irrigation_type: string;
  location: string;
  notes?: string | null;
  current_crop?: string | null;
  total_records?: number;
  created_at?: string;
}

export interface Crop {
  crop_id: number;
  crop_name: string;
  hindi_name: string;
  suitable_soils: string;
  season: string;
  optimal_moisture: string;
  ph_min: number;
  ph_max: number;
  temp_min: number;
  temp_max: number;
  rainfall_min: number;
  rainfall_max: number;
  seed_rate: number;
  seed_price_per_kg: number;
  nitrogen_rate: number;
  phosphorus_rate: number;
  potassium_rate: number;
  water_requirement: number;
  expected_yield: number;
  market_price_per_quintal: number;
  base_cultivation_cost_per_ha: number;
  duration_days: number;
  data_disclaimer?: string;
}

export interface FarmRecordRow {
  record_id: number;
  farm_id: number;
  farm_name?: string | null;
  farmer_id?: number | null;
  farmer_name?: string | null;
  soil_type?: string | null;
  crop_id: number;
  crop_name?: string | null;
  hindi_name?: string | null;
  season: string;
  cultivated_area: number;
  sowing_date: string;
  harvest_date?: string | null;
  estimated_yield: number;
  total_cost: number;
  estimated_revenue: number;
  estimated_profit?: number;
  status: string;
  notes?: string | null;
  created_at?: string;
}

export interface RecommendedCropItem {
  crop_id: number;
  crop_name: string;
  hindi_name: string;
  suitable_soils: string;
  season: string;
  optimal_moisture: string;
  compatibility_score: number;
  soil_match_reason: string;
  weather_suitability: string;
  seed_requirement_kg: number;
  nitrogen_kg: number;
  phosphorus_kg: number;
  potassium_kg: number;
  water_requirement_mm: number;
  water_requirement_liters: number;
  estimated_yield_qtl: number;
  estimated_cost_inr: number;
  expected_revenue_inr: number;
  estimated_net_profit_inr: number;
  market_price_assumed_inr_per_qtl: number;
  assumptions: Record<string, any>;
  estimate_disclaimer: string;
}

export interface StructuredAdvisory {
  problem_identification: string;
  possible_causes: string;
  suggested_treatment: string;
  fertilizer_advice: string;
  irrigation_advice: string;
  prevention_methods: string;
  precautions: string;
}

export interface AIAdvisory {
  advisory_id: number;
  farmer_id?: number | null;
  farmer_name?: string | null;
  crop_id?: number | null;
  crop_name?: string | null;
  language: string;
  query_text: string;
  problem_identification: string;
  possible_causes: string;
  suggested_treatment: string;
  fertilizer_advice: string;
  irrigation_advice: string;
  prevention_methods: string;
  precautions: string;
  raw_response: string;
  provider_mode: string;
  created_at: string;
}

export interface DashboardSummary {
  total_farmers: number;
  total_farms: number;
  total_crops: number;
  total_farm_records: number;
  total_cultivated_area_ha: number;
  total_production_qtl: number;
  total_expenses_inr: number;
  estimated_revenue_inr: number;
  estimated_profit_inr: number;
  database_status: string;
  ai_provider_configured: boolean;
  recent_farmers: Array<any>;
  recent_records: Array<any>;
  top_recommended_crops: Array<any>;
  recent_advisories: Array<any>;
}

export interface GeneratedReport {
  report_id: number;
  report_code: string;
  report_type: string;
  title: string;
  farmer_id?: number | null;
  farm_id?: number | null;
  summary: Record<string, any>;
  created_at: string;
}

export interface WeatherForecastDay {
  date: string;
  temp_max_c: number | null;
  temp_min_c: number | null;
  rainfall_mm: number;
  rain_probability_pct?: number | null;
  uv_index_max?: number | null;
  condition?: string;
}

export interface WeatherResponse {
  location: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  observation_time?: string;
  tracking_mode: 'gps_coordinates' | 'city_search' | 'ip_geolocation' | 'default_location' | string;
  temperature_c: number;
  feels_like_c?: number;
  dew_point_c?: number | null;
  pressure_hpa?: number | null;
  cloud_cover_pct?: number | null;
  uv_index_max?: number | null;
  sunrise?: string | null;
  sunset?: string | null;
  humidity_pct: number;
  wind_speed_kmh: number;
  rainfall_mm: number;
  weather_code?: number | null;
  condition: string;
  source: string;
  updated_at?: string;
  notice?: string;
  advisory_tips?: string[];
  forecast: WeatherForecastDay[];
}

export interface WeatherLocationOption {
  name: string;
  admin1?: string | null;
  country?: string | null;
  display_name: string;
  latitude: number;
  longitude: number;
}
