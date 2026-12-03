import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Share, StyleSheet, Alert } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { COLORS, SHADOWS } from '../../constants/colors';
import { aiService } from '../../services/aiService';
import { extractApiError } from '../../services/api';
import { AIAdvisory } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomButton } from '../../components/common/CustomButton';
import { CustomInput } from '../../components/common/CustomInput';

export const AIAdvisoryReportScreen: React.FC<{ route: any }> = ({ route }) => {
  const passed: AIAdvisory | undefined = route?.params?.advisory;
  const [advisory, setAdvisory] = useState<AIAdvisory | null>(passed || null);
  const [problemDesc, setProblemDesc] = useState('');
  const [cropName, setCropName] = useState('Wheat');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!passed) {
      (async () => {
        try {
          const list = await aiService.listAdvisories();
          if (list.length > 0) setAdvisory(list[0]);
        } catch {
          // ignore
        }
      })();
    }
  }, [passed]);

  const handleGenerate = async () => {
    if (!problemDesc.trim()) {
      Alert.alert('Validation', 'Describe the crop problem to generate a structured AI advisory report.');
      return;
    }
    setGenerating(true);
    try {
      const created = await aiService.generateAdvisoryReport({
        crop_name: cropName.trim() || undefined,
        problem_description: problemDesc.trim(),
        language: 'en',
      });
      setAdvisory(created);
      Alert.alert('Saved', `AI Advisory Report #${created.advisory_id} saved to database.`);
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleExportPdf = async () => {
    if (!advisory) return;
    try {
      const html = `
        <html><body style="font-family: Arial, sans-serif; padding: 24px;">
          <h1 style="color:#064E3B;">AgroDB AI Advisor — Agricultural Advisory Report</h1>
          <p><b>Report Date:</b> ${new Date(advisory.created_at).toDateString()}</p>
          <p><b>Farmer:</b> ${advisory.farmer_name || 'General Advisory'} | <b>Crop:</b> ${advisory.crop_name || 'N/A'}</p>
          <hr/>
          <h3>Problem Description</h3><p>${advisory.query_text}</p>
          <h3>1. Problem Identification</h3><p>${advisory.problem_identification}</p>
          <h3>2. Possible Causes</h3><p>${advisory.possible_causes}</p>
          <h3>3. Recommended Treatment</h3><p>${advisory.suggested_treatment}</p>
          <h3>4. Fertilizer Advice</h3><p>${advisory.fertilizer_advice}</p>
          <h3>5. Irrigation Advice</h3><p>${advisory.irrigation_advice}</p>
          <h3>6. Prevention Methods</h3><p>${advisory.prevention_methods}</p>
          <h3>7. Precautions</h3><p>${advisory.precautions}</p>
        </body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('PDF Created', `Saved to ${uri}`);
      }
    } catch (err: any) {
      Alert.alert('PDF Export Error', err?.message || 'Unable to export PDF.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="AI Advisory Report" subtitle="Structured Agronomic Prescription" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.heading}>Generate New Advisory Report</Text>
          <CustomInput label="Crop Name" value={cropName} onChangeText={setCropName} />
          <CustomInput
            label="Problem Description"
            value={problemDesc}
            onChangeText={setProblemDesc}
            multiline
            placeholder="e.g. Yellowing leaves on 35-day-old wheat crop..."
          />
          <CustomButton title="Generate & Save AI Report" onPress={handleGenerate} loading={generating} />
        </View>

        {advisory ? (
          <View style={[styles.card, SHADOWS.card]}>
            <Text style={styles.heading}>Advisory #{advisory.advisory_id || 'Draft'}</Text>
            <Text style={styles.meta}>
              Farmer: {advisory.farmer_name || 'General'} | Crop: {advisory.crop_name || 'N/A'} | Date:{' '}
              {new Date(advisory.created_at).toLocaleDateString()}
            </Text>

            {[
              ['Problem Description', advisory.query_text],
              ['AI Problem Identification', advisory.problem_identification],
              ['Possible Causes', advisory.possible_causes],
              ['Recommended Treatment', advisory.suggested_treatment],
              ['Fertilizer Advice', advisory.fertilizer_advice],
              ['Irrigation Advice', advisory.irrigation_advice],
              ['Prevention Methods', advisory.prevention_methods],
              ['Important Precautions', advisory.precautions],
            ].map(([label, val]) => (
              <View key={label} style={styles.sec}>
                <Text style={styles.secLabel}>{label}</Text>
                <Text style={styles.secVal}>{val}</Text>
              </View>
            ))}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <CustomButton
                title="Share"
                variant="outline"
                onPress={() =>
                  Share.share({
                    message: `AgroDB AI Advisory (${advisory.crop_name || 'Crop'}):\n${advisory.problem_identification}\nTreatment: ${advisory.suggested_treatment}`,
                  })
                }
                style={{ flex: 1 }}
              />
              <CustomButton title="Export PDF" onPress={handleExportPdf} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  heading: { fontSize: 16, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  meta: { fontSize: 12, color: COLORS.textMuted, marginBottom: 12 },
  sec: { marginBottom: 10, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  secLabel: { fontSize: 12, fontWeight: '800', color: COLORS.secondary },
  secVal: { fontSize: 13, color: COLORS.text, marginTop: 3, lineHeight: 19 },
});
