import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Switch, StyleSheet, Alert } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { APP_CONFIG, RENDER_API_URL } from '../../constants/config';
import { useAppStore } from '../../store/appStore';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

export const SettingsScreen: React.FC = () => {
  const {
    language,
    setLanguage,
    apiBaseUrl,
    setApiBaseUrl,
    autoVoiceReply,
    setAutoVoiceReply,
    compactMode,
    setCompactMode,
  } = useAppStore();

  const [urlInput, setUrlInput] = useState(apiBaseUrl);
  const [health, setHealth] = useState<any>(null);
  const [checking, setChecking] = useState(false);

  const checkHealth = async () => {
    setChecking(true);
    try {
      const h = await extrasService.health();
      setHealth(h);
    } catch (err) {
      setHealth({ status: 'offline', error: extractApiError(err) });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    setUrlInput(apiBaseUrl);
  }, [apiBaseUrl]);

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Settings" subtitle="Language, Voice & API Connection" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, SHADOWS.card]}>
          <SelectPicker
            label="Language / भाषा"
            selectedValue={language}
            onSelect={(v) => setLanguage(v as any)}
            options={[
              { label: 'English (EN)', value: 'en' },
              { label: 'हिंदी (HI)', value: 'hi' },
            ]}
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Auto Voice Reply (AI Crop Doctor)</Text>
            <Switch value={autoVoiceReply} onValueChange={setAutoVoiceReply} trackColor={{ true: COLORS.accent }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Compact Card Density</Text>
            <Switch value={compactMode} onValueChange={setCompactMode} trackColor={{ true: COLORS.accent }} />
          </View>
        </View>

        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.secTitle}>API Connection Status</Text>
          <CustomInput
            label="FastAPI Backend Base URL"
            value={urlInput}
            onChangeText={setUrlInput}
            autoCapitalize="none"
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <CustomButton
              title="Save URL"
              onPress={async () => {
                await setApiBaseUrl(urlInput);
                await checkHealth();
                Alert.alert('Saved', 'Backend URL updated.');
              }}
              style={{ flex: 1 }}
            />
            <CustomButton title="Test Connection" variant="secondary" onPress={checkHealth} loading={checking} style={{ flex: 1 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            <CustomButton
              title="Use Render Cloud"
              variant="outline"
              onPress={async () => {
                setUrlInput(RENDER_API_URL);
                await setApiBaseUrl(RENDER_API_URL);
                await checkHealth();
              }}
              style={{ flex: 1 }}
            />
          </View>

          {health ? (
            <View style={styles.statusBox}>
              <Text style={styles.statusLine}>Backend Status: {health.status}</Text>
              {health.database_connected !== undefined ? (
                <>
                  <Text style={styles.statusLine}>Database Engine: {health.database_engine} ({health.database_mode})</Text>
                  <Text style={styles.statusLine}>Database Connected: {String(health.database_connected)}</Text>
                  <Text style={styles.statusLine}>Groq Key Configured: {String(health.groq_configured)}</Text>
                  <Text style={styles.statusLine}>Groq Model: {health.groq_model}</Text>
                </>
              ) : (
                <Text style={styles.errText}>{health.error}</Text>
              )}
            </View>
          ) : null}
        </View>

        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.secTitle}>About {APP_CONFIG.appName}</Text>
          <Text style={styles.meta}>Version: {APP_CONFIG.version}</Text>
          <Text style={styles.meta}>{APP_CONFIG.tagline}</Text>
          <Text style={styles.meta}>Architecture: React Native + Expo + FastAPI + MongoDB + Groq AI</Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  switchLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 10 },
  statusBox: { backgroundColor: COLORS.background, borderRadius: 10, padding: 10, marginTop: 12 },
  statusLine: { fontSize: 12, fontWeight: '600', color: COLORS.text, marginBottom: 3 },
  errText: { fontSize: 12, color: COLORS.danger },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4, lineHeight: 18 },
});
