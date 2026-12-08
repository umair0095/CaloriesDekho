import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Animated,
  Easing,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { colors } from '../../styles/commonStyles';
import { hapticLight } from '../../utils/haptics';

interface CenteredModalCardProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  keyboardAware?: boolean;
  cardStyle?: ViewStyle;
  /** Padding around the card (larger = more gap from screen edges). Default 20. */
  edgeInset?: number;
  /** Max width of the card wrapper; card won’t span full screen. Default 400. */
  innerMaxWidth?: number;
  /** When false, tapping outside the card does not call onClose (e.g. required paywall). Default true. */
  closeOnBackdropPress?: boolean;
  /** Vertical placement of the card on screen. Default `top` (legacy); use `center` for detail dialogs. */
  verticalAlign?: 'center' | 'top';
  /**
   * When `visible` becomes false, unmount immediately instead of running the exit animation.
   * Use when opening another full-screen Modal on top so the backdrop Pressable cannot block it.
   */
  skipExitAnimation?: boolean;
}

export default function CenteredModalCard({
  visible,
  onClose,
  children,
  keyboardAware = false,
  cardStyle,
  edgeInset = 20,
  innerMaxWidth = 400,
  closeOnBackdropPress = true,
  skipExitAnimation = false,
  verticalAlign = 'top',
}: CenteredModalCardProps) {
  const insets = useSafeAreaInsets();
  const [isMounted, setIsMounted] = useState(visible);
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.95)).current;

  const topInset = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0);
  const cardStagePadding = {
    paddingTop: topInset + edgeInset,
    paddingBottom: insets.bottom + edgeInset,
    paddingHorizontal: edgeInset,
  };

  useEffect(() => {
    if (visible) {
      setIsMounted(true);
      void hapticLight();
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      void hapticLight();
      if (skipExitAnimation) {
        fade.stopAnimation();
        scale.stopAnimation();
        fade.setValue(0);
        scale.setValue(0.95);
        setIsMounted(false);
        return;
      }
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 0,
          duration: 170,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.95,
          duration: 170,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setIsMounted(false);
      });
    }
  }, [visible, fade, scale, skipExitAnimation]);

  if (!isMounted) return null;

  const content = (
    <Animated.View style={[styles.card, cardStyle, { opacity: fade, transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );

  return (
    <Modal
      visible={isMounted}
      transparent
      animationType="none"
      statusBarTranslucent
      presentationStyle="overFullScreen"
      onRequestClose={onClose}
    >
      {/* Modal children are not a flex column by default; use a full-screen root so centered content lays out on all platforms. */}
      <View style={styles.modalRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: fade }]} />
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} pointerEvents="none">
          <BlurView tint="dark" intensity={8} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          disabled={!closeOnBackdropPress}
          accessibilityRole="button"
          accessibilityState={{ disabled: !closeOnBackdropPress }}
        />
        <View
          style={[
            styles.cardStage,
            cardStagePadding,
            verticalAlign === 'center' && styles.cardStageCentered,
          ]}
          pointerEvents="box-none"
        >
          <View style={[styles.cardSlot, { maxWidth: innerMaxWidth }]}>
            {keyboardAware ? (
              <KeyboardAvoidingView
                // `padding` on both platforms re-centers the card above the
                // keyboard so its footer (e.g. the Save button) is never covered.
                behavior="padding"
                keyboardVerticalOffset={0}
                style={styles.keyboardWrap}
              >
                {content}
              </KeyboardAvoidingView>
            ) : (
              content
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  scrim: {
    backgroundColor: 'transparent',
  },
  cardStage: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-start',
    alignItems: 'center',
    width: '100%',
    zIndex: 2,
    elevation: 10,
  },
  cardStageCentered: {
    justifyContent: 'center',
  },
  cardSlot: {
    width: '100%',
    maxHeight: '95%',
    minHeight: 0,
    alignItems: 'stretch',
    elevation: 12,
  },
  keyboardWrap: {
    width: '100%',
    alignSelf: 'stretch',
    minHeight: 0,
    maxHeight: '100%',
  },
  card: {
    backgroundColor: colors.backgroundAlt,
    borderRadius: 24,
    // Viewport cap is on cardSlot; % maxHeight here breaks keyboardAware + intrinsic KAV height.
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 12,
  },
});
