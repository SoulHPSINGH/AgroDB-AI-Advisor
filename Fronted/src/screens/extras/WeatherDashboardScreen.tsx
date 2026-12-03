import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

export const WeatherDashboardScreen: React.FC = () => {
  const [city, setCity] = useState('Lucknow');
  const [weather, setWeather] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (targetCity = city) => {
    setLoading(true);
    setError(null);
    try {
      const data = await extrasService.weather(targetCity.trim() || 'Lucknow');
      setWeather(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('Lucknow');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Weather Dashboard" subtitle="Field Microclimate & Forecast" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.searchRow}>
          <View style={{ flex: 1 }}>
            <CustomInput label="City / District" value={city} onChangeText={setCity} placeholder="Lucknow" />
          </View>
          <CustomButton title="Check" onPress={() => load(city)} style={{ marginTop: 14 }} />
        </View>

        {loading ? (
          <LoadingIndicator />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load(city)} />
        ) : weather ? (
          <>
            <View style={[styles.hero, SHADOWS.elevated]}>
              <Ionicons name="partly-sunny" size={44} color="#FDE047" />
              <Text style={styles.city}>{weather.location}</Text>
              <Text style={styles.temp}>{weather.temperature_c}°C</Text>
              <Text style={styles.cond}>{weather.condition}</Text>
              <View style={styles.grid}>
                <Text style={styles.stat}>💧 Humidity: {weather.humidity_pct}%</Text>
                <Text style={styles.stat}>🌧 Rain: {weather.rainfall_mm} mm</Text>
                <Text style={styles.stat}>💨 Wind: {weather.wind_speed_kmh} km/h</Text>
              </View>
              <Text style={styles.source}>Source: {weather.source}</Text>
              {weather.notice ? <Text style={styles.notice}>{weather.notice}</Text> : null}
            </View>

            <Text style={styles.secTitle}>5-Day Forecast</Text>
            {(weather.forecast || []).map((f: any, idx: number) => (
              <View key={idx} style={[styles.fCard, SHADOWS.card]}>
                <Text style={styles.fDate}>{f.date}</Text>
                <Text style={styles.fVal}>
                  Max {f.temp_max_c}°C / Min {f.temp_min_c}°C • Rain: {f.rainfall_mm} mm
                </Text>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hero: { backgroundColor: COLORS.primary, borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 16 },
  city: { color: COLORS.white, fontSize: 18, fontWeight: '700', marginTop: 8 },
  temp: { color: COLORS.white, fontSize: 42, fontWeight: '800', marginVertical: 4 },
  cond: { color: '#A7F3D0', fontSize: 14, fontWeight: '600' },
  grid: { flexDirection: 'row', gap: 14, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' },
  stat: { color: COLORS.white, fontSize: 13, fontWeight: '600' },
  source: { color: '#6EE7B7', fontSize: 11, marginTop: 10 },
  notice: { color: '#FDE047', fontSize: 11, textAlign: 'center', marginTop: 6 },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  fCard: { backgroundColor: COLORS.white, borderRadius: 12, padding: 12, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', borderWidth: 1, borderColor: COLORS.border },
  fDate: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  fVal: { fontSize: 12, color: COLORS.textSecondary },
});
