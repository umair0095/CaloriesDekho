import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';
import { bootstrapObservability, isSentryEnabled, Sentry } from '../lib/observability';

if (__DEV__) {
  configureReanimatedLogger({
    level: ReanimatedLogLevel.warn,
    strict: false,
  });
}

bootstrapObservability();

function RootLayout() {
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'default',
          }}
        />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

export default isSentryEnabled() ? Sentry.wrap(RootLayout) : RootLayout;
