import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

export type RingGaugeSegment = {
  /** 0–100 fill within this segment's slot */
  percent: number;
  color: string;
};

type WhoopStyleRingGaugeProps = {
  segments: RingGaugeSegment[];
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  children?: React.ReactNode;
};

const GAP_DEG = 8;

/**
 * Three-slot circular gauge (WHOOP Overview style) with a center slot for branding/metrics.
 */
export default function WhoopStyleRingGauge({
  segments,
  size = 220,
  strokeWidth = 13,
  trackColor = '#2E3834',
  children,
}: WhoopStyleRingGaugeProps) {
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;

  const arcs = useMemo(() => {
    const count = Math.max(segments.length, 1);
    const slotSweep = (360 - GAP_DEG * count) / count;
    let startDeg = -90;

    return segments.map((seg, i) => {
      const slotLen = circumference * (slotSweep / 360);
      const filled = slotLen * (Math.min(100, Math.max(0, seg.percent)) / 100);
      const rot = startDeg;
      startDeg += slotSweep + GAP_DEG;
      return { key: i, filled, rot, color: seg.color };
    });
  }, [segments, circumference]);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
          opacity={0.55}
        />
        {arcs.map((arc) => (
          <Circle
            key={arc.key}
            cx={cx}
            cy={cy}
            r={r}
            stroke={arc.color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${arc.filled} ${circumference - arc.filled}`}
            transform={`rotate(${arc.rot} ${cx} ${cy})`}
          />
        ))}
      </Svg>
      {children ? <View style={styles.center}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
