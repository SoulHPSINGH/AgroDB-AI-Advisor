import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';

export interface SelectOption {
  label: string;
  value: string;
}

interface Props {
  label: string;
  options: SelectOption[];
  selectedValue: string;
  onSelect: (val: string) => void;
}

export const SelectPicker: React.FC<Props> = ({ label, options, selectedValue, onSelect }) => (
  <View style={styles.container}>
    <Text style={styles.label}>{label}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {options.map((opt) => {
        const active = opt.value === selectedValue;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
          >
            <Text style={[styles.chipText, active ? styles.textActive : styles.textIdle]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  </View>
);

const styles = StyleSheet.create({
  container: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 6 },
  row: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipIdle: { backgroundColor: COLORS.white, borderColor: COLORS.borderNeutral },
  chipText: { fontSize: 13, fontWeight: '600' },
  textActive: { color: COLORS.white },
  textIdle: { color: COLORS.text },
});
