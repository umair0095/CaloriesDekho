import React from 'react';
import { DailyTabScreenSkeleton } from './DailyTabSkeleton';
import ProgressTabSkeleton from './ProgressTabSkeleton';
import AddTabSkeleton from './AddTabSkeleton';
import AccountTabSkeleton from './AccountTabSkeleton';
import CommunityTabSkeleton from './CommunityTabSkeleton';

export type TabSkeletonId = 'daily' | 'progress' | 'add' | 'community' | 'account';

const TAB_SKELETONS: Record<TabSkeletonId, React.ComponentType> = {
  daily: DailyTabScreenSkeleton,
  progress: ProgressTabSkeleton,
  add: AddTabSkeleton,
  community: CommunityTabSkeleton,
  account: AccountTabSkeleton,
};

export default function TabSkeletonFallback({ tab }: { tab: TabSkeletonId }) {
  const Component = TAB_SKELETONS[tab] ?? ProgressTabSkeleton;
  return <Component />;
}
