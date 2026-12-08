import React from 'react';
import {
  InputAccessoryView,
  TouchableOpacity,
  Text,
  View,
  Platform,
  StyleSheet,
} from 'react-native';
import Icon from './Icon';
import { colors } from '../styles/commonStyles';

export type MultilineToolbarPalette = {
  surface: string;
  textMuted: string;
  primary: string;
  divider: string;
};

/** Toolbar row: Return = new line (hint) + Done to dismiss. Use above keyboard (iOS accessory) or below field (Android). */
export function MultilineKeyboardToolbar({
  onPress,
  palette,
}: {
  onPress: () => void;
  palette?: MultilineToolbarPalette;
}) {
  const p: MultilineToolbarPalette = palette ?? {
    surface: colors.surface,
    textMuted: colors.textMuted,
    primary: colors.primary,
    divider: colors.divider,
  };
  return (
    <View style={[multilineStyles.toolbar, { backgroundColor: p.surface, borderTopColor: p.divider }]}>
      <Text style={[multilineStyles.hint, { color: p.textMuted }]}>Return ↵ new line</Text>
      <TouchableOpacity
        style={multilineStyles.doneWrap}
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityLabel="Done — close keyboard"
        accessibilityRole="button"
      >
        <Icon name="checkmark-circle" size={22} color={p.primary} />
        <Text style={[multilineStyles.doneText, { color: p.primary }]}>Done</Text>
      </TouchableOpacity>
    </View>
  );
}

const multilineStyles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hint: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    paddingRight: 8,
  },
  doneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  doneText: {
    fontSize: 16,
    fontWeight: '700',
  },
});

interface KeyboardEnterAccessoryProps {
  nativeID: string;
  onPress: () => void;
  /** When false, only the checkmark is shown (keyboard toolbar). Default true. */
  showDoneLabel?: boolean;
  /** Full-width bar: hint + Done, for multiline fields (sits on keyboard on iOS). */
  variant?: 'default' | 'multilineToolbar';
  /** Optional theme for multiline toolbar (iOS accessory + match Android). */
  toolbarPalette?: MultilineToolbarPalette;
}

/**
 * iOS-only keyboard accessory. `multilineToolbar` attaches a bar to the keyboard (Return = new line, Done dismisses).
 * Renders nothing on Android (InputAccessoryView is iOS-only).
 */
export default function KeyboardEnterAccessory({
  nativeID,
  onPress,
  showDoneLabel = true,
  variant = 'default',
  toolbarPalette,
}: KeyboardEnterAccessoryProps) {
  if (Platform.OS !== 'ios') {
    return null;
  }

  if (variant === 'multilineToolbar') {
    const bg = toolbarPalette?.surface ?? colors.surface;
    return (
      <InputAccessoryView nativeID={nativeID} backgroundColor={bg}>
        <MultilineKeyboardToolbar onPress={onPress} palette={toolbarPalette} />
      </InputAccessoryView>
    );
  }

  return (
    <InputAccessoryView nativeID={nativeID} backgroundColor={colors.surface}>
      <TouchableOpacity
        style={styles.button}
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityLabel={showDoneLabel ? 'Done' : 'Close keyboard'}
      >
        {showDoneLabel ? (
          <>
            <Icon name="checkmark" size={20} color={colors.primary} />
            <Text style={styles.text}>Done</Text>
          </>
        ) : (
          <Icon name="checkmark-circle" size={28} color={colors.primary} />
        )}
      </TouchableOpacity>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
});
