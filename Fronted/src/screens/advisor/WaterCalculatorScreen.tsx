import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { cropService } from '../../services/cropService';
import { calculatorService } from '../../services/calculatorService';
import { extractApiError } from '../../services/api';
import { Crop } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

export const WaterCalculatorScreen: React.FC = () => {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [cropId, setCropId] = useState('');
  const [area, setArea] = useState('2.0');
  const [unit, setUnit] = useState<'Hectare' | 'Acre'>('Hectare');
  const [method, setMethod] = useState<'Drip' | 'Sprinkler' | 'Flood' | 'Furrow' | 'Rainfed'>('Drip');
  const [waterMm, setWaterMm] = useState('450');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await cropService.list({ limit: 50 });
        setCrops(res.items);
        if (res.items.length > 0) {
          setCropId(String(res.items[0].crop_id));
          setWaterMm(String(res.items[0].water_requirement));
        }
      } catch {
        // manual
      }
    })();
  }, []);

  const handleSelectCrop = (id: string) => {
    setCropId(id);
    const c = crops.find((x) => String(x.crop_id) === id);
    if (c) setWaterMm(String(c.water_requirement));
  };

  const calculate = async () => {
    setLoading(true);
    try {
      const data = await calculatorService.water({
        crop_id: cropId ? Number(cropId) : undefined,
        cultivated_area: parseFloat(area) || 1,
        area_unit: unit,
        irrigation_method: method,
        crop_water_requirement_mm: parseFloat(waterMm) || 450,
      });
      setResult(data);
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Water Requirement Calculator" subtitle="Net, Gross & Daily Water Demand" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, SHADOWS.card]}>
          <SelectPicker
            label="Crop"
            selectedValue={cropId}
            onSelect={handleSelectCrop}
            options={crops.map((c) => ({ label: `${c.crop_name} (${c.hindi_name})`, value: String(c.crop_id) }))}
          />
          <CustomInput label="Cultivated Area" value={area} onChangeText={setArea} keyboardType="decimal-pad" />
          <SelectPicker
            label="Unit"
            selectedValue={unit}
            onSelect={(v) => setUnit(v as any)}
            options={[
              { label: 'Hectare', value: 'Hectare' },
              { label: 'Acre', value: 'Acre' },
            ]}
          />
          <SelectPicker
            label="Irrigation Method"
            selectedValue={method}
            onSelect={(v) => setMethod(v as any)}
            options={APP_CONFIG.irrigationMethods.map((m) => ({ label: m, value: m }))}
          />
          <CustomInput label="Crop Water Depth (mm)" value={waterMm} onChangeText={setWaterMm} keyboardType="decimal-pad" />
          <CustomButton title="Calculate Water Requirement" onPress={calculate} loading={loading} />
        </View>

        {result ? (
          <View style={[styles.card, SHADOWS.card, { marginTop: 12 }]}>
            <Text style={styles.title}>{result.crop_name} — {result.irrigation_method} ({result.efficiency_percent}% eff.)</Text>
            <Text style={styles.metric}>Net Water: {Math.round(result.net_water_liters).toLocaleString('en-IN')} L ({result.net_water_cubic_meters} m³)</Text>
            <Text style={styles.metric}>Gross Water: {Math.round(result.gross_water_liters).toLocaleString('en-IN')} L ({result.gross_water_cubic_meters} m³)</Text>
            <Text style={styles.daily}>Daily Average: {Math.round(result.daily_water_liters).toLocaleString('en-IN')} L/day</Text>
            <Text style={styles.note}>{result.notes}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  metric: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  daily: { fontSize: 15, fontWeight: '800', color: '#0284C7', marginTop: 6 },
  note: { fontSize: 11, color: COLORS.textMuted, marginTop: 8 },
});
