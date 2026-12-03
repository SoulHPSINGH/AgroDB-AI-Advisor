import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Share } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { COLORS, SHADOWS } from '../../constants/colors';
import { farmerService } from '../../services/farmerService';
import { FarmerProfileDetail } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomButton } from '../../components/common/CustomButton';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';

export const FarmerQRCardScreen: React.FC<{ route: any }> = ({ route }) => {
  const farmerId: number = route.params.farmerId;
  const [farmer, setFarmer] = useState<FarmerProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await farmerService.getProfile(farmerId);
        setFarmer(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [farmerId]);

  // Security: Only store opaque non-PII reference ID inside the QR payload
  const qrPayload = farmer ? JSON.stringify({ ref: farmer.qr_token, fid: farmer.farmer_id }) : '';

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="QR Farmer ID Card" subtitle="Secure Reference Identity" />
      {loading || !farmer ? (
        <LoadingIndicator />
      ) : (
        <View style={styles.container}>
          <View style={[styles.idCard, SHADOWS.elevated]}>
            <View style={styles.cardTop}>
              <Text style={styles.org}>AgroDB AI Advisor • Kisan Smart Card</Text>
              <Text style={styles.kisan}>{farmer.kisan_tag || `FID-${farmer.farmer_id}`}</Text>
            </View>
            <View style={styles.qrBox}>
              <QRCode value={qrPayload} size={180} color={COLORS.primary} backgroundColor={COLORS.white} />
            </View>
            <Text style={styles.name}>{farmer.farmer_name}</Text>
            <Text style={styles.loc}>
              {farmer.district}, {farmer.state}
            </Text>
            <Text style={styles.token}>Reference Token: {farmer.qr_token}</Text>
            <Text style={styles.securityNote}>
              Privacy Notice: QR encodes only the opaque farmer reference ID (no phone number, email, or street address is embedded).
            </Text>
          </View>

          <CustomButton
            title="Share Reference ID"
            onPress={() =>
              Share.share({
                message: `AgroDB Farmer Reference ID: ${farmer.qr_token} (${farmer.farmer_name}, ${farmer.district})`,
              })
            }
            style={{ marginTop: 18, width: '100%' }}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, alignItems: 'center', justifyContent: 'center' },
  idCard: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  cardTop: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  org: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  kisan: { fontSize: 12, fontWeight: '700', color: COLORS.secondary },
  qrBox: { padding: 14, backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border },
  name: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginTop: 14 },
  loc: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  token: { fontSize: 12, fontWeight: '700', color: COLORS.primary, marginTop: 8 },
  securityNote: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 10, lineHeight: 16 },
});
