import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import TimeWheelPicker from '../ui/TimeWheelPicker';
import WhatsNewSheet from './WhatsNewSheet';
import { NotificationService, type NotificationPreferences } from '../../services/notificationService';
import { DailyLogService } from '../../services/dailyLogService';
import { computeActualTdee, type ActualTdeeResult } from '../../lib/actualTdee';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import { toLocalCalendarDate, subtractCalendarDays } from '../../utils/calendarDate';
import logger from '../../utils/logger';
import type { User } from '../../types';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

interface Props {
  visible: boolean;
  user: User;
  onClose: () => void;
}

/** "HH:MM[:SS]" (24h) → "5:00 PM". */
function label12(t: string): string {
  const [h, m] = (t ?? '').split(':').map(Number);
  if (!Number.isFinite(h)) return t;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(Number.isFinite(m) ? m : 0).padStart(2, '0')} ${period}`;
}
const toHHMMSS = (hhmm: string) => (hhmm.split(':').length === 2 ? `${hhmm}:00` : hhmm);
const toHHMM = (t: string) => t.split(':').slice(0, 2).join(':');

export default function NotificationsScreen({ visible, user, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [permission, setPermission] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [tdee, setTdee] = useState<ActualTdeeResult | null>(null);
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  /** Time editor: kind 'meal' with index (-1 = add), or 'chai'. */
  const [editor, setEditor] = useState<{ kind: 'meal'; index: number; value: string } | { kind: 'chai'; value: string } | null>(null);

  const load = useCallback(async () => {
    if (!user.id) return;
    try {
      const [p, perm] = await Promise.all([
        NotificationService.getPreferences(user.id),
        NotificationService.getPermissionStatus(),
      ]);
      setPrefs(p);
      setPermission(perm);
    } catch (e) {
      logger.error('NotificationsScreen load prefs:', e);
    }
    // Actual TDEE from the last ~120 days of logs + weigh-ins.
    try {
      const end = toLocalCalendarDate();
      const start = subtractCalendarDays(end, 120);
      const [logs, weighIns] = await Promise.all([
        DailyLogService.getDailyLogsInRange(start, end),
        DailyLogService.getWeightHistory(),
      ]);
      setTdee(computeActualTdee({ logs, weighIns, estimatedTdee: user.tdee || 0 }));
    } catch (e) {
      logger.error('NotificationsScreen actual TDEE:', e);
      setTdee(null);
    }
  }, [user.id, user.tdee]);

  useEffect(() => { if (visible) void load(); }, [visible, load]);

  const patch = useCallback(async (change: Partial<NotificationPreferences>) => {
    if (!user.id || !prefs) return;
    const next = { ...prefs, ...change };
    setPrefs(next); // optimistic
    try {
      await NotificationService.updatePreferences(user.id, change);
    } catch (e) {
      logger.error('NotificationsScreen update prefs:', e);
    }
  }, [user.id, prefs]);

  const ensurePermission = useCallback(async () => {
    if (permission === 'granted') return true;
    const ok = await NotificationService.requestPermissions();
    setPermission(ok ? 'granted' : 'denied');
    return ok;
  }, [permission]);

  const toggle = async (key: keyof NotificationPreferences, on: boolean) => {
    void hapticSelection();
    if (on) { const ok = await ensurePermission(); if (!ok) return; }
    void patch({ [key]: on } as Partial<NotificationPreferences>);
  };

  const mealTimes = useMemo(() => [...(prefs?.meal_reminder_times ?? [])].filter(Boolean).sort(), [prefs?.meal_reminder_times]);

  const saveMealTime = (index: number, hhmm: string) => {
    const v = toHHMMSS(hhmm);
    const current = [...mealTimes];
    if (index >= 0) current[index] = v; else current.push(v);
    const next = Array.from(new Set(current)).sort();
    setEditor(null);
    void hapticSelection();
    void patch({ meal_reminder_times: next });
  };
  const removeMealTime = (index: number) => {
    const next = mealTimes.filter((_, i) => i !== index);
    setEditor(null);
    void hapticSelection();
    void patch({ meal_reminder_times: next });
  };

  const Toggle = ({ on, onPress }: { on: boolean; onPress: () => void }) => (
    <TouchableOpacity onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: on }} style={[s.track, { backgroundColor: on ? paper.accent : paper.macroTrack, alignItems: on ? 'flex-end' : 'flex-start' }]}>
      <View style={s.knob} />
    </TouchableOpacity>
  );

  const ToggleCard = ({ icon, tint, iconColor, title, caption, on, onToggle }: { icon: string; tint: string; iconColor: string; title: string; caption: string; on: boolean; onToggle: () => void }) => (
    <View style={s.card}>
      <View style={[s.iconWrap, { backgroundColor: tint }]}><Icon name={icon as 'restaurant-outline'} size={18} color={iconColor} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.cardTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>{title}</Text>
        <Text style={[s.cardCaption, { fontFamily: ff(paperFont.body) }]}>{caption}</Text>
      </View>
      <Toggle on={on} onPress={onToggle} />
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[s.screen, { paddingTop: insets.top + 4 }]}>
        <View style={s.header}>
          <TouchableOpacity onPress={onClose} style={s.back} accessibilityLabel="Back"><Icon name="chevron-back" size={16} color={paper.text3} /></TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Notifications</Text>
            <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>Choose what we ping you about</Text>
          </View>
        </View>

        <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 + insets.bottom }} showsVerticalScrollIndicator={false}>
          {permission === 'denied' ? (
            <TouchableOpacity style={s.permBanner} activeOpacity={0.85} onPress={() => NotificationService.openNotificationSettings()}>
              <Icon name="notifications-off-outline" size={18} color={paper.workout} />
              <Text style={[s.permText, { fontFamily: ff(paperFont.body) }]}>Notifications are off in system settings. Tap to enable.</Text>
            </TouchableOpacity>
          ) : null}

          {/* Actual TDEE */}
          <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>YOUR REAL TDEE</Text>
          <View style={s.tdeeCard}>
            {tdee && tdee.confident ? (
              <>
                <Text style={[s.tdeeBig, { fontFamily: ff(paperFont.serifBold) }]}>{tdee.actualTdee.toLocaleString()} <Text style={[s.tdeeUnit, { fontFamily: ff(paperFont.body) }]}>kcal / day</Text></Text>
                <Text style={[s.tdeeLine, { fontFamily: ff(paperFont.body) }]}>
                  Measured from {tdee.loggedDays} logged days over {tdee.spanDays} days — you {tdee.direction === 'stable' ? 'held steady' : tdee.direction === 'losing' ? `lost ${Math.abs(tdee.weightChangeKg)} kg` : `gained ${Math.abs(tdee.weightChangeKg)} kg`} eating ~{tdee.avgIntake.toLocaleString()} kcal.
                </Text>
                <View style={s.tdeeCompare}>
                  <Text style={[s.tdeeCompareText, { fontFamily: ff(paperFont.body) }]}>Onboarding estimate was {tdee.estimatedTdee.toLocaleString()}</Text>
                  <View style={[s.deltaPill, { backgroundColor: (tdee.deltaKcal >= 0 ? paper.weight : paper.workout) + '1E' }]}>
                    <Text style={[s.deltaText, { fontFamily: ff(paperFont.bodyBold), color: tdee.deltaKcal >= 0 ? paper.weight : paper.workout }]}>{tdee.deltaKcal >= 0 ? '+' : '−'}{Math.abs(tdee.deltaKcal)} kcal</Text>
                  </View>
                </View>
              </>
            ) : (
              <>
                <Text style={[s.tdeeBig, { fontFamily: ff(paperFont.serifBold) }]}>{(user.tdee || 0).toLocaleString()} <Text style={[s.tdeeUnit, { fontFamily: ff(paperFont.body) }]}>kcal / day</Text></Text>
                <Text style={[s.tdeeLine, { fontFamily: ff(paperFont.body) }]}>This is still an estimate. We continuously watch your food logs and weight against your goal — once there’s enough data we’ll back-calculate your real maintenance calories and keep them updated.</Text>
              </>
            )}
          </View>
          <ToggleCard icon="analytics-outline" tint={paper.weightTint} iconColor={paper.weight} title="Monitor my TDEE" caption="Keep watching my logs and weight vs my goal, and alert me when my real TDEE differs from the one that’s set" on={prefs?.tdee_calibration ?? true} onToggle={() => toggle('tdee_calibration', !(prefs?.tdee_calibration ?? true))} />

          {/* What's new */}
          <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold), marginTop: 26 }]}>UPDATES</Text>
          <TouchableOpacity style={s.card} activeOpacity={0.85} onPress={() => { void hapticSelection(); setShowWhatsNew(true); }}>
            <View style={[s.iconWrap, { backgroundColor: paper.accent + '18' }]}><Icon name="sparkles-outline" size={18} color={paper.accent} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[s.cardTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>What’s new</Text>
              <Text style={[s.cardCaption, { fontFamily: ff(paperFont.body) }]}>See the latest changes and features</Text>
            </View>
            <Icon name="chevron-forward" size={16} color={paper.muted3} />
          </TouchableOpacity>

          {/* Reminders */}
          <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold), marginTop: 26 }]}>REMINDERS</Text>
          <ToggleCard icon="restaurant-outline" tint={paper.protein + '1E'} iconColor={paper.protein} title="Meal reminders" caption="Prompts at the times you set below" on={prefs?.meal_reminders ?? false} onToggle={() => toggle('meal_reminders', !(prefs?.meal_reminders ?? false))} />
          <ToggleCard icon="bar-chart-outline" tint={paper.workoutTint} iconColor={paper.workout} title="Weekly overview" caption="Your weight change, days logged and days on track" on={prefs?.weekly_progress_summary ?? true} onToggle={() => toggle('weekly_progress_summary', !(prefs?.weekly_progress_summary ?? true))} />
          <ToggleCard icon="cafe-outline" tint={paper.carbs + '1E'} iconColor={paper.carbs} title="Chai time" caption={`A daily reminder at ${label12(prefs?.chai_time ?? '17:00:00')}`} on={prefs?.chai_time_reminder ?? false} onToggle={() => toggle('chai_time_reminder', !(prefs?.chai_time_reminder ?? false))} />

          {prefs?.chai_time_reminder ? (
            <TouchableOpacity style={s.timeRow} activeOpacity={0.7} onPress={() => { void hapticSelection(); setEditor({ kind: 'chai', value: toHHMM(prefs.chai_time) }); }}>
              <Icon name="time-outline" size={17} color={paper.carbs} />
              <Text style={[s.timeText, { fontFamily: ff(paperFont.bodySemibold) }]}>Chai at {label12(prefs.chai_time)}</Text>
              <Icon name="chevron-forward" size={16} color={paper.muted3} />
            </TouchableOpacity>
          ) : null}

          {/* Meal reminder times */}
          {prefs?.meal_reminders ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold), marginTop: 26 }]}>MEAL TIMES</Text>
              {mealTimes.length === 0 ? (
                <Text style={[s.empty, { fontFamily: ff(paperFont.body) }]}>No times yet — add one below.</Text>
              ) : mealTimes.map((t, i) => (
                <TouchableOpacity key={t} style={s.timeRow} activeOpacity={0.7} onPress={() => { void hapticSelection(); setEditor({ kind: 'meal', index: i, value: toHHMM(t) }); }}>
                  <Icon name="time-outline" size={17} color={paper.protein} />
                  <Text style={[s.timeText, { fontFamily: ff(paperFont.bodySemibold) }]}>{label12(t)}</Text>
                  <Icon name="chevron-forward" size={16} color={paper.muted3} />
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={s.addBtn} activeOpacity={0.85} onPress={() => { void hapticSelection(); setEditor({ kind: 'meal', index: -1, value: '12:00' }); }}>
                <Icon name="add" size={18} color={paper.accent} />
                <Text style={[s.addText, { fontFamily: ff(paperFont.bodySemibold) }]}>Add time</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </SmoothScrollView>

        {/* Time editor */}
        <Modal visible={editor != null} transparent animationType="fade" onRequestClose={() => setEditor(null)}>
          <Pressable style={s.sheetBackdrop} onPress={() => setEditor(null)}>
            <Pressable style={[s.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
              <Text style={[s.sheetTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>
                {editor?.kind === 'chai' ? 'Chai time' : editor && editor.index >= 0 ? 'Edit time' : 'Add time'}
              </Text>
              {editor ? (
                <TimeWheelPicker value={editor.value} onChange={(v) => setEditor((e) => (e ? { ...e, value: v } : e))} accentColor={paper.accent} fadeEdgeColor={paper.pageBg} />
              ) : null}
              <View style={s.sheetActions}>
                {editor?.kind === 'meal' && editor.index >= 0 ? (
                  <TouchableOpacity style={s.sheetDelete} activeOpacity={0.8} onPress={() => removeMealTime(editor.index)}><Text style={[s.sheetDeleteText, { fontFamily: ff(paperFont.bodySemibold) }]}>Remove</Text></TouchableOpacity>
                ) : (
                  <TouchableOpacity style={s.sheetCancel} activeOpacity={0.8} onPress={() => setEditor(null)}><Text style={[s.sheetCancelText, { fontFamily: ff(paperFont.bodySemibold) }]}>Cancel</Text></TouchableOpacity>
                )}
                <TouchableOpacity style={s.sheetSave} activeOpacity={0.9} onPress={() => {
                  if (!editor) return;
                  void hapticMedium();
                  if (editor.kind === 'chai') { void patch({ chai_time: toHHMMSS(editor.value) }); setEditor(null); }
                  else saveMealTime(editor.index, editor.value);
                }}>
                  <Text style={[s.sheetSaveText, { fontFamily: ff(paperFont.bodySemibold) }]}>Save</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        <WhatsNewSheet visible={showWhatsNew} onClose={() => setShowWhatsNew(false)} />
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.pageBg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 16 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, letterSpacing: -0.3, color: paper.text },
  sub: { fontSize: 13, color: paper.muted, marginTop: 2 },

  permBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: paper.workoutTint, borderRadius: 14, padding: 13, marginBottom: 18 },
  permText: { flex: 1, fontSize: 12.5, color: paper.text2, lineHeight: 17 },

  groupLabel: { fontSize: 11, letterSpacing: 1.1, color: paper.muted2, marginBottom: 10, marginLeft: 2 },

  tdeeCard: { backgroundColor: paper.heroCard, borderRadius: 20, padding: 18, marginBottom: 10 },
  tdeeBig: { fontSize: 34, color: paper.text, lineHeight: 38 },
  tdeeUnit: { fontSize: 14, color: paper.muted },
  tdeeLine: { fontSize: 13, color: paper.text2, marginTop: 8, lineHeight: 19 },
  tdeeCompare: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 10 },
  tdeeCompareText: { fontSize: 12.5, color: paper.muted, flex: 1 },
  deltaPill: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  deltaText: { fontSize: 12.5 },

  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 16, padding: 13, marginBottom: 8 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 14.5, color: paper.text2 },
  cardCaption: { fontSize: 12, color: paper.muted, marginTop: 2, lineHeight: 16 },

  track: { width: 46, height: 26, borderRadius: 13, justifyContent: 'center', paddingHorizontal: 2 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },

  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 8 },
  timeText: { flex: 1, fontSize: 15, color: paper.text2 },
  empty: { fontSize: 13, color: paper.muted, paddingVertical: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: paper.accent, backgroundColor: paper.accent + '10', marginTop: 2 },
  addText: { fontSize: 14, color: paper.accent },

  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: paper.pageBg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 18, paddingHorizontal: 20 },
  sheetTitle: { fontSize: 16, color: paper.text, textAlign: 'center', marginBottom: 12 },
  sheetActions: { flexDirection: 'row', gap: 12, marginTop: 18 },
  sheetSave: { flex: 1, height: 50, borderRadius: 25, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  sheetSaveText: { fontSize: 16, color: '#fff' },
  sheetCancel: { flex: 1, height: 50, borderRadius: 25, backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, alignItems: 'center', justifyContent: 'center' },
  sheetCancelText: { fontSize: 16, color: paper.text2 },
  sheetDelete: { flex: 1, height: 50, borderRadius: 25, backgroundColor: paper.destructive + '18', alignItems: 'center', justifyContent: 'center' },
  sheetDeleteText: { fontSize: 16, color: paper.destructive },
});
