import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, StyleSheet, Alert } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { t } from '../../constants/i18n';
import { useAppStore } from '../../store/appStore';
import { farmerService } from '../../services/farmerService';
import { farmService } from '../../services/farmService';
import { recommendationService } from '../../services/recommendationService';
import { extractApiError } from '../../services/api';
import { Farm, Farmer, RecommendedCropItem } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

export const CropAdvisorScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const { language } = useAppStore();
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);

  const [farmerId, setFarmerId] = useState<string>(
    route?.params?.preselectedFarmerId ? String(route.params.preselectedFarmerId) : ''
  );
  const [farmId, setFarmId] = useState<string>(
    route?.params?.preselectedFarmId ? String(route.params.preselectedFarmId) : ''
  );
  const [landArea, setLandArea] = useState('2.0');
  const [areaUnit, setAreaUnit] = useState<'Hectare' | 'Acre'>('Hectare');
  const [soilType, setSoilType] = useState('Alluvial');
  const [soilPh, setSoilPh] = useState('6.8');
  const [season, setSeason] = useState('Rabi');
  const [irrigationAvailable, setIrrigationAvailable] = useState(true);
  const [waterAvailability, setWaterAvailability] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [location, setLocation] = useState('Lucknow, Uttar Pradesh');
  const [temperature, setTemperature] = useState('');
  const [rainfall, setRainfall] = useState('');

  const [loading, setLoading] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [results, setResults] = useState<RecommendedCropItem[]>([]);
  const [resolvedHa, setResolvedHa] = useState<number>(2.0);
  const [lastInputSummary, setLastInputSummary] = useState<Record<string, any>>({});

  useEffect(() => {
    (async () => {
      try {
        const [fr, fm] = await Promise.all([farmerService.list({ limit: 50 }), farmService.list({ limit: 50 })]);
        setFarmers(fr.items);
        setFarms(fm.items);
      } catch {
        // optional dropdowns
      }
    })();
  }, []);

  useEffect(() => {
    if (farmId) {
      const f = farms.find((x) => String(x.farm_id) === farmId);
      if (f) {
        setLandArea(String(f.land_area));
        setAreaUnit('Hectare');
        setSoilType(f.soil_type);
        setLocation(f.location);
      }
    }
  }, [farmId, farms]);

  const detectLocation = async () => {
    setLocLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission was not granted.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      const rev = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (rev.length > 0) {
        const p = rev[0];
        setLocation([p.city || p.subregion, p.region].filter(Boolean).join(', ') || `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`);
      } else {
        setLocation(`${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`);
      }
    } catch (err: any) {
      Alert.alert('Location Error', err?.message || 'Unable to read GPS.');
    } finally {
      setLocLoading(false);
    }
  };

  const handleRecommend = async () => {
    const areaNum = parseFloat(landArea);
    if (!areaNum || areaNum <= 0) {
      Alert.alert('Validation', 'Enter a valid land area > 0.');
      return;
    }
    setLoading(true);
    try {
      const res = await recommendationService.recommend({
        farmer_id: farmerId ? Number(farmerId) : undefined,
        farm_id: farmId ? Number(farmId) : undefined,
        land_area: areaNum,
        area_unit: areaUnit,
        soil_type: soilType,
        soil_ph: parseFloat(soilPh) || 6.8,
        season,
        irrigation_available: irrigationAvailable,
        water_availability: waterAvailability,
        location: location.trim() || 'India',
        temperature: temperature.trim() ? parseFloat(temperature) : undefined,
        rainfall: rainfall.trim() ? parseFloat(rainfall) : undefined,
      });
      setResults(res.recommendations);
      setResolvedHa(res.land_area_ha);
      setLastInputSummary(res.input_summary);
    } catch (err) {
      Alert.alert('Recommendation Error', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const filteredFarms = farmerId ? farms.filter((f) => String(f.farmer_id) === farmerId) : farms;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Smart Crop Advisor"
        subtitle="Soil, Season & Resource Engine"
        showBack={navigation.canGoBack()}
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.calcStrip}>
          {[
            ['NPK', 'NPKCalculator'],
            ['Seed', 'SeedCalculator'],
            ['Water', 'WaterCalculator'],
            ['Profit', 'ProfitCalculator'],
          ].map(([label, scr]) => (
            <TouchableOpacity key={scr} onPress={() => navigation.navigate(scr)} style={styles.calcPill}>
              <Text style={styles.calcPillText}>{label} Calc</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.card, SHADOWS.card]}>
          <SelectPicker
            label="Farmer (Optional)"
            selectedValue={farmerId}
            onSelect={(v) => {
              setFarmerId(v);
              setFarmId('');
            }}
            options={[{ label: 'Any / General', value: '' }, ...farmers.map((f) => ({ label: f.farmer_name, value: String(f.farmer_id) }))]}
          />
          <SelectPicker
            label="Farm Plot (Optional)"
            selectedValue={farmId}
            onSelect={setFarmId}
            options={[{ label: 'Manual Input', value: '' }, ...filteredFarms.map((f) => ({ label: `${f.farm_name} (${f.land_area} ha)`, value: String(f.farm_id) }))]}
          />

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <CustomInput label="Land Area *" value={landArea} onChangeText={setLandArea} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <SelectPicker
                label="Area Unit"
                selectedValue={areaUnit}
                onSelect={(v) => setAreaUnit(v as any)}
                options={[
                  { label: 'Hectare', value: 'Hectare' },
                  { label: 'Acre', value: 'Acre' },
                ]}
              />
            </View>
          </View>

          <SelectPicker
            label="Soil Type *"
            selectedValue={soilType}
            onSelect={setSoilType}
            options={APP_CONFIG.soilTypes.map((s) => ({ label: s, value: s }))}
          />
          <SelectPicker
            label="Season *"
            selectedValue={season}
            onSelect={setSeason}
            options={APP_CONFIG.seasons.map((s) => ({ label: s, value: s }))}
          />

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <CustomInput label="Soil pH" value={soilPh} onChangeText={setSoilPh} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <SelectPicker
                label="Water Availability"
                selectedValue={waterAvailability}
                onSelect={(v) => setWaterAvailability(v as any)}
                options={[
                  { label: 'Low', value: 'Low' },
                  { label: 'Medium', value: 'Medium' },
                  { label: 'High', value: 'High' },
                ]}
              />
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Assured Irrigation Available</Text>
            <Switch value={irrigationAvailable} onValueChange={setIrrigationAvailable} trackColor={{ true: COLORS.accent }} />
          </View>

          <CustomInput label="Location" value={location} onChangeText={setLocation} />
          <TouchableOpacity onPress={detectLocation} style={styles.gpsBtn} disabled={locLoading}>
            <Ionicons name="locate-outline" size={16} color={COLORS.primary} />
            <Text style={styles.gpsText}>{locLoading ? 'Detecting GPS...' : 'Use Current GPS Location'}</Text>
          </TouchableOpacity>

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <CustomInput label="Temp °C (Optional)" value={temperature} onChangeText={setTemperature} keyboardType="decimal-pad" placeholder="e.g. 22" />
            </View>
            <View style={{ flex: 1 }}>
              <CustomInput label="Rainfall mm (Optional)" value={rainfall} onChangeText={setRainfall} keyboardType="decimal-pad" placeholder="e.g. 450" />
            </View>
          </View>

          <CustomButton title={t(language, 'getRecommendation')} onPress={handleRecommend} loading={loading} />
        </View>

        {results.length > 0 ? (
          <View style={{ marginTop: 8 }}>
            <Text style={styles.resultsHeader}>
              Recommended Crops for {resolvedHa} ha ({season}, {soilType})
            </Text>
            {results.map((item) => (
              <TouchableOpacity
                key={item.crop_id}
                onPress={() =>
                  navigation.navigate('CropRecommendationDetails', {
                    item,
                    landAreaHa: resolvedHa,
                    inputSummary: lastInputSummary,
                    farmerId: farmerId ? Number(farmerId) : undefined,
                    farmId: farmId ? Number(farmId) : undefined,
                  })
                }
                style={[styles.recCard, SHADOWS.card]}
              >
                <View style={styles.recTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recTitle}>
                      {item.crop_name} ({item.hindi_name})
                    </Text>
                    <Text style={styles.recSub}>
                      ID #{item.crop_id} • {item.season} • Moisture: {item.optimal_moisture}
                    </Text>
                  </View>
                  <View style={styles.scoreBadge}>
                    <Text style={styles.scoreText}>{item.compatibility_score}%</Text>
                  </View>
                </View>
                <Text style={styles.recMeta}>Soils: {item.suitable_soils}</Text>
                <View style={styles.grid}>
                  <Text style={styles.cell}>Seed: {item.seed_requirement_kg} kg</Text>
                  <Text style={styles.cell}>
                    NPK: {item.nitrogen_kg}/{item.phosphorus_kg}/{item.potassium_kg} kg
                  </Text>
                  <Text style={styles.cell}>Water: {item.water_requirement_mm} mm</Text>
                  <Text style={styles.cell}>Est. Yield: {item.estimated_yield_qtl} qtl</Text>
                  <Text style={styles.cell}>Est. Cost: ₹{Math.round(item.estimated_cost_inr).toLocaleString('en-IN')}</Text>
                  <Text style={styles.cellProfit}>
                    Est. Net Profit: ₹{Math.round(item.estimated_net_profit_inr).toLocaleString('en-IN')}
                  </Text>
                </View>
                <Text style={styles.tapMore}>Tap for detailed analytics, PDF & AI →</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  calcStrip: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  calcPill: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  calcPillText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  row2: { flexDirection: 'row', gap: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  switchLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  gpsBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  gpsText: { color: COLORS.secondary, fontSize: 12, fontWeight: '700' },
  resultsHeader: { fontSize: 16, fontWeight: '800', color: COLORS.primary, marginBottom: 10, marginTop: 6 },
  recCard: { backgroundColor: COLORS.white, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  recTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recTitle: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  recSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  scoreBadge: { backgroundColor: COLORS.successBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  scoreText: { color: COLORS.primary, fontWeight: '800', fontSize: 13 },
  recMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  cell: { backgroundColor: COLORS.background, fontSize: 11, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, color: COLORS.text },
  cellProfit: { backgroundColor: COLORS.successBg, fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, color: COLORS.primary },
  tapMore: { marginTop: 10, fontSize: 12, fontWeight: '700', color: COLORS.secondary },
});
