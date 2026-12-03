import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { AppLanguage } from '../constants/i18n';
import { getDefaultApiBaseUrl } from '../constants/config';

const STORAGE_LANG_KEY = 'agrodb_language';
const STORAGE_API_URL_KEY = 'agrodb_api_base_url';
const STORAGE_API_DEFAULT_MIGRATED_KEY = 'agrodb_api_render_migrated_v1';
const STORAGE_VOICE_AUTO_KEY = 'agrodb_voice_auto_reply';
const STORAGE_THEME_COMPACT_KEY = 'agrodb_compact_mode';

const LEGACY_LOCAL_URLS = new Set(['http://localhost:8000', 'http://10.0.2.2:8000']);

interface AppState {
  language: AppLanguage;
  apiBaseUrl: string;
  autoVoiceReply: boolean;
  compactMode: boolean;
  hydrated: boolean;
  hydratePreferences: () => Promise<void>;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  setApiBaseUrl: (url: string) => Promise<void>;
  setAutoVoiceReply: (enabled: boolean) => Promise<void>;
  setCompactMode: (compact: boolean) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  language: 'en',
  apiBaseUrl: getDefaultApiBaseUrl(),
  autoVoiceReply: true,
  compactMode: false,
  hydrated: false,

  hydratePreferences: async () => {
    try {
      const [lang, url, migrated, voice, compact] = await Promise.all([
        AsyncStorage.getItem(STORAGE_LANG_KEY),
        AsyncStorage.getItem(STORAGE_API_URL_KEY),
        AsyncStorage.getItem(STORAGE_API_DEFAULT_MIGRATED_KEY),
        AsyncStorage.getItem(STORAGE_VOICE_AUTO_KEY),
        AsyncStorage.getItem(STORAGE_THEME_COMPACT_KEY),
      ]);
      const defaultUrl = getDefaultApiBaseUrl();
      let resolvedUrl = url && url.trim() ? url.trim().replace(/\/+$/, '') : defaultUrl;
      if (!migrated && LEGACY_LOCAL_URLS.has(resolvedUrl)) {
        resolvedUrl = defaultUrl;
        await Promise.all([
          AsyncStorage.setItem(STORAGE_API_URL_KEY, resolvedUrl),
          AsyncStorage.setItem(STORAGE_API_DEFAULT_MIGRATED_KEY, 'true'),
        ]);
      } else if (!migrated) {
        await AsyncStorage.setItem(STORAGE_API_DEFAULT_MIGRATED_KEY, 'true');
      }
      set({
        language: lang === 'hi' ? 'hi' : 'en',
        apiBaseUrl: resolvedUrl,
        autoVoiceReply: voice !== 'false',
        compactMode: compact === 'true',
        hydrated: true,
      });
    } catch {
      set({ hydrated: true });
    }
  },

  setLanguage: async (lang) => {
    set({ language: lang });
    await AsyncStorage.setItem(STORAGE_LANG_KEY, lang);
  },

  toggleLanguage: async () => {
    const next: AppLanguage = get().language === 'en' ? 'hi' : 'en';
    await get().setLanguage(next);
  },

  setApiBaseUrl: async (url) => {
    const clean = url.trim().replace(/\/+$/, '') || getDefaultApiBaseUrl();
    set({ apiBaseUrl: clean });
    await AsyncStorage.setItem(STORAGE_API_URL_KEY, clean);
  },

  setAutoVoiceReply: async (enabled) => {
    set({ autoVoiceReply: enabled });
    await AsyncStorage.setItem(STORAGE_VOICE_AUTO_KEY, String(enabled));
  },

  setCompactMode: async (compact) => {
    set({ compactMode: compact });
    await AsyncStorage.setItem(STORAGE_THEME_COMPACT_KEY, String(compact));
  },
}));
