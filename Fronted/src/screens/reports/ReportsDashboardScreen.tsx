import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { farmerService } from '../../services/farmerService';
import { cropService } from '../../services/cropService';
import { reportService } from '../../services/reportService';
import { extractApiError } from '../../services/api';
import { Crop, Farmer, GeneratedReport } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { SelectPicker } from '../../components/common/SelectPicker';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';

const REPORT_TYPES = [
  { label: 'Farmer Report', value: 'farmer_report' },
  { label: 'Farm Report', value: 'farm_report' },
  { label: 'Crop Recommendation', value: 'crop_recommendation_report' },
  { label: 'NPK Report', value: 'npk_report' },
  { label: 'Water Usage', value: 'water_usage_report' },
  { label: 'Production Report', value: 'production_report' },
  { label: 'Profit & Loss', value: 'profit_loss_report' },
  { label: 'AI Advisory', value: 'ai_advisory_report' },
];

export const ReportsDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [reportType, setReportType] = useState('profit_loss_report');
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [farmerId, setFarmerId] = useState('');
  const [cropId, setCropId] = useState('1');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reports, setReports] = useState<GeneratedReport[]>([]);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rRes, fRes, cRes] = await Promise.all([
        reportService.list(),
        farmerService.list({ limit: 50 }),
        cropService.list({ limit: 50 }),
      ]);
      setReports(rRes.items);
      setFarmers(fRes.items);
      setCrops(cRes.items);
    } catch {
      // handled
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const created = await reportService.generate({
        report_type: reportType,
        farmer_id: farmerId ? Number(farmerId) : undefined,
        crop_id: cropId ? Number(cropId) : undefined,
        start_date: startDate.trim() || undefined,
        end_date: endDate.trim() || undefined,
        area_ha: 2.0,
      });
      await load();
      navigation.navigate('PDFReportPreview', { report: created });
    } catch (err) {
      Alert.alert('Report Error', extractApiError(err));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Reports Dashboard" subtitle="Generate & Export PDF Reports" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, SHADOWS.card]}>
          <SelectPicker
            label="Report Type"
            selectedValue={reportType}
            onSelect={setReportType}
            options={REPORT_TYPES}
          />
          <SelectPicker
            label="Filter by Farmer (Optional)"
            selectedValue={farmerId}
            onSelect={setFarmerId}
            options={[{ label: 'All Farmers', value: '' }, ...farmers.map((f) => ({ label: f.farmer_name, value: String(f.farmer_id) }))]}
          />
          <SelectPicker
            label="Crop (for NPK / Water Reports)"
            selectedValue={cropId}
            onSelect={setCropId}
            options={crops.map((c) => ({ label: c.crop_name, value: String(c.crop_id) }))}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <CustomInput label="Start Date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} placeholder="2026-01-01" />
            </View>
            <View style={{ flex: 1 }}>
              <CustomInput label="End Date (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} placeholder="2026-12-31" />
            </View>
          </View>
          <CustomButton title="Generate Report & Preview PDF" onPress={handleGenerate} loading={generating} />
        </View>

        <Text style={styles.secTitle}>Generated Reports ({reports.length})</Text>
        {reports.map((r) => (
          <TouchableOpacity
            key={r.report_id}
            onPress={() => navigation.navigate('PDFReportPreview', { report: r })}
            style={[styles.itemCard, SHADOWS.card]}
          >
            <Text style={styles.itemTitle}>{r.title}</Text>
            <Text style={styles.itemMeta}>
              {r.report_code} • {new Date(r.created_at).toLocaleString()}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 10 },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  itemCard: { backgroundColor: COLORS.white, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  itemTitle: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  itemMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
});
