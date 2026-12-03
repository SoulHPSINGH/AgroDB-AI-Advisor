import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { CustomButton } from './CustomButton';

interface Props {
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<Props> = ({ message, onRetry }) => (
  <View style={styles.container}>
    <Ionicons name="alert-circle-outline" size={38} color={COLORS.danger} />
    <Text style={styles.title}>Something went wrong</Text>
    <Text style={styles.message}>{message}</Text>
    {onRetry ? (
      <CustomButton title="Retry" onPress={onRetry} variant="secondary" style={{ marginTop: 12 }} />
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 14,
    margin: 12,
  },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.danger, marginTop: 8 },
  message: { fontSize: 13, color: COLORS.text, textAlign: 'center', marginTop: 4 },
});
