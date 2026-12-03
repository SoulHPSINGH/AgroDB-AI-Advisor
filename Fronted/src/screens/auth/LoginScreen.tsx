import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { t } from '../../constants/i18n';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../services/authService';
import { extractApiError } from '../../services/api';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';

export const LoginScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { language, apiBaseUrl, setApiBaseUrl } = useAppStore();
  const setSession = useAuthStore((s) => s.setSession);

  const [loginMode, setLoginMode] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('agronomist@agrodb.demo');
  const [password, setPassword] = useState('Demo@123');
  const [phone, setPhone] = useState('9800000002');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [tempUrl, setTempUrl] = useState(apiBaseUrl);

  useEffect(() => {
    setTempUrl(apiBaseUrl);
  }, [apiBaseUrl]);

  const handleEmailLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Validation', 'Please enter email and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.login({ email: email.trim(), password });
      await setSession(res.access_token, res.user);
    } catch (err) {
      Alert.alert('Login Failed', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!phone.trim() || phone.trim().length < 10) {
      Alert.alert('Validation', 'Enter a valid 10-digit registered mobile number.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.requestOtp(phone.trim(), 'login');
      Alert.alert(
        'Demo OTP Mode',
        res.demo_otp
          ? `Demo OTP: ${res.demo_otp}\n(No real SMS sent in development mode)`
          : res.message
      );
      navigation.navigate('OTPVerification', { phone: phone.trim() });
    } catch (err) {
      Alert.alert('OTP Error', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGuestDemo = async (role: 'farmer' | 'agronomist' | 'admin' = 'agronomist') => {
    setDemoLoading(true);
    try {
      const res = await authService.guestDemo(role);
      await setSession(res.access_token, res.user);
    } catch (err) {
      Alert.alert('Demo Mode Error', `${extractApiError(err)}\n\nAPI URL: ${apiBaseUrl}`);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    Alert.alert(
      'Google Sign-In Setup Required',
      'Google OAuth requires configuring GOOGLE_CLIENT_IDS in Backend/.env and supplying a Google ID token via an OAuth build client. Use Email Login, Phone + Demo OTP, or Guest Demo Mode right now.'
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.brandRow}>
                <View style={styles.logoBadge}>
                  <Ionicons name="leaf" size={26} color={COLORS.white} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.brandTitle}>{t(language, 'appName')}</Text>
                  <Text style={styles.brandSub}>{t(language, 'tagline')}</Text>
                </View>
              </View>
              <LanguageSwitcher dark />
            </View>
            <View style={styles.pillRow}>
              <Text style={styles.heroPill}>Groq AI</Text>
              <Text style={styles.heroPill}>MongoDB</Text>
              <Text style={styles.heroPill}>EN / हिंदी</Text>
            </View>
          </View>

          <View style={[styles.card, SHADOWS.card]}>
            <View style={styles.actionHeader}>
              <TouchableOpacity style={[styles.authTab, styles.authTabActive]}>
                <Text style={styles.authTabActiveText}>{t(language, 'signIn')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('Register')}
                style={styles.authTab}
              >
                <Text style={styles.authTabText}>{t(language, 'newAccount')}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modeSwitch}>
              <TouchableOpacity
                onPress={() => setLoginMode('email')}
                style={[styles.modeBtn, loginMode === 'email' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, loginMode === 'email' && styles.modeTextActive]}>
                  {t(language, 'emailLogin')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setLoginMode('otp')}
                style={[styles.modeBtn, loginMode === 'otp' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, loginMode === 'otp' && styles.modeTextActive]}>
                  {t(language, 'phoneOtpLogin')}
                </Text>
              </TouchableOpacity>
            </View>

            {loginMode === 'email' ? (
              <>
                <CustomInput
                  label="Email ID"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  leftIcon="mail-outline"
                  placeholder="farmer@agrodb.demo"
                />
                <CustomInput
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  isPassword
                  leftIcon="lock-closed-outline"
                  placeholder="Enter password"
                />
                <TouchableOpacity
                  onPress={() => navigation.navigate('ForgotPassword')}
                  style={styles.forgotRow}
                >
                  <Text style={styles.forgotText}>{t(language, 'forgotPassword')}</Text>
                </TouchableOpacity>

                <CustomButton
                  title={t(language, 'signIn')}
                  onPress={handleEmailLogin}
                  loading={loading}
                />
              </>
            ) : (
              <>
                <CustomInput
                  label="Registered Mobile Number"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  leftIcon="call-outline"
                  placeholder="e.g. 9800000002"
                />
                <Text style={styles.otpHint}>
                  Development mode generates a demo 6-digit OTP on-screen (no live SMS provider configured).
                </Text>
                <CustomButton
                  title="Send Demo OTP"
                  onPress={handleRequestOtp}
                  loading={loading}
                />
              </>
            )}

            <View style={styles.dividerRow}>
              <View style={styles.line} />
              <Text style={styles.orText}>OR</Text>
              <View style={styles.line} />
            </View>

            <CustomButton
              title={t(language, 'guestDemo')}
              onPress={() => handleGuestDemo('agronomist')}
              variant="secondary"
              loading={demoLoading}
              icon={<Ionicons name="sparkles-outline" size={18} color={COLORS.white} />}
              style={{ marginBottom: 10 }}
            />

            <View style={styles.demoRoleRow}>
              <TouchableOpacity onPress={() => handleGuestDemo('farmer')} style={styles.roleMiniBtn}>
                <Text style={styles.roleMiniText}>Demo Farmer</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleGuestDemo('admin')} style={styles.roleMiniBtn}>
                <Text style={styles.roleMiniText}>Demo Admin</Text>
              </TouchableOpacity>
            </View>

            <CustomButton
              title="Continue with Google"
              onPress={handleGoogleLogin}
              variant="outline"
              icon={<Ionicons name="logo-google" size={17} color={COLORS.primary} />}
              style={{ marginTop: 10 }}
            />
          </View>

          <TouchableOpacity onPress={() => setShowApiConfig(!showApiConfig)} style={styles.apiToggle}>
            <Text style={styles.apiToggleText}>Backend API URL: {apiBaseUrl} (Tap to edit)</Text>
          </TouchableOpacity>

          {showApiConfig ? (
            <View style={[styles.card, { marginTop: 8 }]}>
              <CustomInput
                label="FastAPI Base URL"
                value={tempUrl}
                onChangeText={setTempUrl}
                autoCapitalize="none"
                placeholder="https://agrodb-ai-advisor.onrender.com"
              />
              <CustomButton
                title="Save Backend URL"
                variant="accent"
                onPress={async () => {
                  await setApiBaseUrl(tempUrl);
                  setShowApiConfig(false);
                  Alert.alert('Saved', `API URL updated to ${tempUrl}`);
                }}
              />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 16, paddingBottom: 40 },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontSize: 20, fontWeight: '800', color: COLORS.white },
  brandSub: { fontSize: 12, color: '#D1FAE5', marginTop: 2 },
  pillRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionHeader: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  authTab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10 },
  authTabActive: { backgroundColor: COLORS.primary },
  authTabText: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary },
  authTabActiveText: { fontSize: 14, fontWeight: '700', color: COLORS.white },
  modeSwitch: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
    alignItems: 'center',
  },
  modeBtnActive: { backgroundColor: COLORS.successBg, borderColor: COLORS.secondary },
  modeText: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  modeTextActive: { color: COLORS.primary, fontWeight: '700' },
  forgotRow: { alignSelf: 'flex-end', marginBottom: 14 },
  forgotText: { color: COLORS.secondary, fontSize: 13, fontWeight: '600' },
  otpHint: { fontSize: 12, color: COLORS.textMuted, marginBottom: 12, lineHeight: 18 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 14 },
  line: { flex: 1, height: 1, backgroundColor: COLORS.borderNeutral },
  orText: { marginHorizontal: 10, fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  demoRoleRow: { flexDirection: 'row', gap: 8 },
  roleMiniBtn: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roleMiniText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  apiToggle: { alignItems: 'center', marginTop: 14 },
  apiToggleText: { fontSize: 12, color: COLORS.textMuted, textDecorationLine: 'underline' },
});
