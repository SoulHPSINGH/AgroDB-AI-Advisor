import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';

interface Props {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint?: string;
}

export const StatCard: React.FC<Props> = ({
  title,
  value,
  subtitle,
  icon,
  tint = COLORS.secondary,
}) => (
  <View style={[styles.card, SHADOWS.card]}>
    <View style={styles.top}>
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      <View style={[styles.iconBox, { backgroundColor: `${tint}18` }]}>
        <Ionicons name={icon} size={18} color={tint} />
      </View>
    </View>
    <Text style={styles.value} numberOfLines={1}>{value}</Text>
    {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: '48%',
    marginBottom: 10,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted, flex: 1, marginRight: 6 },
  iconBox: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: 20, fontWeight: '800', color: COLORS.primary, marginTop: 8 },
  subtitle: { fontSize: 11, color: COLORS.textSecondary, marginTop: 3 },
});
