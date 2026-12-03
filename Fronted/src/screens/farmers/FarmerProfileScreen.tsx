import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { farmerService } from '../../services/farmerService';
import { extractApiError } from '../../services/api';
import { FarmerProfileDetail } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomButton } from '../../components/common/CustomButton';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';
import { StatCard } from '../../components/cards/StatCard';

export const FarmerProfileScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const farmerId: number = route.params.farmerId;
  const [profile, setProfile] = useState<FarmerProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await farmerService.getProfile(farmerId);
      setProfile(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [farmerId]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadProfile);
    return unsub;
  }, [loadProfile, navigation]);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Farmer Profile" subtitle={profile?.farmer_name || `Farmer #${farmerId}`} />
      {loading && !profile ? (
        <LoadingIndicator />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProfile} />
      ) : profile ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.card, SHADOWS.card]}>
            <Text style={styles.name}>{profile.farmer_name}</Text>
            <Text style={styles.meta}>
              {profile.village}, {profile.district}, {profile.state}
            </Text>
            <Text style={styles.meta}>Phone: {profile.phone} • Kisan Tag: {profile.kisan_tag || 'N/A'}</Text>
            <Text style={styles.meta}>Primary Soil: {profile.primary_soil_type || 'N/A'}</Text>

            <View style={styles.btnRow}>
              <CustomButton
                title="Edit"
                variant="outline"
                onPress={() => navigation.navigate('EditFarmer', { farmerId })}
                style={{ flex: 1 }}
              />
              <CustomButton
                title="QR ID Card"
                variant="secondary"
                onPress={() => navigation.navigate('FarmerQRCard', { farmerId })}
                style={{ flex: 1 }}
              />
            </View>
            <View style={[styles.btnRow, { marginTop: 8 }]}>
              <CustomButton
                title="Add Farm"
                variant="primary"
                onPress={() => navigation.navigate('AddFarm', { farmerId })}
                style={{ flex: 1 }}
              />
              <CustomButton
                title="Plan Crop"
                variant="accent"
                onPress={() => navigation.navigate('CropAdvisorTab', { preselectedFarmerId: farmerId })}
                style={{ flex: 1 }}
              />
            </View>
          </View>

          <View style={styles.statsRow}>
            <StatCard title="Total Land" value={`${profile.total_land_ha} ha`} icon="resize" />
            <StatCard title="Crop Records" value={profile.total_crop_logs} icon="document-text" />
            <StatCard title="Est. Production" value={`${profile.total_estimated_production_qtl} qtl`} icon="cube" />
            <StatCard
              title="Est. Profit"
              value={`₹${Math.round(profile.estimated_profit_inr).toLocaleString('en-IN')}`}
              icon="cash"
            />
          </View>

          <Text style={styles.sectionTitle}>Farms ({profile.farms.length})</Text>
          {profile.farms.map((f) => (
            <View key={f.farm_id} style={[styles.subCard, SHADOWS.card]}>
              <Text style={styles.subTitle}>{f.farm_name}</Text>
              <Text style={styles.meta}>
                {f.land_area} ha • {f.soil_type} • {f.irrigation_type}
              </Text>
            </View>
          ))}

          <Text style={styles.sectionTitle}>Current Crops ({profile.current_crops.length})</Text>
          {profile.current_crops.length === 0 ? (
            <Text style={styles.emptyText}>No active crops.</Text>
          ) : (
            profile.current_crops.map((c) => (
              <View key={c.record_id} style={[styles.subCard, SHADOWS.card]}>
                <Text style={styles.subTitle}>
                  {c.crop_name} ({c.hindi_name}) — {c.cultivated_area} ha
                </Text>
                <Text style={styles.meta}>
                  {c.farm_name} • {c.season} • Sown: {c.sowing_date}
                </Text>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>Previous Crops ({profile.previous_crops.length})</Text>
          {profile.previous_crops.length === 0 ? (
            <Text style={styles.emptyText}>No past harvest logs yet.</Text>
          ) : (
            profile.previous_crops.map((c) => (
              <View key={c.record_id} style={[styles.subCard, SHADOWS.card]}>
                <Text style={styles.subTitle}>
                  {c.crop_name} — {c.estimated_yield} qtl ({c.status})
                </Text>
                <Text style={styles.meta}>
                  Revenue: ₹{Math.round(c.estimated_revenue).toLocaleString('en-IN')}
                </Text>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>AI Advisory History ({profile.ai_advisories.length})</Text>
          {profile.ai_advisories.length === 0 ? (
            <Text style={styles.emptyText}>No AI advisories recorded for this farmer.</Text>
          ) : (
            profile.ai_advisories.map((a) => (
              <View key={a.advisory_id} style={[styles.subCard, SHADOWS.card]}>
                <Text style={styles.subTitle}>{a.query_text}</Text>
                <Text style={styles.meta}>{a.problem_identification}</Text>
              </View>
            ))
          )}
        </ScrollView>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  name: { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginTop: 14, marginBottom: 8 },
  subCard: { backgroundColor: COLORS.white, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  subTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  emptyText: { fontSize: 13, color: COLORS.textMuted, marginBottom: 8 },
});
