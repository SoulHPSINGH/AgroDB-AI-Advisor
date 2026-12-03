import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView } from 'react-native';
import { COLORS } from '../../constants/colors';
import { authService } from '../../services/authService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';

export const ForgotPasswordScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [identifier, setIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [demoOtpBanner, setDemoOtpBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async () => {
    if (!identifier.trim()) {
      Alert.alert('Validation', 'Enter your registered email or mobile number.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.forgotPassword(identifier.trim());
      setDemoOtpBanner(res.demo_otp ? `Demo Reset OTP: ${res.demo_otp}` : res.message);
      setStep('reset');
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (newPassword.length < 6) {
      Alert.alert('Validation', 'Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Validation', 'Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword(identifier.trim(), otpCode.trim(), newPassword);
      Alert.alert('Success', 'Password reset successfully. You can now sign in.', [
        { text: 'OK', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (err) {
      Alert.alert('Reset Failed', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Reset Password" subtitle="Account Recovery" />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <CustomInput
            label="Email or Mobile Number"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            leftIcon="person-outline"
            placeholder="farmer@agrodb.demo"
          />

          {step === 'request' ? (
            <CustomButton title="Request Verification OTP" onPress={handleRequest} loading={loading} />
          ) : (
            <>
              {demoOtpBanner ? (
                <View style={styles.demoBox}>
                  <Text style={styles.demoText}>{demoOtpBanner}</Text>
                </View>
              ) : null}
              <CustomInput
                label="Verification OTP"
                value={otpCode}
                onChangeText={setOtpCode}
                keyboardType="number-pad"
                maxLength={6}
                leftIcon="key-outline"
              />
              <CustomInput
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                isPassword
                leftIcon="lock-closed-outline"
              />
              <CustomInput
                label="Confirm New Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                isPassword
                leftIcon="lock-closed-outline"
              />
              <CustomButton title="Reset Password" onPress={handleReset} loading={loading} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  body: { padding: 16 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: COLORS.border },
  demoBox: {
    backgroundColor: COLORS.highlight,
    borderWidth: 1,
    borderColor: COLORS.highlightBorder,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  demoText: { fontSize: 13, fontWeight: '700', color: '#854D0E' },
});
