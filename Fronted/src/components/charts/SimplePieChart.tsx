import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '../../constants/colors';

const PALETTE = ['#064E3B', '#047857', '#10B981', '#F59E0B', '#3B82F6', '#8B5CF6'];

export interface PieSlice {
  label: string;
  value: number;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180.0;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export const SimplePieChart: React.FC<{ data: PieSlice[]; unit?: string }> = ({ data, unit = '' }) => {
  const positive = data.filter((d) => d.value > 0);
  const total = positive.reduce((s, d) => s + d.value, 0);
  if (!positive.length || total <= 0) {
    return <Text style={styles.empty}>No distribution data available.</Text>;
  }

  let currentAngle = 0;
  return (
    <View style={styles.container}>
      <Svg width={150} height={150} viewBox="0 0 150 150">
        {positive.map((slice, idx) => {
          const sweep = (slice.value / total) * 359.99;
          const d = describeArc(75, 75, 65, currentAngle, currentAngle + sweep);
          currentAngle += sweep;
          return <Path key={slice.label} d={d} fill={PALETTE[idx % PALETTE.length]} />;
        })}
      </Svg>
      <View style={styles.legend}>
        {positive.map((slice, idx) => (
          <View key={slice.label} style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: PALETTE[idx % PALETTE.length] }]} />
            <Text style={styles.legendText} numberOfLines={1}>
              {slice.label}: {Math.round(slice.value * 10) / 10}
              {unit} ({Math.round((slice.value / total) * 100)}%)
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legend: { flex: 1, gap: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, color: COLORS.text, flex: 1 },
  empty: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', padding: 12 },
});
