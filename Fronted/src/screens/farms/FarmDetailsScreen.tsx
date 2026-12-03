import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { farmService } from '../../services/farmService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomButton } from '../../components/common/CustomButton';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';
import { StatCard } from '../../components/cards/StatCard';

export const FarmDetailsScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const farmId: number = route.params.farmId;
  const [farm, setFarm] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await farmService.getDetail(farmId);
      setFarm(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [farmId]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    return unsub;
  }, [load, navigation]);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Farm Details" subtitle={farm?.farm_name || `Farm #${farmId}`} />
      {loading && !farm ? (
        <LoadingIndicator />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : farm ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.card, SHADOWS.card]}>
            <Text style={styles.title}>{farm.farm_name}</Text>
            <Text style={styles.meta}>Owner: {farm.farmer_name} • {farm.location}</Text>
            <Text style={styles.meta}>Soil: {farm.soil_type} • Irrigation: {farm.irrigation_type}</Text>
            <Text style={styles.meta}>Current Crop: {farm.current_crop || 'None active'}</Text>
            <CustomButton
              title="Add Cultivation Record"
              onPress={() => navigation.navigate('AddFarmRecord', { farmId: farm.farm_id })}
              style={{ marginTop: 14 }}
            />
          </View>

          <View style={styles.statsRow}>
            <StatCard title="Plot Area" value={`${farm.land_area} ha`} icon="map" />
            <StatCard title="Cultivated" value={`${farm.total_cultivated_area_ha} ha`} icon="leaf" />
            <StatCard title="Production" value={`${farm.total_production_qtl} qtl`} icon="cube" />
            <StatCard
              title="Expenses"
              value={`₹${Math.round(farm.total_expenses_inr).toLocaleString('en-IN')}`}
              icon="cash"
            />
          </View>

          <Text style={styles.secTitle}>Crop History ({farm.crop_history.length})</Text>
          {farm.crop_history.map((h: any) => (
            <View key={h.record_id} style={[styles.histCard, SHADOWS.card]}>
              <Text style={styles.histTitle}>
                {h.crop_name} ({h.hindi_name}) • {h.season}
              </Text>
              <Text style={styles.meta}>
                Area: {h.cultivated_area} ha • Yield: {h.estimated_yield} qtl • Status: {h.status}
              </Text>
              <Text style={styles.meta}>
                Cost: ₹{Math.round(h.total_cost).toLocaleString('en-IN')} | Revenue: ₹
                {Math.round(h.estimated_revenue).toLocaleString('en-IN')}
              </Text>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 19, fontWeight: '800', color: COLORS.primary },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginTop: 14, marginBottom: 8 },
  histCard: { backgroundColor: COLORS.white, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  histTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
});
