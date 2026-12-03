import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/colors';

interface Props {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const AnalyticsCard: React.FC<Props> = ({ title, subtitle, children }) => (
  <View style={[styles.card, SHADOWS.card]}>
    <Text style={styles.title}>{title}</Text>
    {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    <View style={styles.body}>{children}</View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.primary },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  body: { marginTop: 12 },
});
