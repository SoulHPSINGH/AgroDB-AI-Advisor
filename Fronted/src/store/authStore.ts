import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { User, UserRole } from '../types';

const TOKEN_KEY = 'agrodb_jwt_token';

async function saveToken(token: string) {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  }
}

async function readToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(TOKEN_KEY);
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

async function removeToken() {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(TOKEN_KEY);
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

interface AuthState {
  token: string | null;
  user: User | null;
  activeRolePreview: UserRole | null;
  isRestoring: boolean;
  isAuthenticated: boolean;
  setSession: (token: string, user: User) => Promise<void>;
  setUser: (user: User) => void;
  setActiveRolePreview: (role: UserRole) => void;
  restoreToken: () => Promise<string | null>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  activeRolePreview: null,
  isRestoring: true,
  isAuthenticated: false,

  setSession: async (token, user) => {
    await saveToken(token);
    set({
      token,
      user,
      activeRolePreview: user.role,
      isAuthenticated: true,
      isRestoring: false,
    });
  },

  setUser: (user) => set({ user, activeRolePreview: user.role }),

  setActiveRolePreview: (role) => set({ activeRolePreview: role }),

  restoreToken: async () => {
    try {
      const token = await readToken();
      if (!token) {
        set({ token: null, user: null, isAuthenticated: false, isRestoring: false });
        return null;
      }
      set({ token });
      return token;
    } catch {
      set({ token: null, user: null, isAuthenticated: false, isRestoring: false });
      return null;
    }
  },

  logout: async () => {
    await removeToken();
    set({
      token: null,
      user: null,
      activeRolePreview: null,
      isAuthenticated: false,
      isRestoring: false,
    });
  },
}));
