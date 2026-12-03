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
import { SimplePieChart } from '../../components/charts/SimplePieChart';

export const ProfitCalculatorScreen: React.FC = () => {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [cropId, setCropId] = useState('');
  const [area, setArea] = useState('2.0');
  const [expYield, setExpYield] = useState('45');
  const [price, setPrice] = useState('2275');
  const [seedCost, setSeedCost] = useState('8400');
  const [fertCost, setFertCost] = useState('14000');
  const [labourCost, setLabourCost] = useState('25000');
  const [irrigCost, setIrrigCost] = useState('8000');
  const [transCost, setTransCost] = useState('4000');
  const [otherCost, setOtherCost] = useState('2600');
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
          setExpYield(String(c.expected_yield));
          setPrice(String(c.market_price_per_quintal));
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
      setExpYield(String(c.expected_yield));
      setPrice(String(c.market_price_per_quintal));
    }
  };

  const calculate = async () => {
    setLoading(true);
    try {
      const data = await calculatorService.profit({
        crop_id: cropId ? Number(cropId) : undefined,
        land_area: parseFloat(area) || 1,
        area_unit: 'Hectare',
        expected_yield_qtl_per_ha: parseFloat(expYield) || 1,
        market_price_per_qtl: parseFloat(price) || 1,
        seed_cost: parseFloat(seedCost) || 0,
        fertilizer_cost: parseFloat(fertCost) || 0,
        labour_cost: parseFloat(labourCost) || 0,
        irrigation_cost: parseFloat(irrigCost) || 0,
        transportation_cost: parseFloat(transCost) || 0,
        other_expenses: parseFloat(otherCost) || 0,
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
      <CustomHeader title="Profit & Cost Calculator" subtitle="ROI & Expense Breakdown" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, SHADOWS.card]}>
          <SelectPicker
            label="Crop"
            selectedValue={cropId}
            onSelect={handleSelectCrop}
            options={crops.map((c) => ({ label: `${c.crop_name} (${c.hindi_name})`, value: String(c.crop_id) }))}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}><CustomInput label="Area (ha)" value={area} onChangeText={setArea} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="Yield (qtl/ha)" value={expYield} onChangeText={setExpYield} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="Price (₹/qtl)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" /></View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}><CustomInput label="Seed ₹" value={seedCost} onChangeText={setSeedCost} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="Fertilizer ₹" value={fertCost} onChangeText={setFertCost} keyboardType="decimal-pad" /></View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}><CustomInput label="Labour ₹" value={labourCost} onChangeText={setLabourCost} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="Irrigation ₹" value={irrigCost} onChangeText={setIrrigCost} keyboardType="decimal-pad" /></View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}><CustomInput label="Transport ₹" value={transCost} onChangeText={setTransCost} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><CustomInput label="Other ₹" value={otherCost} onChangeText={setOtherCost} keyboardType="decimal-pad" /></View>
          </View>
          <CustomButton title="Analyze Profit & ROI" onPress={calculate} loading={loading} />
        </View>

        {result ? (
          <View style={[styles.card, SHADOWS.card, { marginTop: 12 }]}>
            <Text style={styles.title}>{result.crop_name} Financial Summary</Text>
            <Text style={styles.metric}>Gross Revenue: ₹{Math.round(result.gross_revenue_inr).toLocaleString('en-IN')}</Text>
            <Text style={styles.metric}>Total Expenses: ₹{Math.round(result.total_expenses_inr).toLocaleString('en-IN')}</Text>
            <Text style={styles.profit}>Net Profit: ₹{Math.round(result.net_profit_inr).toLocaleString('en-IN')}</Text>
            <Text style={styles.metric}>Profit / Hectare: ₹{Math.round(result.profit_per_hectare_inr).toLocaleString('en-IN')}</Text>
            <Text style={styles.metric}>ROI: {result.roi_percentage}% • Break-even Yield: {result.break_even_yield_qtl} qtl</Text>

            <View style={{ marginTop: 12 }}>
              <SimplePieChart
                unit="₹"
                data={[
                  { label: 'Seed', value: result.expense_breakdown.seed_cost },
                  { label: 'Fertilizer', value: result.expense_breakdown.fertilizer_cost },
                  { label: 'Labour', value: result.expense_breakdown.labour_cost },
                  { label: 'Irrigation', value: result.expense_breakdown.irrigation_cost },
                  { label: 'Transport', value: result.expense_breakdown.transportation_cost },
                  { label: 'Other', value: result.expense_breakdown.other_expenses },
                ]}
              />
            </View>
            <Text style={styles.note}>{result.disclaimer}</Text>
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
  title: { fontSize: 17, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  metric: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  profit: { fontSize: 17, fontWeight: '800', color: COLORS.secondary, marginVertical: 4 },
  note: { fontSize: 11, color: COLORS.textMuted, marginTop: 10 },
});
