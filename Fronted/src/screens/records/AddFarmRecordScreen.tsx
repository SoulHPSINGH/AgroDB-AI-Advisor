import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { farmService } from '../../services/farmService';
import { cropService } from '../../services/cropService';
import { farmRecordService } from '../../services/farmRecordService';
import { extractApiError } from '../../services/api';
import { Crop, Farm } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

export const AddFarmRecordScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [farmId, setFarmId] = useState<string>(route?.params?.farmId ? String(route.params.farmId) : '');
  const [cropId, setCropId] = useState<string>(route?.params?.cropId ? String(route.params.cropId) : '');
  const [season, setSeason] = useState('Rabi');
  const [area, setArea] = useState('1.5');
  const [sowingDate, setSowingDate] = useState(new Date().toISOString().slice(0, 10));
  const [harvestDate, setHarvestDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [fRes, cRes] = await Promise.all([farmService.list({ limit: 50 }), cropService.list({ limit: 50 })]);
        setFarms(fRes.items);
        setCrops(cRes.items);
        if (!farmId && fRes.items.length > 0) setFarmId(String(fRes.items[0].farm_id));
        if (!cropId && cRes.items.length > 0) setCropId(String(cRes.items[0].crop_id));
      } catch {
        // handled on save
      }
    })();
  }, [cropId, farmId]);

  const handleSave = async () => {
    const numArea = parseFloat(area);
    if (!farmId || !cropId || !numArea || numArea <= 0 || !sowingDate.trim()) {
      Alert.alert('Validation', 'Select Farm, Crop, valid Cultivated Area, and Sowing Date (YYYY-MM-DD).');
      return;
    }
    setSaving(true);
    try {
      await farmRecordService.create({
        farm_id: Number(farmId),
        crop_id: Number(cropId),
        season,
        cultivated_area: numArea,
        sowing_date: sowingDate.trim(),
        harvest_date: harvestDate.trim() || null,
        status: 'Active',
        notes: notes.trim() || undefined,
      });
      Alert.alert('Saved', 'Farm record created in MongoDB database.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Add Farm Record" subtitle="New Cultivation Log" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <SelectPicker
          label="Farm (Farmer Plot) *"
          selectedValue={farmId}
          onSelect={setFarmId}
          options={farms.map((f) => ({ label: `${f.farm_name} (${f.farmer_name})`, value: String(f.farm_id) }))}
        />
        <SelectPicker
          label="Crop *"
          selectedValue={cropId}
          onSelect={setCropId}
          options={crops.map((c) => ({ label: `${c.crop_name} (${c.hindi_name})`, value: String(c.crop_id) }))}
        />
        <SelectPicker
          label="Season"
          selectedValue={season}
          onSelect={setSeason}
          options={APP_CONFIG.seasons.map((s) => ({ label: s, value: s }))}
        />
        <CustomInput label="Cultivated Area (Hectares) *" value={area} onChangeText={setArea} keyboardType="decimal-pad" />
        <CustomInput label="Sowing Date (YYYY-MM-DD) *" value={sowingDate} onChangeText={setSowingDate} placeholder="2026-11-20" />
        <CustomInput label="Expected Harvest Date (YYYY-MM-DD)" value={harvestDate} onChangeText={setHarvestDate} placeholder="2027-03-25" />
        <CustomInput label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Seed variety or field notes" />
        <CustomButton title="Save Farm Record" onPress={handleSave} loading={saving} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({ scroll: { padding: 16, paddingBottom: 40 } });
