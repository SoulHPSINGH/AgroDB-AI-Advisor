import { api } from './api';
import { User, UserRole } from '../types';

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface DemoOTPResponse {
  message: string;
  demo_mode: boolean;
  demo_otp?: string;
  expires_in_seconds: number;
}

export const authService = {
  async login(payload: { email?: string; phone?: string; password: string }): Promise<AuthTokenResponse> {
    const { data } = await api.post('/api/auth/login', payload);
    return data;
  },

  async register(payload: {
    full_name: string;
    email?: string;
    phone?: string;
    password: string;
    state?: string;
    district?: string;
    village?: string;
    role: UserRole;
    preferred_language?: 'en' | 'hi';
  }): Promise<AuthTokenResponse> {
    const { data } = await api.post('/api/auth/register', payload);
    return data;
  },

  async guestDemo(role: UserRole = 'agronomist'): Promise<AuthTokenResponse> {
    const { data } = await api.post(`/api/auth/guest-demo?role=${role}`);
    return data;
  },

  async requestOtp(phone: string, purpose: 'login' | 'reset_password' = 'login'): Promise<DemoOTPResponse> {
    const { data } = await api.post('/api/auth/request-otp', { phone, purpose });
    return data;
  },

  async verifyOtp(phone: string, otp_code: string, purpose: 'login' | 'reset_password' = 'login'): Promise<AuthTokenResponse> {
    const { data } = await api.post('/api/auth/verify-otp', { phone, otp_code, purpose });
    return data;
  },

  async forgotPassword(identifier: string): Promise<DemoOTPResponse> {
    const { data } = await api.post('/api/auth/forgot-password', { identifier });
    return data;
  },

  async resetPassword(identifier: string, otp_code: string, new_password: string): Promise<{ message: string }> {
    const { data } = await api.post('/api/auth/reset-password', { identifier, otp_code, new_password });
    return data;
  },

  async getMe(): Promise<User> {
    const { data } = await api.get('/api/auth/me');
    return data;
  },

  async updateMe(payload: Partial<Pick<User, 'full_name' | 'preferred_language' | 'state' | 'district' | 'village'>>): Promise<User> {
    const { data } = await api.put('/api/auth/me', payload);
    return data;
  },

  async changePassword(current_password: string, new_password: string): Promise<{ message: string }> {
    const { data } = await api.post('/api/auth/change-password', { current_password, new_password });
    return data;
  },
};
