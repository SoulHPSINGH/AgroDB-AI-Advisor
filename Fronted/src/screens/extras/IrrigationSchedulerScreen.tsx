import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, Switch, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { farmService } from '../../services/farmService';
import { cropService } from '../../services/cropService';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { Crop, Farm } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { SelectPicker } from '../../components/common/SelectPicker';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';

export const IrrigationSchedulerScreen: React.FC = () => {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [farmId, setFarmId] = useState('');
  const [cropId, setCropId] = useState('');
  const [dateStr, setDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [waterLiters, setWaterLiters] = useState('45000');
  const [reminder, setReminder] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [fm, cr, sc] = await Promise.all([
        farmService.list({ limit: 50 }),
        cropService.list({ limit: 50 }),
        extrasService.listIrrigation(),
      ]);
      setFarms(fm.items);
      setCrops(cr.items);
      setSchedules(sc);
      if (!farmId && fm.items.length > 0) setFarmId(String(fm.items[0].farm_id));
      if (!cropId && cr.items.length > 0) setCropId(String(cr.items[0].crop_id));
    } catch {
      // handled
    }
  }, [cropId, farmId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSchedule = async () => {
    if (!farmId || !cropId || !dateStr.trim()) {
      Alert.alert('Validation', 'Select Farm, Crop, and Date.');
      return;
    }
    setSaving(true);
    try {
      await extrasService.createIrrigation({
        farm_id: Number(farmId),
        crop_id: Number(cropId),
        irrigation_date: dateStr.trim(),
        water_quantity_liters: parseFloat(waterLiters) || 25000,
        reminder_enabled: reminder,
      });
      await load();
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Irrigation Scheduler" subtitle="Watering Plan & Reminders" />
      <FlatList
        data={schedules}
        keyExtractor={(i) => String(i.schedule_id)}
        contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
        ListHeaderComponent={
          <View style={[styles.formCard, SHADOWS.card]}>
            <SelectPicker
              label="Select Farm"
              selectedValue={farmId}
              onSelect={setFarmId}
              options={farms.map((f) => ({ label: f.farm_name, value: String(f.farm_id) }))}
            />
            <SelectPicker
              label="Select Crop"
              selectedValue={cropId}
              onSelect={setCropId}
              options={crops.map((c) => ({ label: c.crop_name, value: String(c.crop_id) }))}
            />
            <CustomInput label="Irrigation Date (YYYY-MM-DD)" value={dateStr} onChangeText={setDateStr} />
            <CustomInput label="Water Quantity (Liters)" value={waterLiters} onChangeText={setWaterLiters} keyboardType="decimal-pad" />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Enable Reminder</Text>
              <Switch value={reminder} onValueChange={setReminder} trackColor={{ true: COLORS.accent }} />
            </View>
            <CustomButton title="Schedule Irrigation" onPress={handleSchedule} loading={saving} />
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.card, SHADOWS.card]}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.farm_name} — {item.crop_name}</Text>
                <Text style={styles.meta}>
                  Date: {item.irrigation_date} • {Math.round(item.water_quantity_liters).toLocaleString('en-IN')} L
                </Text>
                <Text style={styles.meta}>
                  Status: {item.status} • Reminder: {item.reminder_enabled ? 'ON' : 'OFF'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {item.status !== 'Completed' ? (
                  <TouchableOpacity
                    onPress={async () => {
                      await extrasService.updateIrrigationStatus(item.schedule_id, 'Completed');
                      load();
                    }}
                  >
                    <Ionicons name="checkmark-circle-outline" size={22} color={COLORS.secondary} />
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={async () => {
                    await extrasService.deleteIrrigation(item.schedule_id);
                    load();
                  }}
                >
                  <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  formCard: { backgroundColor: COLORS.white, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  switchLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
});
