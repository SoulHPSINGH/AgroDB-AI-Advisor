import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { extrasService } from '../../services/extrasService';
import { farmService } from '../../services/farmService';
import { extractApiError } from '../../services/api';
import { Farm, WeatherLocationOption, WeatherResponse } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { ErrorState } from '../../components/common/ErrorState';

function getWeatherIcon(condition: string): keyof typeof Ionicons.glyphMap {
  const lower = (condition || '').toLowerCase();
  if (lower.includes('thunder')) return 'thunderstorm';
  if (lower.includes('rain') || lower.includes('drizzle') || lower.includes('shower')) return 'rainy';
  if (lower.includes('snow')) return 'snow';
  if (lower.includes('fog') || lower.includes('overcast')) return 'cloud';
  if (lower.includes('partly')) return 'partly-sunny';
  return 'sunny';
}

function getTrackingLabel(mode: string, liveTracking: boolean): string {
  if (liveTracking && mode === 'gps_coordinates') return 'Live GPS Tracking ON';
  if (mode === 'gps_coordinates') return 'GPS Location';
  if (mode === 'ip_geolocation') return 'Auto IP Location';
  if (mode === 'city_search') return 'City Search';
  return 'Default Location';
}

export const WeatherDashboardScreen: React.FC = () => {
  const [cityInput, setCityInput] = useState('');
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [suggestions, setSuggestions] = useState<WeatherLocationOption[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [liveTracking, setLiveTracking] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const watchSubRef = useRef<Location.LocationSubscription | null>(null);
  const lastCoordsRef = useRef<{ lat: number; lon: number } | null>(null);

  const stopWatch = useCallback(() => {
    if (watchSubRef.current) {
      watchSubRef.current.remove();
      watchSubRef.current = null;
    }
  }, []);

  const fetchWeatherByParams = useCallback(
    async (params: { city?: string; lat?: number; lon?: number; auto_ip?: boolean }, showSpinner = true) => {
      if (showSpinner) setLoading(true);
      setError(null);
      try {
        const data = await extrasService.weather(params);
        setWeather(data);
        if (data.location) {
          setCityInput(data.location);
        }
      } catch (err) {
        setError(extractApiError(err));
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    []
  );

  const resolveCityLabel = useCallback(async (lat: number, lon: number): Promise<string | undefined> => {
    try {
      const rev = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
      if (rev.length > 0) {
        const p = rev[0];
        const parts = [p.city || p.subregion || p.district, p.region, p.country].filter(Boolean);
        if (parts.length > 0) return parts.join(', ');
      }
    } catch {
      // Backend will reverse-geocode coordinates if native reverseGeocodeAsync is unavailable (e.g. web)
    }
    return undefined;
  }, []);

  const detectAndLoadGPSWeather = useCallback(
    async (enableSpinner = true) => {
      setLocating(true);
      setLocationNotice(null);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLocationNotice('GPS permission not granted — auto-detected live weather via network location.');
          await fetchWeatherByParams({ auto_ip: true }, enableSpinner);
          return false;
        }

        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const { latitude, longitude } = pos.coords;
        lastCoordsRef.current = { lat: latitude, lon: longitude };
        const label = await resolveCityLabel(latitude, longitude);
        await fetchWeatherByParams({ city: label, lat: latitude, lon: longitude }, enableSpinner);
        return true;
      } catch (err: any) {
        setLocationNotice('GPS unavailable — auto-detected live weather via network location.');
        await fetchWeatherByParams({ auto_ip: true }, enableSpinner);
        return false;
      } finally {
        setLocating(false);
      }
    },
    [fetchWeatherByParams, resolveCityLabel]
  );

  const startLiveTracking = useCallback(async () => {
    stopWatch();
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLiveTracking(false);
        setLocationNotice('Grant location permission to turn on live weather tracking.');
        return;
      }
      setLocationNotice('Live location weather tracking active.');
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 30000,
          distanceInterval: 200,
        },
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          const prev = lastCoordsRef.current;
          if (
            prev &&
            Math.abs(prev.lat - latitude) < 0.0015 &&
            Math.abs(prev.lon - longitude) < 0.0015
          ) {
            return;
          }
          lastCoordsRef.current = { lat: latitude, lon: longitude };
          const label = await resolveCityLabel(latitude, longitude);
          await fetchWeatherByParams({ city: label, lat: latitude, lon: longitude }, false);
        }
      );
      watchSubRef.current = sub;
    } catch (err: any) {
      setLiveTracking(false);
      setLocationNotice(err?.message || 'Unable to start live GPS watch on this device.');
    }
  }, [fetchWeatherByParams, resolveCityLabel, stopWatch]);

  useEffect(() => {
    detectAndLoadGPSWeather(true);
    (async () => {
      try {
        const res = await farmService.list({ limit: 10 });
        setFarms(res.items || []);
      } catch {
        // Optional saved farms strip
      }
    })();
    return () => stopWatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleLiveTracking = async (nextVal: boolean) => {
    setLiveTracking(nextVal);
    if (nextVal) {
      const ok = await detectAndLoadGPSWeather(false);
      if (ok) {
        await startLiveTracking();
      } else {
        setLiveTracking(false);
      }
    } else {
      stopWatch();
      setLocationNotice(null);
    }
  };

  const handleCitySearch = async () => {
    const query = cityInput.trim();
    if (!query) {
      await detectAndLoadGPSWeather(true);
      return;
    }
    setLiveTracking(false);
    stopWatch();
    setLocationNotice(null);
    setSuggestions([]);
    await fetchWeatherByParams({ city: query }, true);
  };

  const handleCityTextChange = async (text: string) => {
    setCityInput(text);
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    try {
      const items = await extrasService.searchWeatherLocations(trimmed, 4);
      setSuggestions(items);
    } catch {
      setSuggestions([]);
    }
  };

  const handleSelectLocation = async (item: WeatherLocationOption) => {
    setLiveTracking(false);
    stopWatch();
    setSuggestions([]);
    setLocationNotice(null);
    setCityInput(item.display_name);
    await fetchWeatherByParams(
      { city: item.display_name, lat: item.latitude, lon: item.longitude },
      true
    );
  };

  const handleSelectFarmLocation = async (farm: Farm) => {
    setLiveTracking(false);
    stopWatch();
    setSuggestions([]);
    setLocationNotice(`Showing weather for farm: ${farm.farm_name}`);
    setCityInput(farm.location);
    await fetchWeatherByParams({ city: farm.location }, true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader
        title="Weather Dashboard"
        subtitle="Location-Tracked Field Microclimate & Forecast"
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.controlCard, SHADOWS.card]}>
          <View style={styles.searchRow}>
            <View style={{ flex: 1 }}>
              <CustomInput
                label="Search City / District / Village"
                value={cityInput}
                onChangeText={handleCityTextChange}
                placeholder="e.g. Lucknow, Kanpur, Jaipur"
              />
            </View>
            <CustomButton title="Check" onPress={handleCitySearch} style={{ marginTop: 14 }} />
          </View>

          {suggestions.length > 0 ? (
            <View style={styles.suggestionsBox}>
              {suggestions.map((item, idx) => (
                <TouchableOpacity
                  key={`${item.latitude}-${item.longitude}-${idx}`}
                  onPress={() => handleSelectLocation(item)}
                  style={styles.suggestionRow}
                >
                  <Ionicons name="location-outline" size={16} color={COLORS.primary} />
                  <Text style={styles.suggestionText} numberOfLines={1}>
                    {item.display_name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <View style={styles.gpsBar}>
            <TouchableOpacity
              onPress={() => detectAndLoadGPSWeather(true)}
              disabled={locating}
              style={styles.gpsBtn}
            >
              <Ionicons name="locate" size={16} color={COLORS.white} />
              <Text style={styles.gpsBtnText}>
                {locating ? 'Tracking GPS...' : 'Use My GPS'}
              </Text>
            </TouchableOpacity>

            <View style={styles.trackToggleWrap}>
              <Text style={styles.trackLabel}>Live Track</Text>
              <Switch
                value={liveTracking}
                onValueChange={handleToggleLiveTracking}
                trackColor={{ false: '#CBD5E1', true: '#6EE7B7' }}
                thumbColor={liveTracking ? COLORS.primary : '#F8FAFC'}
              />
            </View>
          </View>

          {locationNotice ? (
            <Text style={styles.noticeBanner}>{locationNotice}</Text>
          ) : null}
        </View>

        {farms.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.farmChipsRow}
          >
            {farms.map((farm) => (
              <TouchableOpacity
                key={farm.farm_id}
                onPress={() => handleSelectFarmLocation(farm)}
                style={styles.farmChip}
              >
                <Ionicons name="leaf-outline" size={14} color={COLORS.primary} />
                <Text style={styles.farmChipText}>
                  {farm.farm_name} ({farm.location})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {loading ? (
          <LoadingIndicator />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={() => fetchWeatherByParams({ city: cityInput.trim() || 'Lucknow' }, true)}
          />
        ) : weather ? (
          <>
            <View style={[styles.hero, SHADOWS.elevated]}>
              <View style={styles.modeRow}>
                <View style={styles.modeBadge}>
                  <Ionicons
                    name={weather.tracking_mode === 'gps_coordinates' ? 'navigate' : 'search'}
                    size={12}
                    color="#064E3B"
                  />
                  <Text style={styles.modeBadgeText}>
                    {getTrackingLabel(weather.tracking_mode, liveTracking)}
                  </Text>
                </View>
                <Text style={styles.coordsText}>
                  {weather.latitude != null && weather.longitude != null
                    ? `${Number(weather.latitude).toFixed(2)}°, ${Number(weather.longitude).toFixed(2)}°`
                    : ''}
                </Text>
              </View>

              <Ionicons name={getWeatherIcon(weather.condition)} size={48} color="#FDE047" />
              <Text style={styles.city}>{weather.location}</Text>
              <Text style={styles.temp}>{weather.temperature_c}°C</Text>
              <Text style={styles.cond}>
                {weather.condition}
                {weather.feels_like_c !== undefined ? ` • Feels like ${weather.feels_like_c}°C` : ''}
              </Text>

              <View style={styles.grid}>
                <Text style={styles.stat}>💧 Humidity: {weather.humidity_pct}%</Text>
                <Text style={styles.stat}>🌧 Rain: {weather.rainfall_mm} mm</Text>
                <Text style={styles.stat}>💨 Wind: {weather.wind_speed_kmh} km/h</Text>
                {weather.dew_point_c != null ? (
                  <Text style={styles.stat}>🌡 Dew Point: {weather.dew_point_c}°C</Text>
                ) : null}
                {weather.pressure_hpa != null ? (
                  <Text style={styles.stat}>🧭 Pressure: {weather.pressure_hpa} hPa</Text>
                ) : null}
                {weather.uv_index_max != null ? (
                  <Text style={styles.stat}>☀️ UV Max: {weather.uv_index_max}</Text>
                ) : null}
              </View>
              {weather.sunrise || weather.sunset ? (
                <Text style={styles.source}>
                  🌅 Sunrise: {weather.sunrise || '-'} • 🌇 Sunset: {weather.sunset || '-'}
                </Text>
              ) : null}
              <Text style={styles.source}>
                Source: {weather.source}
                {weather.observation_time ? ` • Observed: ${weather.observation_time}` : ''}
              </Text>
              {weather.notice ? <Text style={styles.notice}>{weather.notice}</Text> : null}
            </View>

            {weather.advisory_tips && weather.advisory_tips.length > 0 ? (
              <View style={[styles.tipsCard, SHADOWS.card]}>
                <Text style={styles.tipsTitle}>🌾 Field Weather Advisory</Text>
                {weather.advisory_tips.map((tip, idx) => (
                  <Text key={idx} style={styles.tipItem}>
                    • {tip}
                  </Text>
                ))}
              </View>
            ) : null}

            <Text style={styles.secTitle}>5-Day Forecast</Text>
            {(weather.forecast || []).map((f, idx) => (
              <View key={idx} style={[styles.fCard, SHADOWS.card]}>
                <View>
                  <Text style={styles.fDate}>{f.date}</Text>
                  {f.condition ? <Text style={styles.fCond}>{f.condition}</Text> : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.fVal}>
                    Max {f.temp_max_c}°C / Min {f.temp_min_c}°C
                  </Text>
                  <Text style={styles.fRain}>
                    Rain: {f.rainfall_mm} mm
                    {f.rain_probability_pct !== null && f.rain_probability_pct !== undefined
                      ? ` (${f.rain_probability_pct}%)`
                      : ''}
                  </Text>
                </View>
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
  controlCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  suggestionsBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    marginTop: 4,
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionText: { fontSize: 13, color: COLORS.text, flex: 1 },
  gpsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 10,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.secondary,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  gpsBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  trackToggleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trackLabel: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  noticeBanner: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8 },
  farmChipsRow: { gap: 8, paddingBottom: 12 },
  farmChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  farmChipText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  hero: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
  },
  modeRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeBadgeText: { fontSize: 11, fontWeight: '800', color: '#064E3B' },
  coordsText: { fontSize: 11, color: '#A7F3D0', fontWeight: '600' },
  city: { color: COLORS.white, fontSize: 18, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  temp: { color: COLORS.white, fontSize: 42, fontWeight: '800', marginVertical: 4 },
  cond: { color: '#A7F3D0', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  grid: { flexDirection: 'row', gap: 14, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' },
  stat: { color: COLORS.white, fontSize: 13, fontWeight: '600' },
  source: { color: '#6EE7B7', fontSize: 11, marginTop: 10 },
  notice: { color: '#FDE047', fontSize: 11, textAlign: 'center', marginTop: 6 },
  tipsCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tipsTitle: { fontSize: 14, fontWeight: '800', color: '#92400E', marginBottom: 6 },
  tipItem: { fontSize: 12, color: '#78350F', lineHeight: 18, marginBottom: 3 },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  fCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  fDate: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  fCond: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  fVal: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  fRain: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
});
