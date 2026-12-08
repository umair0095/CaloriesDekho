import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  TextInput,
  Platform,
  StatusBar,
  useWindowDimensions,
  Modal,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import SmoothScrollView from './ui/SmoothScrollView';
import CenteredModalCard from './ui/CenteredModalCard';
import Icon from './Icon';
import MacroInputGrid, { type MacroKey } from './ui/MacroInputGrid';
import ServingSizeField, { type ServingMode } from './ui/ServingSizeField';
import { useTheme } from '../theme/useTheme';
import { DISH_MODAL_INNER_MAX_WIDTH, dishModalCardHeight } from '../styles/dishModalLayout';
import { radius, elevation } from '../styles/tokens';
import { hapticMedium, hapticSelection } from '../utils/haptics';

type MealKey = 'breakfast' | 'lunch' | 'snack' | 'dinner';
type ManualMacroValues = Record<MacroKey, number>;

export type ManualDishConfirmPayload = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meal: MealKey;
  servingSizeGrams?: number;
  servingLabel?: string;
};

interface ManualDishCardProps {
  visible: boolean;
  initial: { calories: number; protein: number; carbs: number; fat: number };
  initialMeal?: MealKey;
  initialName?: string;
  initialServingSize?: string;
  fullScreen?: boolean;
  onClose: () => void;
  onConfirm: (payload: ManualDishConfirmPayload) => void | Promise<void>;
}

const LIMITS = { calories: 2000, protein: 300, carbs: 400, fat: 200 } as const;

const MEAL_META: Record<
  MealKey,
  { label: string; icon: 'sunny-outline' | 'leaf-outline' | 'moon-outline' | 'cafe-outline'; tint: string; bg: string }
> = {
  breakfast: { label: 'Breakfast', icon: 'sunny-outline', tint: '#C58A00', bg: '#FFF3CC' },
  lunch: { label: 'Lunch', icon: 'leaf-outline', tint: '#3B82C2', bg: '#E6F3FF' },
  dinner: { label: 'Dinner', icon: 'moon-outline', tint: '#1F4DA3', bg: '#E3ECFF' },
  snack: { label: 'Snacks', icon: 'cafe-outline', tint: '#C23B3B', bg: '#FFE0E0' },
};

const MEAL_OPTIONS = Object.entries(MEAL_META) as [MealKey, (typeof MEAL_META)[MealKey]][];

function clampMacroValues(values: ManualMacroValues): ManualMacroValues {
  return {
    calories: Math.max(0, Math.min(LIMITS.calories, values.calories)),
    protein: Math.max(0, Math.min(LIMITS.protein, values.protein)),
    carbs: Math.max(0, Math.min(LIMITS.carbs, values.carbs)),
    fat: Math.max(0, Math.min(LIMITS.fat, values.fat)),
  };
}

function createStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    fullScreenRoot: {
      flex: 1,
      backgroundColor: colors.card,
      width: '100%',
    },
    cardFullScreen: {
      flex: 1,
      minHeight: 0,
    },
    card: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 24,
      overflow: 'hidden',
      minHeight: 0,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.divider,
    },
    heroOverlayBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.divider,
      alignItems: 'center',
      justifyContent: 'center',
      ...elevation.soft,
    },
    scroll: { flex: 1, minHeight: 0 },
    scrollContent: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 24,
    },
    julienneTitle: {
      fontSize: 26,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
      lineHeight: 32,
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
      marginBottom: 4,
    },
    recipeSubtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
      marginBottom: 16,
    },
    stripSection: {
      marginBottom: 16,
    },
    stripHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    stripTitle: {
      fontSize: 20,
      fontWeight: '700',
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
      color: colors.text,
    },
    stripHint: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textMuted,
    },
    stripScroll: {
      gap: 10,
      paddingRight: 4,
    },
    mealChip: {
      width: 88,
      borderRadius: 12,
      padding: 8,
      alignItems: 'center',
    },
    mealChipAvatar: {
      width: 56,
      height: 56,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    mealChipLabel: {
      fontSize: 11,
      fontWeight: '600',
      textAlign: 'center',
      lineHeight: 14,
    },
    section: {
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: '700',
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
      color: colors.text,
      marginBottom: 10,
    },
    fieldCard: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.divider,
      backgroundColor: colors.card,
      paddingHorizontal: 14,
      paddingVertical: 12,
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    fieldInput: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
      padding: 0,
      minHeight: 28,
    },
    fieldHint: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 8,
      lineHeight: 17,
    },
    optionalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10,
    },
    sectionTitleInline: {
      fontSize: 20,
      fontWeight: '700',
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
      color: colors.text,
      flex: 1,
    },
    optionalPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.divider,
    },
    optionalPillText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textMuted,
      letterSpacing: 0.3,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
      backgroundColor: colors.card,
    },
    confirmBtn: {
      borderRadius: radius.pill,
      minHeight: 56,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      backgroundColor: colors.primary,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 10,
      elevation: 5,
    },
    confirmText: {
      color: '#fff',
      fontWeight: '800',
      fontSize: 16,
    },
    loggedOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(255,255,255,0.94)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    loggedOverlayRounded: {
      borderRadius: 24,
    },
    loggedTickWrap: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.success,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.success,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 8,
    },
    loggedText: {
      marginTop: 16,
      fontSize: 18,
      fontWeight: '700',
      color: colors.success,
      letterSpacing: -0.2,
    },
  });
}

