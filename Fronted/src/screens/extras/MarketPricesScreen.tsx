import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

export const MarketPricesScreen: React.FC = () => {
  const [data, setData] = useState<{
    feed_mode?: string;
    fx_usd_inr?: number;
    updated_at?: string;
    disclaimer: string;
    items: any[];
  } | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await extrasService.marketPrices({ refresh: forceRefresh });
      setData(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.items || [];
    if (!q) return list;
    return list.filter(
      (i) =>
        String(i.crop_name || '').toLowerCase().includes(q) ||
        String(i.hindi_name || '').toLowerCase().includes(q) ||
        String(i.season || '').toLowerCase().includes(q)
    );
  }, [data?.items, search]);

  const trendStyle = (trend: string) => {
    if (trend === 'Rising') return { bg: '#DCFCE7', fg: '#166534' };
    if (trend === 'Falling') return { bg: '#FEE2E2', fg: '#991B1B' };
    return { bg: COLORS.successBg, fg: COLORS.primary };
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Market Price Dashboard"
        subtitle="Real-Time Commodity Feed & CACP MSP Benchmarks"
        rightElement={
          <TouchableOpacity onPress={() => load(true)} disabled={refreshing} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        }
      />
      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(true)} />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => String(item.crop_id)}
          contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
          ListHeaderComponent={
            <View>
              <View style={styles.liveStatusBar}>
                <View style={styles.liveDotRow}>
                  <View style={[styles.liveDot, { backgroundColor: data?.feed_mode === 'offline_reference' ? '#F59E0B' : '#10B981' }]} />
                  <Text style={styles.liveModeText}>
                    {data?.feed_mode === 'agmarknet_live'
                      ? 'LIVE APMC AGMARKNET FEED'
                      : data?.feed_mode === 'live_commodity_parity'
                      ? 'LIVE COMMODITY + FX SERVER'
                      : 'OFFLINE MSP REFERENCE'}
                  </Text>
                </View>
                {data?.fx_usd_inr ? (
                  <Text style={styles.fxText}>1 USD = ₹{data.fx_usd_inr}</Text>
                ) : null}
              </View>

              <View style={styles.disclaimerBox}>
                <Text style={styles.disclaimerText}>{data?.disclaimer}</Text>
                {data?.updated_at ? (
                  <Text style={styles.updatedText}>
                    Updated: {new Date(data.updated_at).toLocaleString()} {refreshing ? '• Refreshing...' : ''}
                  </Text>
                ) : null}
              </View>

              <CustomInput
                label="Search Crop / Season"
                value={search}
                onChangeText={setSearch}
                placeholder="Search Wheat, Paddy, Cotton, Rabi..."
              />
            </View>
          }
          renderItem={({ item }) => {
            const ts = trendStyle(item.trend);
            const chg = Number(item.daily_change_pct || 0);
            return (
              <View style={[styles.card, SHADOWS.card]}>
                <View style={styles.top}>
                  <Text style={styles.title}>
                    {item.crop_name} ({item.hindi_name})
                  </Text>
                  <View style={[styles.trendBadge, { backgroundColor: ts.bg }]}>
                    <Text style={[styles.trend, { color: ts.fg }]}>
                      {item.trend} {chg !== 0 ? `(${chg > 0 ? '+' : ''}${chg.toFixed(2)}%)` : ''}
                    </Text>
                  </View>
                </View>
                <Text style={styles.price}>
                  Live Est. Rate: ₹{Math.round(item.reference_price_inr_per_qtl).toLocaleString('en-IN')} / quintal
                </Text>
                <Text style={styles.meta}>
                  Mandi Range: ₹{item.sample_mandi_low} – ₹{item.sample_mandi_high}/qtl • MSP: ₹{item.msp_inr_per_qtl || item.reference_price_inr_per_qtl}/qtl • {item.season}
                </Text>
                {item.global_parity_inr_per_qtl ? (
                  <Text style={styles.meta}>
                    Global Futures Parity: ₹{Math.round(item.global_parity_inr_per_qtl).toLocaleString('en-IN')}/qtl
                  </Text>
                ) : null}
                <Text style={styles.src}>
                  {item.is_live ? '🟢 ' : '🟡 '}
                  {item.source_label}
                </Text>
              </View>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  refreshBtn: { backgroundColor: '#ECFDF5', padding: 7, borderRadius: 10, borderWidth: 1, borderColor: '#A7F3D0' },
  liveStatusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#064E3B',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    marginBottom: 10,
  },
  liveDotRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 9, height: 9, borderRadius: 5 },
  liveModeText: { color: '#ECFDF5', fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  fxText: { color: '#FDE68A', fontSize: 12, fontWeight: '700' },
  disclaimerBox: { backgroundColor: COLORS.highlight, padding: 12, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: COLORS.highlightBorder },
  disclaimerText: { fontSize: 12, color: '#854D0E', lineHeight: 17 },
  updatedText: { fontSize: 11, color: '#92400E', fontWeight: '700', marginTop: 5 },
  card: { backgroundColor: COLORS.white, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.primary, flex: 1 },
  trendBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  trend: { fontSize: 11, fontWeight: '700' },
  price: { fontSize: 15, fontWeight: '700', color: COLORS.secondary, marginTop: 6 },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  src: { fontSize: 11, color: COLORS.textMuted, marginTop: 4, fontWeight: '600' },
});
