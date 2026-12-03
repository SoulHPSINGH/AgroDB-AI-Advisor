import React, { useCallback, useEffect, useState } from 'react';
import { View, FlatList, Text, TouchableOpacity, Modal, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { farmRecordService } from '../../services/farmRecordService';
import { extractApiError } from '../../services/api';
import { FarmRecordRow } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { SelectPicker } from '../../components/common/SelectPicker';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { CustomButton } from '../../components/common/CustomButton';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const FarmRecordsScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const farmerId: number | undefined = route?.params?.farmerId;
  const farmId: number | undefined = route?.params?.farmId;

  const [records, setRecords] = useState<FarmRecordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('sowing_date_desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedRecord, setSelectedRecord] = useState<FarmRecordRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FarmRecordRow | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await farmRecordService.list({
        search: search.trim() || undefined,
        season: seasonFilter || undefined,
        status: statusFilter || undefined,
        farmer_id: farmerId,
        farm_id: farmId,
        sort_by: sortBy,
        page,
        limit: 10,
      });
      setRecords(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, seasonFilter, statusFilter, farmerId, farmId, sortBy, page]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadRecords);
    return unsub;
  }, [loadRecords, navigation]);

  useEffect(() => {
    const t = setTimeout(loadRecords, 250);
    return () => clearTimeout(t);
  }, [loadRecords]);

  const handleMarkStatus = async (rec: FarmRecordRow, nextStatus: string) => {
    try {
      await farmRecordService.update(rec.record_id, { status: nextStatus });
      setSelectedRecord(null);
      await loadRecords();
    } catch (err) {
      Alert.alert('Update Error', extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await farmRecordService.remove(deleteTarget.record_id);
      setDeleteTarget(null);
      await loadRecords();
    } catch (err) {
      Alert.alert('Delete Error', extractApiError(err));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Farm Records DBMS"
        subtitle={`${total} MongoDB Cultivation Records`}
        rightElement={
          <TouchableOpacity onPress={() => navigation.navigate('AddFarmRecord', { farmId })} style={styles.addBtn}>
            <Ionicons name="add" size={18} color={COLORS.primary} />
            <Text style={styles.addText}>New</Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.filterBox}>
        <SearchBar value={search} onChangeText={(v) => { setPage(1); setSearch(v); }} placeholder="Search farmer, farm, crop, soil..." />
        <SelectPicker
          label="Season"
          selectedValue={seasonFilter}
          onSelect={(v) => { setPage(1); setSeasonFilter(v); }}
          options={[{ label: 'All', value: '' }, ...APP_CONFIG.seasons.map((s) => ({ label: s, value: s }))]}
        />
        <SelectPicker
          label="Status & Sort"
          selectedValue={`${statusFilter}|${sortBy}`}
          onSelect={(v) => {
            const [st, sb] = v.split('|');
            setPage(1);
            setStatusFilter(st);
            setSortBy(sb);
          }}
          options={[
            { label: 'All (Newest)', value: '|sowing_date_desc' },
            { label: 'Active Only', value: 'Active|sowing_date_desc' },
            { label: 'Harvested Only', value: 'Harvested|sowing_date_desc' },
            { label: 'Highest Revenue', value: '|revenue_desc' },
            { label: 'Largest Area', value: '|area_desc' },
          ]}
        />
      </View>

      {loading && records.length === 0 ? (
        <LoadingIndicator skeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadRecords} />
      ) : (
        <FlatList
          data={records}
          keyExtractor={(item) => String(item.record_id)}
          contentContainerStyle={{ padding: 14, paddingBottom: 32 }}
          onRefresh={loadRecords}
          refreshing={loading}
          ListEmptyComponent={
            <EmptyState
              title="No Farm Records"
              actionLabel="Add Farm Record"
              onAction={() => navigation.navigate('AddFarmRecord', { farmId })}
            />
          }
          ListFooterComponent={
            total > 10 ? (
              <View style={styles.pagination}>
                <CustomButton
                  title="Prev"
                  variant="outline"
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={{ flex: 1 }}
                />
                <Text style={styles.pageText}>Page {page}</Text>
                <CustomButton
                  title="Next"
                  variant="outline"
                  disabled={page * 10 >= total}
                  onPress={() => setPage((p) => p + 1)}
                  style={{ flex: 1 }}
                />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setSelectedRecord(item)}
              style={[styles.card, SHADOWS.card]}
            >
              <View style={styles.rowTop}>
                <Text style={styles.recId}>REC #{item.record_id}</Text>
                <Text style={[styles.status, item.status === 'Active' ? styles.stActive : styles.stDone]}>
                  {item.status}
                </Text>
              </View>
              <Text style={styles.cropTitle}>
                {item.crop_name} ({item.hindi_name}) • {item.cultivated_area} ha
              </Text>
              <Text style={styles.meta}>
                Farmer #{item.farmer_id}: {item.farmer_name} | Farm #{item.farm_id}: {item.farm_name}
              </Text>
              <Text style={styles.meta}>
                Soil: {item.soil_type} | Season: {item.season} | Sown: {item.sowing_date}
              </Text>
              <View style={styles.finRow}>
                <Text style={styles.fin}>Yield: {item.estimated_yield} qtl</Text>
                <Text style={styles.fin}>Cost: ₹{Math.round(item.total_cost).toLocaleString('en-IN')}</Text>
                <Text style={styles.finProfit}>
                  Rev: ₹{Math.round(item.estimated_revenue).toLocaleString('en-IN')}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      <Modal visible={Boolean(selectedRecord)} transparent animationType="slide" onRequestClose={() => setSelectedRecord(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Record #{selectedRecord?.record_id} — {selectedRecord?.crop_name}
            </Text>
            <Text style={styles.meta}>Farmer: {selectedRecord?.farmer_name}</Text>
            <Text style={styles.meta}>Farm: {selectedRecord?.farm_name} ({selectedRecord?.soil_type})</Text>
            <Text style={styles.meta}>Area: {selectedRecord?.cultivated_area} ha | Season: {selectedRecord?.season}</Text>
            <Text style={styles.meta}>Sowing: {selectedRecord?.sowing_date} | Harvest: {selectedRecord?.harvest_date || 'Pending'}</Text>
            <Text style={styles.meta}>Notes: {selectedRecord?.notes || 'None'}</Text>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <CustomButton
                title="Mark Harvested"
                variant="secondary"
                onPress={() => selectedRecord && handleMarkStatus(selectedRecord, 'Harvested')}
                style={{ flex: 1 }}
              />
              <CustomButton
                title="Delete"
                variant="danger"
                onPress={() => {
                  const t = selectedRecord;
                  setSelectedRecord(null);
                  setDeleteTarget(t);
                }}
                style={{ flex: 1 }}
              />
            </View>
            <CustomButton title="Close" variant="outline" onPress={() => setSelectedRecord(null)} style={{ marginTop: 8 }} />
          </View>
        </View>
      </Modal>

      <ConfirmationModal
        visible={Boolean(deleteTarget)}
        title="Delete Farm Record?"
        message={`Delete Record #${deleteTarget?.record_id}?`}
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  filterBox: { paddingHorizontal: 14, paddingTop: 10 },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  addText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  card: { backgroundColor: COLORS.white, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recId: { fontSize: 11, fontWeight: '800', color: COLORS.textMuted },
  status: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  stActive: { backgroundColor: COLORS.successBg, color: COLORS.primary },
  stDone: { backgroundColor: COLORS.warningBg, color: '#92400E' },
  cropTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginTop: 4 },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  finRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  fin: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  finProfit: { fontSize: 12, fontWeight: '700', color: COLORS.secondary },
  pagination: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  pageText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
});
