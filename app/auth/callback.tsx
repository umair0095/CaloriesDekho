import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/useTheme';
import logger from '../../utils/logger';

/**
 * Deep-link target for Supabase OAuth (`caloriesdekho://auth/callback`).
 * PKCE code exchange; hash-token fallback for older flows.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  useEffect(() => {
    let cancelled = false;

    const finish = (path: string) => {
      if (!cancelled) router.replace(path as '/');
    };

    const handleUrl = async (url: string) => {
      try {
        const parsed = Linking.parse(url);
        const code =
          typeof parsed.queryParams?.code === 'string' ? parsed.queryParams.code : null;

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) logger.error('auth callback exchange:', error.message);
          finish('/');
          return;
        }

        if (url.includes('access_token=')) {
          const hash = url.split('#')[1] ?? '';
          const params = new URLSearchParams(hash);
          const access_token = params.get('access_token');
          const refresh_token = params.get('refresh_token');
          if (access_token && refresh_token) {
            const { error } = await supabase.auth.setSession({
              access_token,
              refresh_token,
            });
            if (error) logger.error('auth callback setSession:', error.message);
          }
        }
      } catch (e) {
        logger.error('auth callback handleUrl:', e);
      }
      finish('/');
    };

    void Linking.getInitialURL().then((url) => {
      if (url) void handleUrl(url);
      else finish('/');
    });

    const sub = Linking.addEventListener('url', ({ url }) => {
      void handleUrl(url);
    });

    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [router]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.pageBackground }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}
