import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { hapticSelection } from '../../utils/haptics';
import { colors as defaultThemeColors } from '../../styles/commonStyles';

const DEFAULT_ITEM_HEIGHT = 38;
/** Viewport height = itemHeight * VISIBLE_COUNT; center row is the selected value. */
const DEFAULT_VISIBLE_COUNT = 5;

function decimalPlacesForStep(step: number): number {
  if (!Number.isFinite(step) || step >= 1) return 0;
  const s = String(step);
  const i = s.indexOf('.');
  return i < 0 ? 0 : Math.min(6, s.length - i - 1);
}

function buildSteps(min: number, max: number, step: number): number[] {
  const dec = decimalPlacesForStep(step);
  const round = (x: number) => Number(x.toFixed(dec));
  const out: number[] = [];
  let v = round(min);
  const maxPlus = max + step * 1e-6;
  let guard = 0;
  while (v <= maxPlus && guard < 25000) {
    if (v >= min - 1e-9 && v <= max + 1e-9) out.push(round(v));
    const next = round(v + step);
    if (next <= v) break;
    v = next;
    guard++;
  }
  if (out.length === 0) out.push(round(min));
  return out;
}

function closestIndex(steps: number[], value: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < steps.length; i++) {
    const d = Math.abs(steps[i] - value);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function transparentize(hex: string): string {
  if (hex.startsWith('#') && (hex.length === 7 || hex.length === 9)) {
    return `${hex.length === 7 ? hex : hex.slice(0, 7)}00`;
  }
  return 'rgba(255,255,255,0)';
}

export interface WheelValuePickerProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  onDraggingChange?: (dragging: boolean) => void;
  accentColor: string;
  /** Row label color (non-highlighted) */
  mutedColor?: string;
  /** Solid color behind the wheel (matches parent card) */
  fadeEdgeColor?: string;
  formatLabel?: (value: number) => string;
  itemHeight?: number;
  /** Fewer rows = shorter control (e.g. dense forms). Must be odd so one row is centered. */
  visibleRowCount?: 3 | 5;
  style?: ViewStyle;
  testID?: string;
}

export default function WheelValuePicker({
  value,
  min,
  max,
  step,
  onChange,
  onDraggingChange,
  accentColor,
  mutedColor,
  fadeEdgeColor = defaultThemeColors.card,
  formatLabel,
  itemHeight = DEFAULT_ITEM_HEIGHT,
  visibleRowCount = DEFAULT_VISIBLE_COUNT,
  style,
  testID,
}: WheelValuePickerProps) {
  const scrollRef = useRef<ScrollView>(null);
  const draggingRef = useRef(false);
  const ignoreScrollRef = useRef(false);
  const scrollIndexRef = useRef(0);
  const steps = useMemo(() => buildSteps(min, max, step), [min, max, step]);

  const viewportH = itemHeight * visibleRowCount;
  const pad = (viewportH - itemHeight) / 2;
  const fadeTop = transparentize(fadeEdgeColor);
  /** Keep fades strictly above/below the selection band so the active value stays fully legible. */
  const fadeStripH =
    pad > 14 ? Math.max(14, Math.min(pad - 8, Math.floor(pad * 0.88))) : 0;

  const scrollToIndex = useCallback(
    (index: number, animated: boolean) => {
      const y = Math.max(0, index * itemHeight);
      scrollRef.current?.scrollTo({ y, animated });
    },
    [itemHeight]
  );

  useEffect(() => {
    const idx = closestIndex(steps, value);
    scrollIndexRef.current = idx;
  }, [steps, value]);

  useEffect(() => {
    if (draggingRef.current) return;
    const idx = closestIndex(steps, value);
    scrollIndexRef.current = idx;
    ignoreScrollRef.current = true;
    requestAnimationFrame(() => {
      scrollToIndex(idx, false);
      requestAnimationFrame(() => {
        ignoreScrollRef.current = false;
      });
    });
  }, [value, steps, itemHeight, scrollToIndex]);

  const emitIndex = useCallback(
    (clamped: number) => {
      if (clamped === scrollIndexRef.current) return;
      scrollIndexRef.current = clamped;
      onChange(steps[clamped]);
      void hapticSelection();
    },
    [onChange, steps]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (ignoreScrollRef.current) return;
      const y = e.nativeEvent.contentOffset.y;
      const idx = Math.round(y / itemHeight);
      const clamped = Math.max(0, Math.min(steps.length - 1, idx));
      emitIndex(clamped);
    },
    [emitIndex, itemHeight, steps.length]
  );

  const snapToNearest = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const idx = Math.round(y / itemHeight);
      const clamped = Math.max(0, Math.min(steps.length - 1, idx));
      scrollToIndex(clamped, true);
      if (clamped !== scrollIndexRef.current) {
        scrollIndexRef.current = clamped;
        onChange(steps[clamped]);
        void hapticSelection();
      }
      draggingRef.current = false;
      onDraggingChange?.(false);
    },
    [itemHeight, onChange, onDraggingChange, scrollToIndex, steps]
  );

  const labelColor = mutedColor ?? defaultThemeColors.textSecondary;

  return (
    <View
      style={[
        styles.shell,
        {
          height: viewportH,
          backgroundColor: fadeEdgeColor,
          borderColor: defaultThemeColors.divider,
        },
        style,
      ]}
      testID={testID}
    >
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={itemHeight}
        decelerationRate="fast"
        snapToAlignment="start"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onScrollBeginDrag={() => {
          draggingRef.current = true;
          onDraggingChange?.(true);
        }}
        onMomentumScrollEnd={snapToNearest}
        contentContainerStyle={{ paddingVertical: pad }}
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        onLayout={() => {
          if (draggingRef.current) return;
          const idx = closestIndex(steps, value);
          ignoreScrollRef.current = true;
          scrollToIndex(idx, false);
          requestAnimationFrame(() => {
            ignoreScrollRef.current = false;
          });
        }}
      >
        {steps.map((item, i) => {
          const label = formatLabel ? formatLabel(item) : String(item);
          return (
            <View key={`${item}-${i}`} style={[styles.item, { height: itemHeight }]} accessibilityLabel={label}>
              <Text
                style={[styles.itemText, { color: labelColor }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.65}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      <View
        style={[
          styles.selectionFrame,
          {
            top: pad,
            height: itemHeight,
            borderColor: accentColor + '70',
            backgroundColor: accentColor + '10',
          },
        ]}
        pointerEvents="none"
      />
      {fadeStripH > 0 ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={[fadeEdgeColor, fadeTop]}
            locations={[0.15, 1]}
            style={[styles.fade, styles.fadeTop, { height: fadeStripH }]}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[fadeTop, fadeEdgeColor]}
            locations={[0, 0.85]}
            style={[styles.fade, styles.fadeBottom, { height: fadeStripH }]}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
    zIndex: 1,
  },
  item: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    width: '100%',
  },
  itemText: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  selectionFrame: {
    position: 'absolute',
    left: 6,
    right: 6,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: 10,
    zIndex: 2,
    backgroundColor: 'transparent',
  },
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 3,
  },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
});
