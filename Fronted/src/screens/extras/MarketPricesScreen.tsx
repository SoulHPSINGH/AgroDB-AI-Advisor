import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

export const MarketPricesScreen: React.FC = () => {
  const [data, setData] = useState<{ disclaimer: string; items: any[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await extrasService.marketPrices();
      setData(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Market Price Dashboard" subtitle="Reference MSP & Sample Mandi Comparison" />
      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <FlatList
          data={data?.items || []}
          keyExtractor={(item) => String(item.crop_id)}
          contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
          ListHeaderComponent={
            <View style={styles.disclaimerBox}>
              <Text style={styles.disclaimerText}>{data?.disclaimer}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.card, SHADOWS.card]}>
              <View style={styles.top}>
                <Text style={styles.title}>
                  {item.crop_name} ({item.hindi_name})
                </Text>
                <Text style={styles.trend}>{item.trend}</Text>
              </View>
              <Text style={styles.price}>
                Reference Rate: ₹{Math.round(item.reference_price_inr_per_qtl).toLocaleString('en-IN')} / quintal
              </Text>
              <Text style={styles.meta}>
                Sample Range: ₹{item.sample_mandi_low} – ₹{item.sample_mandi_high}/qtl • Season: {item.season}
              </Text>
              <Text style={styles.src}>{item.source_label}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  disclaimerBox: { backgroundColor: COLORS.highlight, padding: 12, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: COLORS.highlightBorder },
  disclaimerText: { fontSize: 12, color: '#854D0E', lineHeight: 17 },
  card: { backgroundColor: COLORS.white, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  trend: { fontSize: 11, fontWeight: '700', backgroundColor: COLORS.successBg, color: COLORS.primary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  price: { fontSize: 15, fontWeight: '700', color: COLORS.secondary, marginTop: 6 },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  src: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
});