export default function ManualDishCard({
  visible,
  initial,
  initialMeal = 'breakfast',
  initialName,
  initialServingSize,
  fullScreen = false,
  onClose,
  onConfirm,
}: ManualDishCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { height: windowH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cardHeight = useMemo(
    () => dishModalCardHeight(windowH, insets.top + insets.bottom, 16),
    [windowH, insets.top, insets.bottom],
  );

  const modalCardStyle = useMemo(
    () => ({
      width: '100%' as const,
      alignSelf: 'stretch' as const,
      maxWidth: DISH_MODAL_INNER_MAX_WIDTH,
      height: cardHeight,
      maxHeight: cardHeight,
    }),
    [cardHeight],
  );

  const [meal, setMeal] = useState<MealKey>(initialMeal);
  const [name, setName] = useState(initialName ?? 'Manual Entry');
  const [servingMode, setServingMode] = useState<ServingMode>('grams');
  const [servingSize, setServingSize] = useState('');
  const [servingLabel, setServingLabel] = useState('');
  const [values, setValues] = useState(() => clampMacroValues(initial));
  const [showLoggedOverlay, setShowLoggedOverlay] = useState(false);
  const loggedTickScale = useRef(new Animated.Value(0)).current;
  const loggedFadeIn = useRef(new Animated.Value(0)).current;

  const scrollRef = useRef<React.ElementRef<typeof SmoothScrollView> | null>(null);
  const scrollViewportH = useRef(0);
  const nameWrapY = useRef(0);
  const nameWrapH = useRef(44);

  const scrollNameFieldIntoCenter = useCallback(() => {
    const delay = Platform.OS === 'ios' ? 280 : 120;
    requestAnimationFrame(() => {
      setTimeout(() => {
        const vh = scrollViewportH.current;
        if (vh <= 0) {
          scrollRef.current?.scrollTo({ y: Math.max(0, nameWrapY.current - 28), animated: true });
          return;
        }
        const targetY = Math.max(0, nameWrapY.current - vh / 2 + nameWrapH.current / 2);
        scrollRef.current?.scrollTo({ y: targetY, animated: true });
      }, delay);
    });
  }, []);

  React.useEffect(() => {
    if (!visible) return;
    setMeal(initialMeal);
    const nextValues = clampMacroValues(initial);
    setValues(nextValues);
    setName(initialName ?? 'Manual Entry');
    setServingMode('grams');
    setServingSize(initialServingSize ?? '');
    setServingLabel('');
  }, [visible, initialMeal, initial, initialName, initialServingSize]);

  const setMacro = (key: MacroKey, value: number) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const playLoggedAnimation = useCallback(async () => {
    setShowLoggedOverlay(true);
    loggedTickScale.setValue(0);
    loggedFadeIn.setValue(0);
    await new Promise<void>((resolve) => {
      Animated.parallel([
        Animated.spring(loggedTickScale, {
          toValue: 1,
          tension: 18,
          friction: 9,
          useNativeDriver: true,
        }),
        Animated.timing(loggedFadeIn, {
          toValue: 1,
          duration: 128,
          useNativeDriver: true,
        }),
      ]).start(() => resolve());
    });
    await new Promise((resolve) => setTimeout(resolve, 350));
  }, [loggedFadeIn, loggedTickScale]);

  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 0,
  );

  const footerPaddingBottom = Math.max(12, insets.bottom > 0 ? insets.bottom : 12);

  const cardInner = (
    <View style={[styles.card, fullScreen && styles.cardFullScreen]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => {
            void hapticSelection();
            onClose();
          }}
          style={styles.heroOverlayBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Close"
        >
          <Icon name={fullScreen ? 'arrow-back' : 'close'} size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      <SmoothScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        onLayout={(e) => {
          scrollViewportH.current = e.nativeEvent.layout.height;
        }}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.julienneTitle}>Manual entry</Text>

        <View
          style={styles.section}
          onLayout={(e) => {
            nameWrapY.current = e.nativeEvent.layout.y;
            nameWrapH.current = e.nativeEvent.layout.height;
          }}
        >
          <Text style={styles.sectionTitle}>Dish name</Text>
          <View style={styles.fieldCard}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Chicken rice bowl"
              placeholderTextColor={colors.textMuted}
              style={styles.fieldInput}
              autoCapitalize="words"
              selectTextOnFocus
              onFocus={scrollNameFieldIntoCenter}
            />
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.optionalRow}>
            <Text style={styles.sectionTitleInline}>Serving</Text>
            <View style={styles.optionalPill}>
              <Text style={styles.optionalPillText}>OPTIONAL</Text>
            </View>
          </View>
          <ServingSizeField
            mode={servingMode}
            onModeChange={setServingMode}
            gramsValue={servingSize}
            onGramsChange={setServingSize}
            servingValue={servingLabel}
            onServingChange={setServingLabel}
            accent={colors.primary}
          />
          <Text style={styles.fieldHint}>
            {servingMode === 'grams'
              ? 'Macros below apply to this portion. Leave blank for 100 g.'
              : `Logs as “1 ${servingLabel.trim() || 'serving'}” instead of grams.`}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>Nutrition</Text>
          <MacroInputGrid values={values} max={LIMITS} onChange={setMacro} />
        </View>

        <View style={styles.stripSection}>
          <View style={styles.stripHeader}>
            <Text style={styles.stripTitle}>Meal</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stripScroll}
            keyboardShouldPersistTaps="handled"
          >
            {MEAL_OPTIONS.map(([key, meta]) => {
              const active = meal === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[
                    styles.mealChip,
                    {
                      backgroundColor: active ? meta.bg : colors.surfaceElevated,
                      borderWidth: active ? 2 : 0,
                      borderColor: active ? meta.tint : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    void hapticSelection();
                    setMeal(key);
                  }}
                  activeOpacity={0.85}
                  accessibilityState={{ selected: active }}
                >
                  <View
                    style={[
                      styles.mealChipAvatar,
                      { backgroundColor: active ? meta.tint : `${meta.tint}22` },
                    ]}
                  >
                    <Icon name={meta.icon} size={22} color={active ? '#fff' : meta.tint} />
                  </View>
                  <Text
                    style={[styles.mealChipLabel, { color: active ? meta.tint : colors.text }]}
                    numberOfLines={2}
                  >
                    {meta.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </SmoothScrollView>

      <View style={[styles.footer, { paddingBottom: footerPaddingBottom }]}>
        <TouchableOpacity
          style={styles.confirmBtn}
          activeOpacity={0.9}
          onPress={async () => {
            void hapticMedium();
            await playLoggedAnimation();
            const raw = servingSize.trim();
            let servingSizeGrams: number | undefined;
            if (raw.length > 0) {
              const g = parseFloat(raw.replace(/,/g, '.'));
              if (Number.isFinite(g) && g > 0) servingSizeGrams = g;
            }
            const labelTrim = servingLabel.trim();
            await onConfirm({
              name: name.trim() || 'Manual Entry',
              ...clampMacroValues(values),
              meal,
              ...(servingSizeGrams != null ? { servingSizeGrams } : {}),
              ...(labelTrim ? { servingLabel: labelTrim } : {}),
            });
            setShowLoggedOverlay(false);
          }}
        >
          <Icon name="checkmark" size={20} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.confirmText}>Add to log</Text>
        </TouchableOpacity>
      </View>

      {showLoggedOverlay ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.loggedOverlay,
            !fullScreen && styles.loggedOverlayRounded,
            { opacity: loggedFadeIn },
          ]}
        >
          <Animated.View style={[styles.loggedTickWrap, { transform: [{ scale: loggedTickScale }] }]}>
            <Icon name="checkmark" size={40} color="#fff" />
          </Animated.View>
          <Text style={styles.loggedText}>Logged!</Text>
        </Animated.View>
      ) : null}
    </View>
  );

  if (fullScreen) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        onRequestClose={onClose}
        presentationStyle="fullScreen"
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={[styles.fullScreenRoot, { paddingTop: topInset }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <GestureHandlerRootView style={{ flex: 1 }}>{cardInner}</GestureHandlerRootView>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  return (
    <CenteredModalCard
      visible={visible}
      onClose={onClose}
      cardStyle={modalCardStyle}
      keyboardAware
      edgeInset={16}
      innerMaxWidth={DISH_MODAL_INNER_MAX_WIDTH}
    >
      {cardInner}
    </CenteredModalCard>
  );
}
