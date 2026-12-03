import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { farmerService } from '../../services/farmerService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

export const AddFarmerScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [farmerName, setFarmerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [stateName, setStateName] = useState('Madhya Pradesh');
  const [district, setDistrict] = useState('');
  const [village, setVillage] = useState('');
  const [address, setAddress] = useState('');
  const [soilType, setSoilType] = useState('Alluvial');
  const [totalLand, setTotalLand] = useState('2.0');
  const [kisanTag, setKisanTag] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!farmerName.trim() || phone.trim().length < 10 || !village.trim() || !district.trim() || !stateName.trim()) {
      Alert.alert('Validation', 'Farmer Name, 10-digit Mobile, Village, District, and State are required.');
      return;
    }
    setSaving(true);
    try {
      const created = await farmerService.create({
        farmer_name: farmerName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        state: stateName.trim(),
        district: district.trim(),
        village: village.trim(),
        address: address.trim() || undefined,
        primary_soil_type: soilType,
        total_land_declared: parseFloat(totalLand) || 0,
        kisan_tag: kisanTag.trim() || undefined,
      });
      Alert.alert('Success', `Farmer "${created.farmer_name}" saved to database.`, [
        { text: 'View Profile', onPress: () => navigation.replace('FarmerProfile', { farmerId: created.farmer_id }) },
        { text: 'Back', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Add Farmer" subtitle="Register New Farmer in DBMS" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <CustomInput label="Farmer Name *" value={farmerName} onChangeText={setFarmerName} placeholder="e.g. Suresh Verma" />
        <CustomInput label="Mobile Number *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="9876543210" />
        <CustomInput label="Email (Optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <CustomInput label="State *" value={stateName} onChangeText={setStateName} />
        <CustomInput label="District *" value={district} onChangeText={setDistrict} placeholder="e.g. Sehore" />
        <CustomInput label="Village *" value={village} onChangeText={setVillage} placeholder="e.g. Bilkisganj" />
        <CustomInput label="Address" value={address} onChangeText={setAddress} placeholder="House / Ward / Landmark" />
        <SelectPicker
          label="Primary Soil Type"
          selectedValue={soilType}
          onSelect={setSoilType}
          options={APP_CONFIG.soilTypes.map((s) => ({ label: s, value: s }))}
        />
        <CustomInput label="Total Land (Hectares)" value={totalLand} onChangeText={setTotalLand} keyboardType="decimal-pad" />
        <CustomInput label="Kisan ID / Optional Tag" value={kisanTag} onChangeText={setKisanTag} placeholder="e.g. KISAN-MP-2001" />
        <CustomButton title="Save Farmer" onPress={handleSave} loading={saving} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
});
