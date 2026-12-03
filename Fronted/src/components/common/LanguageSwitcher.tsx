import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';
import { useAppStore } from '../../store/appStore';

export const LanguageSwitcher: React.FC<{ dark?: boolean }> = ({ dark = false }) => {
  const { language, toggleLanguage } = useAppStore();

  return (
    <TouchableOpacity
      onPress={toggleLanguage}
      style={[
        styles.pill,
        { backgroundColor: dark ? 'rgba(255,255,255,0.16)' : COLORS.successBg },
      ]}
      activeOpacity={0.8}
    >
      <Text style={[styles.text, { color: dark ? COLORS.white : COLORS.primary }]}>
        {language === 'en' ? 'EN | हिंदी' : 'हिंदी | EN'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.4)',
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
