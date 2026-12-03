import { Platform } from 'react-native';

export function getDefaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (Platform.OS === 'android') {
    // Android emulator routes host loopback through 10.0.2.2; physical phones can override in Settings or .env
    return 'http://10.0.2.2:8000';
  }
  return 'http://localhost:8000';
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
