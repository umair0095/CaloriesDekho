import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, TextInput, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { loadStreakSnapshot } from '../../services/streakService';
import { clearStreakState } from '../../services/streakStore';
import { deleteUserAccount } from '../../services/accountDeletionService';
import { LocalUserDataService } from '../../services/localUserDataService';
import { kgToLbs, cmToFeet } from '../../lib/healthCalculations';
import { hapticSelection } from '../../utils/haptics';
import { appAlert } from '../../lib/appAlert';
import logger from '../../utils/logger';
import type { User } from '../../types';
import AccountDetailScreen, { type AccountDetailKind } from '../account/AccountDetailScreens';
import PaperProfileFieldEditor, { type PaperFieldKey } from '../account/PaperProfileFieldEditor';
import EditProfileScreen from '../account/EditProfileScreen';
import StreakDetailSheet from '../streak/StreakDetailSheet';
import WeeklyProgressScreen from '../account/WeeklyProgressScreen';
import MacroTargetsEditor from '../account/MacroTargetsEditor';
import BodyFatScreen from '../account/BodyFatScreen';
import NotificationsScreen from '../account/NotificationsScreen';
import PremiumScreen from '../account/PremiumScreen';
import { paper, paperFont, paperRadius, usePaperTheme, subscribePaperTheme, PAPER_THEME_OPTIONS, PAPER_THEMES } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

interface AccountTabProps {
  user: User;
  onUserUpdate: (user: User) => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
  onOpenStreakCelebration?: () => void;
  onDataCleared?: () => void;
}

const cap = (s?: string) => (s && s.length ? s.charAt(0).toUpperCase() + s.slice(1) : '—');

