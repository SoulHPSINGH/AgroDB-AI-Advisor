import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';
import { t } from '../../constants/i18n';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../services/authService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';

export const UserProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { language } = useAppStore();
  const { user, logout } = useAuthStore();
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChangePwd = async () => {
    if (!currPwd || newPwd.length < 6) {
      Alert.alert('Validation', 'Enter current password and a new password (min 6 chars).');
      return;
    }
    setSaving(true);
    try {
      await authService.changePassword(currPwd, newPwd);
      setCurrPwd('');
      setNewPwd('');
      Alert.alert('Success', 'Password updated.');
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title={t(language, 'profile')} subtitle="Account & Security" showBack={false} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.name}>{user?.full_name || 'AgroDB User'}</Text>
          <Text style={styles.role}>Role: {(user?.role || 'farmer').toUpperCase()}</Text>
          <Text style={styles.meta}>Email: {user?.email || 'N/A'}</Text>
          <Text style={styles.meta}>Phone: {user?.phone || 'N/A'}</Text>
          <Text style={styles.meta}>
            Location: {[user?.village, user?.district, user?.state].filter(Boolean).join(', ') || 'Not specified'}
          </Text>

          <View style={styles.langRow}>
            <Text style={styles.meta}>App Language</Text>
            <LanguageSwitcher />
          </View>
        </View>

        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.secTitle}>Change Password</Text>
          <CustomInput label="Current Password" value={currPwd} onChangeText={setCurrPwd} isPassword />
          <CustomInput label="New Password" value={newPwd} onChangeText={setNewPwd} isPassword />
          <CustomButton title="Update Password" onPress={handleChangePwd} loading={saving} />
        </View>

        <View style={{ gap: 10 }}>
          <CustomButton title="Settings & API Connection" variant="outline" onPress={() => navigation.navigate('Settings')} />
          {user?.role === 'admin' ? (
            <CustomButton title="Admin Dashboard" variant="secondary" onPress={() => navigation.navigate('AdminDashboard')} />
          ) : null}
          <CustomButton title={t(language, 'logout')} variant="danger" onPress={logout} />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  name: { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  role: { fontSize: 13, fontWeight: '700', color: COLORS.secondary, marginTop: 4, marginBottom: 6 },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 3 },
  langRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 10 },
});
