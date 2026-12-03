import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';
import { cropService } from '../../services/cropService';
import { analyticsService } from '../../services/analyticsService';
import { extractApiError } from '../../services/api';
import { Crop } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { SelectPicker } from '../../components/common/SelectPicker';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { AnalyticsCard } from '../../components/cards/AnalyticsCard';
import { SimpleBarChart } from '../../components/charts/SimpleBarChart';
import { SimplePieChart } from '../../components/charts/SimplePieChart';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

export const NutrientAnalyticsScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [cropId, setCropId] = useState<string>(route?.params?.cropId ? String(route.params.cropId) : '1');
  const [area, setArea] = useState('2.0');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (cid: number, ha: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await analyticsService.getNutrients(cid, ha);
      setData(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await cropService.list({ limit: 50 });
        setCrops(res.items);
        const firstId = route?.params?.cropId || res.items[0]?.crop_id || 1;
        setCropId(String(firstId));
        await loadData(firstId, parseFloat(area) || 2.0);
      } catch (err) {
        setError(extractApiError(err));
        setLoading(false);
      }
    })();
  }, [area, loadData, route?.params?.cropId]);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Nutrient & Profit Analytics"
        subtitle="NPK, Seed, Water & Financial Charts"
        rightElement={
          <CustomButton
            title="Overall"
            variant="accent"
            onPress={() => navigation.navigate('OverallAnalytics')}
            style={{ paddingVertical: 5, paddingHorizontal: 10 }}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <AnalyticsCard title="Analysis Parameters">
          <SelectPicker
            label="Select Crop"
            selectedValue={cropId}
            onSelect={(v) => {
              setCropId(v);
              loadData(Number(v), parseFloat(area) || 2.0);
            }}
            options={crops.map((c) => ({ label: `${c.crop_name} (${c.hindi_name})`, value: String(c.crop_id) }))}
          />
          <CustomInput label="Area (Hectares)" value={area} onChangeText={setArea} keyboardType="decimal-pad" />
          <CustomButton
            title="Refresh Analytics"
            onPress={() => loadData(Number(cropId) || 1, parseFloat(area) || 2.0)}
          />
        </AnalyticsCard>

        {loading ? (
          <LoadingIndicator />
        ) : error ? (
          <ErrorState message={error} onRetry={() => loadData(Number(cropId) || 1, parseFloat(area) || 2.0)} />
        ) : data ? (
          <>
            <AnalyticsCard
              title={`${data.crop_name} (${data.hindi_name}) — ${data.area_ha} Hectares`}
              subtitle="NPK Nutrient & Fertilizer Breakdown"
            >
              <Text style={styles.metricLine}>
                Nitrogen: {data.nitrogen_kg} kg • Phosphorus: {data.phosphorus_kg} kg • Potassium: {data.potassium_kg} kg
              </Text>
              <Text style={styles.metricLine}>
                Urea: {data.urea_kg} kg • DAP: {data.dap_kg} kg • MOP: {data.mop_kg} kg
              </Text>
              <SimpleBarChart
                unit="kg"
                data={[
                  { label: 'Nitrogen', value: data.nitrogen_kg, color: '#064E3B' },
                  { label: 'Phosphorus', value: data.phosphorus_kg, color: '#047857' },
                  { label: 'Potassium', value: data.potassium_kg, color: '#10B981' },
                  { label: 'Seed', value: data.seed_kg, color: '#F59E0B' },
                ]}
              />
            </AnalyticsCard>

            <AnalyticsCard title="Seed & Water Requirement" subtitle="Resource Demand">
              <Text style={styles.metricLine}>Seed Requirement: {data.seed_kg} kg</Text>
              <Text style={styles.metricLine}>
                Water Requirement: {data.water_mm} mm ({Math.round(data.water_liters).toLocaleString('en-IN')} L)
              </Text>
              <Text style={styles.metricLine}>Estimated Yield: {data.expected_yield_qtl} quintals</Text>
            </AnalyticsCard>

            <AnalyticsCard title="Cost vs Revenue & Profit Analysis">
              <SimplePieChart
                unit="₹"
                data={[
                  { label: 'Est. Cost', value: data.estimated_cost_inr },
                  { label: 'Est. Profit', value: Math.max(0, data.estimated_profit_inr) },
                ]}
              />
              <Text style={styles.profit}>
                Estimated Net Profit: ₹{Math.round(data.estimated_profit_inr).toLocaleString('en-IN')}
              </Text>
              <Text style={styles.disclaimer}>{data.disclaimer}</Text>
            </AnalyticsCard>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  metricLine: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 6 },
  profit: { fontSize: 16, fontWeight: '800', color: COLORS.secondary, marginTop: 10 },
  disclaimer: { fontSize: 11, color: COLORS.textMuted, marginTop: 6 },
});
