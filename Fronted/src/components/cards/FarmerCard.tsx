import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { Farmer } from '../../types';

interface Props {
  farmer: Farmer;
  onViewProfile: () => void;
  onPlanCrop: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onQRCard: () => void;
}

export const FarmerCard: React.FC<Props> = ({
  farmer,
  onViewProfile,
  onPlanCrop,
  onEdit,
  onDelete,
  onQRCard,
}) => (
  <View style={[styles.card, SHADOWS.card]}>
    <View style={styles.header}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{farmer.farmer_name.slice(0, 2).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{farmer.farmer_name}</Text>
        <Text style={styles.meta}>
          ID #{farmer.farmer_id} • {farmer.village}, {farmer.district}, {farmer.state}
        </Text>
      </View>
      {farmer.kisan_tag ? (
        <View style={styles.tag}>
          <Text style={styles.tagText}>{farmer.kisan_tag}</Text>
        </View>
      ) : null}
    </View>

    <View style={styles.grid}>
      <Text style={styles.infoItem}>📞 {farmer.phone}</Text>
      <Text style={styles.infoItem}>🌱 {farmer.primary_soil_type || 'N/A'}</Text>
      <Text style={styles.infoItem}>📐 {farmer.total_land_ha} ha</Text>
      <Text style={styles.infoItem}>📋 {farmer.total_crop_logs} logs</Text>
    </View>

    <View style={styles.actions}>
      <TouchableOpacity onPress={onViewProfile} style={[styles.btn, styles.btnPrimary]}>
        <Ionicons name="person-outline" size={14} color={COLORS.white} />
        <Text style={styles.btnPrimaryText}>Profile</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onPlanCrop} style={[styles.btn, styles.btnSoft]}>
        <Ionicons name="leaf-outline" size={14} color={COLORS.primary} />
        <Text style={styles.btnSoftText}>Plan Crop</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onQRCard} style={[styles.btn, styles.btnSoft]}>
        <Ionicons name="qr-code-outline" size={14} color={COLORS.primary} />
        <Text style={styles.btnSoftText}>QR ID</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onEdit} style={styles.iconAction}>
        <Ionicons name="create-outline" size={18} color={COLORS.secondary} />
      </TouchableOpacity>
      <TouchableOpacity onPress={onDelete} style={styles.iconAction}>
        <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
      </TouchableOpacity>
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  tag: {
    backgroundColor: COLORS.highlight,
    borderColor: COLORS.highlightBorder,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: { fontSize: 10, fontWeight: '700', color: '#854D0E' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  infoItem: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnPrimaryText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  btnSoft: { backgroundColor: COLORS.successBg },
  btnSoftText: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  iconAction: { padding: 6, marginLeft: 'auto' },
});
