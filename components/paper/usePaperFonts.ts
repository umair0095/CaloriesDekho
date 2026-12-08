import { useFonts } from 'expo-font';
import {
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
} from '@expo-google-fonts/cormorant-garamond';
import {
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
} from '@expo-google-fonts/hanken-grotesk';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk';

/**
 * Loads the Paper design-system fonts (Cormorant Garamond, Hanken Grotesk,
 * Space Grotesk). Returns whether they're ready; screens fall back to system
 * fonts for the first frame, so this never needs to block the whole app.
 */
export function usePaperFonts(): boolean {
  const [loaded, error] = useFonts({
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    SpaceGrotesk_600SemiBold,
  });
  return loaded || !!error;
}
