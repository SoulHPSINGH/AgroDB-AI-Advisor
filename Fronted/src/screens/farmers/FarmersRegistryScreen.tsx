import React, { useCallback, useEffect, useState } from 'react';
import { View, FlatList, TouchableOpacity, Text, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { farmerService } from '../../services/farmerService';
import { extractApiError } from '../../services/api';
import { Farmer } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { SelectPicker } from '../../components/common/SelectPicker';
import { FarmerCard } from '../../components/cards/FarmerCard';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const FarmersRegistryScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [search, setSearch] = useState('');
  const [soilFilter, setSoilFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Farmer | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFarmers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await farmerService.list({
        search: search.trim() || undefined,
        soil_type: soilFilter || undefined,
        limit: 50,
      });
      setFarmers(res.items);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, soilFilter]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadFarmers);
    return unsub;
  }, [loadFarmers, navigation]);

  useEffect(() => {
    const timer = setTimeout(loadFarmers, 250);
    return () => clearTimeout(timer);
  }, [loadFarmers]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await farmerService.remove(deleteTarget.farmer_id);
      setDeleteTarget(null);
      await loadFarmers();
    } catch (err) {
      Alert.alert('Delete Error', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Farmers Registry"
        subtitle={`${farmers.length} Registered Farmers`}
        showBack={navigation.canGoBack()}
        rightElement={
          <TouchableOpacity onPress={() => navigation.navigate('AddFarmer')} style={styles.addHeaderBtn}>
            <Ionicons name="add" size={20} color={COLORS.primary} />
            <Text style={styles.addHeaderText}>Add</Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.filterBox}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, village, phone, Kisan ID..." />
        <SelectPicker
          label="Filter by Soil Type"
          selectedValue={soilFilter}
          onSelect={setSoilFilter}
          options={[{ label: 'All Soils', value: '' }, ...APP_CONFIG.soilTypes.map((s) => ({ label: s, value: s }))]}
        />
      </View>

      {loading && farmers.length === 0 ? (
        <LoadingIndicator skeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadFarmers} />
      ) : (
        <FlatList
          data={farmers}
          keyExtractor={(item) => String(item.farmer_id)}
          contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
          onRefresh={loadFarmers}
          refreshing={loading}
          ListEmptyComponent={
            <EmptyState
              title="No Farmers Found"
              subtitle="Add a new farmer or adjust your search filters."
              actionLabel="Add Farmer"
              onAction={() => navigation.navigate('AddFarmer')}
            />
          }
          renderItem={({ item }) => (
            <FarmerCard
              farmer={item}
              onViewProfile={() => navigation.navigate('FarmerProfile', { farmerId: item.farmer_id })}
              onPlanCrop={() => navigation.navigate('CropAdvisorTab', { preselectedFarmerId: item.farmer_id })}
              onEdit={() => navigation.navigate('EditFarmer', { farmerId: item.farmer_id })}
              onDelete={() => setDeleteTarget(item)}
              onQRCard={() => navigation.navigate('FarmerQRCard', { farmerId: item.farmer_id })}
            />
          )}
        />
      )}

      <ConfirmationModal
        visible={Boolean(deleteTarget)}
        title="Delete Farmer?"
        message={`Delete ${deleteTarget?.farmer_name} and all linked farms/records? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  filterBox: { paddingHorizontal: 14, paddingTop: 12 },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    gap: 2,
  },
  addHeaderText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
});
