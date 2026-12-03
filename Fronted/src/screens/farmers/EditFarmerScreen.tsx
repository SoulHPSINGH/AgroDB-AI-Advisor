import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { farmerService } from '../../services/farmerService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

export const EditFarmerScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const farmerId: number = route.params.farmerId;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [farmerName, setFarmerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [village, setVillage] = useState('');
  const [address, setAddress] = useState('');
  const [soilType, setSoilType] = useState('Alluvial');
  const [totalLand, setTotalLand] = useState('');
  const [kisanTag, setKisanTag] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const f = await farmerService.getProfile(farmerId);
        setFarmerName(f.farmer_name);
        setPhone(f.phone);
        setEmail(f.email || '');
        setStateName(f.state);
        setDistrict(f.district);
        setVillage(f.village);
        setAddress(f.address || '');
        setSoilType(f.primary_soil_type || 'Alluvial');
        setTotalLand(String(f.total_land_declared ?? f.total_land_ha ?? ''));
        setKisanTag(f.kisan_tag || '');
      } catch (err) {
        Alert.alert('Load Error', extractApiError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [farmerId]);

  const handleUpdate = async () => {
    setSaving(true);
    try {
      await farmerService.update(farmerId, {
        farmer_name: farmerName.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        state: stateName.trim(),
        district: district.trim(),
        village: village.trim(),
        address: address.trim() || null,
        primary_soil_type: soilType,
        total_land_declared: parseFloat(totalLand) || 0,
        kisan_tag: kisanTag.trim() || null,
      });
      Alert.alert('Updated', 'Farmer details updated successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Update Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Edit Farmer" subtitle={`Farmer #${farmerId}`} />
      {loading ? (
        <LoadingIndicator />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <CustomInput label="Farmer Name" value={farmerName} onChangeText={setFarmerName} />
          <CustomInput label="Mobile Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <CustomInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
          <CustomInput label="State" value={stateName} onChangeText={setStateName} />
          <CustomInput label="District" value={district} onChangeText={setDistrict} />
          <CustomInput label="Village" value={village} onChangeText={setVillage} />
          <CustomInput label="Address" value={address} onChangeText={setAddress} />
          <SelectPicker
            label="Primary Soil Type"
            selectedValue={soilType}
            onSelect={setSoilType}
            options={APP_CONFIG.soilTypes.map((s) => ({ label: s, value: s }))}
          />
          <CustomInput label="Total Land (ha)" value={totalLand} onChangeText={setTotalLand} keyboardType="decimal-pad" />
          <CustomInput label="Kisan Tag" value={kisanTag} onChangeText={setKisanTag} />
          <CustomButton title="Update Farmer" onPress={handleUpdate} loading={saving} />
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({ scroll: { padding: 16, paddingBottom: 40 } });
