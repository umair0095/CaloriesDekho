import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { finalizeHealthUser } from '../../lib/healthProfileRecalc';
import { toastSuccess } from '../../lib/toast';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import logger from '../../utils/logger';
import type { User } from '../../types';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

const KCAL_PER_KG = 7700;
const LB_PER_KG = 2.20462;
const WARN = '#C46A45';
const GOAL_STEP = 0.5; // kg

interface Props {
  visible: boolean;
  user: User;
  onClose: () => void;
  onUserUpdate: (user: User) => Promise<void> | void;
}

export default function WeeklyProgressScreen({ visible, user, onClose, onUserUpdate }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const imperial = user.preferences?.unitSystem === 'imperial';
  const unit = imperial ? 'lb' : 'kg';
  const toDisp = (kg: number) => (imperial ? kg * LB_PER_KG : kg);
  const fmtW = (kg: number, dp = 1) => `${toDisp(kg).toFixed(dp)} ${unit}`;

  const current = user.weight > 0 ? user.weight : 0;
  const maintenance = user.tdee > 0 ? Math.round(user.tdee) : user.dailyCalories || 2500;

  // Seed from the user's saved plan.
  const [calories, setCalories] = useState(user.dailyCalories || Math.round(maintenance * 0.85));
  const [goalW, setGoalW] = useState(user.targetWeight ?? (current > 0 ? current : 70));
  const [saving, setSaving] = useState(false);

  const stepGoal = (dir: 1 | -1) => {
    void hapticSelection();
    setGoalW((g) => Math.max(30, Math.min(250, Math.round((g + dir * GOAL_STEP) * 2) / 2)));
  };

  // ── Live projection math ──
  const calMax = Math.max(2600, maintenance + 200);
  const deficit = maintenance - calories;           // +ve = losing
  const weeklyDeficit = deficit * 7;
  const rateKg = weeklyDeficit / KCAL_PER_KG;        // kg/week
  const toLoseKg = Math.max(0, current - goalW);
  const losing = rateKg > 0.001 && toLoseKg > 0;
  const weeks = losing ? toLoseKg / rateKg : Infinity;
  const days = losing ? Math.round(weeks * 7) : null;

  const rateDisp = toDisp(Math.abs(rateKg));
  let paceLabel = 'Maintaining', kicker = '#B7AE9E';
  if (rateKg > 0.001 && toLoseKg > 0) {
    if (rateKg >= 0.9) { paceLabel = 'Aggressive pace'; kicker = '#D9A15C'; }
    else if (rateKg >= 0.35) { paceLabel = 'Steady pace'; kicker = '#8FC79C'; }
    else { paceLabel = 'Gentle pace'; kicker = '#8FBFD1'; }
  } else if (deficit < 0) { paceLabel = 'Calorie surplus'; kicker = '#D98A63'; }

  const weeklyLossDisplay = losing ? `−${rateDisp.toFixed(2)}` : '0.00';
  const addDays = (n: number) => {
    const d = new Date(); d.setDate(d.getDate() + n);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  const timeToGoal = losing ? (weeks >= 1 ? `${Math.ceil(weeks)} wk` : `${days} days`) : '—';
  const heroSentence = losing
    ? `At ${calories.toLocaleString()} kcal a day you're running a ${deficit.toLocaleString()} kcal deficit — reaching ${fmtW(goalW)} around ${addDays(days!)}.`
    : deficit < 0
      ? `You're eating ${Math.abs(deficit).toLocaleString()} kcal over maintenance — lower your target below ${maintenance.toLocaleString()} to start losing.`
      : `You're eating right at maintenance. Drop below ${maintenance.toLocaleString()} kcal to start losing weight.`;

  // Chart points
  const chart = useMemo(() => {
    const span = (current - goalW) || 1;
    const N = losing ? Math.min(16, Math.max(1, Math.ceil(weeks))) : 6;
    const pts: string[] = [];
    for (let i = 0; i <= N; i++) {
      const w = losing ? Math.max(goalW, current - rateKg * i) : current;
      const x = 12 + (i / N) * 276;
      const y = 14 + ((current - w) / span) * 96;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return { points: pts.join(' '), endX: 288, endY: losing ? 110 : 14 };
  }, [current, goalW, losing, weeks, rateKg]);

  const deficitLabel = deficit === 0 ? 'At maintenance' : `${deficit > 0 ? '−' : '+'}${Math.abs(deficit).toLocaleString()} kcal`;
  const deficitDetail = losing ? `${weeklyDeficit.toLocaleString()} kcal / week` : 'no deficit';

  const dirty =
    calories !== (user.dailyCalories || 0) ||
    goalW !== (user.targetWeight ?? (current > 0 ? current : 70));

  const apply = async () => {
    if (!dirty || saving) return;
    void hapticMedium();
    setSaving(true);
    try {
      const updated = finalizeHealthUser({
        ...user,
        dailyCalories: Math.round(calories),
        targetWeight: Math.round(goalW * 2) / 2,
      });
      await onUserUpdate(updated);
      toastSuccess('Plan updated');
      onClose();
    } catch (e) {
      logger.error('WeeklyProgress apply:', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[s.screen, { paddingTop: insets.top + 4 }]}>
        <View style={s.header}>
          <TouchableOpacity onPress={onClose} style={s.back} accessibilityLabel="Back">
            <Icon name="chevron-back" size={16} color={paper.text3} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Weekly progress</Text>
            <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>Set your plan · see where it lands you</Text>
          </View>
        </View>

        <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          {/* Projection hero */}
          <View style={s.hero}>
            <Text style={[s.kicker, { fontFamily: ff(paperFont.bodySemibold), color: kicker }]}>{paceLabel.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
              <Text style={[s.heroBig, { fontFamily: ff(paperFont.serifBold) }]}>{weeklyLossDisplay}</Text>
              <Text style={[s.heroUnit, { fontFamily: ff(paperFont.body) }]}>{unit} / week</Text>
            </View>
            <Text style={[s.heroSentence, { fontFamily: ff(paperFont.body) }]}>{heroSentence}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              {/* Editable goal weight */}
              <View style={s.heroTile}>
                <Text style={[s.heroTileLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>GOAL WEIGHT</Text>
                <View style={s.goalRow}>
                  <TouchableOpacity onPress={() => stepGoal(-1)} style={s.goalBtn} accessibilityLabel="Lower goal weight">
                    <Icon name="remove" size={15} color="#EDE7DB" />
                  </TouchableOpacity>
                  <Text style={[s.heroTileValue, { fontFamily: ff(paperFont.serifBold), flex: 1, textAlign: 'center' }]}>{fmtW(goalW)}</Text>
                  <TouchableOpacity onPress={() => stepGoal(1)} style={s.goalBtn} accessibilityLabel="Raise goal weight">
                    <Icon name="add" size={15} color="#EDE7DB" />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={s.heroTile}>
                <Text style={[s.heroTileLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>TIME TO GOAL</Text>
                <Text style={[s.heroTileValue, { fontFamily: ff(paperFont.serifBold), marginTop: 8 }]}>{timeToGoal}</Text>
              </View>
            </View>
          </View>

          {/* Projection chart */}
          <View style={s.chartCard}>
            <View style={s.chartHead}>
              <Text style={[s.overline, { fontFamily: ff(paperFont.bodySemibold) }]}>PROJECTED WEIGHT</Text>
              <Text style={[s.chartRange, { fontFamily: ff(paperFont.body) }]}>{fmtW(current)} → {fmtW(goalW)}</Text>
            </View>
            <Svg viewBox="0 0 300 124" width="100%" height={124} preserveAspectRatio="none">
              <Line x1={12} y1={110} x2={288} y2={110} stroke={paper.accent + '8C'} strokeWidth={1.4} strokeDasharray="3 4" />
              <Polyline points={chart.points} fill="none" stroke={paper.accent} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
              <Circle cx={12} cy={14} r={3.6} fill={paper.accent} />
              <Circle cx={chart.endX} cy={chart.endY} r={8} fill={paper.accent} opacity={0.16} />
              <Circle cx={chart.endX} cy={chart.endY} r={4.5} fill={paper.accent} />
            </Svg>
            <View style={s.chartFoot}>
              <Text style={[s.chartFootText, { fontFamily: ff(paperFont.body) }]}>Now · {fmtW(current)}</Text>
              <Text style={[s.chartFootText, { fontFamily: ff(paperFont.bodySemibold), color: paper.accent }]}>Goal · {fmtW(goalW)}</Text>
            </View>
          </View>

          {/* Daily calories */}
          <View style={s.card}>
            <View style={s.cardHead}>
              <View>
                <Text style={[s.overline, { fontFamily: ff(paperFont.bodySemibold) }]}>DAILY CALORIES</Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 3 }}>
                  <Text style={[s.calBig, { fontFamily: ff(paperFont.serifBold) }]}>{calories.toLocaleString()}</Text>
                  <Text style={[s.calUnit, { fontFamily: ff(paperFont.body) }]}>kcal</Text>
                </View>
              </View>
              <View style={[s.chip, deficit >= 0 ? { backgroundColor: paper.accent + '1F' } : { backgroundColor: WARN + '1F' }]}>
                <Text style={[s.chipText, { fontFamily: ff(paperFont.bodyBold), color: deficit >= 0 ? paper.accent : WARN }]}>{deficitLabel}</Text>
              </View>
            </View>
            <Slider
              style={{ width: '100%', height: 34 }}
              minimumValue={1200}
              maximumValue={calMax}
              step={10}
              value={calories}
              onValueChange={(v) => setCalories(Math.round(v))}
              minimumTrackTintColor={paper.accent}
              maximumTrackTintColor={paper.macroTrack}
              thumbTintColor="#FFFFFF"
            />
            <View style={s.sliderFoot}>
              <Text style={[s.footText, { fontFamily: ff(paperFont.body) }]}>Maintenance {maintenance.toLocaleString()}</Text>
              <Text style={[s.footText, { fontFamily: ff(paperFont.body) }]}>{deficitDetail}</Text>
            </View>
          </View>

          {/* Summary */}
          <View style={s.summary}>
            {[
              { label: 'CURRENT', value: fmtW(current), color: paper.text },
              { label: 'TO LOSE', value: fmtW(toLoseKg), color: paper.accent },
              { label: 'GOAL', value: fmtW(goalW), color: paper.text },
            ].map((c, i) => (
              <React.Fragment key={c.label}>
                {i > 0 ? <View style={s.summaryDivider} /> : null}
                <View style={s.summaryCol}>
                  <Text style={[s.summaryLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{c.label}</Text>
                  <Text style={[s.summaryValue, { fontFamily: ff(paperFont.serifBold), color: c.color }]}>{c.value}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>
        </SmoothScrollView>

        <View style={[s.footer, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
          <TouchableOpacity
            activeOpacity={0.9}
            disabled={!dirty || saving}
            onPress={apply}
            style={[s.applyBtn, (!dirty || saving) && { opacity: 0.4 }]}
          >
            <Text style={[s.applyText, { fontFamily: ff(paperFont.bodySemibold) }]}>{saving ? 'Saving…' : dirty ? 'Apply plan' : 'No changes'}</Text>
          </TouchableOpacity>
        </View>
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

  hero: { backgroundColor: '#2B241D', borderRadius: 26, padding: 22, marginBottom: 16 },
  kicker: { fontSize: 11, letterSpacing: 1.6 },
  heroBig: { fontSize: 52, lineHeight: 50, color: '#FBFAF6' },
  heroUnit: { fontSize: 15, color: '#BBB3A4' },
  heroSentence: { fontSize: 14, lineHeight: 20, color: '#C9C1B2', marginTop: 12 },
  heroTile: { flex: 1, backgroundColor: '#FFFFFF14', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 12 },
  heroTileLabel: { fontSize: 10.5, letterSpacing: 0.8, color: '#AEA695', marginBottom: 5 },
  heroTileValue: { fontSize: 22, color: '#FBFAF6', lineHeight: 24 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  goalBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF1F', alignItems: 'center', justifyContent: 'center' },

  chartCard: { backgroundColor: paper.heroCard, borderRadius: 24, padding: 20, marginBottom: 16 },
  chartHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 },
  overline: { fontSize: 11, letterSpacing: 1.2, color: paper.muted },
  chartRange: { fontSize: 12.5, color: paper.muted },
  chartFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  chartFootText: { fontSize: 11, color: paper.muted },

  card: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 22, padding: 20, marginBottom: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 },
  calBig: { fontSize: 38, lineHeight: 40, color: paper.text },
  calUnit: { fontSize: 13, color: paper.muted },
  chip: { borderRadius: 9, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontSize: 12 },
  sliderFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  footText: { fontSize: 11.5, color: paper.muted },

  summary: { flexDirection: 'row', backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 20, paddingVertical: 18, paddingHorizontal: 16, marginBottom: 12 },
  summaryCol: { flex: 1, alignItems: 'center', gap: 4 },
  summaryDivider: { width: 1, alignSelf: 'stretch', backgroundColor: paper.border, marginVertical: 2 },
  summaryLabel: { fontSize: 10.5, letterSpacing: 0.8, color: paper.muted },
  summaryValue: { fontSize: 22 },

  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider, backgroundColor: paper.pageBg },
  applyBtn: { height: 54, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  applyText: { fontSize: 16, color: '#fff' },
});
