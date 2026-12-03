import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  isPassword?: boolean;
  leftIcon?: keyof typeof Ionicons.glyphMap;
}

export const CustomInput: React.FC<Props> = ({
  label,
  error,
  isPassword,
  leftIcon,
  style,
  ...rest
}) => {
  const [hidden, setHidden] = useState(Boolean(isPassword));

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputWrap, error ? styles.errorBorder : null]}>
        {leftIcon ? (
          <Ionicons name={leftIcon} size={18} color={COLORS.textMuted} style={styles.leftIcon} />
        ) : null}
        <TextInput
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry={isPassword ? hidden : false}
          style={[styles.input, style]}
          {...rest}
        />
        {isPassword ? (
          <TouchableOpacity onPress={() => setHidden(!hidden)} style={styles.eyeBtn}>
            <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: 12 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  errorBorder: {
    borderColor: COLORS.danger,
  },
  leftIcon: { marginRight: 8 },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  eyeBtn: { padding: 4 },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
    marginTop: 4,
  },
});
