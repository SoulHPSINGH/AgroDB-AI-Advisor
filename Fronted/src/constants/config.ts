export const RENDER_API_URL = 'https://agrodb-ai-advisor.onrender.com';

export function getDefaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  return RENDER_API_URL;
}

export const APP_CONFIG = {
  appName: 'AgroDB AI Advisor',
  tagline: 'Smart Crop Recommendation & Farm Resource Management',
  version: '1.0.0',
  soilTypes: ['Alluvial', 'Loamy', 'Sandy', 'Clayey', 'Black Soil', 'Red Soil'],
  seasons: ['Kharif', 'Rabi', 'Zaid'],
  irrigationMethods: ['Drip', 'Sprinkler', 'Flood', 'Furrow', 'Rainfed'],
  waterLevels: ['Low', 'Medium', 'High'] as const,
};
