import { api } from './api';
import { AIAdvisory, StructuredAdvisory } from '../types';

export interface AIChatResponse {
  reply: string;
  language: string;
  provider_mode: 'groq' | 'demo_fallback';
  model_name: string;
  configuration_notice?: string | null;
  structured_advisory: StructuredAdvisory;
  saved_advisory_id?: number | null;
}

export const aiService = {
  async chat(payload: {
    message: string;
    language: 'en' | 'hi' | 'hinglish';
    farmer_id?: number;
    crop_id?: number;
    crop_name?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    save_advisory?: boolean;
  }): Promise<AIChatResponse> {
    const { data } = await api.post('/api/ai/chat', payload);
    return data;
  },

  async diagnoseWithImage(payload: {
    message: string;
    language: 'en' | 'hi' | 'hinglish';
    crop_name?: string;
    farmer_id?: number;
    imageUri?: string;
    imageMimeType?: string;
  }): Promise<AIChatResponse> {
    const form = new FormData();
    form.append('message', payload.message);
    form.append('language', payload.language);
    if (payload.crop_name) form.append('crop_name', payload.crop_name);
    if (payload.farmer_id) form.append('farmer_id', String(payload.farmer_id));
    form.append('save_advisory', 'true');

    if (payload.imageUri) {
      const filename = payload.imageUri.split('/').pop() || 'crop.jpg';
      form.append('image', {
        uri: payload.imageUri,
        name: filename,
        type: payload.imageMimeType || 'image/jpeg',
      } as any);
    }

    const { data } = await api.post('/api/ai/crop-diagnosis', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async transcribeAudio(payload: {
    audioUri: string;
    language: 'en' | 'hi' | 'hinglish';
    mimeType?: string;
  }): Promise<{ text: string; provider_mode: string; notice?: string | null }> {
    const form = new FormData();
    form.append('language', payload.language);
    if (typeof window !== 'undefined' && payload.audioUri.startsWith('blob:')) {
      const resp = await fetch(payload.audioUri);
      const blob = await resp.blob();
      form.append('audio', blob, 'voice.webm');
    } else {
      const filename = payload.audioUri.split('/').pop() || 'voice.m4a';
      form.append('audio', {
        uri: payload.audioUri,
        name: filename,
        type: payload.mimeType || 'audio/m4a',
      } as any);
    }
    const { data } = await api.post('/api/ai/transcribe', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async generateAdvisoryReport(payload: {
    farmer_id?: number;
    crop_id?: number;
    crop_name?: string;
    problem_description: string;
    language: 'en' | 'hi' | 'hinglish';
  }): Promise<AIAdvisory> {
    const { data } = await api.post('/api/ai/advisory-report', payload);
    return data;
  },

  async listAdvisories(farmer_id?: number): Promise<AIAdvisory[]> {
    const { data } = await api.get('/api/ai/advisories', {
      params: farmer_id ? { farmer_id } : undefined,
    });
    return data;
  },
};
