import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { Crop } from '../../types';

interface Props {
  crop: Crop;
  isAdmin?: boolean;
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export const CropCard: React.FC<Props> = ({ crop, isAdmin, onPress, onEdit, onDelete }) => (
  <TouchableOpacity
    onPress={onPress}
    disabled={!onPress}
    activeOpacity={0.85}
    style={[styles.card, SHADOWS.card]}
  >
    <View style={styles.top}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {crop.crop_name} ({crop.hindi_name})
        </Text>
        <Text style={styles.sub}>
          PK #{crop.crop_id} • Season: {crop.season} • Moisture: {crop.optimal_moisture}
        </Text>
      </View>
      {isAdmin ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {onEdit ? (
            <TouchableOpacity onPress={onEdit} style={{ padding: 4 }}>
              <Ionicons name="create-outline" size={18} color={COLORS.secondary} />
            </TouchableOpacity>
          ) : null}
          {onDelete ? (
            <TouchableOpacity onPress={onDelete} style={{ padding: 4 }}>
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
    <Text style={styles.soils}>Soils: {crop.suitable_soils}</Text>
    <View style={styles.metrics}>
      <Text style={styles.metric}>Seed: {crop.seed_rate} kg/ha</Text>
      <Text style={styles.metric}>
        NPK: {crop.nitrogen_rate}-{crop.phosphorus_rate}-{crop.potassium_rate}
      </Text>
      <Text style={styles.metric}>Water: {crop.water_requirement} mm</Text>
      <Text style={styles.metric}>Yield: {crop.expected_yield} qtl/ha</Text>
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
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  soils: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  metric: {
    backgroundColor: COLORS.background,
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
});
