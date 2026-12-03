import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { farmerService } from '../../services/farmerService';
import { farmService } from '../../services/farmService';
import { extractApiError } from '../../services/api';
import { Farmer } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

export const AddFarmScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [farmerId, setFarmerId] = useState<string>(route?.params?.farmerId ? String(route.params.farmerId) : '');
  const [farmName, setFarmName] = useState('');
  const [area, setArea] = useState('2.0');
  const [soilType, setSoilType] = useState('Alluvial');
  const [irrigationType, setIrrigationType] = useState('Drip');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await farmerService.list({ limit: 50 });
        setFarmers(res.items);
        if (!farmerId && res.items.length > 0) {
          setFarmerId(String(res.items[0].farmer_id));
        }
      } catch {
        // handled on save
      }
    })();
  }, [farmerId]);

  const handleSave = async () => {
    const parsedArea = parseFloat(area);
    if (!farmerId || !farmName.trim() || !parsedArea || parsedArea <= 0 || !location.trim()) {
      Alert.alert('Validation', 'Select Farmer and provide Farm Name, valid Area (>0), and Location.');
      return;
    }
    setSaving(true);
    try {
      const created = await farmService.create({
        farmer_id: Number(farmerId),
        farm_name: farmName.trim(),
        land_area: parsedArea,
        soil_type: soilType,
        irrigation_type: irrigationType,
        location: location.trim(),
        notes: notes.trim() || undefined,
      });
      Alert.alert('Saved', `Farm "${created.farm_name}" added.`, [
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
      <CustomHeader title="Add Farm" subtitle="Register Agricultural Plot" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <SelectPicker
          label="Select Farmer *"
          selectedValue={farmerId}
          onSelect={setFarmerId}
          options={farmers.map((f) => ({ label: `${f.farmer_name} (#${f.farmer_id})`, value: String(f.farmer_id) }))}
        />
        <CustomInput label="Farm Name *" value={farmName} onChangeText={setFarmName} placeholder="e.g. East Canal Plot" />
        <CustomInput label="Area (Hectares) *" value={area} onChangeText={setArea} keyboardType="decimal-pad" />
        <SelectPicker
          label="Soil Type"
          selectedValue={soilType}
          onSelect={setSoilType}
          options={APP_CONFIG.soilTypes.map((s) => ({ label: s, value: s }))}
        />
        <SelectPicker
          label="Irrigation Method"
          selectedValue={irrigationType}
          onSelect={setIrrigationType}
          options={['Drip', 'Sprinkler', 'Tube Well', 'Canal', 'Rainfed'].map((s) => ({ label: s, value: s }))}
        />
        <CustomInput label="Location *" value={location} onChangeText={setLocation} placeholder="Village, District, State" />
        <CustomInput label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Soil or drainage observations" />
        <CustomButton title="Save Farm" onPress={handleSave} loading={saving} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({ scroll: { padding: 16, paddingBottom: 40 } });
