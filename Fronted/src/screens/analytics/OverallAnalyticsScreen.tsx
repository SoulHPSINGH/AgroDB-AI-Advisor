import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';
import { analyticsService } from '../../services/analyticsService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { AnalyticsCard } from '../../components/cards/AnalyticsCard';
import { SimpleBarChart } from '../../components/charts/SimpleBarChart';
import { SimplePieChart } from '../../components/charts/SimplePieChart';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

export const OverallAnalyticsScreen: React.FC = () => {
  const [profitData, setProfitData] = useState<any>(null);
  const [distData, setDistData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, d] = await Promise.all([analyticsService.getProfit(), analyticsService.getCropDistribution()]);
      setProfitData(p);
      setDistData(d);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Overall Farm Analytics" subtitle="Database-wide Performance" />
      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalyticsCard title="Financial Totals (All Farm Records)">
            <Text style={styles.line}>
              Total Expenses: ₹{Math.round(profitData?.totals?.total_cost_inr || 0).toLocaleString('en-IN')}
            </Text>
            <Text style={styles.line}>
              Estimated Revenue: ₹{Math.round(profitData?.totals?.total_revenue_inr || 0).toLocaleString('en-IN')}
            </Text>
            <Text style={styles.profit}>
              Net Profit: ₹{Math.round(profitData?.totals?.total_profit_inr || 0).toLocaleString('en-IN')}
            </Text>
          </AnalyticsCard>

          <AnalyticsCard title="Crop Distribution (Hectares)">
            <SimplePieChart
              unit=" ha"
              data={(distData?.crop_distribution || []).map((c: any) => ({ label: c.name, value: c.area_ha }))}
            />
          </AnalyticsCard>

          <AnalyticsCard title="Soil Distribution (Hectares)">
            <SimplePieChart
              unit=" ha"
              data={(distData?.soil_distribution || []).map((s: any) => ({ label: s.name, value: s.area_ha }))}
            />
          </AnalyticsCard>

          <AnalyticsCard title="Seasonal Production (Quintals)">
            <SimpleBarChart
              unit=" q"
              data={(distData?.seasonal_production || []).map((s: any) => ({ label: s.season, value: s.yield_qtl }))}
            />
          </AnalyticsCard>

          <AnalyticsCard title="Farmer-wise Performance">
            {(profitData?.by_farmer || []).map((f: any) => (
              <View key={f.label} style={styles.rowItem}>
                <Text style={styles.rowTitle}>{f.label} ({f.area_ha} ha)</Text>
                <Text style={styles.rowSub}>
                  Profit: ₹{Math.round(f.profit_inr).toLocaleString('en-IN')} • Yield: {f.yield_qtl} qtl
                </Text>
              </View>
            ))}
          </AnalyticsCard>
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  line: { fontSize: 14, color: COLORS.text, marginBottom: 4, fontWeight: '600' },
  profit: { fontSize: 16, fontWeight: '800', color: COLORS.secondary, marginTop: 4 },
  rowItem: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  rowTitle: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  rowSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
});
