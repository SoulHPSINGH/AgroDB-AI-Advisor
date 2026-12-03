import React, { useCallback, useEffect, useState } from 'react';
import { View, FlatList, Text, TouchableOpacity, Modal, ScrollView, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { cropService } from '../../services/cropService';
import { extractApiError } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Crop } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { SelectPicker } from '../../components/common/SelectPicker';
import { CropCard } from '../../components/cards/CropCard';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const CropMasterScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'admin' || user?.role === 'agronomist';

  const [crops, setCrops] = useState<Crop[]>([]);
  const [search, setSearch] = useState('');
  const [soilFilter, setSoilFilter] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingCrop, setEditingCrop] = useState<Crop | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Crop | null>(null);

  const [cropName, setCropName] = useState('');
  const [hindiName, setHindiName] = useState('');
  const [soils, setSoils] = useState('Alluvial, Loamy');
  const [season, setSeason] = useState('Rabi');
  const [moisture, setMoisture] = useState('50-70%');
  const [seedRate, setSeedRate] = useState('100');
  const [nRate, setNRate] = useState('120');
  const [pRate, setPRate] = useState('60');
  const [kRate, setKRate] = useState('40');
  const [waterReq, setWaterReq] = useState('450');
  const [expYield, setExpYield] = useState('40');
  const [saving, setSaving] = useState(false);

  const loadCrops = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await cropService.list({
        search: search.trim() || undefined,
        soil: soilFilter || undefined,
        season: seasonFilter || undefined,
      });
      setCrops(res.items);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, soilFilter, seasonFilter]);

  useEffect(() => {
    const t = setTimeout(loadCrops, 200);
    return () => clearTimeout(t);
  }, [loadCrops]);

  const openModal = (crop?: Crop) => {
    if (crop) {
      setEditingCrop(crop);
      setCropName(crop.crop_name);
      setHindiName(crop.hindi_name);
      setSoils(crop.suitable_soils);
      setSeason(crop.season);
      setMoisture(crop.optimal_moisture);
      setSeedRate(String(crop.seed_rate));
      setNRate(String(crop.nitrogen_rate));
      setPRate(String(crop.phosphorus_rate));
      setKRate(String(crop.potassium_rate));
      setWaterReq(String(crop.water_requirement));
      setExpYield(String(crop.expected_yield));
    } else {
      setEditingCrop(null);
      setCropName('');
      setHindiName('');
      setSoils('Alluvial, Loamy');
      setSeason('Rabi');
      setMoisture('50-70%');
      setSeedRate('80');
      setNRate('100');
      setPRate('50');
      setKRate('40');
      setWaterReq('400');
      setExpYield('35');
    }
    setModalVisible(true);
  };

  const handleSaveCrop = async () => {
    if (!cropName.trim() || !hindiName.trim()) {
      Alert.alert('Validation', 'Crop Name and Hindi Name are required.');
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        crop_name: cropName.trim(),
        hindi_name: hindiName.trim(),
        suitable_soils: soils.trim(),
        season,
        optimal_moisture: moisture.trim(),
        seed_rate: parseFloat(seedRate) || 50,
        nitrogen_rate: parseFloat(nRate) || 60,
        phosphorus_rate: parseFloat(pRate) || 30,
        potassium_rate: parseFloat(kRate) || 20,
        water_requirement: parseFloat(waterReq) || 400,
        expected_yield: parseFloat(expYield) || 25,
      };
      if (editingCrop) {
        await cropService.update(editingCrop.crop_id, payload);
      } else {
        await cropService.create(payload);
      }
      setModalVisible(false);
      await loadCrops();
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCrop = async () => {
    if (!deleteTarget) return;
    try {
      await cropService.remove(deleteTarget.crop_id);
      setDeleteTarget(null);
      await loadCrops();
    } catch (err) {
      setDeleteTarget(null);
      Alert.alert('Cannot Delete', extractApiError(err));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Crop Master Database"
        subtitle={`${crops.length} Reference Crops (Sample Rates)`}
        rightElement={
          isAdmin ? (
            <TouchableOpacity onPress={() => openModal()} style={styles.addBtn}>
              <Ionicons name="add" size={18} color={COLORS.primary} />
              <Text style={styles.addText}>Add</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <View style={styles.filters}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search crop or Hindi name..." />
        <SelectPicker
          label="Season"
          selectedValue={seasonFilter}
          onSelect={setSeasonFilter}
          options={[{ label: 'All Seasons', value: '' }, ...APP_CONFIG.seasons.map((s) => ({ label: s, value: s }))]}
        />
        <SelectPicker
          label="Soil"
          selectedValue={soilFilter}
          onSelect={setSoilFilter}
          options={[{ label: 'All Soils', value: '' }, ...APP_CONFIG.soilTypes.map((s) => ({ label: s, value: s }))]}
        />
      </View>

      {loading && crops.length === 0 ? (
        <LoadingIndicator skeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCrops} />
      ) : (
        <FlatList
          data={crops}
          keyExtractor={(c) => String(c.crop_id)}
          contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
          ListHeaderComponent={
            <View style={styles.notice}>
              <Text style={styles.noticeText}>
                Master Reference Relation (`crops` table). Rates shown are configurable sample planning figures; verify local KVK advisories.
              </Text>
            </View>
          }
          ListEmptyComponent={<EmptyState title="No Matching Crops" />}
          renderItem={({ item }) => (
            <CropCard
              crop={item}
              isAdmin={isAdmin}
              onPress={() => navigation.navigate('NutrientAnalytics', { cropId: item.crop_id })}
              onEdit={() => openModal(item)}
              onDelete={user?.role === 'admin' ? () => setDeleteTarget(item) : undefined}
            />
          )}
        />
      )}

      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>
          <CustomHeader title={editingCrop ? 'Edit Crop' : 'Add Master Crop'} showBack={false} />
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
            <CustomInput label="Crop Name *" value={cropName} onChangeText={setCropName} />
            <CustomInput label="Hindi Name *" value={hindiName} onChangeText={setHindiName} />
            <CustomInput label="Suitable Soils" value={soils} onChangeText={setSoils} />
            <SelectPicker
              label="Season"
              selectedValue={season}
              onSelect={setSeason}
              options={APP_CONFIG.seasons.map((s) => ({ label: s, value: s }))}
            />
            <CustomInput label="Optimal Moisture" value={moisture} onChangeText={setMoisture} />
            <CustomInput label="Seed Rate (kg/ha)" value={seedRate} onChangeText={setSeedRate} keyboardType="decimal-pad" />
            <CustomInput label="Nitrogen Rate (kg/ha)" value={nRate} onChangeText={setNRate} keyboardType="decimal-pad" />
            <CustomInput label="Phosphorus Rate (kg/ha)" value={pRate} onChangeText={setPRate} keyboardType="decimal-pad" />
            <CustomInput label="Potassium Rate (kg/ha)" value={kRate} onChangeText={setKRate} keyboardType="decimal-pad" />
            <CustomInput label="Water Requirement (mm)" value={waterReq} onChangeText={setWaterReq} keyboardType="decimal-pad" />
            <CustomInput label="Expected Yield (qtl/ha)" value={expYield} onChangeText={setExpYield} keyboardType="decimal-pad" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <CustomButton title="Cancel" variant="outline" onPress={() => setModalVisible(false)} style={{ flex: 1 }} />
              <CustomButton title="Save Crop" onPress={handleSaveCrop} loading={saving} style={{ flex: 1 }} />
            </View>
          </ScrollView>
        </View>
      </Modal>

      <ConfirmationModal
        visible={Boolean(deleteTarget)}
        title="Delete Crop?"
        message={`Delete ${deleteTarget?.crop_name}? (Blocked if referenced by Farm Records)`}
        danger
        onConfirm={handleDeleteCrop}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  filters: { paddingHorizontal: 14, paddingTop: 10 },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  addText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  notice: { backgroundColor: COLORS.highlight, borderRadius: 10, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: COLORS.highlightBorder },
  noticeText: { fontSize: 11, color: '#854D0E' },
});
