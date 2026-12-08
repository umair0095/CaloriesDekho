// components/BottomSheet.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { hapticLight } from '../utils/haptics';
import { useTheme } from '../theme/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CENTERED_MENU_MODAL, centeredMenuModalCardStyle } from '../styles/centeredModalPreset';

type Props = {
  isVisible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  disableClose?: boolean;
  position?: 'bottom' | 'center';
};

export default function SimpleBottomSheet({
  isVisible,
  onClose,
  children,
  disableClose = false,
  position = 'bottom',
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowH } = useWindowDimensions();
  const [isMounted, setIsMounted] = useState(isVisible);
  const [backdropCloseEnabled, setBackdropCloseEnabled] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isVisible) {
      setIsMounted(true);
      setBackdropCloseEnabled(false);
      void hapticLight();
      if (position === 'bottom') {
        // Ensure we start from off-screen using the *current* window height.
        translateY.setValue(windowH);
        scale.setValue(1);
      } else {
        translateY.setValue(0);
        scale.setValue(0.96);
      }
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 250,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        position === 'bottom'
          ? Animated.spring(translateY, {
              toValue: 0,
              tension: 65,
              friction: 11,
              useNativeDriver: true,
            })
          : Animated.spring(scale, {
              toValue: 1,
              tension: 80,
              friction: 10,
              useNativeDriver: true,
            }),
      ]).start();

      // Prevent the same tap that opened the sheet from immediately closing it
      // via the backdrop pressable (common on iOS).
      const t = setTimeout(() => setBackdropCloseEnabled(true), 350);
      return () => clearTimeout(t);
    } else {
      setBackdropCloseEnabled(false);
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 0,
          duration: 200,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        position === 'bottom'
          ? Animated.timing(translateY, {
              toValue: windowH,
              duration: 250,
              easing: Easing.in(Easing.cubic),
              useNativeDriver: true,
            })
          : Animated.timing(scale, {
              toValue: 0.98,
              duration: 200,
              easing: Easing.in(Easing.cubic),
              useNativeDriver: true,
            }),
      ]).start(({ finished }) => {
        if (finished) setIsMounted(false);
      });
    }
  }, [isVisible, fade, translateY, windowH, position, scale]);

  if (!isMounted) return null;

  return (
    <Modal visible={isMounted} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.fullscreen,
          position === 'center' && { justifyContent: 'center', paddingHorizontal: CENTERED_MENU_MODAL.edgeInset },
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: 'rgba(0,0,0,0.4)', opacity: fade },
          ]}
        />
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
          <BlurView tint="dark" intensity={8} style={StyleSheet.absoluteFill} />
        </Animated.View>
        {!disableClose && backdropCloseEnabled ? (
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        ) : null}

        <Animated.View
          style={[
            styles.sheet,
            { backgroundColor: colors.card ?? colors.background ?? '#fff' },
            position === 'center'
              ? centeredMenuModalCardStyle(windowH)
              : { maxHeight: windowH * 0.94 },
            { paddingBottom: Math.max(insets.bottom, 8) },
            position === 'bottom'
              ? { transform: [{ translateY }] }
              : { transform: [{ scale }] },
            position === 'center' && styles.sheetCenter,
          ]}
        >
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullscreen: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxHeight: '94%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 12,
  },
  sheetCenter: {
    alignSelf: 'center',
    width: '100%',
    borderRadius: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
});
