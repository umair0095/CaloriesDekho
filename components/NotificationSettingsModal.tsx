import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SmoothScrollView from './ui/SmoothScrollView';
import Icon from './Icon';
import TimeWheelPicker from './ui/TimeWheelPicker';
import { useTheme } from '../theme/useTheme';
import { radius, spacing } from '../styles/tokens';
import { UserService } from '../services/userService';
import { NotificationService } from '../services/notificationService';
import { cancelMacroSuggestionNotifications } from '../services/macroSuggestionService';
import { hapticSelection } from '../utils/haptics';
import type { User } from '../types';

/** "HH:MM" (24h) → "12:30 PM" */
function formatTime(hhmm: string): string {
  const [h, m] = (hhmm ?? '').split(':').map(Number);
  if (!Number.isFinite(h)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(Number.isFinite(m) ? m : 0).padStart(2, '0')} ${period}`;
}

export interface NotificationSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  user: User;
  onUserUpdate: (user: User) => Promise<void> | void;
}

function mergePreferences(user: User, patch: Partial<NonNullable<User['preferences']>>): NonNullable<User['preferences']> {
  return {
    unitSystem: user.preferences?.unitSystem ?? 'metric',
    mealReminders: user.preferences?.mealReminders ?? true,
    waterReminder: user.preferences?.waterReminder ?? true,
    weeklyGoal: user.preferences?.weeklyGoal ?? 'maintain',
    ...user.preferences,
    ...patch,
  };
}

const NAV_SIDE_WIDTH = 40;
/** Shown (and persisted on first edit) when the user hasn't set custom times yet. */
const DEFAULT_MEAL_SLOTS = ['08:00', '12:00', '18:00'];

export default function NotificationSettingsModal({ visible, onClose, user, onUserUpdate }: NotificationSettingsModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  /** Time-picker sheet state: index -1 = adding a new time, else editing that row. */
  const [editor, setEditor] = useState<{ index: number; value: string } | null>(null);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          backgroundColor: colors.card,
        },
        nav: {
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 56,
          paddingHorizontal: spacing.lgh,
          paddingBottom: spacing.sm2,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.divider,
          backgroundColor: colors.card,
        },
        backBtn: {
          width: NAV_SIDE_WIDTH,
          height: NAV_SIDE_WIDTH,
          borderRadius: NAV_SIDE_WIDTH / 2,
          backgroundColor: colors.card,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: colors.divider,
        },
        navTitleCol: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: spacing.sm,
        },
        navTitle: {
          fontSize: 17,
          fontWeight: '700',
          color: colors.text,
          letterSpacing: -0.3,
          textAlign: 'center',
        },
        navSubtitle: {
          fontSize: 12,
          color: colors.textLight,
          marginTop: 2,
          lineHeight: 16,
          textAlign: 'center',
        },
        navSpacer: {
          width: NAV_SIDE_WIDTH,
          height: NAV_SIDE_WIDTH,
        },
        scrollContent: {
          paddingHorizontal: spacing.lgh,
          paddingTop: spacing.md,
        },
        sectionLabel: {
          fontSize: 11,
          fontWeight: '700',
          color: colors.textMuted,
          letterSpacing: 0.6,
          marginBottom: 10,
          marginTop: 2,
        },
        toggleCard: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: colors.surfaceElevated,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.divider,
          paddingHorizontal: 14,
          paddingVertical: 13,
          marginBottom: 8,
        },
        toggleIconWrap: {
          width: 36,
          height: 36,
          borderRadius: 10,
          alignItems: 'center',
          justifyContent: 'center',
        },
        toggleTextCol: { flex: 1, minWidth: 0 },
        toggleTitle: {
          fontSize: 14,
          fontWeight: '700',
          color: colors.text,
          letterSpacing: -0.1,
          marginBottom: 2,
        },
        toggleCaption: {
          fontSize: 12,
          color: colors.textSecondary,
          lineHeight: 17,
        },
        emptyTimes: {
          fontSize: 13,
          color: colors.textMuted,
          paddingVertical: 8,
        },
        timeRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: colors.surfaceElevated,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.divider,
          paddingHorizontal: 14,
          paddingVertical: 13,
          marginBottom: 8,
        },
        timeRowText: {
          flex: 1,
          fontSize: 15,
          fontWeight: '700',
          color: colors.text,
          letterSpacing: -0.2,
        },
        addTimeBtn: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingVertical: 12,
          borderRadius: radius.md,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.primary,
          backgroundColor: colors.primaryMuted,
          marginTop: 2,
          marginBottom: 6,
        },
        addTimeText: { fontSize: 14, fontWeight: '700', color: colors.primary },
        sheetBackdrop: {
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.35)',
          justifyContent: 'flex-end',
        },
        sheet: {
          backgroundColor: colors.card,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingTop: 18,
          paddingHorizontal: 20,
        },
        sheetTitle: {
          fontSize: 16,
          fontWeight: '700',
          color: colors.text,
          textAlign: 'center',
          marginBottom: 12,
        },
        sheetActions: {
          flexDirection: 'row',
          gap: 12,
          marginTop: 18,
        },
        sheetSave: {
          flex: 1,
          height: 50,
          borderRadius: 25,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        },
        sheetSaveText: { fontSize: 16, fontWeight: '700', color: '#fff' },
        sheetCancel: {
          flex: 1,
          height: 50,
          borderRadius: 25,
          backgroundColor: colors.surfaceElevated,
          alignItems: 'center',
          justifyContent: 'center',
        },
        sheetCancelText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
        sheetDelete: {
          flex: 1,
          height: 50,
          borderRadius: 25,
          backgroundColor: colors.errorMuted,
          alignItems: 'center',
          justifyContent: 'center',
        },
        sheetDeleteText: { fontSize: 16, fontWeight: '700', color: colors.error },
        systemRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 13,
          paddingHorizontal: 14,
          backgroundColor: colors.surfaceElevated,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.divider,
          marginTop: 6,
        },
        systemIconWrap: {
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: colors.primaryMuted,
          alignItems: 'center',
          justifyContent: 'center',
        },
        systemTextCol: { flex: 1 },
        systemTitle: { fontSize: 14, fontWeight: '700', color: colors.text, letterSpacing: -0.1 },
        systemCaption: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
      }),
    [colors]
  );

  const patchAndSync = async (patch: Partial<NonNullable<User['preferences']>>) => {
    const nextPrefs = mergePreferences(user, patch);
    const updatedUser = { ...user, preferences: nextPrefs };
    await UserService.updateUserProfile(updatedUser);
    await onUserUpdate(updatedUser);
    await NotificationService.scheduleNotifications(user.id);
  };

  const weeklyOn = user.preferences?.weeklyProgressSummary !== false;
  const mealRemindersOn = !!user.preferences?.mealReminders;
  const missedMealOn = user.preferences?.missedMealReminder !== false;
  const macroNudgesOn = user.preferences?.macroUpdateNudges !== false;

  const mealTimes = useMemo(() => {
    const slots = user.preferences?.mealReminderSlots;
    const base = slots && slots.length > 0 ? slots : DEFAULT_MEAL_SLOTS;
    return [...base].filter(Boolean).sort();
  }, [user.preferences?.mealReminderSlots]);

  const saveTime = (index: number, value: string) => {
    const current = [...mealTimes];
    if (index >= 0) current[index] = value;
    else current.push(value);
    const next = Array.from(new Set(current)).sort();
    setEditor(null);
    void hapticSelection();
    void patchAndSync({ mealReminderSlots: next, mealReminders: next.length > 0 });
  };

  const deleteTime = (index: number) => {
    const next = mealTimes.filter((_, i) => i !== index);
    setEditor(null);
    void hapticSelection();
    void patchAndSync({ mealReminderSlots: next, mealReminders: next.length > 0 });
  };

  const Toggle = ({ on, onToggle }: { on: boolean; onToggle: () => void }) => (
    <TouchableOpacity
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      style={{
        width: 46,
        height: 26,
        borderRadius: 13,
        backgroundColor: on ? colors.primary : colors.surface,
        borderWidth: 1,
        borderColor: on ? colors.primary : colors.divider,
        justifyContent: 'center',
        alignItems: on ? 'flex-end' : 'flex-start',
        paddingHorizontal: 2,
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: on ? '#FFFFFF' : colors.textMuted,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.15,
          shadowRadius: 2,
          elevation: 2,
        }}
      />
    </TouchableOpacity>
  );

  const handleClose = () => {
    void hapticSelection();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.nav}>
          <TouchableOpacity
            onPress={handleClose}
            style={styles.backBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Icon name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.navTitleCol}>
            <Text style={styles.navTitle} numberOfLines={1}>
              Alerts & reminders
            </Text>
            <Text style={styles.navSubtitle} numberOfLines={2}>
              Choose what we ping you about
            </Text>
          </View>
          <View style={styles.navSpacer} />
        </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: spacing.xxl + insets.bottom },
          ]}
        >
          <Text style={styles.sectionLabel}>What to send</Text>

          <View style={styles.toggleCard}>
            <View style={[styles.toggleIconWrap, { backgroundColor: '#FEF3C7' }]}>
              <Icon name="restaurant-outline" size={18} color="#C58A00" />
            </View>
            <View style={styles.toggleTextCol}>
              <Text style={styles.toggleTitle}>Meal reminders</Text>
              <Text style={styles.toggleCaption}>Prompts at the times you choose below</Text>
            </View>
            <Toggle
              on={mealRemindersOn}
              onToggle={() => {
                void hapticSelection();
                void patchAndSync({ mealReminders: !mealRemindersOn });
              }}
            />
          </View>

          <View style={styles.toggleCard}>
            <View style={[styles.toggleIconWrap, { backgroundColor: '#FFE4E6' }]}>
              <Icon name="notifications-outline" size={18} color="#E11D48" />
            </View>
            <View style={styles.toggleTextCol}>
              <Text style={styles.toggleTitle}>Missed-meal reminder</Text>
              <Text style={styles.toggleCaption}>If you’ve logged nothing by an hour after your 2nd meal time</Text>
            </View>
            <Toggle
              on={missedMealOn}
              onToggle={() => {
                void hapticSelection();
                void patchAndSync({ missedMealReminder: !missedMealOn });
              }}
            />
          </View>

          <View style={styles.toggleCard}>
            <View style={[styles.toggleIconWrap, { backgroundColor: '#DBEAFE' }]}>
              <Icon name="bar-chart-outline" size={18} color="#2563EB" />
            </View>
            <View style={styles.toggleTextCol}>
              <Text style={styles.toggleTitle}>Weekly summary</Text>
              <Text style={styles.toggleCaption}>Your weight change, days logged, and days on track</Text>
            </View>
            <Toggle
              on={weeklyOn}
              onToggle={() => {
                void hapticSelection();
                void patchAndSync({ weeklyProgressSummary: !weeklyOn });
              }}
            />
          </View>

          <View style={[styles.toggleCard, { marginBottom: 16 }]}>
            <View style={[styles.toggleIconWrap, { backgroundColor: '#ECFDF5' }]}>
              <Icon name="analytics-outline" size={18} color="#059669" />
            </View>
            <View style={styles.toggleTextCol}>
              <Text style={styles.toggleTitle}>Weight-change nudge</Text>
              <Text style={styles.toggleCaption}>Suggests refreshing your target when your weight shifts</Text>
            </View>
            <Toggle
              on={macroNudgesOn}
              onToggle={() => {
                void hapticSelection();
                if (macroNudgesOn) void cancelMacroSuggestionNotifications();
                void patchAndSync({ macroUpdateNudges: !macroNudgesOn });
              }}
            />
          </View>

          <Text style={styles.sectionLabel}>Meal reminder times</Text>
          {mealTimes.length === 0 ? (
            <Text style={styles.emptyTimes}>No times yet — add one below.</Text>
          ) : (
            mealTimes.map((t, index) => (
              <TouchableOpacity
                key={t}
                style={styles.timeRow}
                activeOpacity={0.7}
                onPress={() => {
                  void hapticSelection();
                  setEditor({ index, value: t });
                }}
              >
                <Icon name="time-outline" size={18} color={colors.primary} />
                <Text style={styles.timeRowText}>{formatTime(t)}</Text>
                <Icon name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))
          )}

          <TouchableOpacity
            style={styles.addTimeBtn}
            activeOpacity={0.8}
            onPress={() => {
              void hapticSelection();
              setEditor({ index: -1, value: '12:00' });
            }}
          >
            <Icon name="add" size={18} color={colors.primary} />
            <Text style={styles.addTimeText}>Add time</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.systemRow}
            onPress={() => {
              void hapticSelection();
              void NotificationService.openNotificationSettings();
            }}
            accessibilityRole="button"
            activeOpacity={0.85}
          >
            <View style={styles.systemIconWrap}>
              <Icon name="settings-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.systemTextCol}>
              <Text style={styles.systemTitle}>System settings</Text>
              <Text style={styles.systemCaption}>Open device settings for alerts</Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </SmoothScrollView>

        <Modal visible={editor != null} transparent animationType="fade" onRequestClose={() => setEditor(null)}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setEditor(null)}>
            <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
              <Text style={styles.sheetTitle}>{editor && editor.index >= 0 ? 'Edit time' : 'Add time'}</Text>
              {editor ? (
                <TimeWheelPicker
                  value={editor.value}
                  onChange={(v) => setEditor((e) => (e ? { ...e, value: v } : e))}
                  accentColor={colors.primary}
                  fadeEdgeColor={colors.card}
                />
              ) : null}
              <View style={styles.sheetActions}>
                {editor && editor.index >= 0 ? (
                  <TouchableOpacity style={styles.sheetDelete} activeOpacity={0.8} onPress={() => deleteTime(editor.index)}>
                    <Text style={styles.sheetDeleteText}>Remove</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={styles.sheetCancel} activeOpacity={0.8} onPress={() => setEditor(null)}>
                    <Text style={styles.sheetCancelText}>Cancel</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.sheetSave}
                  activeOpacity={0.9}
                  onPress={() => editor && saveTime(editor.index, editor.value)}
                >
                  <Text style={styles.sheetSaveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    </Modal>
  );
}
