import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { extrasService } from '../../services/extrasService';
import { CustomHeader } from '../../components/common/CustomHeader';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { EmptyState } from '../../components/common/EmptyState';

export const NotificationsScreen: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await extrasService.listNotifications();
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    await extrasService.markNotificationRead(id);
    load();
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Notifications & Alerts" subtitle="Irrigation, Fertilizer & Weather" />
      {loading ? (
        <LoadingIndicator />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.notification_id)}
          contentContainerStyle={{ padding: 14 }}
          ListEmptyComponent={<EmptyState title="No Notifications" />}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => !item.is_read && markRead(item.notification_id)}
              style={[styles.card, SHADOWS.card, !item.is_read && styles.unread]}
            >
              <View style={styles.top}>
                <Text style={styles.cat}>{item.category}</Text>
                {!item.is_read ? <Ionicons name="ellipse" size={10} color={COLORS.accent} /> : null}
              </View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.msg}>{item.message}</Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  unread: { borderLeftWidth: 4, borderLeftColor: COLORS.accent },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cat: { fontSize: 11, fontWeight: '800', color: COLORS.secondary },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.primary, marginTop: 4 },
  msg: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
});
