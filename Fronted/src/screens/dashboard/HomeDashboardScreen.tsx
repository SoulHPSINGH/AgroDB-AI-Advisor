import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { t } from '../../constants/i18n';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { analyticsService } from '../../services/analyticsService';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { DashboardSummary, UserRole, WeatherResponse } from '../../types';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';
import { StatCard } from '../../components/cards/StatCard';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

export const HomeDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { language } = useAppStore();
  const { user, activeRolePreview, setActiveRolePreview } = useAuthStore();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRoleMenu, setShowRoleMenu] = useState(false);

  const loadLocalWeather = useCallback(async () => {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const w = await extrasService.weather({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        setWeather(w);
        return;
      }
    } catch {
      // Fall through to default city weather
    }
    try {
      const w = await extrasService.weather({ city: 'Lucknow' });
      setWeather(w);
    } catch {
      // Weather strip is optional on home dashboard
    }
  }, []);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    loadLocalWeather();
    try {
      const summary = await analyticsService.getDashboard();
      setData(summary);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadLocalWeather]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      loadDashboard(false);
    });
    return unsub;
  }, [loadDashboard, navigation]);

  const role = activeRolePreview || user?.role || 'farmer';

  const navTabs = [
    { label: 'Crop Advisor & Calculator', screen: 'CropAdvisorTab', isTab: true, icon: 'leaf-outline' as const },
    { label: 'Farmers Registry', screen: 'FarmersRegistry', isTab: false, icon: 'people-outline' as const },
    { label: 'Farm Records DBMS', screen: 'FarmRecords', isTab: false, icon: 'server-outline' as const },
    { label: 'Crop Master Database', screen: 'CropMaster', isTab: false, icon: 'library-outline' as const },
    { label: 'Analytics', screen: 'NutrientAnalytics', isTab: false, icon: 'bar-chart-outline' as const },
    { label: 'AI Crop Doctor', screen: 'AIDoctorTab', isTab: true, icon: 'medkit-outline' as const },
    { label: 'Reports', screen: 'ReportsDashboard', isTab: false, icon: 'document-text-outline' as const },
    { label: 'Settings', screen: 'Settings', isTab: false, icon: 'settings-outline' as const },
  ];

  const quickActions = [
    { label: t(language, 'npkCalc'), screen: 'NPKCalculator', icon: 'flask-outline' as const, color: '#047857' },
    { label: t(language, 'seedCalc'), screen: 'SeedCalculator', icon: 'ellipse-outline' as const, color: '#0D9488' },
    { label: t(language, 'waterCalc'), screen: 'WaterCalculator', icon: 'water-outline' as const, color: '#0284C7' },
    { label: t(language, 'profitCalc'), screen: 'ProfitCalculator', icon: 'cash-outline' as const, color: '#D97706' },
    { label: t(language, 'farmRegistry'), screen: 'FarmRegistry', icon: 'map-outline' as const, color: '#064E3B' },
    { label: t(language, 'weather'), screen: 'WeatherDashboard', icon: 'partly-sunny-outline' as const, color: '#EA580C' },
    { label: t(language, 'marketPrices'), screen: 'MarketPrices', icon: 'trending-up-outline' as const, color: '#7C3AED' },
    { label: t(language, 'inventory'), screen: 'FertilizerInventory', icon: 'cube-outline' as const, color: '#059669' },
    { label: t(language, 'irrigation'), screen: 'IrrigationScheduler', icon: 'calendar-outline' as const, color: '#2563EB' },
    { label: t(language, 'voiceAssistant'), screen: 'VoiceAssistant', icon: 'mic-outline' as const, color: '#DC2626' },
    { label: t(language, 'notifications'), screen: 'Notifications', icon: 'notifications-outline' as const, color: '#CA8A04' },
    ...(user?.role === 'admin'
      ? [{ label: t(language, 'adminPanel'), screen: 'AdminDashboard', icon: 'shield-checkmark-outline' as const, color: '#1E293B' }]
      : [{ label: 'Overall Analytics', screen: 'OverallAnalytics', icon: 'pie-chart-outline' as const, color: '#1E293B' }]),
  ];

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.headerSafe}>
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.brandLeft}>
              <View style={styles.logoCircle}>
                <Ionicons name="leaf" size={22} color={COLORS.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandName}>{t(language, 'appName')}</Text>
                <Text style={styles.brandSub} numberOfLines={1}>
                  {t(language, 'tagline')}
                </Text>
              </View>
            </View>
            <LanguageSwitcher dark />
          </View>

          <View style={styles.badgeStrip}>
            <View style={styles.statusPill}>
              <View style={styles.greenDot} />
              <Text style={styles.statusText}>
                {data?.database_status || t(language, 'databaseReady')}
              </Text>
            </View>
            <View style={styles.aiPill}>
              <Text style={styles.aiPillText}>Groq AI + MongoDB</Text>
            </View>
          </View>

          <View style={styles.headerBottomRow}>
            <Text style={styles.headerMeta}>
              👨‍🌾 Farmers: {data?.total_farmers ?? '-'}  •  📋 Records: {data?.total_farm_records ?? '-'}
            </Text>
            <TouchableOpacity
              onPress={() => setShowRoleMenu(!showRoleMenu)}
              style={styles.roleBtn}
            >
              <Text style={styles.roleBtnText}>Role: {role.toUpperCase()} ▾</Text>
            </TouchableOpacity>
          </View>

          {showRoleMenu ? (
            <View style={styles.roleDropdown}>
              {(['farmer', 'agronomist', 'admin'] as UserRole[]).map((r) => (
                <TouchableOpacity
                  key={r}
                  onPress={() => {
                    setActiveRolePreview(r);
                    setShowRoleMenu(false);
                  }}
                  style={styles.roleOption}
                >
                  <Text style={styles.roleOptionText}>
                    {r.toUpperCase()} {r === role ? '✓' : ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>
      </SafeAreaView>

      <View style={styles.navRibbon}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navScroll}>
          {navTabs.map((tab) => (
            <TouchableOpacity
              key={tab.label}
              onPress={() => navigation.navigate(tab.screen)}
              style={styles.navChip}
            >
              <Ionicons name={tab.icon} size={14} color={COLORS.primary} />
              <Text style={styles.navChipText}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollBody}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} />}
      >
        {loading && !data ? (
          <LoadingIndicator skeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={() => loadDashboard(false)} />
        ) : data ? (
          <>
            {weather ? (
              <TouchableOpacity
                onPress={() => navigation.navigate('WeatherDashboard')}
                style={[styles.weatherStrip, SHADOWS.card]}
              >
                <View style={styles.weatherLeft}>
                  <Ionicons name="partly-sunny" size={28} color="#EA580C" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.weatherTitle} numberOfLines={1}>
                      {weather.location} • {weather.temperature_c}°C
                    </Text>
                    <Text style={styles.weatherSub} numberOfLines={1}>
                      {weather.condition} • 💧 {weather.humidity_pct}% • 💨 {weather.wind_speed_kmh} km/h
                    </Text>
                  </View>
                </View>
                <View style={styles.weatherCta}>
                  <Text style={styles.weatherCtaText}>Track →</Text>
                </View>
              </TouchableOpacity>
            ) : null}

            <View style={styles.statsGrid}>
              <StatCard title={t(language, 'totalFarmers')} value={data.total_farmers} icon="people" tint="#047857" />
              <StatCard title={t(language, 'totalFarms')} value={data.total_farms} icon="map" tint="#0284C7" />
              <StatCard title={t(language, 'totalCrops')} value={data.total_crops} icon="leaf" tint="#10B981" />
              <StatCard
                title={t(language, 'cultivatedArea')}
                value={`${data.total_cultivated_area_ha} ha`}
                icon="resize"
                tint="#064E3B"
              />
              <StatCard
                title={t(language, 'totalProduction')}
                value={`${data.total_production_qtl} qtl`}
                icon="cube"
                tint="#D97706"
              />
              <StatCard
                title={t(language, 'estRevenue')}
                value={`₹${Math.round(data.estimated_revenue_inr).toLocaleString('en-IN')}`}
                subtitle={`Profit: ₹${Math.round(data.estimated_profit_inr).toLocaleString('en-IN')}`}
                icon="cash"
                tint="#059669"
              />
            </View>

            <Text style={styles.sectionTitle}>Quick Tools & Modules</Text>
            <View style={styles.quickGrid}>
              {quickActions.map((qa) => (
                <TouchableOpacity
                  key={qa.label}
                  onPress={() => navigation.navigate(qa.screen)}
                  style={[styles.quickItem, SHADOWS.card]}
                >
                  <View style={[styles.quickIcon, { backgroundColor: `${qa.color}15` }]}>
                    <Ionicons name={qa.icon} size={20} color={qa.color} />
                  </View>
                  <Text style={styles.quickLabel} numberOfLines={2}>{qa.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Top Seasonal Crops</Text>
              <TouchableOpacity onPress={() => navigation.navigate('CropMaster')}>
                <Text style={styles.seeAll}>View All →</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 6 }}>
              {data.top_recommended_crops.map((crop) => (
                <TouchableOpacity
                  key={crop.crop_id}
                  onPress={() => navigation.navigate('NutrientAnalytics', { cropId: crop.crop_id })}
                  style={[styles.cropMiniCard, SHADOWS.card]}
                >
                  <Text style={styles.cropMiniName}>{crop.crop_name}</Text>
                  <Text style={styles.cropMiniHindi}>{crop.hindi_name}</Text>
                  <Text style={styles.cropMiniMeta}>{crop.season} • {crop.expected_yield} qtl/ha</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recently Registered Farmers</Text>
              <TouchableOpacity onPress={() => navigation.navigate('FarmersRegistry')}>
                <Text style={styles.seeAll}>Registry →</Text>
              </TouchableOpacity>
            </View>
            {data.recent_farmers.map((f) => (
              <TouchableOpacity
                key={f.farmer_id}
                onPress={() => navigation.navigate('FarmerProfile', { farmerId: f.farmer_id })}
                style={[styles.listCard, SHADOWS.card]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{f.farmer_name}</Text>
                  <Text style={styles.listSub}>{f.location} • {f.primary_soil_type || 'N/A'}</Text>
                </View>
                <Text style={styles.badgeRight}>{f.total_farms} farms</Text>
              </TouchableOpacity>
            ))}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Crop Activities</Text>
              <TouchableOpacity onPress={() => navigation.navigate('FarmRecords')}>
                <Text style={styles.seeAll}>Records →</Text>
              </TouchableOpacity>
            </View>
            {data.recent_records.map((r) => (
              <View key={r.record_id} style={[styles.listCard, SHADOWS.card]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>
                    {r.crop_name} ({r.hindi_name}) — {r.cultivated_area} ha
                  </Text>
                  <Text style={styles.listSub}>
                    {r.farmer_name} • {r.farm_name} • {r.season}
                  </Text>
                </View>
                <Text style={[styles.statusTag, r.status === 'Active' ? styles.tagGreen : styles.tagAmber]}>
                  {r.status}
                </Text>
              </View>
            ))}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent AI Advisory Reports</Text>
              <TouchableOpacity onPress={() => navigation.navigate('AIDoctorTab')}>
                <Text style={styles.seeAll}>Ask AI →</Text>
              </TouchableOpacity>
            </View>
            {data.recent_advisories.map((a) => (
              <TouchableOpacity
                key={a.advisory_id}
                onPress={() => navigation.navigate('AIAdvisoryReport', {})}
                style={[styles.listCard, SHADOWS.card]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle} numberOfLines={1}>{a.query_text}</Text>
                  <Text style={styles.listSub} numberOfLines={2}>{a.problem_identification}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  headerSafe: { backgroundColor: COLORS.primary },
  header: { paddingHorizontal: 16, paddingBottom: 14, paddingTop: 6 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  logoCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 18, fontWeight: '800', color: COLORS.white },
  brandSub: { fontSize: 11, color: '#D1FAE5' },
  badgeStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16,185,129,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  greenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34D399' },
  statusText: { color: '#D1FAE5', fontSize: 11, fontWeight: '700' },
  aiPill: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  aiPillText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  headerBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  headerMeta: { color: '#A7F3D0', fontSize: 12, fontWeight: '600' },
  roleBtn: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  roleBtnText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  roleDropdown: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    marginTop: 8,
    padding: 6,
    flexDirection: 'row',
    gap: 8,
  },
  roleOption: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 8,
  },
  roleOptionText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  navRibbon: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  navScroll: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  navChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  navChipText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  scrollBody: { padding: 14, paddingBottom: 32 },
  weatherStrip: {
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  weatherLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  weatherTitle: { fontSize: 14, fontWeight: '800', color: '#92400E' },
  weatherSub: { fontSize: 11, color: '#78350F', marginTop: 2 },
  weatherCta: {
    backgroundColor: '#EA580C',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  weatherCtaText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.primary, marginTop: 10, marginBottom: 8 },
  seeAll: { fontSize: 13, fontWeight: '700', color: COLORS.secondary },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickItem: {
    width: '31%',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  quickLabel: { fontSize: 11, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  cropMiniCard: {
    width: 155,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cropMiniName: { fontSize: 14, fontWeight: '800', color: COLORS.primary },
  cropMiniHindi: { fontSize: 13, color: COLORS.secondary, fontWeight: '600', marginTop: 2 },
  cropMiniMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 6 },
  listCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  listTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  listSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  badgeRight: { fontSize: 12, fontWeight: '700', color: COLORS.secondary },
  statusTag: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  tagGreen: { backgroundColor: COLORS.successBg, color: COLORS.primary },
  tagAmber: { backgroundColor: COLORS.warningBg, color: '#92400E' },
});
