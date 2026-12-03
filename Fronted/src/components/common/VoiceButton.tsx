import React from 'react';
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';

interface Props {
  listening: boolean;
  onPress: () => void;
  label?: string;
}

export const VoiceButton: React.FC<Props> = ({ listening, onPress, label }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.8}
    style={[styles.btn, listening ? styles.listening : null]}
  >
    <View style={styles.inner}>
      <Ionicons name={listening ? 'mic' : 'mic-outline'} size={22} color={COLORS.white} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  btn: {
    backgroundColor: COLORS.secondary,
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listening: {
    backgroundColor: COLORS.danger,
  },
  inner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
});
