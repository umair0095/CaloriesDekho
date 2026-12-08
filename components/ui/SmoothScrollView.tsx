import React, { forwardRef } from 'react';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';

/** Natural deceleration + 60fps scroll events; use app-wide for consistent feel. */
const scrollDefaults = {
  decelerationRate: 'normal' as const,
  scrollEventThrottle: 16,
  bounces: true,
  keyboardShouldPersistTaps: 'handled' as const,
  nestedScrollEnabled: true,
};

const SmoothScrollView = forwardRef<GHScrollView, React.ComponentProps<typeof GHScrollView>>(
  function SmoothScrollView(props, ref) {
    return <GHScrollView ref={ref} {...scrollDefaults} {...props} />;
  }
);

export default SmoothScrollView;
