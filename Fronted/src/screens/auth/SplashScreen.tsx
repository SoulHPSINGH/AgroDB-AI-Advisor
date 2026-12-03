import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { APP_CONFIG } from '../../constants/config';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../services/authService';

export const SplashScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const pulse = useRef(new Animated.Value(1)).current;
  const hydratePreferences = useAppStore((s) => s.hydratePreferences);
  const { restoreToken, setUser, logout } = useAuthStore();

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.08, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();

    let active = true;
    (async () => {
      await hydratePreferences();
      const token = await restoreToken();
      await new Promise((r) => setTimeout(r, 900));
      if (!active) return;

      if (token) {
        try {
          const me = await authService.getMe();
          if (!active) return;
          setUser(me);
          useAuthStore.setState({ isAuthenticated: true, isRestoring: false });
          return;
        } catch {
          await logout();
        }
      }
      if (active) {
        useAuthStore.setState({ isRestoring: false, isAuthenticated: false });
        navigation.replace('Login');
      }
    })();

    return () => {
      active = false;
    };
  }, [hydratePreferences, logout, navigation, pulse, restoreToken, setUser]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.logoRing, { transform: [{ scale: pulse }] }]}>
        <View style={styles.logoInner}>
          <Ionicons name="leaf" size={56} color={COLORS.white} />
        </View>
      </Animated.View>

      <Text style={styles.title}>{APP_CONFIG.appName}</Text>
      <Text style={styles.tagline}>{APP_CONFIG.tagline}</Text>

      <View style={styles.badges}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Groq AI</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>MongoDB</Text>
        </View>
      </View>

      <ActivityIndicator color={COLORS.accent} size="large" style={{ marginTop: 36 }} />
      <Text style={styles.loading}>Initializing Smart Agriculture Workspace...</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  logoRing: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: 'rgba(16,185,129,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  logoInner: {
    width: 94,
    height: 94,
    borderRadius: 47,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.accent,
  },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.white, textAlign: 'center' },
  tagline: {
    fontSize: 14,
    color: '#D1FAE5',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  badges: { flexDirection: 'row', gap: 10, marginTop: 18 },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  badgeText: { color: '#A7F3D0', fontSize: 12, fontWeight: '700' },
  loading: { color: '#A7F3D0', fontSize: 13, marginTop: 12 },
});