export default function AccountTab({ user, onUserUpdate, onSignOut, onOpenStreakCelebration }: AccountTabProps) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();

  const imperial = user.preferences?.unitSystem === 'imperial';
  const macros = user.macros ?? { protein: user.proteinTarget, carbs: user.carbsTarget, fat: user.fatTarget };

  const [detail, setDetail] = useState<AccountDetailKind | null>(null);
  const [fieldEdit, setFieldEdit] = useState<PaperFieldKey | null>(null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const openField = (k: PaperFieldKey) => { void hapticSelection(); setFieldEdit(k); };
  const [showMacros, setShowMacros] = useState(false);
  const openMacros = () => { void hapticSelection(); setShowMacros(true); };
  const [showBodyFat, setShowBodyFat] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPremium, setShowPremium] = useState(false);
  const [streak, setStreak] = useState<{ count: number; weekLogged: number; longest: number } | null>(null);
  const [showStreakDetail, setShowStreakDetail] = useState(false);
  const [showWeeklyProgress, setShowWeeklyProgress] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadStreakSnapshot(user.id ?? null, user)
      .then((s) => { if (alive) setStreak({ count: s.currentStreak, weekLogged: s.weekLoggedDays, longest: s.longestStreak }); })
      .catch((e) => logger.error('Account streak:', e));
    return () => { alive = false; };
  }, [user]);

  // ── Formatting ──
  const weightStr = (kg?: number) => {
    if (kg == null || !(kg > 0)) return '—';
    return imperial ? `${(kgToLbs(kg)).toFixed(1)} lb` : `${kg} kg`;
  };
  const heightStr = (cm?: number) => {
    if (cm == null || !(cm > 0)) return '—';
    if (!imperial) return `${Math.round(cm)} cm`;
    const { feet, inches } = cmToFeet(cm);
    return `${feet}' ${inches}"`;
  };

  const bmi = user.height > 0 && user.weight > 0 ? user.weight / (user.height / 100) ** 2 : null;

  // Goal & plan derived
  const dailyDelta = (user.dailyCalories || 0) - (user.tdee || 0);
  // Projected weekly weight change: (daily kcal delta × 7) ÷ 7700 kcal/kg.
  // Negative delta (deficit) trends weight down; positive trends up.
  const weeklyKg = (dailyDelta * 7) / 7700;
  const weeklyDown = weeklyKg < 0;
  const daysToGoal = useMemo(() => {
    if (user.targetWeight == null || !(user.weight > 0) || dailyDelta === 0) return null;
    const kg = Math.abs(user.weight - user.targetWeight);
    if (kg < 0.1) return 0;
    return Math.round((kg * 7700) / Math.abs(dailyDelta));
  }, [user.targetWeight, user.weight, dailyDelta]);

  const stepsPerDay = user.stepsPerWeek > 0 ? Math.round(user.stepsPerWeek / 7) : null;
  const currentTheme = user.preferences?.theme ?? 'light';
  const currentThemeLabel = PAPER_THEME_OPTIONS.find((o) => o.key === currentTheme)?.label ?? 'Light';

  const setPref = async (patch: Partial<NonNullable<User['preferences']>>) => {
    void hapticSelection();
    const prefs = user.preferences ?? {
      unitSystem: 'metric' as const, mealReminders: true, waterReminder: false, weeklyGoal: 'maintain' as const,
    };
    await onUserUpdate({ ...user, preferences: { ...prefs, ...patch } });
  };

  const confirmDelete = async () => {
    if (deleteText.trim() !== 'DELETE') { appAlert('Verification failed', 'Type DELETE in capital letters to confirm.'); return; }
    setDeleting(true);
    try {
      const { error } = await deleteUserAccount();
      if (error) { appAlert('Could not delete account', error); return; }
      if (user.id) await LocalUserDataService.clearLocalStorage(user.id);
      await clearStreakState(user.id ?? null);
      await onSignOut();
      setShowDelete(false);
    } catch (e) {
      logger.error('Delete account:', e);
      appAlert('Error', e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setDeleting(false);
    }
  };

  const weekDots = streak?.weekLogged ?? 0;
  const isPremium = user.subscriptionStatus === 'premium' || user.subscriptionStatus === 'trialing';

  return (
    <View style={{ flex: 1, backgroundColor: paper.pageBg }}>
      <SmoothScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 12, paddingBottom: 110 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[st.title, { fontFamily: ff(paperFont.serif) }]}>Account</Text>

        {/* Profile card */}
        <View style={st.profileCard}>
          <View style={st.avatar}>
            <Text style={[st.avatarInitial, { fontFamily: ff(paperFont.serif) }]}>{(user.name || 'U').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[st.profileName, { fontFamily: ff(paperFont.serif) }]} numberOfLines={1}>{user.name || 'You'}</Text>
            <Text style={[st.profileEmail, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{user.email}</Text>
          </View>
          <TouchableOpacity style={st.editBtn} onPress={() => { void hapticSelection(); setShowEditProfile(true); }}>
            <Text style={[st.editBtnText, { fontFamily: ff(paperFont.bodySemibold) }]}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Premium upsell — only for non-subscribers */}
        {!isPremium ? (
          <TouchableOpacity
            style={st.premiumCard}
            activeOpacity={0.9}
            onPress={() => { void hapticSelection(); setShowPremium(true); }}
            accessibilityLabel="Upgrade to Premium"
          >
            <View style={st.premiumIcon}>
              <Icon name="star" size={20} color={paper.pageBg} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[st.premiumTitle, { fontFamily: ff(paperFont.serifBold) }]}>Go Premium</Text>
              <Text style={[st.premiumSub, { fontFamily: ff(paperFont.body) }]} numberOfLines={2}>Unlock advanced insights, unlimited history and more.</Text>
            </View>
            <View style={st.premiumCta}>
              <Text style={[st.premiumCtaText, { fontFamily: ff(paperFont.bodySemibold) }]}>Upgrade</Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Streak card */}
        <TouchableOpacity
          style={st.streakCard}
          activeOpacity={0.85}
          onPress={() => { void hapticSelection(); setShowStreakDetail(true); }}
          accessibilityLabel="View streak"
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="flame" size={26} color={paper.flame} />
            <Text style={[st.streakCount, { fontFamily: ff(paperFont.serifBold) }]}>{streak?.count ?? 0}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[st.streakTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>Day streak</Text>
            <Text style={[st.streakSub, { fontFamily: ff(paperFont.body) }]}>
              {weekDots >= 7 ? 'Logged every day this week' : `${weekDots} day${weekDots === 1 ? '' : 's'} logged this week`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {Array.from({ length: 7 }).map((_, i) => (
              <View key={i} style={[st.streakDot, { backgroundColor: i < weekDots ? paper.accent : paper.borderStrong }]} />
            ))}
          </View>
        </TouchableOpacity>

        {/* Health profile */}
        <View style={st.h2Row}>
          <Text style={[st.h2, { fontFamily: ff(paperFont.serif) }]}>Health profile</Text>
          <Text style={[st.h2Caption, { fontFamily: ff(paperFont.body) }]}>Set by you</Text>
        </View>
        <View style={st.statGrid}>
          <StatTile label="BMI" value={bmi != null ? bmi.toFixed(1) : '—'} explain="Body Mass Index — weight relative to height. A general screening number, not a diagnosis." ff={ff} />
          <StatTile label="BMR" value={user.bmr > 0 ? Math.round(user.bmr).toLocaleString() : '—'} explain="Basal Metabolic Rate — calories your body burns at rest just to function." ff={ff} />
          <StatTile label="TDEE" value={user.tdee > 0 ? Math.round(user.tdee).toLocaleString() : '—'} explain="Total Daily Energy Expenditure — BMR plus activity. Your maintenance calories." ff={ff} />
        </View>

        <GroupLabel text="BODY" ff={ff} />
        <Card>
          <Row label="Height" value={heightStr(user.height)} icon="resize-outline" onPress={() => openField('height')} ff={ff} />
          <Divider />
          <Row label="Age" value={user.age > 0 ? `${user.age} yrs` : '—'} icon="calendar-outline" onPress={() => openField('age')} ff={ff} />
          <Divider />
          <Row label="Gender" value={cap(user.sex)} icon="person-outline" onPress={() => openField('gender')} ff={ff} />
          <Divider />
          <Row label="Current weight" value={weightStr(user.weight)} icon="body-outline" onPress={() => openField('weight')} ff={ff} />
          <Divider />
          <Row label="Body fat" value={user.bodyFatPercent != null ? `${user.bodyFatPercent}%` : 'Not set'} icon="analytics-outline" onPress={() => { void hapticSelection(); setShowBodyFat(true); }} ff={ff} last />
        </Card>

        <GroupLabel text="DAILY TARGETS" ff={ff} />
        <Card>
          <Row label="Calories" value={`${(user.dailyCalories || 0).toLocaleString()} kcal`} icon="flame-outline" onPress={() => openField('calories')} ff={ff} />
          <Divider />
          <Row label="Protein" value={`${Math.round(macros.protein || 0)} g`} dot={paper.protein} onPress={openMacros} ff={ff} />
          <Divider />
          <Row label="Carbs" value={`${Math.round(macros.carbs || 0)} g`} dot={paper.carbs} onPress={openMacros} ff={ff} />
          <Divider />
          <Row label="Fat" value={`${Math.round(macros.fat || 0)} g`} dot={paper.fat} onPress={openMacros} ff={ff} last />
        </Card>

        <GroupLabel text="GOAL & PLAN" ff={ff} />
        <Card>
          <Row label="Starting weight" value={weightStr(user.startWeightKg ?? user.weight)} icon="flag-outline" onPress={() => openField('startWeight')} ff={ff} />
          <Divider />
          <Row label="Goal weight" value={weightStr(user.targetWeight)} icon="trophy-outline" onPress={() => openField('goalWeight')} ff={ff} />
          <Divider />
          <Row
            label="Weekly progress"
            icon="calendar-outline"
            onPress={() => { void hapticSelection(); setShowWeeklyProgress(true); }}
            value={Math.abs(weeklyKg) < 0.02 ? 'Maintaining' : `${Math.abs(weeklyKg).toFixed(2)} kg`}
            valueIcon={Math.abs(weeklyKg) < 0.02 ? undefined : (weeklyDown ? 'trending-down' : 'trending-up')}
            valueIconColor={weeklyDown ? paper.accent : paper.workout}
            valueColor={weeklyDown ? paper.accentText : paper.workout}
            ff={ff}
          />
          <Divider />
          <Row label="Days to goal weight" icon="hourglass-outline" value={daysToGoal != null ? `${daysToGoal} days` : '—'} ff={ff} last />
        </Card>

        <GroupLabel text="ACTIVITY TARGETS" ff={ff} />
        <Card>
          <Row label="Exercise" value={user.gymHoursPerWeek > 0 ? `${user.gymHoursPerWeek} h / week` : '—'} icon="barbell-outline" onPress={() => openField('exercise')} ff={ff} />
          <Divider />
          <Row label="Steps" value={stepsPerDay != null ? `${stepsPerDay.toLocaleString()} / day` : '—'} icon="footsteps-outline" onPress={() => openField('steps')} ff={ff} last />
        </Card>

        {/* Preferences */}
        <Text style={[st.h2, { fontFamily: ff(paperFont.serif), marginTop: 30, marginBottom: 12 }]}>Preferences</Text>
        <Card>
          <TouchableOpacity activeOpacity={0.7} onPress={() => { void hapticSelection(); setShowNotifications(true); }} style={st.row}>
            <Text style={[st.rowLabel, { fontFamily: ff(paperFont.body) }]}>Notifications</Text>
            <Icon name="chevron-forward" size={16} color={paper.chevron} />
          </TouchableOpacity>
          <Divider />
          <View style={st.row}>
            <Text style={[st.rowLabel, { fontFamily: ff(paperFont.body) }]}>Units</Text>
            <View style={st.segment}>
              {(['metric', 'imperial'] as const).map((u) => {
                const on = (user.preferences?.unitSystem ?? 'metric') === u;
                return (
                  <TouchableOpacity key={u} style={[st.segmentBtn, on && st.segmentBtnOn]} onPress={() => setPref({ unitSystem: u })}>
                    <Text style={[st.segmentText, { fontFamily: ff(paperFont.bodySemibold), color: on ? paper.text2 : paper.muted }]}>
                      {u === 'metric' ? 'Metric' : 'Imperial'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <Divider />
          <TouchableOpacity activeOpacity={0.7} onPress={() => { void hapticSelection(); setDetail('theme'); }} style={st.row}>
            <Text style={[st.rowLabel, { fontFamily: ff(paperFont.body) }]}>Theme</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {PAPER_THEME_OPTIONS.map((opt, i) => (
                  <View
                    key={opt.key}
                    style={[st.themeDot, { backgroundColor: PAPER_THEMES[opt.key].heroCard, marginLeft: i === 0 ? 0 : -5 }]}
                  />
                ))}
              </View>
              <Text style={[st.rowValue, { fontFamily: ff(paperFont.bodySemibold) }]}>{currentThemeLabel}</Text>
              <Icon name="chevron-forward" size={16} color={paper.chevron} />
            </View>
          </TouchableOpacity>
          <Divider />
          <ToggleRow
            label="Steps auto-sync"
            value={user.preferences?.autoStepSync ?? false}
            onToggle={(v) => setPref({ autoStepSync: v })}
            ff={ff}
            last
          />
        </Card>

        {/* Legal */}
        <Text style={[st.h2, { fontFamily: ff(paperFont.serif), marginTop: 30, marginBottom: 12 }]}>Legal</Text>
        <Card>
          <LegalRow label="Terms of Service" onPress={() => { void hapticSelection(); setDetail('terms'); }} ff={ff} />
          <Divider />
          <LegalRow label="Privacy Policy" onPress={() => { void hapticSelection(); setDetail('privacy'); }} ff={ff} />
          <Divider />
          <LegalRow label="Open-source licenses" onPress={() => { void hapticSelection(); setDetail('licenses'); }} ff={ff} last />
        </Card>

        {/* Actions */}
        <TouchableOpacity style={[st.signOutBtn, { marginTop: 30 }]} onPress={() => { void hapticSelection(); void onSignOut(); }}>
          <Text style={[st.signOutText, { fontFamily: ff(paperFont.bodySemibold) }]}>Sign out</Text>
        </TouchableOpacity>
        <TouchableOpacity style={st.deleteBtn} onPress={() => { void hapticSelection(); setShowDelete(true); }}>
          <Text style={[st.deleteText, { fontFamily: ff(paperFont.bodySemibold) }]}>Delete account</Text>
        </TouchableOpacity>
      </SmoothScrollView>

      {/* Streak detail */}
      <StreakDetailSheet
        visible={showStreakDetail}
        count={streak?.count ?? 0}
        best={streak?.longest ?? 0}
        weekLogged={streak?.weekLogged ?? 0}
        onClose={() => setShowStreakDetail(false)}
      />

      <WeeklyProgressScreen
        visible={showWeeklyProgress}
        user={user}
        onUserUpdate={onUserUpdate}
        onClose={() => setShowWeeklyProgress(false)}
      />

      <MacroTargetsEditor
        visible={showMacros}
        user={user}
        onSave={onUserUpdate}
        onClose={() => setShowMacros(false)}
      />

      <BodyFatScreen
        visible={showBodyFat}
        user={user}
        onSave={onUserUpdate}
        onClose={() => setShowBodyFat(false)}
      />

      <NotificationsScreen
        visible={showNotifications}
        user={user}
        onClose={() => setShowNotifications(false)}
      />

      <PremiumScreen
        visible={showPremium}
        onClose={() => setShowPremium(false)}
      />

      {/* Edit profile */}
      <EditProfileScreen
        visible={showEditProfile}
        user={user}
        onUserUpdate={onUserUpdate}
        onClose={() => setShowEditProfile(false)}
      />

      {/* Health-profile field editors (paper design) */}
      <PaperProfileFieldEditor
        field={fieldEdit}
        user={user}
        onUserUpdate={onUserUpdate}
        onClose={() => setFieldEdit(null)}
      />

      {/* Theme / Legal detail screens */}
      <AccountDetailScreen
        kind={detail}
        currentTheme={currentTheme}
        onSelectTheme={(t) => { void setPref({ theme: t }); }}
        onClose={() => setDetail(null)}
      />

      {/* Delete confirm */}
      <Modal visible={showDelete} transparent animationType="fade" onRequestClose={() => setShowDelete(false)}>
        <View style={st.modalBackdrop}>
          <View style={st.modalCard}>
            <Text style={[st.modalTitle, { fontFamily: ff(paperFont.serif) }]}>Delete account?</Text>
            <Text style={[st.modalBody, { fontFamily: ff(paperFont.body) }]}>
              This permanently removes your account and data. Type DELETE to confirm.
            </Text>
            <TextInput
              value={deleteText}
              onChangeText={setDeleteText}
              placeholder="DELETE"
              placeholderTextColor={paper.muted3}
              autoCapitalize="characters"
              style={[st.modalInput, { fontFamily: ff(paperFont.bodyMedium) }]}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity style={[st.modalBtn, { backgroundColor: paper.chipBg }]} onPress={() => { setShowDelete(false); setDeleteText(''); }}>
                <Text style={[st.modalBtnText, { fontFamily: ff(paperFont.bodySemibold), color: paper.text3 }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[st.modalBtn, { backgroundColor: paper.destructive }]} disabled={deleting} onPress={confirmDelete}>
                <Text style={[st.modalBtnText, { fontFamily: ff(paperFont.bodySemibold), color: '#fff' }]}>{deleting ? 'Deleting…' : 'Delete'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

type FF = (fam: string) => string | undefined;

function StatTile({ label, value, explain, ff }: { label: string; value: string; explain: string; ff: FF }) {
  const [flipped, setFlipped] = useState(false);
  const flip = useRef(new Animated.Value(0)).current;
  const toggle = () => {
    void hapticSelection();
    const to = flipped ? 0 : 1;
    setFlipped(!flipped);
    Animated.timing(flip, { toValue: to, duration: 600, easing: Easing.bezier(0.4, 0.1, 0.2, 1), useNativeDriver: true }).start();
  };
  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  return (
    <TouchableOpacity style={st.statTileWrap} activeOpacity={0.9} onPress={toggle} accessibilityLabel={`${label}. Tap to explain.`}>
      <Animated.View
        style={[st.statTile, st.statFace, { transform: [{ perspective: 1200 }, { rotateY: frontRotate }] }]}
        pointerEvents={flipped ? 'none' : 'auto'}
      >
        <Text style={[st.statValue, { fontFamily: ff(paperFont.serifBold) }]}>{value}</Text>
        <Text style={[st.statLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{label}</Text>
      </Animated.View>
      <Animated.View
        style={[st.statTile, st.statFace, st.statBack, { transform: [{ perspective: 1200 }, { rotateY: backRotate }] }]}
        pointerEvents={flipped ? 'auto' : 'none'}
      >
        <Text style={[st.statExplain, { fontFamily: ff(paperFont.body) }]}>{explain}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function GroupLabel({ text, ff }: { text: string; ff: FF }) {
  return <Text style={[st.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{text}</Text>;
}
function Card({ children }: { children: React.ReactNode }) {
  return <View style={st.card}>{children}</View>;
}
function Divider() {
  return <View style={st.rowDivider} />;
}
function Row({
  label, value, onPress, dot, icon, valueColor, valueIcon, valueIconColor, ff,
}: { label: string; value: string; onPress?: () => void; dot?: string; icon?: string; valueColor?: string; valueIcon?: string; valueIconColor?: string; ff: FF; last?: boolean }) {
  const inner = (
    <View style={st.row}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: dot ? 8 : 11 }}>
        {dot ? <View style={[st.rowDot, { backgroundColor: dot }]} /> : null}
        {icon && !dot ? (
          <View style={st.rowChip}>
            <Icon name={icon as 'body'} size={15} color={paper.textValue} />
          </View>
        ) : null}
        <Text style={[st.rowLabel, { fontFamily: ff(paperFont.body) }]}>{label}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {valueIcon ? <Icon name={valueIcon as 'trending-up'} size={16} color={valueIconColor ?? paper.textValue} /> : null}
        <Text style={[st.rowValue, { fontFamily: ff(paperFont.bodySemibold), color: valueColor ?? paper.textValue }]}>{value}</Text>
        {onPress ? <Icon name="chevron-forward" size={16} color={paper.chevron} /> : null}
      </View>
    </View>
  );
  return onPress ? <TouchableOpacity activeOpacity={0.7} onPress={onPress}>{inner}</TouchableOpacity> : inner;
}
function LegalRow({ label, onPress, ff }: { label: string; onPress: () => void; ff: FF; last?: boolean }) {
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={st.row}>
      <Text style={[st.rowLabel, { fontFamily: ff(paperFont.body) }]}>{label}</Text>
      <Icon name="chevron-forward" size={16} color={paper.chevron} />
    </TouchableOpacity>
  );
}
function ToggleRow({ label, value, onToggle, ff }: { label: string; value: boolean; onToggle: (v: boolean) => void; ff: FF; last?: boolean }) {
  return (
    <View style={st.row}>
      <Text style={[st.rowLabel, { fontFamily: ff(paperFont.body) }]}>{label}</Text>
      <TouchableOpacity activeOpacity={0.9} onPress={() => onToggle(!value)} style={[st.toggle, { backgroundColor: value ? paper.accent : paper.toggleOff }]}>
        <View style={[st.knob, { transform: [{ translateX: value ? 18 : 0 }] }]} />
      </TouchableOpacity>
    </View>
  );
}

const makeSt = () => StyleSheet.create({
  title: { fontSize: 34, letterSpacing: -0.3, color: paper.text, marginBottom: 20 },

  // Prominent dark profile card (fixed dark surface regardless of theme).
  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: '#2B241D', borderRadius: 24, padding: 18, marginBottom: 14,
    shadowColor: '#1B1712', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 24, elevation: 8,
  },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 26, color: '#FAF8F3' },
  profileName: { fontSize: 22, color: '#FAF8F3' },
  profileEmail: { fontSize: 13, color: '#B4ADA2', marginTop: 1 },
  editBtn: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: 11, paddingHorizontal: 14, paddingVertical: 8 },
  editBtnText: { fontSize: 13, color: '#FAF8F3' },

  premiumCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: paper.accent + '14', borderWidth: 1, borderColor: paper.accent + '40', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 16, marginBottom: 14 },
  premiumIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  premiumTitle: { fontSize: 17, color: paper.text },
  premiumSub: { fontSize: 12.5, color: paper.muted, marginTop: 2, lineHeight: 17 },
  premiumCta: { backgroundColor: paper.accent, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9 },
  premiumCtaText: { fontSize: 13, color: '#fff' },
  streakCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 16, marginBottom: 30 },
  streakCount: { fontSize: 34, color: paper.text },
  streakTitle: { fontSize: 15, color: paper.text2 },
  streakSub: { fontSize: 12.5, color: paper.muted, marginTop: 1 },
  streakDot: { width: 9, height: 9, borderRadius: 5 },

  h2Row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 },
  h2: { fontSize: 22, color: paper.text2 },
  h2Caption: { fontSize: 11, color: paper.muted3 },

  statGrid: { flexDirection: 'row', gap: 10 },
  statTileWrap: { flex: 1, minWidth: 0, height: 88 },
  statTile: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  statFace: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backfaceVisibility: 'hidden', paddingHorizontal: 8 },
  statBack: { backgroundColor: paper.heroCard },
  statExplain: { fontSize: 9.5, lineHeight: 13, color: paper.textValue, textAlign: 'center' },
  statValue: { fontSize: 28, color: paper.text },
  statLabel: { fontSize: 10.5, letterSpacing: 0.8, color: paper.muted2, marginTop: 2 },

  groupLabel: { fontSize: 11, letterSpacing: 1.1, color: paper.muted2, marginTop: 16, marginBottom: 8, marginLeft: 2 },
  card: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 15 },
  rowDivider: { height: 1, backgroundColor: paper.divider, marginLeft: 16 },
  rowLabel: { fontSize: 15, color: paper.text3 },
  rowValue: { fontSize: 15, color: paper.textValue },
  rowDot: { width: 8, height: 8, borderRadius: 4 },
  rowChip: { width: 30, height: 30, borderRadius: 9, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },

  segment: { flexDirection: 'row', backgroundColor: paper.chipBg, borderRadius: 11, padding: 3 },
  segmentBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 9 },
  segmentBtnOn: { backgroundColor: paper.surface, shadowColor: '#2E2821', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 1 },
  segmentText: { fontSize: 13 },

  toggle: { width: 46, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },

  signOutBtn: { height: 52, borderRadius: 16, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.input, alignItems: 'center', justifyContent: 'center', marginTop: 30 },
  signOutText: { fontSize: 15, color: paper.text3 },
  deleteBtn: { height: 52, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  deleteText: { fontSize: 15, color: paper.destructive },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(36,30,24,0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  modalCard: { width: '100%', backgroundColor: paper.surface, borderRadius: 22, padding: 22 },
  modalTitle: { fontSize: 24, color: paper.text, marginBottom: 8 },
  modalBody: { fontSize: 14, lineHeight: 20, color: paper.textSecondary, marginBottom: 16 },
  modalInput: { borderWidth: 1, borderColor: paper.borderStrong, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: paper.text2 },
  modalBtn: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: 15 },
  themeDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: paper.border },
});

let st = makeSt();
subscribePaperTheme(() => { st = makeSt(); });
