import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { COLORS } from '../../constants/colors';
import { authService } from '../../services/authService';
import { extractApiError } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';

export const OTPScreen: React.FC<{ route: any }> = ({ route }) => {
  const setSession = useAuthStore((s) => s.setSession);
  const [phone, setPhone] = useState(route?.params?.phone || '9800000002');
  const [otp, setOtp] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleResend = async () => {
    setLoading(true);
    try {
      const res = await authService.requestOtp(phone.trim(), 'login');
      setSecondsLeft(60);
      setDemoNotice(
        res.demo_otp
          ? `Demo OTP: ${res.demo_otp} (Development mode only — no real SMS sent)`
          : res.message
      );
    } catch (err) {
      Alert.alert('OTP Error', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (otp.trim().length !== 6) {
      Alert.alert('Validation', 'Enter the 6-digit OTP.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.verifyOtp(phone.trim(), otp.trim(), 'login');
      await setSession(res.access_token, res.user);
    } catch (err) {
      Alert.alert('Verification Failed', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="OTP Verification" subtitle="Mobile Number Sign-In" />
      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={styles.info}>
            Enter the 6-digit OTP for mobile number verification. In development without an SMS provider, tap Resend to display a demo OTP.
          </Text>
          {demoNotice ? (
            <View style={styles.demoBox}>
              <Text style={styles.demoText}>{demoNotice}</Text>
            </View>
          ) : null}
          <CustomInput
            label="Mobile Number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            leftIcon="call-outline"
          />
          <CustomInput
            label="6-Digit OTP"
            value={otp}
            onChangeText={setOtp}
            keyboardType="number-pad"
            maxLength={6}
            leftIcon="key-outline"
            placeholder="123456"
          />
          <CustomButton title="Verify OTP & Sign In" onPress={handleVerify} loading={loading} />
          <View style={styles.resendRow}>
            <Text style={styles.timer}>
              {secondsLeft > 0 ? `Resend available in ${secondsLeft}s` : 'You can request a new OTP'}
            </Text>
            <CustomButton
              title="Resend OTP"
              variant="outline"
              disabled={secondsLeft > 0}
              onPress={handleResend}
              style={{ marginTop: 10 }}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  body: { padding: 16 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: COLORS.border },
  info: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 14, lineHeight: 19 },
  demoBox: {
    backgroundColor: COLORS.highlight,
    borderWidth: 1,
    borderColor: COLORS.highlightBorder,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  demoText: { fontSize: 13, fontWeight: '700', color: '#854D0E' },
  resendRow: { marginTop: 16 },
  timer: { textAlign: 'center', fontSize: 12, color: COLORS.textMuted },
});
