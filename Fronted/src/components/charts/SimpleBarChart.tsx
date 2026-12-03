import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../../constants/colors';

export interface BarItem {
  label: string;
  value: number;
  color?: string;
}

export const SimpleBarChart: React.FC<{ data: BarItem[]; unit?: string }> = ({ data, unit = '' }) => {
  if (!data.length) return <Text style={styles.empty}>No chart data available.</Text>;
  const maxVal = Math.max(...data.map((d) => Math.abs(d.value)), 1);
  const width = 320;
  const height = 180;
  const barWidth = Math.max(24, Math.min(48, Math.floor((width - 30) / data.length) - 12));
  const gap = (width - data.length * barWidth) / (data.length + 1);

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {data.map((item, idx) => {
          const barH = Math.max(6, (Math.abs(item.value) / maxVal) * 120);
          const x = gap + idx * (barWidth + gap);
          const y = 140 - barH;
          return (
            <React.Fragment key={`${item.label}-${idx}`}>
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={6}
                fill={item.color || COLORS.secondary}
              />
              <SvgText
                x={x + barWidth / 2}
                y={y - 5}
                fontSize="10"
                fontWeight="700"
                fill={COLORS.text}
                textAnchor="middle"
              >
                {`${Math.round(item.value)}${unit}`}
              </SvgText>
              <SvgText
                x={x + barWidth / 2}
                y={162}
                fontSize="10"
                fill={COLORS.textSecondary}
                textAnchor="middle"
              >
                {item.label.length > 9 ? `${item.label.slice(0, 8)}..` : item.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', width: '100%' },
  empty: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', padding: 12 },
});
