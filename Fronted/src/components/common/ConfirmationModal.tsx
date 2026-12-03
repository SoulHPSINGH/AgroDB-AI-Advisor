import React from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';
import { CustomButton } from './CustomButton';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmationModal: React.FC<Props> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) => (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        <View style={styles.actions}>
          <CustomButton title={cancelLabel} onPress={onCancel} variant="outline" style={{ flex: 1 }} />
          <CustomButton
            title={confirmLabel}
            onPress={onConfirm}
            variant={danger ? 'danger' : 'primary'}
            loading={loading}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
  },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  message: { fontSize: 14, color: COLORS.textSecondary, marginTop: 8, marginBottom: 18 },
  actions: { flexDirection: 'row', gap: 10 },
});
