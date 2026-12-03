import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';

export const LoadingIndicator: React.FC<{ message?: string; skeleton?: boolean }> = ({
  message = 'Loading...',
  skeleton = false,
}) => {
  if (skeleton) {
    return (
      <View style={styles.skeletonWrap}>
        {[1, 2, 3].map((idx) => (
          <View key={idx} style={styles.skeletonCard}>
            <View style={styles.skelTitle} />
            <View style={styles.skelLine} />
            <View style={[styles.skelLine, { width: '60%' }]} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={COLORS.secondary} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  center: { padding: 32, alignItems: 'center', justifyContent: 'center' },
  text: { marginTop: 10, color: COLORS.textSecondary, fontSize: 14 },
  skeletonWrap: { padding: 12, gap: 12 },
  skeletonCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
  },
  skelTitle: { height: 16, width: '50%', backgroundColor: '#E5E7EB', borderRadius: 6, marginBottom: 10 },
  skelLine: { height: 12, width: '85%', backgroundColor: '#F3F4F6', borderRadius: 6, marginBottom: 6 },
});
