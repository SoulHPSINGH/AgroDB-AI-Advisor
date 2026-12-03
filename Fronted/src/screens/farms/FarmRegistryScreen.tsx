import React, { useCallback, useEffect, useState } from 'react';
import { View, FlatList, TouchableOpacity, Text, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { farmService } from '../../services/farmService';
import { extractApiError } from '../../services/api';
import { Farm } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { FarmCard } from '../../components/cards/FarmCard';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const FarmRegistryScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const farmerIdFilter: number | undefined = route?.params?.farmerId;
  const [farms, setFarms] = useState<Farm[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Farm | null>(null);

  const loadFarms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await farmService.list({
        farmer_id: farmerIdFilter,
        search: search.trim() || undefined,
        limit: 50,
      });
      setFarms(res.items);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [farmerIdFilter, search]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadFarms);
    return unsub;
  }, [loadFarms, navigation]);

  useEffect(() => {
    const t = setTimeout(loadFarms, 250);
    return () => clearTimeout(t);
  }, [loadFarms]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await farmService.remove(deleteTarget.farm_id);
      setDeleteTarget(null);
      await loadFarms();
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Farm Registry"
        subtitle={`${farms.length} Farms`}
        rightElement={
          <TouchableOpacity onPress={() => navigation.navigate('AddFarm', { farmerId: farmerIdFilter })} style={styles.addBtn}>
            <Ionicons name="add" size={18} color={COLORS.primary} />
            <Text style={styles.addText}>Add</Text>
          </TouchableOpacity>
        }
      />
      <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search farm name or location..." />
      </View>
      {loading && farms.length === 0 ? (
        <LoadingIndicator skeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadFarms} />
      ) : (
        <FlatList
          data={farms}
          keyExtractor={(i) => String(i.farm_id)}
          contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
          onRefresh={loadFarms}
          refreshing={loading}
          ListEmptyComponent={
            <EmptyState
              title="No Farms Found"
              actionLabel="Add Farm"
              onAction={() => navigation.navigate('AddFarm', { farmerId: farmerIdFilter })}
            />
          }
          renderItem={({ item }) => (
            <FarmCard
              farm={item}
              onPress={() => navigation.navigate('FarmDetails', { farmId: item.farm_id })}
              onDelete={() => setDeleteTarget(item)}
            />
          )}
        />
      )}
      <ConfirmationModal
        visible={Boolean(deleteTarget)}
        title="Delete Farm?"
        message={`Delete "${deleteTarget?.farm_name}" and its crop records?`}
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  addText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
});
