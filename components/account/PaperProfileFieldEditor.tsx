import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import Svg, { Circle } from 'react-native-svg';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import RulerPicker from '../ui/RulerPicker';
import { hapticLight, hapticSelection } from '../../utils/haptics';
import { finalizeHealthUser, recomputeBmrTdeeForUser } from '../../lib/healthProfileRecalc';
import { calculateCalorieTarget, calculatePaceFromCalories, kgToLbs, cmToFeet } from '../../lib/healthCalculations';
import { DailyLogService } from '../../services/dailyLogService';
import { toLocalCalendarDate } from '../../utils/calendarDate';
import type { User } from '../../types';
import { paper, paperFont, usePaperTheme, subscribePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

export type PaperFieldKey =
  | 'height' | 'weight' | 'startWeight' | 'goalWeight'
  | 'age' | 'calories' | 'protein' | 'carbs' | 'fat'
  | 'exercise' | 'steps' | 'gender';

type Kind = 'ruler' | 'wheel' | 'ring' | 'bar' | 'chips' | 'gender';

interface FieldMeta {
  title: string;
  kind: Kind;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  fmt?: 'height' | 'weight' | 'plain';
  color?: (u: User) => string;
  presets?: number[];
  /** Read the current metric/base value from the user. */
  get: (u: User) => number;
}

const FIELDS: Record<Exclude<PaperFieldKey, 'gender'>, FieldMeta> = {
  height: { title: 'Height', kind: 'ruler', min: 140, max: 210, step: 1, fmt: 'height', get: (u) => u.height || 170 },
  weight: { title: 'Current weight', kind: 'ruler', min: 40, max: 160, step: 0.1, fmt: 'weight', get: (u) => u.weight || 70 },
  startWeight: { title: 'Starting weight', kind: 'ruler', min: 40, max: 160, step: 0.1, fmt: 'weight', get: (u) => u.startWeightKg ?? u.weight ?? 70 },
  goalWeight: { title: 'Goal weight', kind: 'ruler', min: 40, max: 160, step: 0.1, fmt: 'weight', get: (u) => u.targetWeight ?? u.weight ?? 70 },
  age: { title: 'Age', kind: 'wheel', min: 16, max: 90, step: 1, suffix: 'yrs', fmt: 'plain', get: (u) => u.age || 29 },
  calories: { title: 'Calories target', kind: 'ring', min: 1200, max: 3600, step: 10, suffix: 'kcal', fmt: 'plain', get: (u) => u.dailyCalories || 2000 },
  protein: { title: 'Protein target', kind: 'bar', min: 40, max: 260, step: 5, suffix: 'g', fmt: 'plain', color: () => paper.protein, get: (u) => u.macros?.protein ?? u.proteinTarget ?? 150 },
  carbs: { title: 'Carbs target', kind: 'bar', min: 40, max: 400, step: 5, suffix: 'g', fmt: 'plain', color: () => paper.carbs, get: (u) => u.macros?.carbs ?? u.carbsTarget ?? 210 },
  fat: { title: 'Fat target', kind: 'bar', min: 20, max: 150, step: 5, suffix: 'g', fmt: 'plain', color: () => paper.fat, get: (u) => u.macros?.fat ?? u.fatTarget ?? 65 },
  exercise: { title: 'Exercise target', kind: 'chips', suffix: 'h / week', presets: [0, 2, 4, 6, 8, 10, 12], get: (u) => u.gymHoursPerWeek || 0 },
  steps: { title: 'Step target', kind: 'chips', suffix: 'steps / day', presets: [5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 15000], get: (u) => (u.stepsPerWeek > 0 ? Math.round(u.stepsPerWeek / 7) : 10000) },
};

interface Props {
  field: PaperFieldKey | null;
  user: User;
  onUserUpdate: (u: User) => Promise<void> | void;
  onClose: () => void;
}

export default function PaperProfileFieldEditor({ field, user, onUserUpdate, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  usePaperTheme();

  const imperial = user.preferences?.unitSystem === 'imperial';
  const [value, setValue] = useState<number>(0);
  const [gender, setGender] = useState<User['sex']>(user.sex);
  const [saving, setSaving] = useState(false);

  // Re-seed the local draft whenever a new field opens.
  useEffect(() => {
    if (!field) return;
    if (field === 'gender') { setGender(user.sex); return; }
    setValue(FIELDS[field].get(user));
  }, [field, user]);

  const fmtValue = (n: number, meta: FieldMeta): string => {
    if (meta.fmt === 'weight') return imperial ? `${kgToLbs(n).toFixed(1)} lb` : `${n.toFixed(1)} kg`;
    if (meta.fmt === 'height') {
      if (!imperial) return `${Math.round(n)} cm`;
      const { feet, inches } = cmToFeet(n);
      return `${feet}' ${inches}"`;
    }
    const disp = Number.isInteger(n) ? n.toLocaleString() : n.toFixed(1);
    return meta.suffix ? `${disp} ${meta.suffix}` : disp;
  };

  const buildNextUser = (): User => {
    if (field === 'gender') {
      return finalizeHealthUser({ ...user, sex: gender });
    }
    const v = round(value, field ? FIELDS[field].step ?? 1 : 1);
    switch (field) {
      case 'height': return finalizeHealthUser({ ...user, height: v });
      case 'weight': return finalizeHealthUser({ ...user, weight: v });
      case 'startWeight': return finalizeHealthUser({ ...user, startWeightKg: v });
      case 'age': return finalizeHealthUser({ ...user, age: v });
      case 'exercise': return finalizeHealthUser({ ...user, gymHoursPerWeek: v });
      case 'steps': return finalizeHealthUser({ ...user, stepsPerWeek: Math.round(v * 7) });
      case 'goalWeight': {
        const pace = calculatePaceFromCalories(user.tdee, user.dailyCalories, user.goal);
        const dailyCalories = calculateCalorieTarget(user.tdee, user.goal, pace);
        return finalizeHealthUser({ ...user, targetWeight: v, dailyCalories });
      }
      case 'calories':
        return recomputeBmrTdeeForUser({ ...user, dailyCalories: Math.round(v) });
      case 'protein': case 'carbs': case 'fat': {
        const macros = {
          protein: user.macros?.protein ?? user.proteinTarget ?? 0,
          carbs: user.macros?.carbs ?? user.carbsTarget ?? 0,
          fat: user.macros?.fat ?? user.fatTarget ?? 0,
          [field]: Math.round(v),
        };
        return recomputeBmrTdeeForUser({
          ...user, macros,
          proteinTarget: macros.protein, carbsTarget: macros.carbs, fatTarget: macros.fat,
        });
      }
      default: return user;
    }
  };

  const save = async () => {
    if (!field) return;
    setSaving(true);
    try {
      void hapticLight();
      // "Current weight" is the same value as today's weigh-in in the weight
      // log — record it there too so the two never diverge.
      if (field === 'weight') {
        const v = round(value, FIELDS.weight.step ?? 0.1);
        try {
          await DailyLogService.setWeight(toLocalCalendarDate(), Math.round(v * 10) / 10);
        } catch {
          // Non-fatal: fall through to the profile save below.
        }
      }
      await onUserUpdate(buildNextUser());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const meta = field && field !== 'gender' ? FIELDS[field] : null;

  return (
    <Modal visible={field != null} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: paper.pageBg, paddingTop: insets.top }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.back} accessibilityLabel="Back">
            <Icon name="chevron-back" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[styles.title, { fontFamily: ff(paperFont.serif) }]}>
            {field === 'gender' ? 'Gender' : meta?.title}
          </Text>
        </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {field === 'gender' ? (
            <GenderCards value={gender} onSelect={setGender} ff={ff} />
          ) : meta ? (
            <FieldControl meta={meta} value={value} setValue={setValue} display={fmtValue(value, meta)} fmt={fmtValue} ff={ff} />
          ) : null}

          <TouchableOpacity style={styles.saveBtn} activeOpacity={0.85} disabled={saving} onPress={save}>
            <Text style={[styles.saveText, { fontFamily: ff(paperFont.bodySemibold) }]}>{saving ? 'Saving…' : 'Save'}</Text>
          </TouchableOpacity>
        </SmoothScrollView>
      </View>
    </Modal>
  );
}

type FF = (fam: string) => string | undefined;

function round(n: number, step: number): number {
  const r = Math.round(n / step) * step;
  return Math.round(r * 100) / 100;
}

// ── Per-kind controls ──
function FieldControl({
  meta, value, setValue, display, fmt, ff,
}: { meta: FieldMeta; value: number; setValue: (n: number) => void; display: string; fmt: (n: number, m: FieldMeta) => string; ff: FF }) {
  const accent = meta.color ? meta.color({} as User) : paper.accent;

  if (meta.kind === 'ruler') {
    // Interactive scrolling ruler — matches the daily weight-log screen.
    const step = meta.step ?? 1;
    const majorEvery = step < 1 ? 10 : 10; // labels every 1.0 kg (step 0.1) or every 10 cm (step 1)
    return (
      <View>
        <View style={styles.bigWrap}>
          <Text style={[styles.bigValue, { fontFamily: ff(paperFont.serifBold), fontSize: 54 }]}>{display}</Text>
        </View>
        <RulerPicker
          value={value}
          min={meta.min!}
          max={meta.max!}
          step={step}
          majorEvery={majorEvery}
          formatMajorLabel={(v) => String(Math.round(v))}
          onChange={setValue}
          indicatorColor={accent}
          tickColor={paper.muted + '55'}
          labelColor={paper.muted3}
        />
      </View>
    );
  }

  if (meta.kind === 'bar') {
    return (
      <View>
        <View style={[styles.bigWrap, { flexDirection: 'row', alignItems: 'center', gap: 9, justifyContent: 'center' }]}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: accent }} />
          <Text style={[styles.bigValue, { fontFamily: ff(paperFont.serifBold), fontSize: 44 }]}>{display}</Text>
        </View>
        <Slider
          style={{ width: '100%', height: 40 }}
          minimumValue={meta.min}
          maximumValue={meta.max}
          step={meta.step}
          value={value}
          onValueChange={setValue}
          minimumTrackTintColor={accent}
          maximumTrackTintColor={paper.macroTrack}
          thumbTintColor={accent}
        />
        <View style={styles.minmaxRow}>
          <Text style={[styles.minmax, { fontFamily: ff(paperFont.body) }]}>{fmt(meta.min!, meta)}</Text>
          <Text style={[styles.minmax, { fontFamily: ff(paperFont.body) }]}>{fmt(meta.max!, meta)}</Text>
        </View>
      </View>
    );
  }

  if (meta.kind === 'wheel') {
    const offsets = [-2, -1, 0, 1, 2];
    return (
      <View style={styles.wheelWrap}>
        <View style={styles.wheelHighlight} />
        <View style={styles.wheelRow}>
          {offsets.map((off) => {
            const v = round(value, meta.step ?? 1) + off;
            const inRange = v >= (meta.min ?? -Infinity) && v <= (meta.max ?? Infinity);
            return (
              <TouchableOpacity key={off} disabled={!inRange} onPress={() => { void hapticSelection(); setValue(v); }} style={styles.wheelCell}>
                <Text
                  style={{
                    fontFamily: ff(paperFont.serifBold),
                    fontSize: off === 0 ? 42 : 24,
                    color: off === 0 ? accent : paper.muted4,
                  }}
                >
                  {inRange ? v : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  }

  if (meta.kind === 'ring') {
    const r = 80;
    const c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(1, (value - meta.min!) / (meta.max! - meta.min!)));
    const step = () => meta.step ?? 10;
    return (
      <View>
        <View style={styles.ringWrap}>
          <Svg width={188} height={188} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={94} cy={94} r={r} fill="none" stroke={paper.ringTrack} strokeWidth={15} />
            <Circle
              cx={94} cy={94} r={r} fill="none" stroke={accent} strokeWidth={15} strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={[styles.ringValue, { fontFamily: ff(paperFont.serifBold) }]}>{display}</Text>
          </View>
        </View>
        <View style={styles.stepRow}>
          <TouchableOpacity style={styles.stepBtn} onPress={() => { void hapticSelection(); setValue(Math.max(meta.min!, value - step())); }}>
            <Text style={[styles.stepSign, { fontFamily: ff(paperFont.body) }]}>−</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.stepBtn} onPress={() => { void hapticSelection(); setValue(Math.min(meta.max!, value + step())); }}>
            <Text style={[styles.stepSign, { fontFamily: ff(paperFont.body) }]}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // chips
  const presets = meta.presets ?? [];
  const isSteps = meta.suffix?.includes('steps');
  return (
    <View>
      <View style={styles.bigWrap}>
        <Text style={[styles.bigValue, { fontFamily: ff(paperFont.serifBold), fontSize: 44 }]}>{display}</Text>
      </View>
      <View style={styles.chipsRow}>
        {presets.map((p) => {
          const on = round(value, 1) === p;
          const label = isSteps ? `${p / 1000}k` : `${p}h`;
          return (
            <TouchableOpacity
              key={p}
              onPress={() => { void hapticSelection(); setValue(p); }}
              style={[styles.chip, { backgroundColor: on ? accent : paper.surface, borderColor: on ? accent : paper.borderStrong }]}
            >
              <Text style={{ fontFamily: ff(paperFont.bodySemibold), fontSize: 14, color: on ? '#fff' : paper.text3 }}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const GENDERS: { value: User['sex']; label: string; icon: string }[] = [
  { value: 'male', label: 'Male', icon: 'male-outline' },
  { value: 'female', label: 'Female', icon: 'female-outline' },
];

function GenderCards({ value, onSelect, ff }: { value: User['sex']; onSelect: (v: User['sex']) => void; ff: FF }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, paddingTop: 10 }}>
      {GENDERS.map((g) => {
        const on = value === g.value;
        return (
          <TouchableOpacity
            key={g.value}
            activeOpacity={0.85}
            onPress={() => { void hapticSelection(); onSelect(g.value); }}
            style={[styles.genderCard, { borderColor: on ? paper.accent : paper.border, borderWidth: on ? 1.5 : 1, backgroundColor: on ? paper.accent + '18' : paper.surface }]}
          >
            <Icon name={g.icon as 'male-outline'} size={26} color={on ? paper.accent : paper.muted} />
            <Text style={{ fontFamily: ff(paperFont.bodySemibold), fontSize: 13.5, color: on ? paper.text2 : paper.textValue }}>{g.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 8 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, color: paper.text },

  bigWrap: { alignItems: 'center', paddingVertical: 40 },
  bigValue: { color: paper.text, lineHeight: 56 },
  minmaxRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  minmax: { fontSize: 11, color: paper.muted3 },

  wheelWrap: { position: 'relative', paddingVertical: 56, justifyContent: 'center' },
  wheelHighlight: { position: 'absolute', left: 0, right: 0, top: '50%', height: 56, marginTop: -28, backgroundColor: paper.heroCard, borderRadius: 16 },
  wheelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  wheelCell: { minWidth: 48, alignItems: 'center', paddingVertical: 6 },

  ringWrap: { width: 188, height: 188, alignSelf: 'center', marginTop: 30, marginBottom: 8, alignItems: 'center', justifyContent: 'center' },
  ringCenter: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  ringValue: { fontSize: 38, color: paper.text },
  stepRow: { flexDirection: 'row', justifyContent: 'center', gap: 26, paddingVertical: 14 },
  stepBtn: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontSize: 26, color: paper.text3, lineHeight: 30 },

  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', paddingBottom: 10 },
  chip: { borderRadius: 14, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 18 },

  genderCard: { flex: 1, alignItems: 'center', gap: 10, paddingVertical: 22, borderRadius: 20 },

  saveBtn: { height: 52, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  saveText: { fontSize: 15, color: '#fff' },
});

let styles = makeStyles();
subscribePaperTheme(() => { styles = makeStyles(); });
