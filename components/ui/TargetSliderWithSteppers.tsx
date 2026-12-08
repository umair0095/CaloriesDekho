import React, { useRef } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import Slider from '@react-native-community/slider';
import Icon from '../Icon';
import { useTheme } from '../../theme/useTheme';
import { hapticLight, hapticSelection } from '../../utils/haptics';

type SnapRef = React.MutableRefObject<{ cal: number; p: number; c: number; f: number }>;
type SnapKey = keyof SnapRef['current'];

export interface TargetSliderWithSteppersProps {
  value: number;
  minimumValue: number;
  maximumValue: number;
  step: number;
  minimumTrackTintColor: string;
  maximumTrackTintColor: string;
  thumbTintColor: string;
  onValueChange: (value: number) => void;
  onSlidingStart?: () => void;
  /** Optional haptic dedupe bucket (matches Account / health profile editors). */
  snapRef?: SnapRef;
  snapKey?: SnapKey;
  style?: object;
}

export default function TargetSliderWithSteppers({
  value,
  minimumValue,
  maximumValue,
  step,
  minimumTrackTintColor,
  maximumTrackTintColor,
  thumbTintColor,
  onValueChange,
  onSlidingStart,
  snapRef,
  snapKey,
  style,
}: TargetSliderWithSteppersProps) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors.divider, colors.surface), [colors.divider, colors.surface]);

  const clamp = (raw: number) => {
    const stepped = step >= 1 ? Math.round(raw / step) * step : raw;
    return Math.min(maximumValue, Math.max(minimumValue, stepped));
  };

  const emit = (next: number) => {
    const snapped = clamp(next);
    if (snapRef && snapKey != null) {
      if (snapped !== snapRef.current[snapKey]) {
        snapRef.current[snapKey] = snapped;
        void hapticLight();
      }
    }
    onValueChange(snapped);
  };

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isHoldingRef = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  const stopHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  };

  const startHold = (delta: number) => {
    isHoldingRef.current = false;
    holdTimerRef.current = setTimeout(() => {
      isHoldingRef.current = true;
      holdIntervalRef.current = setInterval(() => emit(valueRef.current + delta), 80);
    }, 350);
  };

  const onDecPress = () => {
    if (!isHoldingRef.current) {
      void hapticLight();
      emit(value - step);
    }
  };

  const onIncPress = () => {
    if (!isHoldingRef.current) {
      void hapticLight();
      emit(value + step);
    }
  };

  React.useEffect(() => () => stopHold(), []);

  return (
    <View style={[styles.row, style]}>
      <TouchableOpacity
        onPress={onDecPress}
        onPressIn={() => startHold(-step)}
        onPressOut={stopHold}
        accessibilityRole="button"
        accessibilityLabel="Decrease"
        style={styles.stepBtn}
        activeOpacity={0.7}
      >
        <Icon name="remove" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
      <Slider
        style={styles.slider}
        value={value}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        minimumTrackTintColor={minimumTrackTintColor}
        maximumTrackTintColor={maximumTrackTintColor}
        thumbTintColor={thumbTintColor}
        onSlidingStart={() => {
          void hapticSelection();
          onSlidingStart?.();
        }}
        onValueChange={(v) => emit(v)}
      />
      <TouchableOpacity
        onPress={onIncPress}
        onPressIn={() => startHold(step)}
        onPressOut={stopHold}
        accessibilityRole="button"
        accessibilityLabel="Increase"
        style={styles.stepBtn}
        activeOpacity={0.7}
      >
        <Icon name="add" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

function makeStyles(divider: string, surface: string) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    stepBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: divider,
      alignItems: 'center',
      justifyContent: 'center',
    },
    slider: {
      flex: 1,
      height: 40,
    },
  });
}
