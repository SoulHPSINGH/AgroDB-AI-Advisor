import { api } from './api';
import { GeneratedReport } from '../types';

export const reportService = {
  async list(report_type?: string): Promise<{ items: GeneratedReport[]; total: number }> {
    const { data } = await api.get('/api/reports', {
      params: report_type ? { report_type } : undefined,
    });
    return data;
  },

  async generate(payload: {
    report_type: string;
    farmer_id?: number;
    farm_id?: number;
    crop_id?: number;
    start_date?: string;
    end_date?: string;
    area_ha?: number;
    title?: string;
  }): Promise<GeneratedReport> {
    const { data } = await api.post('/api/reports/generate', payload);
    return data;
  },

  getPdfUrl(reportId: number, baseUrl: string): string {
    return `${baseUrl}/api/reports/${reportId}/pdf`;
  },
};
