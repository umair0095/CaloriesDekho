import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import WheelValuePicker from './WheelValuePicker';
import { useTheme } from '../../theme/useTheme';

export interface TimeWheelPickerProps {
  /** 24-hour "HH:MM" value. */
  value: string;
  onChange: (next: string) => void;
  accentColor?: string;
  /** Solid color behind the wheels (matches the parent card/sheet). */
  fadeEdgeColor?: string;
}

function parse(value: string): { h24: number; minute: number } {
  const [hRaw, mRaw] = (value ?? '').split(':').map((n) => parseInt(n, 10));
  const h24 = Number.isFinite(hRaw) ? Math.max(0, Math.min(23, hRaw)) : 12;
  const minute = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, mRaw)) : 0;
  return { h24, minute };
}

function compose(h12: number, minute: number, isPm: boolean): string {
  let h24 = h12 % 12;
  if (isPm) h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Apple alarm–style time picker: hour · minute · AM/PM scroll wheels. */
export default function TimeWheelPicker({ value, onChange, accentColor, fadeEdgeColor }: TimeWheelPickerProps) {
  const { colors } = useTheme();
  const accent = accentColor ?? colors.primary;
  const fade = fadeEdgeColor ?? colors.card;

  const { h24, minute } = parse(value);
  const isPm = h24 >= 12;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
        col: { width: 78 },
        colNarrow: { width: 64 },
        colon: { fontSize: 22, fontWeight: '700', color: colors.textSecondary, marginHorizontal: 2 },
      }),
    [colors],
  );

  const wheelProps = {
    accentColor: accent,
    fadeEdgeColor: fade,
    mutedColor: colors.textSecondary,
    visibleRowCount: 3 as const,
  };

  return (
    <View style={styles.row}>
      <View style={styles.col}>
        <WheelValuePicker
          value={h12}
          min={1}
          max={12}
          step={1}
          onChange={(v) => onChange(compose(v, minute, isPm))}
          formatLabel={(v) => String(v)}
          {...wheelProps}
        />
      </View>
      <Text style={styles.colon}>:</Text>
      <View style={styles.col}>
        <WheelValuePicker
          value={minute}
          min={0}
          max={59}
          step={1}
          onChange={(v) => onChange(compose(h12, v, isPm))}
          formatLabel={(v) => String(v).padStart(2, '0')}
          {...wheelProps}
        />
      </View>
      <View style={styles.colNarrow}>
        <WheelValuePicker
          value={isPm ? 1 : 0}
          min={0}
          max={1}
          step={1}
          onChange={(v) => onChange(compose(h12, minute, v === 1))}
          formatLabel={(v) => (v === 1 ? 'PM' : 'AM')}
          {...wheelProps}
        />
      </View>
    </View>
  );
}
