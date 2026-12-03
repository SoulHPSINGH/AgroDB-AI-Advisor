import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { cropService } from '../../services/cropService';
import { calculatorService } from '../../services/calculatorService';
import { extractApiError } from '../../services/api';
import { Crop } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

export const SeedCalculatorScreen: React.FC = () => {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [cropId, setCropId] = useState('');
  const [area, setArea] = useState('2.0');
  const [unit, setUnit] = useState<'Hectare' | 'Acre'>('Hectare');
  const [seedRate, setSeedRate] = useState('100');
  const [seedPrice, setSeedPrice] = useState('42');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await cropService.list({ limit: 50 });
        setCrops(res.items);
        if (res.items.length > 0) {
          const c = res.items[0];
          setCropId(String(c.crop_id));
          setSeedRate(String(c.seed_rate));
          setSeedPrice(String(c.seed_price_per_kg));
        }
      } catch {
        // manual
      }
    })();
  }, []);

  const handleSelectCrop = (id: string) => {
    setCropId(id);
    const c = crops.find((x) => String(x.crop_id) === id);
    if (c) {
      setSeedRate(String(c.seed_rate));
      setSeedPrice(String(c.seed_price_per_kg));
    }
  };

  const calculate = async () => {
    setLoading(true);
    try {
      const data = await calculatorService.seed({
        crop_id: cropId ? Number(cropId) : undefined,
        land_area: parseFloat(area) || 1,
        area_unit: unit,
        seed_rate_kg_per_ha: parseFloat(seedRate) || 100,
        seed_price_per_kg: parseFloat(seedPrice) || 40,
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
      <CustomHeader title="Seed Requirement Calculator" subtitle="Seed Quantity & Cost Estimator" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, SHADOWS.card]}>
          <SelectPicker
            label="Crop"
            selectedValue={cropId}
            onSelect={handleSelectCrop}
            options={crops.map((c) => ({ label: `${c.crop_name} (${c.hindi_name})`, value: String(c.crop_id) }))}
          />
          <CustomInput label="Land Area" value={area} onChangeText={setArea} keyboardType="decimal-pad" />
          <SelectPicker
            label="Unit"
            selectedValue={unit}
            onSelect={(v) => setUnit(v as any)}
            options={[
              { label: 'Hectare', value: 'Hectare' },
              { label: 'Acre', value: 'Acre' },
            ]}
          />
          <CustomInput label="Seed Rate (kg/ha)" value={seedRate} onChangeText={setSeedRate} keyboardType="decimal-pad" />
          <CustomInput label="Seed Price (₹/kg)" value={seedPrice} onChangeText={setSeedPrice} keyboardType="decimal-pad" />
          <CustomButton title="Calculate Seed Requirement" onPress={calculate} loading={loading} />
        </View>

        {result ? (
          <View style={[styles.card, SHADOWS.card, { marginTop: 12 }]}>
            <Text style={styles.title}>{result.crop_name} ({result.land_area_ha} ha)</Text>
            <Text style={styles.metric}>Total Seed Required: {result.total_seed_kg} kg</Text>
            <Text style={styles.metric}>With 5% Buffer: {result.recommended_buffer_kg} kg</Text>
            <Text style={styles.cost}>Estimated Seed Cost: ₹{Math.round(result.estimated_seed_cost_inr).toLocaleString('en-IN')}</Text>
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
  title: { fontSize: 17, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  metric: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  cost: { fontSize: 16, fontWeight: '800', color: COLORS.secondary, marginTop: 6 },
  note: { fontSize: 11, color: COLORS.textMuted, marginTop: 8 },
});
