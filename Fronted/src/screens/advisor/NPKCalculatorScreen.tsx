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
import { SimpleBarChart } from '../../components/charts/SimpleBarChart';

export const NPKCalculatorScreen: React.FC = () => {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [cropId, setCropId] = useState<string>('');
  const [landArea, setLandArea] = useState('2.0');
  const [areaUnit, setAreaUnit] = useState<'Hectare' | 'Acre'>('Hectare');
  const [nRate, setNRate] = useState('120');
  const [pRate, setPRate] = useState('60');
  const [kRate, setKRate] = useState('40');
  const [ureaPct, setUreaPct] = useState('46');
  const [dapNPct, setDapNPct] = useState('18');
  const [dapPPct, setDapPPct] = useState('46');
  const [mopPct, setMopPct] = useState('60');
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
          setNRate(String(c.nitrogen_rate));
          setPRate(String(c.phosphorus_rate));
          setKRate(String(c.potassium_rate));
        }
      } catch {
        // fallback manual rates
      }
    })();
  }, []);

  const handleCropSelect = (id: string) => {
    setCropId(id);
    const c = crops.find((x) => String(x.crop_id) === id);
    if (c) {
      setNRate(String(c.nitrogen_rate));
      setPRate(String(c.phosphorus_rate));
      setKRate(String(c.potassium_rate));
    }
  };

  const handleCalculate = async () => {
    setLoading(true);
    try {
      const data = await calculatorService.npk({
        crop_id: cropId ? Number(cropId) : undefined,
        land_area: parseFloat(landArea) || 1,
        area_unit: areaUnit,
        nitrogen_per_ha: parseFloat(nRate) || 0,
        phosphorus_per_ha: parseFloat(pRate) || 0,
        potassium_per_ha: parseFloat(kRate) || 0,
        urea_n_pct: parseFloat(ureaPct) || 46,
        dap_n_pct: parseFloat(dapNPct) || 18,
        dap_p_pct: parseFloat(dapPPct) || 46,
        mop_k_pct: parseFloat(mopPct) || 60,
      });
      setResult(data);
    } catch (err) {
      Alert.alert('Calculation Error', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="NPK Fertilizer Calculator" subtitle="Urea, DAP & MOP Planner" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, SHADOWS.card]}>
          <SelectPicker
            label="Select Crop"
            selectedValue={cropId}
            onSelect={handleCropSelect}
            options={crops.map((c) => ({ label: `${c.crop_name} (${c.hindi_name})`, value: String(c.crop_id) }))}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <CustomInput label="Land Area" value={landArea} onChangeText={setLandArea} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <SelectPicker
                label="Unit"
                selectedValue={areaUnit}
                onSelect={(v) => setAreaUnit(v as any)}
                options={[
                  { label: 'Hectare', value: 'Hectare' },
                  { label: 'Acre', value: 'Acre' },
                ]}
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}><CustomInput label="N (kg/ha)" value={nRate} onChangeText={setNRate} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="P (kg/ha)" value={pRate} onChangeText={setPRate} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="K (kg/ha)" value={kRate} onChangeText={setKRate} keyboardType="decimal-pad" /></View>
          </View>

          <Text style={styles.subHead}>Custom Fertilizer Nutrient %</Text>
          <View style={styles.row}>
            <View style={{ flex: 1 }}><CustomInput label="Urea N%" value={ureaPct} onChangeText={setUreaPct} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="DAP N%" value={dapNPct} onChangeText={setDapNPct} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="DAP P%" value={dapPPct} onChangeText={setDapPPct} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="MOP K%" value={mopPct} onChangeText={setMopPct} keyboardType="decimal-pad" /></View>
          </View>

          <CustomButton title="Calculate NPK & Fertilizer Bags" onPress={handleCalculate} loading={loading} />
        </View>

        {result ? (
          <View style={[styles.card, SHADOWS.card, { marginTop: 12 }]}>
            <Text style={styles.resTitle}>
              {result.crop_name} — {result.land_area_ha} ha
            </Text>
            <View style={styles.grid}>
              <Text style={styles.badge}>Total N: {result.total_nitrogen_kg} kg</Text>
              <Text style={styles.badge}>Total P: {result.total_phosphorus_kg} kg</Text>
              <Text style={styles.badge}>Total K: {result.total_potassium_kg} kg</Text>
            </View>

            <View style={styles.fertList}>
              <Text style={styles.fertRow}>• DAP Required: {result.dap_required_kg} kg ({result.dap_bags_50kg} bags)</Text>
              <Text style={styles.fertNote}>  (Supplies {result.nitrogen_supplied_by_dap_kg} kg N; remaining N = {result.remaining_nitrogen_kg} kg)</Text>
              <Text style={styles.fertRow}>• Urea Required: {result.urea_required_kg} kg ({result.urea_bags_50kg} bags)</Text>
              <Text style={styles.fertRow}>• MOP Required: {result.mop_required_kg} kg ({result.mop_bags_50kg} bags)</Text>
              <Text style={styles.cost}>Est. Fertilizer Cost: ₹{Math.round(result.estimated_fertilizer_cost_inr).toLocaleString('en-IN')}</Text>
            </View>

            <SimpleBarChart
              unit="kg"
              data={[
                { label: 'Urea', value: result.urea_required_kg, color: '#064E3B' },
                { label: 'DAP', value: result.dap_required_kg, color: '#047857' },
                { label: 'MOP', value: result.mop_required_kg, color: '#10B981' },
              ]}
            />
            <Text style={styles.note}>{result.calculation_notes}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  row: { flexDirection: 'row', gap: 8 },
  subHead: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginBottom: 6, marginTop: 4 },
  resTitle: { fontSize: 17, fontWeight: '800', color: COLORS.primary, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  badge: { backgroundColor: COLORS.successBg, color: COLORS.primary, fontWeight: '700', fontSize: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  fertList: { marginBottom: 12, gap: 4 },
  fertRow: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  fertNote: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 4 },
  cost: { fontSize: 15, fontWeight: '800', color: COLORS.secondary, marginTop: 6 },
  note: { fontSize: 11, color: COLORS.textMuted, marginTop: 10, lineHeight: 16 },
});
