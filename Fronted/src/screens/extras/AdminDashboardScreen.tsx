import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomButton } from '../../components/common/CustomButton';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

export const AdminDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, s] = await Promise.all([extrasService.adminUsers(), extrasService.adminStats()]);
      setUsers(u);
      setStats(s);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleUserActive = async (u: any) => {
    try {
      await extrasService.adminUpdateUser(u.user_id, { is_active: !u.is_active });
      await load();
    } catch (err) {
      Alert.alert('Admin Error', extractApiError(err));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Admin Dashboard" subtitle="Database Stats, Health & User Permissions" />
      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {stats ? (
            <View style={[styles.card, SHADOWS.card]}>
              <Text style={styles.secTitle}>MongoDB Database & System Health</Text>
              <Text style={styles.meta}>Users: {stats.users} • Farmers: {stats.farmers} • Farms: {stats.farms}</Text>
              <Text style={styles.meta}>Crops: {stats.crops} • Farm Records: {stats.farm_records}</Text>
              <Text style={styles.meta}>Engine: {stats.database_engine} • Groq Configured: {String(stats.groq_configured)}</Text>
            </View>
          ) : null}

          <View style={styles.quickNav}>
            <CustomButton title="Manage Farmers" onPress={() => navigation.navigate('FarmersRegistry')} style={{ flex: 1 }} />
            <CustomButton title="Manage Crops" variant="secondary" onPress={() => navigation.navigate('CropMaster')} style={{ flex: 1 }} />
          </View>
          <View style={[styles.quickNav, { marginBottom: 14 }]}>
            <CustomButton title="Manage Farm Records" variant="outline" onPress={() => navigation.navigate('FarmRecords')} style={{ flex: 1 }} />
          </View>

          <Text style={styles.secTitle}>Registered Users ({users.length})</Text>
          {users.map((u) => (
            <View key={u.user_id} style={[styles.userCard, SHADOWS.card]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.uName}>{u.full_name} ({u.role.toUpperCase()})</Text>
                <Text style={styles.meta}>{u.email || u.phone}</Text>
              </View>
              <TouchableOpacity
                onPress={() => toggleUserActive(u)}
                style={[styles.statusBtn, u.is_active ? styles.active : styles.inactive]}
              >
                <Text style={styles.statusText}>{u.is_active ? 'Active' : 'Disabled'}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  quickNav: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  userCard: { backgroundColor: COLORS.white, borderRadius: 12, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  uName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  statusBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  active: { backgroundColor: COLORS.successBg },
  inactive: { backgroundColor: COLORS.dangerBg },
  statusText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
});
