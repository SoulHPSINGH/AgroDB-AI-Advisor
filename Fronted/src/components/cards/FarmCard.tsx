import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { Farm } from '../../types';

interface Props {
  farm: Farm;
  onPress: () => void;
  onDelete?: () => void;
}

export const FarmCard: React.FC<Props> = ({ farm, onPress, onDelete }) => (
  <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={[styles.card, SHADOWS.card]}>
    <View style={styles.row}>
      <View style={styles.badge}>
        <Ionicons name="map-outline" size={20} color={COLORS.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{farm.farm_name}</Text>
        <Text style={styles.sub}>
          {farm.farmer_name || `Farmer #${farm.farmer_id}`} • {farm.location}
        </Text>
      </View>
      {onDelete ? (
        <TouchableOpacity onPress={onDelete} style={{ padding: 6 }}>
          <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
        </TouchableOpacity>
      ) : null}
    </View>
    <View style={styles.pills}>
      <Text style={styles.pill}>{farm.land_area} ha</Text>
      <Text style={styles.pill}>{farm.soil_type}</Text>
      <Text style={styles.pill}>{farm.irrigation_type}</Text>
      {farm.current_crop ? <Text style={[styles.pill, styles.activeCrop]}>🌱 {farm.current_crop}</Text> : null}
    </View>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  pill: {
    backgroundColor: COLORS.background,
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeCrop: { backgroundColor: COLORS.successBg, color: COLORS.primary },
});
