import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { recommendationService } from '../../services/recommendationService';
import { farmRecordService } from '../../services/farmRecordService';
import { reportService } from '../../services/reportService';
import { extractApiError } from '../../services/api';
import { RecommendedCropItem } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomButton } from '../../components/common/CustomButton';
import { SimpleBarChart } from '../../components/charts/SimpleBarChart';

export const CropRecommendationDetailsScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const { item, landAreaHa, inputSummary, farmerId, farmId } = route.params as {
    item: RecommendedCropItem;
    landAreaHa: number;
    inputSummary: Record<string, any>;
    farmerId?: number;
    farmId?: number;
  };

  const [saving, setSaving] = useState(false);

  const handleSaveRecommendation = async () => {
    setSaving(true);
    try {
      const saved = await recommendationService.save({
        farmer_id: farmerId,
        farm_id: farmId,
        crop_id: item.crop_id,
        land_area_ha: landAreaHa,
        soil_type: inputSummary.soil_type || 'Alluvial',
        soil_ph: inputSummary.soil_ph || 6.8,
        season: inputSummary.season || item.season,
        irrigation_available: inputSummary.irrigation_available ?? true,
        water_availability: inputSummary.water_availability || 'Medium',
        location: inputSummary.location || 'India',
        temperature_c: inputSummary.temperature,
        rainfall_mm: inputSummary.rainfall,
      });
      Alert.alert('Saved', `Recommendation #${saved.recommendation_id} persisted to database.`);
    } catch (err) {
      Alert.alert('Save Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddToFarmRecord = async () => {
    if (!farmId) {
      navigation.navigate('AddFarmRecord', { cropId: item.crop_id });
      return;
    }
    try {
      await farmRecordService.create({
        farm_id: farmId,
        crop_id: item.crop_id,
        season: inputSummary.season || item.season,
        cultivated_area: landAreaHa,
        sowing_date: new Date().toISOString().slice(0, 10),
        estimated_yield: item.estimated_yield_qtl,
        total_cost: item.estimated_cost_inr,
        estimated_revenue: item.expected_revenue_inr,
        status: 'Planned',
        notes: 'Added from Smart Crop Advisor',
      });
      Alert.alert('Added', 'Planned cultivation record added to Farm Records DBMS.');
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    }
  };

  const handleGeneratePDF = async () => {
    try {
      const report = await reportService.generate({
        report_type: 'crop_recommendation_report',
        farmer_id: farmerId,
        farm_id: farmId,
        crop_id: item.crop_id,
        area_ha: landAreaHa,
        title: `${item.crop_name} Recommendation Report (${landAreaHa} ha)`,
      });
      navigation.navigate('PDFReportPreview', { report });
    } catch (err) {
      Alert.alert('Report Error', extractApiError(err));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title={`${item.crop_name} (${item.hindi_name})`} subtitle={`Compatibility: ${item.compatibility_score}%`} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.heading}>Agronomic Compatibility</Text>
          <Text style={styles.text}>Soil Compatibility: {item.soil_match_reason}</Text>
          <Text style={styles.text}>Weather Suitability: {item.weather_suitability}</Text>
          <Text style={styles.text}>Optimal Moisture: {item.optimal_moisture}</Text>
        </View>

        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.heading}>Estimated Resource Plan ({landAreaHa} ha)</Text>
          <Text style={styles.text}>Recommended Seed: {item.seed_requirement_kg} kg</Text>
          <Text style={styles.text}>
            NPK Requirement: N {item.nitrogen_kg} kg • P {item.phosphorus_kg} kg • K {item.potassium_kg} kg
          </Text>
          <Text style={styles.text}>
            Irrigation Water: {item.water_requirement_mm} mm ({Math.round(item.water_requirement_liters).toLocaleString('en-IN')} L)
          </Text>
          <SimpleBarChart
            unit=" kg"
            data={[
              { label: 'Nitrogen', value: item.nitrogen_kg, color: '#064E3B' },
              { label: 'Phosphorus', value: item.phosphorus_kg, color: '#047857' },
              { label: 'Potassium', value: item.potassium_kg, color: '#10B981' },
              { label: 'Seed', value: item.seed_requirement_kg, color: '#F59E0B' },
            ]}
          />
        </View>

        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.heading}>Economic Estimates & Assumptions</Text>
          <Text style={styles.text}>Expected Production: {item.estimated_yield_qtl} quintals</Text>
          <Text style={styles.text}>Assumed Market Price: ₹{item.market_price_assumed_inr_per_qtl}/qtl</Text>
          <Text style={styles.text}>Estimated Cultivation Cost: ₹{Math.round(item.estimated_cost_inr).toLocaleString('en-IN')}</Text>
          <Text style={styles.text}>Expected Gross Revenue: ₹{Math.round(item.expected_revenue_inr).toLocaleString('en-IN')}</Text>
          <Text style={styles.profit}>Estimated Net Profit: ₹{Math.round(item.estimated_net_profit_inr).toLocaleString('en-IN')}</Text>
          <View style={styles.disclaimerBox}>
            <Text style={styles.disclaimerText}>{item.estimate_disclaimer}</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <CustomButton title="Save Recommendation" onPress={handleSaveRecommendation} loading={saving} />
          <CustomButton title="Add to Farm Records" variant="secondary" onPress={handleAddToFarmRecord} />
          <CustomButton title="Generate PDF Report" variant="outline" onPress={handleGeneratePDF} />
          <CustomButton
            title={`Ask AI About ${item.crop_name}`}
            variant="accent"
            onPress={() =>
              navigation.navigate('MainTabs', {
                screen: 'AIDoctorTab',
                params: {
                  cropName: item.crop_name,
                  farmerId,
                  initialPrompt: `Give best practices, fertilizer schedule, and disease prevention tips for ${item.crop_name} on ${landAreaHa} hectares.`,
                },
              })
            }
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  heading: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  text: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 5, lineHeight: 19 },
  profit: { fontSize: 16, fontWeight: '800', color: COLORS.secondary, marginTop: 6 },
  disclaimerBox: { backgroundColor: COLORS.highlight, borderRadius: 10, padding: 10, marginTop: 10, borderWidth: 1, borderColor: COLORS.highlightBorder },
  disclaimerText: { fontSize: 11, color: '#854D0E', lineHeight: 16 },
  actions: { gap: 10, marginTop: 6 },
});
