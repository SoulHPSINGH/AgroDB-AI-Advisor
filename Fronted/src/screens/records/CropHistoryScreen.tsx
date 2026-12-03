import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { farmRecordService } from '../../services/farmRecordService';
import { FarmRecordRow } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { EmptyState } from '../../components/common/EmptyState';

export const CropHistoryScreen: React.FC<{ route: any }> = ({ route }) => {
  const farmerId: number | undefined = route?.params?.farmerId;
  const farmId: number | undefined = route?.params?.farmId;
  const [items, setItems] = useState<FarmRecordRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await farmRecordService.list({ farmer_id: farmerId, farm_id: farmId, limit: 50 });
        setItems(res.items);
      } finally {
        setLoading(false);
      }
    })();
  }, [farmerId, farmId]);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Crop History" subtitle="Historical Cultivation Timeline" />
      {loading ? (
        <LoadingIndicator />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.record_id)}
          contentContainerStyle={{ padding: 14 }}
          ListEmptyComponent={<EmptyState title="No Crop History" />}
          renderItem={({ item }) => (
            <View style={[styles.card, SHADOWS.card]}>
              <Text style={styles.title}>
                {item.crop_name} ({item.hindi_name}) — {item.season}
              </Text>
              <Text style={styles.meta}>
                {item.farmer_name} • {item.farm_name} ({item.cultivated_area} ha)
              </Text>
              <Text style={styles.meta}>
                Sown: {item.sowing_date} • Status: {item.status} • Yield: {item.estimated_yield} qtl
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
});
