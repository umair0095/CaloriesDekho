import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/** Strongly-typed Ionicons name for all icon usage across the app. */
export type IoniconName = keyof typeof Ionicons.glyphMap;

export interface IconProps {
  name: IoniconName | (string & {});
  size?: number;
  style?: object;
  color?: string;
}

export default function Icon({ name, size = 40, style, color = 'black' }: IconProps) {
  return (
    <View style={[styles.iconContainer, style]}>
      <Ionicons name={name as IoniconName} size={size} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
