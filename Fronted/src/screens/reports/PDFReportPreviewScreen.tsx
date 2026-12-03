import React, { useState } from 'react';
import { View, Text, ScrollView, Share, StyleSheet, Alert, Linking } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { COLORS, SHADOWS } from '../../constants/colors';
import { useAppStore } from '../../store/appStore';
import { reportService } from '../../services/reportService';
import { GeneratedReport } from '../../types';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomButton } from '../../components/common/CustomButton';

export const PDFReportPreviewScreen: React.FC<{ route: any }> = ({ route }) => {
  const report: GeneratedReport = route.params.report;
  const apiBaseUrl = useAppStore((s) => s.apiBaseUrl);
  const [exporting, setExporting] = useState(false);

  const sections: Array<{ heading: string; rows: [string, string][] }> = report.summary?.sections || [];

  const handlePrintOrSharePdf = async () => {
    setExporting(true);
    try {
      const sectionHtml = sections
        .map(
          (sec) => `
          <h3 style="color:#047857;margin-top:16px;">${sec.heading}</h3>
          <table style="width:100%;border-collapse:collapse;">
            ${sec.rows
              .map(
                ([k, v]) =>
                  `<tr><td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;width:42%;">${k}</td><td style="border:1px solid #cbd5e1;padding:8px;">${v}</td></tr>`
              )
              .join('')}
          </table>`
        )
        .join('');

      const html = `
        <html><body style="font-family:Arial,sans-serif;padding:24px;">
          <h1 style="color:#064E3B;margin-bottom:4px;">AgroDB AI Advisor</h1>
          <h2 style="color:#047857;margin-top:0;">${report.title}</h2>
          <p style="color:#475569;font-size:12px;">Report ID: ${report.report_code} | Generated: ${new Date(
        report.created_at
      ).toLocaleString()}</p>
          ${sectionHtml}
          <p style="margin-top:18px;font-size:11px;color:#64748b;"><i>${
            report.summary?.disclaimer || ''
          }</i></p>
        </body></html>`;

      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('PDF Saved', `PDF generated at: ${uri}`);
      }
    } catch (err: any) {
      Alert.alert('PDF Error', err?.message || 'Unable to generate PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="PDF Report Preview" subtitle={report.report_code} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.paper, SHADOWS.elevated]}>
          <Text style={styles.brand}>AgroDB AI Advisor</Text>
          <Text style={styles.title}>{report.title}</Text>
          <Text style={styles.meta}>
            Report ID: {report.report_code} • {new Date(report.created_at).toLocaleString()}
          </Text>

          {sections.map((sec) => (
            <View key={sec.heading} style={styles.secBox}>
              <Text style={styles.secTitle}>{sec.heading}</Text>
              {sec.rows.map(([k, v]) => (
                <View key={k} style={styles.tableRow}>
                  <Text style={styles.cellKey}>{k}</Text>
                  <Text style={styles.cellVal}>{v}</Text>
                </View>
              ))}
            </View>
          ))}

          {report.summary?.disclaimer ? (
            <Text style={styles.disclaimer}>{report.summary.disclaimer}</Text>
          ) : null}
        </View>

        <View style={{ gap: 10, marginTop: 14 }}>
          <CustomButton title="Download / Share PDF" onPress={handlePrintOrSharePdf} loading={exporting} />
          <CustomButton
            title="Share Summary Text"
            variant="outline"
            onPress={() =>
              Share.share({
                message: `${report.title} (${report.report_code})\n${sections
                  .map((s) => `${s.heading}:\n${s.rows.map(([k, v]) => `- ${k}: ${v}`).join('\n')}`)
                  .join('\n\n')}`,
              })
            }
          />
          <CustomButton
            title="Open Backend PDF Endpoint"
            variant="secondary"
            onPress={() => Linking.openURL(reportService.getPdfUrl(report.report_id, apiBaseUrl))}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 14, paddingBottom: 40 },
  paper: { backgroundColor: COLORS.white, borderRadius: 12, padding: 18, borderWidth: 1, borderColor: COLORS.borderNeutral },
  brand: { fontSize: 13, fontWeight: '800', color: COLORS.secondary },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.primary, marginTop: 4 },
  meta: { fontSize: 11, color: COLORS.textMuted, marginTop: 4, marginBottom: 14 },
  secBox: { marginBottom: 14 },
  secTitle: { fontSize: 14, fontWeight: '800', color: COLORS.primary, marginBottom: 6 },
  tableRow: { flexDirection: 'row', borderWidth: 1, borderColor: '#E5E7EB', padding: 8, backgroundColor: '#F8FAFC' },
  cellKey: { flex: 1, fontSize: 12, fontWeight: '700', color: COLORS.text },
  cellVal: { flex: 1.3, fontSize: 12, color: COLORS.textSecondary },
  disclaimer: { fontSize: 11, color: COLORS.textMuted, fontStyle: 'italic', marginTop: 8 },
});
