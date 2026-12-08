import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, Keyboard, Platform, Animated } from 'react-native';
import Slider from '@react-native-community/slider';
import { useTheme } from '../../theme/useTheme';
import type { ThemeColors } from '../../theme/themes';
import { radius } from '../../styles/tokens';
import KeyboardEnterAccessory from '../../components/KeyboardEnterAccessory';
import WheelValuePicker from '../../components/ui/WheelValuePicker';
import { hapticLight, hapticSelection } from '../../utils/haptics';
import Icon from '../../components/Icon';
import { useOnboardingFieldCentered } from '../state/OnboardingFieldLayoutContext';

interface ValueSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  description?: string;
  /** Optional icon name (Ionicons) shown next to the label */
  iconName?: string;
  /** Optional accent color — defaults to theme secondary (daily log “edit” lane). */
  accentColor?: string;
  /**
   * Interactive control style. 'wheel' (default) shows the 3-row wheel picker;
   * 'slider' shows a draggable horizontal slider with a fill + thumb.
   */
  control?: 'wheel' | 'slider';
}

export default function ValueSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  formatValue,
  description,
  iconName,
  accentColor,
  control = 'wheel',
}: ValueSliderProps) {
  const { colors } = useTheme();
  const accent = accentColor ?? colors.primary;
  const styles = useMemo(() => valueSliderStyles(colors), [colors]);
  const fieldCentered = useOnboardingFieldCentered();

  const keyboardAccessoryId = useRef(
    `vslider-${Math.random().toString(36).slice(2, 8)}`
  ).current;

  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const editTextRef = useRef(editText);
  const inputRef = useRef<TextInput>(null);
  editTextRef.current = editText;

  const displayValue = formatValue ? formatValue(value) : `${value}${unit ? ' ' + unit : ''}`;
  const roundToStep = (raw: number) => {
    const stepped = Math.round(raw / step) * step;
    return step < 1 ? Number(stepped.toFixed(2)) : stepped;
  };
  const clampValue = (raw: number) => Math.min(max, Math.max(min, roundToStep(raw)));
  const safeValue = Number.isFinite(value) ? value : min;

  // Progress 0-1 for the range track
  const progress = max > min ? (safeValue - min) / (max - min) : 0;
  const progressAnim = useRef(new Animated.Value(progress)).current;
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [progress]);

  useEffect(() => {
    if (isEditing) setEditText(String(value));
  }, [value, isEditing]);

  const handleValuePress = () => {
    void hapticSelection();
    setEditText(String(value));
    setIsEditing(true);
  };

  const handleConfirm = () => {
    Keyboard.dismiss();
    inputRef.current?.blur();
    const text = editTextRef.current;
    const parsed = parseFloat(text);
    if (!isNaN(parsed) && isFinite(parsed)) {
      onChange(clampValue(parsed));
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    void hapticSelection();
    Keyboard.dismiss();
    inputRef.current?.blur();
    setEditText(String(value));
    setIsEditing(false);
  };

  const handleTextChange = (text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
    setEditText(cleaned);
  };

  const inc = () => onChange(clampValue(safeValue + step));
  const dec = () => onChange(clampValue(safeValue - step));

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isHoldingRef = useRef(false);

  const startHold = (action: () => void) => {
    isHoldingRef.current = false;
    holdTimerRef.current = setTimeout(() => {
      isHoldingRef.current = true;
      holdIntervalRef.current = setInterval(action, 80);
    }, 350);
  };

  const stopHold = () => {
    if (holdTimerRef.current)  { clearTimeout(holdTimerRef.current);   holdTimerRef.current  = null; }
    if (holdIntervalRef.current) { clearInterval(holdIntervalRef.current); holdIntervalRef.current = null; }
  };

  useEffect(() => () => stopHold(), []);

  return (
    <View style={shell(isDragging, accent, colors)}>

      {/* ── Header: label + description ── */}
      <View style={[styles.header, fieldCentered && styles.headerCentered]}>
        <View style={[styles.labelRow, fieldCentered && styles.labelRowCentered]}>
          {iconName ? (
            <View style={[styles.labelIcon, { backgroundColor: accent + '15' }]}>
              <Icon name={iconName as any} size={14} color={accent} />
            </View>
          ) : null}
          <Text style={styles.label}>{label}</Text>
        </View>
        {description ? (
          <Text style={[styles.description, fieldCentered && styles.descriptionCentered]}>{description}</Text>
        ) : null}
      </View>

      {/* ── Value hero ── */}
      <View style={styles.valueHero}>
        {isEditing ? (
          <View style={styles.editRow}>
            <TextInput
              ref={inputRef}
              style={[styles.editInput, { borderColor: accent, color: accent }]}
              value={editText}
              onChangeText={handleTextChange}
              keyboardType="numbers-and-punctuation"
              autoFocus
              selectTextOnFocus
              onSubmitEditing={handleConfirm}
              returnKeyType="done"
              inputAccessoryViewID={Platform.OS === 'ios' ? keyboardAccessoryId : undefined}
            />
            <TouchableOpacity
              onPress={handleConfirm}
              style={[styles.editAction, { backgroundColor: accent }]}
              activeOpacity={0.85}
            >
              <Icon name="checkmark" size={16} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleCancel}
              style={styles.editCancel}
              activeOpacity={0.85}
            >
              <Icon name="close" size={15} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={handleValuePress}
            accessibilityRole="button"
            activeOpacity={0.7}
            style={styles.valuePressable}
          >
            <Text style={[styles.valueText, { color: accent }]}>{displayValue}</Text>
            <View style={[styles.editHint, { backgroundColor: accent + '12' }]}>
              <Icon name="pencil-outline" size={11} color={accent} />
            </View>
          </TouchableOpacity>
        )}
      </View>

      {/* ── Wheel + stepper buttons ── */}
      <View style={styles.pickerRow}>
        {/* Decrement */}
        <TouchableOpacity
          onPress={() => { if (!isHoldingRef.current) { void hapticLight(); dec(); } }}
          onPressIn={() => startHold(dec)}
          onPressOut={stopHold}
          accessibilityRole="button"
          style={styles.stepBtn}
          activeOpacity={0.7}
        >
          <Icon name="remove" size={18} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Middle — draggable slider or compact 3-row wheel */}
        {control === 'slider' ? (
          <Slider
            style={styles.slider}
            minimumValue={min}
            maximumValue={max}
            step={step}
            value={safeValue}
            onValueChange={(v) => onChange(clampValue(v))}
            onSlidingStart={() => setIsDragging(true)}
            onSlidingComplete={() => {
              setIsDragging(false);
              void hapticSelection();
            }}
            minimumTrackTintColor={accent}
            maximumTrackTintColor={colors.divider}
            thumbTintColor={accent}
          />
        ) : (
          <WheelValuePicker
            style={styles.wheel}
            value={safeValue}
            min={min}
            max={max}
            step={step}
            onChange={onChange}
            onDraggingChange={setIsDragging}
            accentColor={accent}
            fadeEdgeColor={colors.background}
            mutedColor={colors.textMuted}
            formatLabel={(v) => (formatValue ? formatValue(v) : `${v}${unit ? ' ' + unit : ''}`)}
            itemHeight={40}
            visibleRowCount={3}
          />
        )}

        {/* Increment */}
        <TouchableOpacity
          onPress={() => { if (!isHoldingRef.current) { void hapticLight(); inc(); } }}
          onPressIn={() => startHold(inc)}
          onPressOut={stopHold}
          accessibilityRole="button"
          style={styles.stepBtn}
          activeOpacity={0.7}
        >
          <Icon name="add" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* ── Range track ── */}
      <View style={styles.trackWrap}>
        {control !== 'slider' ? (
          <View style={styles.trackBg}>
            <Animated.View
              style={[
                styles.trackFill,
                {
                  backgroundColor: accent,
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
        ) : null}
        <View style={styles.rangeLabels}>
          <Text style={styles.rangeText}>{min}{unit ? ' ' + unit : ''}</Text>
          <Text style={styles.rangeText}>{max}{unit ? ' ' + unit : ''}</Text>
        </View>
      </View>

      <KeyboardEnterAccessory nativeID={keyboardAccessoryId} onPress={handleConfirm} />
    </View>
  );
}

// Dynamic shell style — subtle active glow
function shell(isDragging: boolean, accent: string, colors: ThemeColors) {
  return {
    width: '100%' as const,
    marginBottom: 12,
    borderRadius: radius.lgh,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: isDragging ? accent + '55' : colors.divider,
    overflow: 'hidden' as const,
    shadowColor: isDragging ? accent : colors.shadow,
    shadowOffset: { width: 0, height: isDragging ? 4 : 1 },
    shadowOpacity: isDragging ? 0.12 : 0.04,
    shadowRadius: isDragging ? 12 : 4,
    elevation: isDragging ? 4 : 1,
  };
}

function valueSliderStyles(colors: ThemeColors) {
  return {
  header: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  headerCentered: {
    alignItems: 'center' as const,
  },
  labelRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
    marginBottom: 2,
  },
  labelRowCentered: {
    justifyContent: 'center' as const,
  },
  labelIcon: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  label: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    letterSpacing: 0.1,
  },
  description: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
    marginTop: 2,
  },
  descriptionCentered: {
    textAlign: 'center' as const,
    alignSelf: 'center' as const,
  },

  // Value hero
  valueHero: {
    alignItems: 'center' as const,
    paddingVertical: 8,
  },
  valuePressable: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  valueText: {
    fontSize: 36,
    fontWeight: '800' as const,
    letterSpacing: -1,
    lineHeight: 42,
  },
  editHint: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: 4,
  },

  // Edit mode
  editRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  editInput: {
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    width: 100,
    fontSize: 28,
    fontWeight: '800' as const,
    color: colors.text,
    textAlign: 'center' as const,
  },
  editAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  editCancel: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },

  // Wheel row
  pickerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  wheel: {
    flex: 1,
  },
  slider: {
    flex: 1,
    height: 44,
  },

  // Range track
  trackWrap: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  trackBg: {
    height: 4,
    backgroundColor: colors.divider,
    borderRadius: 2,
    overflow: 'hidden' as const,
    marginBottom: 6,
  },
  trackFill: {
    height: 4,
    borderRadius: 2,
  },
  rangeLabels: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
  },
  rangeText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500' as const,
  },
  };
}
