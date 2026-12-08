import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SmoothScrollView from './ui/SmoothScrollView';
import Icon from './Icon';
import { useTheme } from '../theme/useTheme';
import { ClearDataService, type ClearRange } from '../services/clearDataService';
import { DAILY_LOG_RETENTION_DAYS } from '../services/dailyLogRetention';
import {
  toLocalCalendarDate,
  subtractCalendarDays,
  getCalendarWeekDateRange,
  formatCalendarDateRangeLabel,
} from '../utils/calendarDate';
import { appAlert } from '../lib/appAlert';
import { hapticSelection, hapticMedium } from '../utils/haptics';

interface ClearDataModalProps {
  visible: boolean;
  userId: string;
  onClose: () => void;
  onCleared: () => void;
}

type Week = { key: string; startDate: string; endDate: string; isCurrent: boolean };

export default function ClearDataModal({ visible, userId, onClose, onCleared }: ClearDataModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [allTime, setAllTime] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);

  const weeks = useMemo<Week[]>(() => {
    const today = toLocalCalendarDate();
    const oldest = getCalendarWeekDateRange(subtractCalendarDays(today, DAILY_LOG_RETENTION_DAYS - 1)).startDate;
    const currentStart = getCalendarWeekDateRange(today).startDate;
    const out: Week[] = [];
    let cursor = oldest;
    while (cursor <= currentStart) {
      const { startDate, endDate } = getCalendarWeekDateRange(cursor);
      out.push({ key: startDate, startDate, endDate, isCurrent: startDate === currentStart });
      cursor = subtractCalendarDays(startDate, -7);
    }
    return out.reverse(); // newest first
  }, []);

  const reset = () => {
    setAllTime(false);
    setSelected(new Set());
    setConfirmText('');
    setLoading(false);
  };

  const close = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const hasSelection = allTime || selected.size > 0;
  const canClear = hasSelection && confirmText === 'CLEAR' && !loading;

  const toggleWeek = (key: string) => {
    if (allTime) return;
    void hapticSelection();
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleClear = async () => {
    if (!canClear) return;
    void hapticMedium();
    setLoading(true);
    try {
      const ranges: ClearRange[] = allTime
        ? ['all']
        : weeks
            .filter((w) => selected.has(w.key))
            .map((w) => ({ startDate: w.startDate, endDate: w.endDate }));
      await ClearDataService.clearEntries(userId, ranges);
      onCleared();
      reset();
      onClose();
      appAlert('Data cleared', 'Your selected entries have been removed. Your profile is unchanged.');
    } catch (e) {
      appAlert('Could not clear data', e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const styles = useMemo(
    () =>
      StyleSheet.create({
        backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', paddingHorizontal: 22 },
        card: {
          backgroundColor: colors.card,
          borderRadius: 24,
          overflow: 'hidden',
          maxHeight: '86%',
        },
        header: { alignItems: 'center', paddingTop: 22, paddingHorizontal: 22, gap: 8 },
        iconWrap: {
          width: 52,
          height: 52,
          borderRadius: 26,
          backgroundColor: colors.warningMuted ?? `${colors.warning}22`,
          alignItems: 'center',
          justifyContent: 'center',
        },
        title: { fontSize: 19, fontWeight: '700', color: colors.text, letterSpacing: -0.3 },
        subtitle: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 },
        scrollPad: { paddingHorizontal: 18, paddingTop: 14 },
        sectionLabel: {
          fontSize: 11,
          fontWeight: '800',
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          color: colors.textMuted,
          marginBottom: 8,
          marginTop: 6,
        },
        row: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 13,
          paddingHorizontal: 14,
          borderRadius: 14,
          borderWidth: 1.5,
          marginBottom: 8,
        },
        rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
        rowSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
        check: {
          width: 24,
          height: 24,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1.5,
        },
        confirmLabel: { fontSize: 12.5, color: colors.textSecondary, marginTop: 8, marginBottom: 8 },
        input: {
          height: 50,
          borderRadius: 14,
          borderWidth: 1.5,
          paddingHorizontal: 16,
          fontSize: 17,
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          color: colors.text,
          backgroundColor: colors.surfaceElevated,
        },
        footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 14 },
        cancelBtn: {
          flex: 1,
          height: 50,
          borderRadius: 25,
          backgroundColor: colors.surfaceElevated,
          alignItems: 'center',
          justifyContent: 'center',
        },
        cancelText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
        clearBtn: {
          flex: 1,
          height: 50,
          borderRadius: 25,
          backgroundColor: colors.error,
          alignItems: 'center',
          justifyContent: 'center',
        },
        clearText: { fontSize: 16, fontWeight: '700', color: '#fff' },
      }),
    [colors],
  );

  const Checkbox = ({ on }: { on: boolean }) => (
    <View
      style={[
        styles.check,
        { borderColor: on ? colors.error : colors.border, backgroundColor: on ? colors.error : 'transparent' },
      ]}
    >
      {on ? <Icon name="checkmark" size={15} color="#fff" /> : null}
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={close}>
          <Pressable style={styles.card} onPress={() => {}}>
            <View style={styles.header}>
              <View style={styles.iconWrap}>
                <Icon name="trash-bin-outline" size={24} color={colors.warning} />
              </View>
              <Text style={styles.title}>Clear data</Text>
              <Text style={styles.subtitle}>
                Removes your logged meals, weight, sleep, steps and workouts. Your name, profile and account stay.
              </Text>
            </View>

            <SmoothScrollView
              style={{ flexGrow: 0 }}
              contentContainerStyle={styles.scrollPad}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <TouchableOpacity
                style={[
                  styles.row,
                  { borderColor: allTime ? colors.error : colors.divider, backgroundColor: allTime ? `${colors.error}10` : colors.surfaceElevated },
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  void hapticSelection();
                  setAllTime((v) => !v);
                  setSelected(new Set());
                }}
              >
                <Icon name="time-outline" size={20} color={allTime ? colors.error : colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>All time</Text>
                  <Text style={styles.rowSub}>Every entry you’ve ever logged</Text>
                </View>
                <Checkbox on={allTime} />
              </TouchableOpacity>

              <Text style={styles.sectionLabel}>Or pick weeks</Text>
              {weeks.map((w) => {
                const on = !allTime && selected.has(w.key);
                return (
                  <TouchableOpacity
                    key={w.key}
                    style={[
                      styles.row,
                      {
                        borderColor: on ? colors.error : colors.divider,
                        backgroundColor: on ? `${colors.error}10` : colors.surfaceElevated,
                        opacity: allTime ? 0.45 : 1,
                      },
                    ]}
                    activeOpacity={0.8}
                    disabled={allTime}
                    onPress={() => toggleWeek(w.key)}
                  >
                    <Icon name="calendar-outline" size={20} color={on ? colors.error : colors.textSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowLabel}>
                        {w.isCurrent ? 'This week' : formatCalendarDateRangeLabel(w.startDate, w.endDate)}
                      </Text>
                      {w.isCurrent ? (
                        <Text style={styles.rowSub}>{formatCalendarDateRangeLabel(w.startDate, w.endDate)}</Text>
                      ) : null}
                    </View>
                    <Checkbox on={on} />
                  </TouchableOpacity>
                );
              })}

              <Text style={styles.confirmLabel}>
                Type <Text style={{ fontWeight: '800', color: colors.text }}>CLEAR</Text> to confirm
              </Text>
              <TextInput
                style={[styles.input, { borderColor: confirmText === 'CLEAR' ? colors.error : colors.border }]}
                placeholder="CLEAR"
                placeholderTextColor={colors.textMuted}
                value={confirmText}
                onChangeText={(t) => setConfirmText(t.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 5))}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!loading}
              />
            </SmoothScrollView>

            <View style={[styles.footer, { paddingBottom: 16 + (insets.bottom ? 0 : 0) }]}>
              <TouchableOpacity style={styles.cancelBtn} onPress={close} activeOpacity={0.8} disabled={loading}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.clearBtn, { opacity: canClear ? 1 : 0.5 }]}
                onPress={() => void handleClear()}
                activeOpacity={0.9}
                disabled={!canClear}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.clearText}>Clear</Text>}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
