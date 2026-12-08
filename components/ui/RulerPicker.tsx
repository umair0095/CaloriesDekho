import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  type ViewStyle,
} from 'react-native';
import { hapticSelection } from '../../utils/haptics';

const TICK_WIDTH = 10;
const RULER_HEIGHT = 72;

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

export interface RulerPickerProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Steps between labeled major ticks (e.g. 10 when step=0.1 → labels every 1.0). */
  majorEvery?: number;
  formatMajorLabel?: (value: number) => string;
  indicatorColor?: string;
  tickColor?: string;
  labelColor?: string;
  style?: ViewStyle;
}

export default function RulerPicker({
  value,
  min,
  max,
  step,
  onChange,
  majorEvery = 10,
  formatMajorLabel,
  indicatorColor = '#7C6CF0',
  tickColor = 'rgba(15, 23, 42, 0.22)',
  labelColor = 'rgba(15, 23, 42, 0.45)',
  style,
}: RulerPickerProps) {
  const { width: screenWidth } = useWindowDimensions();
  // Center on the ruler's *own* width, not the screen — so it stays aligned
  // inside narrower containers (e.g. a modal card), not just full-width screens.
  const [shellWidth, setShellWidth] = React.useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const draggingRef = useRef(false);
  const ignoreScrollRef = useRef(false);
  const scrollIndexRef = useRef(0);
  const momentumRef = useRef(false);
  const lastOffsetRef = useRef(0);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const steps = useMemo(() => buildSteps(min, max, step), [min, max, step]);
  const centerWidth = shellWidth > 0 ? shellWidth : screenWidth;
  const sidePad = Math.max(0, centerWidth / 2 - TICK_WIDTH / 2);
  const contentWidth = steps.length * TICK_WIDTH;

  const scrollToIndex = useCallback((index: number, animated: boolean) => {
    const x = Math.max(0, index * TICK_WIDTH);
    scrollRef.current?.scrollTo({ x, animated });
  }, []);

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
  }, [value, steps, scrollToIndex, sidePad]);

  const indexFromOffset = useCallback(
    (x: number) => Math.max(0, Math.min(steps.length - 1, Math.round(x / TICK_WIDTH))),
    [steps.length]
  );

  const emitIndex = useCallback(
    (clamped: number) => {
      if (clamped === scrollIndexRef.current) return;
      scrollIndexRef.current = clamped;
      onChange(steps[clamped]);
      void hapticSelection();
    },
    [onChange, steps]
  );

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  // Live update while the ruler scrolls (drag *and* momentum). We deliberately
  // do NOT force a scrollTo here — native `snapToInterval` + deceleration own the
  // inertia, so a flick can travel the full range instead of dying on release.
  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = e.nativeEvent.contentOffset.x;
      lastOffsetRef.current = x;
      if (ignoreScrollRef.current) return;
      emitIndex(indexFromOffset(x));
    },
    [emitIndex, indexFromOffset]
  );

  // Called once the ruler has truly come to rest. Native snapping has already
  // landed the offset on a tick multiple, so we just read the settled value.
  const settle = useCallback(
    (x: number) => {
      clearSettleTimer();
      draggingRef.current = false;
      momentumRef.current = false;
      emitIndex(indexFromOffset(x));
    },
    [clearSettleTimer, emitIndex, indexFromOffset]
  );

  useEffect(() => () => clearSettleTimer(), [clearSettleTimer]);

  const majorLabel = formatMajorLabel ?? ((v: number) => String(Math.round(v * 10) / 10 === v ? Math.round(v) : v));

  return (
    <View
      style={[styles.shell, style]}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - shellWidth) > 0.5) setShellWidth(w);
      }}
    >
      <View style={[styles.indicator, { backgroundColor: indicatorColor }]} pointerEvents="none" />
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={TICK_WIDTH}
        decelerationRate="fast"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onScrollBeginDrag={() => {
          clearSettleTimer();
          momentumRef.current = false;
          draggingRef.current = true;
        }}
        onScrollEndDrag={() => {
          // A flick hands off to native momentum (onMomentumScrollBegin). If the
          // release had ~no velocity, no momentum fires, so settle after a beat.
          clearSettleTimer();
          settleTimerRef.current = setTimeout(() => {
            if (!momentumRef.current) settle(lastOffsetRef.current);
          }, 100);
        }}
        onMomentumScrollBegin={() => {
          clearSettleTimer();
          momentumRef.current = true;
        }}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
        contentContainerStyle={{ paddingHorizontal: sidePad }}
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
        <View style={{ width: contentWidth, height: RULER_HEIGHT, flexDirection: 'row' }}>
          {steps.map((v, i) => {
            const isMajor = i % majorEvery === 0;
            return (
              <View key={`${v}-${i}`} style={[styles.tickCol, { width: TICK_WIDTH }]}>
                <View
                  style={[
                    styles.tick,
                    {
                      height: isMajor ? 28 : 14,
                      backgroundColor: tickColor,
                    },
                  ]}
                />
                {isMajor ? (
                  <Text style={[styles.majorLabel, { color: labelColor }]} numberOfLines={1}>
                    {majorLabel(v)}
                  </Text>
                ) : (
                  <View style={styles.majorLabelSpacer} />
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: '100%',
    height: RULER_HEIGHT + 24,
    position: 'relative',
    justifyContent: 'flex-start',
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: '50%',
    marginLeft: -1.5,
    width: 3,
    height: 36,
    borderRadius: 2,
    zIndex: 2,
  },
  tickCol: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tick: {
    width: 2,
    borderRadius: 1,
    marginTop: 4,
  },
  majorLabel: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '500',
    width: TICK_WIDTH * 4,
    textAlign: 'center',
  },
  majorLabelSpacer: {
    height: 19,
  },
});
